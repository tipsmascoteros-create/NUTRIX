import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  FREE_PLAN_MAX_INGREDIENTS,
  FREE_PLAN_MAX_RECIPES,
  normalizeEffectivePlan,
  type PlanType,
} from '../types/nutrix.js';
import { GeminiProviderError, nutrixAI } from './aiProvider.js';
import { verifyFirebaseIdToken, type VerifiedFirebaseUser } from './firebaseTokenVerifier.js';
import {
  commitIncrementFreeRecipesUsed,
  countUserRecipesViaRest,
  fetchFirestoreEntitlementViaRest,
  fetchUserDocViaRest,
  getFirestoreRuntimeConfig,
} from './firestoreRest.js';
import {
  cancelStripeSubscription,
  createMercadoPagoSubscription,
  createStripeCheckoutSession,
  getPaymentConfigStatus,
  listRecentHotmartWebhookEntitlements,
  lookupHotmartEntitlementForEmail,
  markHotmartEventProcessed,
  markMercadoPagoEventProcessed,
  processHotmartWebhookEvent,
  verifyAndDeduplicateStripeWebhook,
  verifyHotmartWebhookToken,
  verifyMercadoPagoWebhookSignature,
} from './payments.js';

const BOOTSTRAPPED_ADMIN_EMAIL = 'sangarvall@gmail.com';
const { projectId: firebaseProjectId } = getFirestoreRuntimeConfig();

interface AuthRequest extends Request {
  user?: VerifiedFirebaseUser;
  idToken?: string;
}

// Technical daily AI usage safeguard per user (transparent protection against abuse)
const dailyAiUsage = new Map<string, { date: string; count: number }>();
const DEFAULT_DAILY_AI_CAP = 60;

// Defense-in-depth in-memory floor + in-flight reservation against parallel race bypass on free plan
const freeRecipeFloorByUid = new Map<string, number>();
const inFlightFreeByUid = new Map<string, number>();

function checkAndIncrementAiCap(uid: string): { allowed: boolean; count: number; limit: number } {
  const today = new Date().toISOString().slice(0, 10);
  const current = dailyAiUsage.get(uid);
  if (!current || current.date !== today) {
    dailyAiUsage.set(uid, { date: today, count: 1 });
    return { allowed: true, count: 1, limit: DEFAULT_DAILY_AI_CAP };
  }
  if (current.count >= DEFAULT_DAILY_AI_CAP) {
    return { allowed: false, count: current.count, limit: DEFAULT_DAILY_AI_CAP };
  }
  current.count += 1;
  return { allowed: true, count: current.count, limit: DEFAULT_DAILY_AI_CAP };
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada. Faça login para continuar.' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(idToken, firebaseProjectId);
    req.user = decoded;
    req.idToken = idToken;
    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    res.status(401).json({ error: 'Token de autenticação inválido ou expirado.' });
  }
}

interface ResolvedServerAccess {
  plan: PlanType;
  isAdmin: boolean;
  freeRecipesUsed: number;
  userDocExists: boolean;
}

async function resolveServerUserAccess(req: AuthRequest): Promise<ResolvedServerAccess> {
  const user = req.user!;
  const idToken = req.idToken!;
  const normalizedEmail = String(user.email || '').trim().toLowerCase();
  const emailVerified = Boolean(user.email_verified);

  if (emailVerified && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
    return { plan: 'premium', isAdmin: true, freeRecipesUsed: 0, userDocExists: true };
  }

  const [userDoc, fsEntitlement, hotmartEntitlement] = await Promise.all([
    fetchUserDocViaRest(user.uid, idToken),
    emailVerified && normalizedEmail
      ? fetchFirestoreEntitlementViaRest(normalizedEmail, idToken)
      : Promise.resolve(null),
    emailVerified && normalizedEmail
      ? lookupHotmartEntitlementForEmail(normalizedEmail).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (userDoc?.role === 'admin' && emailVerified) {
    return { plan: 'premium', isAdmin: true, freeRecipesUsed: 0, userDocExists: true };
  }

  let effectivePlan: PlanType = 'free';
  if (userDoc?.subscriptionStatus === 'active') {
    effectivePlan = normalizeEffectivePlan(userDoc.plan, true);
  } else if (fsEntitlement?.status === 'active') {
    effectivePlan = normalizeEffectivePlan(fsEntitlement.plan, true);
  } else if (hotmartEntitlement?.active && hotmartEntitlement.plan) {
    effectivePlan = normalizeEffectivePlan(hotmartEntitlement.plan, true);
  }

  let freeRecipesUsed = 0;
  if (effectivePlan === 'free') {
    if (typeof userDoc?.freeRecipesUsed === 'number') {
      freeRecipesUsed = Math.max(0, Math.floor(userDoc.freeRecipesUsed));
    } else if (userDoc?.exists) {
      // Legacy user doc created before freeRecipesUsed existed: fallback to existing saved recipes count
      freeRecipesUsed = await countUserRecipesViaRest(user.uid, idToken);
    }
    const memFloor = freeRecipeFloorByUid.get(user.uid) || 0;
    freeRecipesUsed = Math.max(freeRecipesUsed, memFloor);
  }

  return {
    plan: effectivePlan,
    isAdmin: false,
    freeRecipesUsed,
    userDocExists: Boolean(userDoc?.exists),
  };
}

function requireVerifiedEmailForAi(req: AuthRequest, res: Response): boolean {
  if (!req.user?.email_verified) {
    res.status(403).json({
      error:
        'Confirme seu e-mail antes de usar o Chef NUTRIX. Verifique sua caixa de entrada e clique no link de confirmação.',
      code: 'EMAIL_NOT_VERIFIED',
    });
    return false;
  }
  return true;
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Stripe Webhook MUST receive raw body for cryptographic signature validation
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'];
      const signature = Array.isArray(sig) ? sig[0] : sig;
      const { duplicate, event } = await verifyAndDeduplicateStripeWebhook(req.body as Buffer, signature);

      if (duplicate) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }

      switch (event.type) {
        case 'checkout.session.completed':
        case 'invoice.payment_succeeded':
        case 'invoice.payment_failed':
        case 'customer.subscription.deleted':
        case 'customer.subscription.updated':
          console.info(`[Stripe Webhook] Verified event ${event.type} (${event.id})`);
          break;
        default:
          break;
      }

      res.status(200).json({ received: true, eventType: event.type });
    } catch (error) {
      console.error('Stripe webhook verification error:', error);
      res.status(400).json({ error: 'Assinatura de webhook inválida.' });
    }
  });

  app.use(express.json({ limit: '10mb' }));

  // Health endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'nutrix-api', status: 'operational' });
  });

  app.get('/api', (_req, res) => {
    res.json({ ok: true, service: 'nutrix-api', status: 'operational' });
  });

  // Payment configuration readiness (never exposes secrets)
  app.get('/api/payments/config', (_req, res) => {
    res.json(getPaymentConfigStatus());
  });

  // Create real recurring BRL checkout (Stripe or Mercado Pago) — NEVER simulates payments
  app.post('/api/payments/checkout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const provider = req.body?.provider === 'mercadopago' ? 'mercadopago' : 'stripe';
      const plan = req.body?.plan === 'basic' ? 'basic' : 'premium';
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const rawProto = (req.protocol || 'https').toLowerCase();
      const safeProto = rawProto === 'http' ? 'http' : 'https';
      const rawHost = (req.get('host') || '').trim();
      const safeHost = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(rawHost) ? rawHost : 'localhost:3000';
      const appUrl = process.env.APP_URL || `${safeProto}://${safeHost}`;

      if (!email) {
        res.status(400).json({ error: 'E-mail verificado obrigatório para assinatura.' });
        return;
      }

      if (provider === 'mercadopago') {
        const result = await createMercadoPagoSubscription({ uid, email, appUrl, plan });
        res.json({ provider: 'mercadopago', plan, checkoutUrl: result.checkoutUrl, id: result.preapprovalId });
        return;
      }

      const result = await createStripeCheckoutSession({ uid, email, appUrl, plan });
      res.json({ provider: 'stripe', plan, checkoutUrl: result.checkoutUrl, id: result.sessionId });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro ao iniciar checkout recorrente.';
      res.status(400).json({ error: msg, paymentConfig: getPaymentConfigStatus() });
    }
  });

  // Cancel recurring subscription
  app.post('/api/payments/cancel', requireAuth, async (req: AuthRequest, res) => {
    try {
      const subscriptionId = typeof req.body?.subscriptionId === 'string' ? req.body.subscriptionId.trim() : '';
      if (!subscriptionId) {
        res.status(400).json({
          error: 'Nenhuma assinatura ativa vinculada ao provedor de pagamentos foi encontrada para cancelamento.',
        });
        return;
      }
      const result = await cancelStripeSubscription(subscriptionId);
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha ao cancelar assinatura.';
      res.status(400).json({ error: msg });
    }
  });

  // Mercado Pago verified webhook with idempotency
  app.post('/api/webhooks/mercadopago', (req, res) => {
    const xSignature = req.headers['x-signature'] as string | undefined;
    const xRequestId = req.headers['x-request-id'] as string | undefined;
    const dataId = String(req.body?.data?.id || req.query['data.id'] || '');
    const eventId = String(req.body?.id || dataId || '');

    if (!verifyMercadoPagoWebhookSignature({ xSignature, xRequestId, dataId })) {
      res.status(401).json({ error: 'Assinatura HMAC do Mercado Pago inválida.' });
      return;
    }

    if (eventId && !markMercadoPagoEventProcessed(eventId)) {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    console.info(`[Mercado Pago Webhook] Verified notification ${eventId}`);
    res.status(200).json({ received: true });
  });

  // Hotmart verified webhook (X-HOTMART-HOTTOK) with idempotency + automatic entitlement provisioning
  app.post('/api/webhooks/hotmart', async (req, res) => {
    const rawHeader = req.headers['x-hotmart-hottok'];
    const hottok = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (!verifyHotmartWebhookToken(hottok)) {
      res.status(401).json({ error: 'Token X-HOTMART-HOTTOK inválido ou ausente.' });
      return;
    }

    const eventType = String(req.body?.event || '');
    const rawTransaction = String(req.body?.data?.purchase?.transaction || '');
    const eventId = String(
      req.body?.id || (rawTransaction ? `${eventType}_${rawTransaction}` : ''),
    );

    if (eventId && !markHotmartEventProcessed(eventId)) {
      res.status(200).json({ received: true, duplicate: true, capi: 'skipped' });
      return;
    }

    const outcome = await processHotmartWebhookEvent(req.body);
    console.info(
      `[Hotmart Webhook] Verified event ${eventType} (${eventId}) -> ${outcome.action} (capi: ${outcome.capi})`,
    );
    res.status(200).json({
      received: true,
      event: eventType,
      action: outcome.action,
      plan: outcome.record?.plan || null,
      billingCycle: outcome.record?.billingCycle || null,
      status: outcome.record?.status || null,
      accessType: outcome.record?.accessType || null,
      expiresAt: outcome.record?.expiresAt || null,
      capi: outcome.capi,
    });
  });

  // Verified Hotmart entitlement lookup for the currently authenticated user (uses ONLY verified token email)
  app.get('/api/payments/entitlement', requireAuth, async (req: AuthRequest, res) => {
    try {
      const verifiedEmail = req.user?.email;
      const emailVerified = Boolean(req.user?.email_verified);
      if (!verifiedEmail || !emailVerified) {
        res.json({
          active: false,
          plan: null,
          status: 'none',
          provider: 'none',
          accessType: null,
          expiresAt: null,
          source: 'none',
        });
        return;
      }

      const entitlement = await lookupHotmartEntitlementForEmail(verifiedEmail);
      res.json(entitlement);
    } catch (error) {
      console.error('Entitlement lookup error:', error);
      res.status(500).json({ error: 'Não foi possível verificar o status da assinatura.' });
    }
  });

  // Admin-only inspection of Hotmart webhook records & integration readiness
  app.get('/api/admin/hotmart-entitlements', requireAuth, (req: AuthRequest, res) => {
    const email = String(req.user?.email || '').toLowerCase();
    const verified = Boolean(req.user?.email_verified);
    if (!verified || email !== BOOTSTRAPPED_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Acesso restrito a administradores.' });
      return;
    }

    res.json({
      items: listRecentHotmartWebhookEntitlements(),
      config: getPaymentConfigStatus(),
    });
  });

  function sendAiError(res: Response, error: unknown, fallbackMessage: string) {
    if (error instanceof GeminiProviderError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : fallbackMessage;
    res.status(502).json({ error: message });
  }

  // --- AI Routes (Protected by Firebase Auth + Verified Email + Server-Side Plan & Quota Enforcement) ---

  app.post('/api/ai/recipes', requireAuth, async (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    let reservedFreeSlot = false;

    try {
      if (!requireVerifiedEmailForAi(req, res)) return;

      const access = await resolveServerUserAccess(req);

      // Server-side lifetime free quota check (3 recipes total, persisted in Firestore by uid)
      if (access.plan === 'free') {
        const inFlight = inFlightFreeByUid.get(uid) || 0;
        if (access.freeRecipesUsed + inFlight >= FREE_PLAN_MAX_RECIPES) {
          res.status(403).json({
            error:
              'Você usou suas 3 receitas grátis 🎉 Continue cozinhando com o que tem em casa por menos de R$ 0,65 por dia.',
            code: 'FREE_LIMIT_REACHED',
            freeRecipesUsed: FREE_PLAN_MAX_RECIPES,
            freeRecipesLimit: FREE_PLAN_MAX_RECIPES,
          });
          return;
        }
        inFlightFreeByUid.set(uid, inFlight + 1);
        reservedFreeSlot = true;
      }

      const cap = checkAndIncrementAiCap(uid);
      if (!cap.allowed) {
        res.status(429).json({
          error: `Limite técnico diário de proteção atingido (${cap.limit} gerações hoje). Tente novamente amanhã.`,
        });
        return;
      }

      const {
        pantryItems = [],
        profile = {},
        customPrompt = '',
        filters = [],
        servings = 2,
        maxPrepTimeMin,
        onlyAvailableIngredients = false,
        prioritizeExpiring = false,
        count = 2,
      } = req.body || {};

      const safePantry = Array.isArray(pantryItems)
        ? access.plan === 'free'
          ? pantryItems.slice(0, FREE_PLAN_MAX_INGREDIENTS)
          : pantryItems.slice(0, 80)
        : [];
      const effectiveCount =
        access.plan === 'free'
          ? 1
          : Math.min(3, Math.max(1, Number(count) || 2));

      const recipes = await nutrixAI.generateRecipes({
        pantryItems: safePantry,
        profile,
        customPrompt: typeof customPrompt === 'string' ? customPrompt.slice(0, 400) : '',
        filters: Array.isArray(filters) ? filters.map(String).slice(0, 12) : [],
        servings: Math.max(1, Math.min(20, Number(servings) || 2)),
        maxPrepTimeMin: maxPrepTimeMin ? Number(maxPrepTimeMin) : undefined,
        onlyAvailableIngredients: Boolean(onlyAvailableIngredients),
        prioritizeExpiring: Boolean(prioritizeExpiring),
        count: effectiveCount,
      });

      let nextFreeRecipesUsed = access.freeRecipesUsed;
      if (access.plan === 'free') {
        nextFreeRecipesUsed = access.freeRecipesUsed + 1;
        freeRecipeFloorByUid.set(uid, nextFreeRecipesUsed);
        if (access.userDocExists && req.idToken) {
          await commitIncrementFreeRecipesUsed(uid, nextFreeRecipesUsed, req.idToken);
        }
      }

      res.json({
        recipes,
        plan: access.plan,
        freeRecipesUsed: nextFreeRecipesUsed,
        freeRecipesLimit: FREE_PLAN_MAX_RECIPES,
        dailyUsage: { count: cap.count, limit: cap.limit },
      });
    } catch (error) {
      console.error('AI /api/ai/recipes error:', error);
      sendAiError(res, error, 'Erro ao gerar receitas no Chef NUTRIX.');
    } finally {
      if (reservedFreeSlot) {
        const cur = inFlightFreeByUid.get(uid) || 1;
        if (cur <= 1) inFlightFreeByUid.delete(uid);
        else inFlightFreeByUid.set(uid, cur - 1);
      }
    }
  });

  app.post('/api/ai/recognize-photo', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!requireVerifiedEmailForAi(req, res)) return;

      const access = await resolveServerUserAccess(req);
      if (access.plan !== 'premium') {
        res.status(403).json({
          error:
            'O reconhecimento de ingredientes por foto da geladeira está disponível no plano NUTRIX Premium.',
          code: 'PLAN_LOCKED',
          requiredPlan: 'premium',
        });
        return;
      }

      const cap = checkAndIncrementAiCap(req.user!.uid);
      if (!cap.allowed) {
        res.status(429).json({
          error: `Limite técnico diário atingido (${cap.limit} requisições). Tente novamente amanhã.`,
        });
        return;
      }

      const { imageBase64, mimeType } = req.body || {};
      if (typeof imageBase64 !== 'string' || !imageBase64.length) {
        res.status(400).json({ error: 'Imagem não enviada.' });
        return;
      }
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
      const safeMime = allowedMimes.has(mimeType) ? mimeType : 'image/jpeg';

      const result = await nutrixAI.recognizeIngredientsFromPhoto(imageBase64, safeMime);
      res.json(result);
    } catch (error) {
      console.error('AI /api/ai/recognize-photo error:', error);
      sendAiError(res, error, 'Erro ao analisar fotografia.');
    }
  });

  app.post('/api/ai/meal-plan', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!requireVerifiedEmailForAi(req, res)) return;

      const access = await resolveServerUserAccess(req);
      if (access.plan !== 'premium') {
        res.status(403).json({
          error:
            'O planejamento alimentar semanal automático está disponível no plano NUTRIX Premium.',
          code: 'PLAN_LOCKED',
          requiredPlan: 'premium',
        });
        return;
      }

      const cap = checkAndIncrementAiCap(req.user!.uid);
      if (!cap.allowed) {
        res.status(429).json({
          error: `Limite técnico diário atingido (${cap.limit} requisições).`,
        });
        return;
      }

      const { pantryItems = [], profile = {}, servings = 2, weekKey = '' } = req.body || {};
      const result = await nutrixAI.generateWeeklyMealPlan({
        pantryItems: Array.isArray(pantryItems) ? pantryItems.slice(0, 80) : [],
        profile,
        servings: Math.max(1, Math.min(12, Number(servings) || 2)),
        weekKey: String(weekKey).slice(0, 20),
      });

      res.json(result);
    } catch (error) {
      console.error('AI /api/ai/meal-plan error:', error);
      sendAiError(res, error, 'Erro ao gerar planejamento semanal.');
    }
  });

  app.post('/api/ai/economy-tips', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!requireVerifiedEmailForAi(req, res)) return;

      const access = await resolveServerUserAccess(req);
      if (access.plan !== 'premium') {
        res.status(403).json({
          error:
            'A análise inteligente de economia e substituições está disponível no plano NUTRIX Premium.',
          code: 'PLAN_LOCKED',
          requiredPlan: 'premium',
        });
        return;
      }

      const cap = checkAndIncrementAiCap(req.user!.uid);
      if (!cap.allowed) {
        res.status(429).json({
          error: `Limite técnico diário atingido (${cap.limit} requisições).`,
        });
        return;
      }

      const { pantryItems = [], profile = {}, spentThisWeekBrl = 0 } = req.body || {};
      const result = await nutrixAI.analyzeEconomy({
        pantryItems: Array.isArray(pantryItems) ? pantryItems.slice(0, 80) : [],
        profile,
        spentThisWeekBrl: Number(spentThisWeekBrl) || 0,
      });

      res.json(result);
    } catch (error) {
      console.error('AI /api/ai/economy-tips error:', error);
      sendAiError(res, error, 'Erro ao analisar economia doméstica.');
    }
  });

  return app;
}
