import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type Stripe from 'stripe';
import type {
  AccessType,
  EntitlementStatus,
  PaymentConfigStatus,
  PlanType,
  ServerEntitlementResponse,
} from '../types/nutrix.js';
import { sendMetaPurchase, type MetaCapiResult } from './metaCapi.js';

const BASIC_PRICE_BRL = 19;
const PREMIUM_PRICE_BRL = 37;
const HOTMART_OFFER_BASIC_MONTHLY = '726sm43a';
const HOTMART_OFFER_PREMIUM_MONTHLY = 'cq053m7c';
const HOTMART_OFFER_BASIC_ANNUAL = 'nbed4pv0';
const HOTMART_OFFER_PREMIUM_ANNUAL = 'm1cm6jxg';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export type HotmartBillingCycle = 'monthly' | 'annual' | 'one_time';

const processedWebhookEvents = new Set<string>();

export interface HotmartEntitlementRecord {
  email: string;
  buyerName: string;
  plan: PlanType;
  billingCycle: HotmartBillingCycle;
  status: EntitlementStatus;
  accessType?: AccessType;
  expiresAt?: string | null;
  offerCode: string;
  transaction: string;
  lastEvent: string;
  updatedAt: string;
}

const HOTMART_STORE_PATH = path.resolve(process.cwd(), '.nutrix-hotmart-entitlements.json');
const hotmartEntitlements = new Map<string, HotmartEntitlementRecord>();

function loadHotmartStore(): void {
  try {
    if (!fs.existsSync(HOTMART_STORE_PATH)) return;
    const raw = fs.readFileSync(HOTMART_STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, HotmartEntitlementRecord>;
    if (parsed && typeof parsed === 'object') {
      for (const [key, value] of Object.entries(parsed)) {
        if (key && value && typeof value.email === 'string') {
          hotmartEntitlements.set(key.toLowerCase(), value);
        }
      }
    }
  } catch (err) {
    console.warn('Unable to load local Hotmart entitlement cache:', err);
  }
}

function persistHotmartStore(): void {
  try {
    const obj: Record<string, HotmartEntitlementRecord> = {};
    for (const [key, value] of hotmartEntitlements.entries()) {
      obj[key] = value;
    }
    fs.writeFileSync(HOTMART_STORE_PATH, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    // Non-fatal on read-only container filesystems; in-memory map remains active
    console.warn('Unable to persist local Hotmart entitlement cache:', err);
  }
}

loadHotmartStore();

let hotmartOAuthCache: { token: string; expiresAt: number } | null = null;

export type CheckoutPlanTier = 'basic' | 'premium';

export function getPaymentConfigStatus(): PaymentConfigStatus {
  const missingHotmart: string[] = [];
  if (!process.env.HOTMART_HOTTOK) missingHotmart.push('HOTMART_HOTTOK');

  const missingStripe: string[] = [];
  if (!process.env.STRIPE_SECRET_KEY) missingStripe.push('STRIPE_SECRET_KEY');
  if (!process.env.STRIPE_PRICE_ID_BASIC) missingStripe.push('STRIPE_PRICE_ID_BASIC');
  if (!process.env.STRIPE_PRICE_ID_PREMIUM) missingStripe.push('STRIPE_PRICE_ID_PREMIUM');
  if (!process.env.STRIPE_WEBHOOK_SECRET) missingStripe.push('STRIPE_WEBHOOK_SECRET');

  const missingMp: string[] = [];
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN) missingMp.push('MERCADOPAGO_ACCESS_TOKEN');
  if (!process.env.MERCADOPAGO_WEBHOOK_SECRET) missingMp.push('MERCADOPAGO_WEBHOOK_SECRET');

  return {
    hotmartWebhookConfigured: Boolean(process.env.HOTMART_HOTTOK),
    hotmartApiConfigured: Boolean(
      process.env.HOTMART_CLIENT_ID &&
        process.env.HOTMART_CLIENT_SECRET &&
        process.env.HOTMART_BASIC_TOKEN,
    ),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID_PREMIUM),
    stripeBasicConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID_BASIC),
    mercadoPagoConfigured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
    basicPriceBrl: BASIC_PRICE_BRL,
    priceBrl: PREMIUM_PRICE_BRL,
    missingEnvVars: {
      hotmart: missingHotmart,
      stripe: missingStripe,
      mercadoPago: missingMp,
    },
  };
}

export async function getStripeClient(): Promise<Stripe | null> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  const { default: StripeCtor } = await import('stripe');
  return new StripeCtor(key);
}

export async function createStripeCheckoutSession(params: {
  uid: string;
  email: string;
  appUrl: string;
  plan?: CheckoutPlanTier;
}): Promise<{ checkoutUrl: string; sessionId: string }> {
  const plan: CheckoutPlanTier = params.plan === 'basic' ? 'basic' : 'premium';
  const stripe = await getStripeClient();
  const priceId =
    plan === 'basic' ? process.env.STRIPE_PRICE_ID_BASIC : process.env.STRIPE_PRICE_ID_PREMIUM;
  if (!stripe || !priceId) {
    const envVarName = plan === 'basic' ? 'STRIPE_PRICE_ID_BASIC' : 'STRIPE_PRICE_ID_PREMIUM';
    const priceLabel = plan === 'basic' ? 'R$ 19,00/mês' : 'R$ 37,00/mês';
    throw new Error(
      `Stripe não configurado para este plano. Configure STRIPE_SECRET_KEY e ${envVarName} (assinatura recorrente ${priceLabel} em BRL) nas variáveis de ambiente.`,
    );
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer_email: params.email,
    client_reference_id: params.uid,
    line_items: [{ price: priceId, quantity: 1 }],
    locale: 'pt-BR',
    subscription_data: {
      metadata: { nutrixUid: params.uid, plan },
    },
    metadata: { nutrixUid: params.uid, plan },
    success_url: `${params.appUrl}/?checkout=sucesso&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.appUrl}/?checkout=cancelado`,
  });

  if (!session.url) {
    throw new Error('Stripe não retornou uma URL de checkout válida.');
  }

  return { checkoutUrl: session.url, sessionId: session.id };
}

export async function createMercadoPagoSubscription(params: {
  uid: string;
  email: string;
  appUrl: string;
  plan?: CheckoutPlanTier;
}): Promise<{ checkoutUrl: string; preapprovalId: string }> {
  const plan: CheckoutPlanTier = params.plan === 'basic' ? 'basic' : 'premium';
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error(
      'Mercado Pago não configurado. Configure MERCADOPAGO_ACCESS_TOKEN nas variáveis de ambiente para ativar assinaturas recorrentes em reais.',
    );
  }

  const amountBrl = plan === 'basic' ? BASIC_PRICE_BRL : PREMIUM_PRICE_BRL;
  const reason =
    plan === 'basic'
      ? 'NUTRIX Básico — Assinatura Mensal'
      : 'NUTRIX Premium — Assinatura Mensal';

  const res = await fetch('https://api.mercadopago.com/preapproval', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason,
      external_reference: `${params.uid}:${plan}`,
      payer_email: params.email,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: amountBrl,
        currency_id: 'BRL',
      },
      back_url: `${params.appUrl}/?checkout=mercadopago&plan=${plan}`,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro ao criar assinatura no Mercado Pago: ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as { id: string; init_point: string };
  return { checkoutUrl: data.init_point, preapprovalId: data.id };
}

export async function cancelStripeSubscription(subscriptionId: string): Promise<{ status: string }> {
  const stripe = await getStripeClient();
  if (!stripe) {
    throw new Error('Stripe não configurado no servidor.');
  }
  const canceled = await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });
  return { status: canceled.status };
}

export async function verifyAndDeduplicateStripeWebhook(
  rawBody: Buffer,
  signature: string | undefined,
): Promise<{ duplicate: boolean; event: Stripe.Event }> {
  const stripe = await getStripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret || !signature) {
    throw new Error('Assinatura ou segredo do webhook Stripe ausente.');
  }
  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  if (processedWebhookEvents.has(event.id)) {
    return { duplicate: true, event };
  }
  processedWebhookEvents.add(event.id);
  if (processedWebhookEvents.size > 5000) {
    const first = processedWebhookEvents.values().next().value;
    if (first) processedWebhookEvents.delete(first);
  }
  return { duplicate: false, event };
}

export function verifyMercadoPagoWebhookSignature(params: {
  xSignature: string | undefined;
  xRequestId: string | undefined;
  dataId: string | undefined;
}): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret || !params.xSignature || !params.dataId) return false;

  const parts = Object.fromEntries(
    params.xSignature.split(',').map((kv) => {
      const [k, v] = kv.trim().split('=');
      return [k, v];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId || ''};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

export function markMercadoPagoEventProcessed(eventId: string): boolean {
  if (processedWebhookEvents.has(`mp_${eventId}`)) return false;
  processedWebhookEvents.add(`mp_${eventId}`);
  return true;
}

export function verifyHotmartWebhookToken(hottokHeader: string | undefined): boolean {
  const expected = process.env.HOTMART_HOTTOK;
  if (!expected || !hottokHeader) return false;
  const a = Buffer.from(hottokHeader.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function markHotmartEventProcessed(eventId: string): boolean {
  if (!eventId) return true;
  if (processedWebhookEvents.has(`hm_${eventId}`)) return false;
  processedWebhookEvents.add(`hm_${eventId}`);
  if (processedWebhookEvents.size > 5000) {
    const first = processedWebhookEvents.values().next().value;
    if (first) processedWebhookEvents.delete(first);
  }
  return true;
}

function normalizeHotmartText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function resolvePlanFromHotmartOffer(
  offerCode: string,
  planName: string,
  priceValue: number,
): PlanType {
  const cleanOffer = offerCode.trim().toLowerCase();
  if (
    cleanOffer === HOTMART_OFFER_PREMIUM_MONTHLY ||
    cleanOffer === HOTMART_OFFER_PREMIUM_ANNUAL
  ) {
    return 'premium';
  }
  if (
    cleanOffer === HOTMART_OFFER_BASIC_MONTHLY ||
    cleanOffer === HOTMART_OFFER_BASIC_ANNUAL
  ) {
    return 'basic';
  }

  const normalizedName = normalizeHotmartText(planName);
  if (normalizedName.includes('premium')) return 'premium';
  if (normalizedName.includes('basico')) return 'basic';

  // Distinguish annual (R$ 190 Básico vs R$ 370 Premium) and monthly (R$ 19 vs R$ 37) bands
  if (priceValue >= 280) return 'premium';
  if (priceValue >= 100) return 'basic';
  return priceValue >= 30 ? 'premium' : 'basic';
}

function resolveBillingCycleFromHotmartOffer(
  offerCode: string,
  planName: string,
  priceValue: number,
): 'monthly' | 'annual' {
  const cleanOffer = offerCode.trim().toLowerCase();
  if (
    cleanOffer === HOTMART_OFFER_BASIC_ANNUAL ||
    cleanOffer === HOTMART_OFFER_PREMIUM_ANNUAL
  ) {
    return 'annual';
  }
  if (
    cleanOffer === HOTMART_OFFER_BASIC_MONTHLY ||
    cleanOffer === HOTMART_OFFER_PREMIUM_MONTHLY
  ) {
    return 'monthly';
  }

  const normalizedName = normalizeHotmartText(planName);
  if (normalizedName.includes('anual') || normalizedName.includes('annual')) {
    return 'annual';
  }
  if (normalizedName.includes('mensal') || normalizedName.includes('monthly')) {
    return 'monthly';
  }

  return priceValue >= 100 ? 'annual' : 'monthly';
}

function getHotmart30DiasProductId(): string {
  return (process.env.HOTMART_PRODUCT_30DIAS_ID || '').trim();
}

function parseHotmartDateMs(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw > 1e12 ? Math.floor(raw) : Math.floor(raw * 1000);
  }
  const str = String(raw).trim();
  if (!str) return null;
  if (/^\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num) && num > 0) {
      return num > 1e12 ? Math.floor(num) : Math.floor(num * 1000);
    }
  }
  const parsed = Date.parse(str);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isHotmartTestOrSandboxPayload(params: {
  payload: Record<string, unknown>;
  data: Record<string, unknown>;
  purchase: Record<string, unknown>;
  transaction: string;
  email: string;
}): boolean {
  const { payload, data, purchase, transaction, email } = params;
  const isTruthyFlag = (val: unknown): boolean =>
    val === true || String(val || '').trim().toLowerCase() === 'true';

  if (
    isTruthyFlag(payload.is_test) ||
    isTruthyFlag(payload.sandbox) ||
    isTruthyFlag(payload.test) ||
    isTruthyFlag(data.is_test) ||
    isTruthyFlag(data.sandbox) ||
    isTruthyFlag(purchase.is_test) ||
    isTruthyFlag(purchase.sandbox)
  ) {
    return true;
  }

  const purchaseStatus = String(purchase.status || '').trim().toUpperCase();
  if (purchaseStatus === 'TEST' || purchaseStatus === 'SANDBOX') {
    return true;
  }

  const env = String(payload.environment || data.environment || '').trim().toLowerCase();
  if (env === 'sandbox' || env === 'test') {
    return true;
  }

  const hottokInBody = String(payload.hottok || '').trim().toLowerCase();
  if (hottokInBody === 'test' || hottokInBody === 'sandbox') {
    return true;
  }

  const upperTx = transaction.trim().toUpperCase();
  if (
    upperTx === 'HP16015479281022' ||
    upperTx.startsWith('TEST') ||
    upperTx.startsWith('SANDBOX') ||
    upperTx.startsWith('HP000')
  ) {
    return true;
  }

  if (email.endsWith('@example.com') || email.endsWith('@test.com')) {
    return true;
  }

  return false;
}

export async function processHotmartWebhookEvent(body: unknown): Promise<{
  processed: boolean;
  action: 'activated' | 'revoked' | 'ignored';
  record?: HotmartEntitlementRecord;
  capi: MetaCapiResult;
}> {
  const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const event = String(payload.event || '').trim().toUpperCase();
  const data = (payload.data && typeof payload.data === 'object' ? payload.data : {}) as Record<string, unknown>;
  const product = (data.product && typeof data.product === 'object' ? data.product : {}) as Record<string, unknown>;
  const buyer = (data.buyer && typeof data.buyer === 'object' ? data.buyer : {}) as Record<string, unknown>;
  const subscriber = (data.subscriber && typeof data.subscriber === 'object' ? data.subscriber : {}) as Record<string, unknown>;
  const subscriberPhone = (
    subscriber.phone && typeof subscriber.phone === 'object' ? subscriber.phone : {}
  ) as Record<string, unknown>;
  const purchase = (data.purchase && typeof data.purchase === 'object' ? data.purchase : {}) as Record<string, unknown>;
  const offer = (purchase.offer && typeof purchase.offer === 'object' ? purchase.offer : {}) as Record<string, unknown>;
  const price = (purchase.price && typeof purchase.price === 'object' ? purchase.price : {}) as Record<string, unknown>;
  const subscription = (data.subscription && typeof data.subscription === 'object' ? data.subscription : {}) as Record<string, unknown>;
  const subPlan = (subscription.plan && typeof subscription.plan === 'object' ? subscription.plan : {}) as Record<string, unknown>;

  const rawEmail = String(buyer.email || subscriber.email || payload.email || '').trim().toLowerCase().slice(0, 254);
  if (!rawEmail || !rawEmail.includes('@')) {
    return { processed: false, action: 'ignored', capi: 'skipped' };
  }

  const buyerName = String(buyer.name || subscriber.name || payload.name || '').trim().slice(0, 120);
  const buyerFirstName = String(buyer.first_name || '').trim().slice(0, 60);
  const buyerLastName = String(buyer.last_name || '').trim().slice(0, 80);
  const buyerPhone = String(
    buyer.checkout_phone ||
      buyer.phone ||
      (subscriberPhone.dddCell && subscriberPhone.cell
        ? `${subscriberPhone.dddCell}${subscriberPhone.cell}`
        : subscriberPhone.dddPhone && subscriberPhone.phone
          ? `${subscriberPhone.dddPhone}${subscriberPhone.phone}`
          : ''),
  )
    .trim()
    .slice(0, 32);
  const buyerPhoneCode = String(buyer.checkout_phone_code || buyer.phone_code || '').trim().slice(0, 8);
  const offerCode = String(offer.code || subPlan.offer_code || payload.off || '').trim().slice(0, 40);
  const planName = String(subPlan.name || offer.name || '').trim().slice(0, 80);
  const priceValue = Number(price.value || 0);
  const currencyValue = String(price.currency_value || 'BRL').trim().toUpperCase().slice(0, 10) || 'BRL';
  const transaction = String(purchase.transaction || subscription.subscriber_code || payload.transaction || '').trim().slice(0, 80);

  const product30DiasId = getHotmart30DiasProductId();
  const webhookProductId = String(product.id ?? payload.prod ?? '').trim();
  const is30DiasProduct = Boolean(
    product30DiasId && webhookProductId && webhookProductId === product30DiasId,
  );

  const activateEvents = new Set(['PURCHASE_APPROVED', 'PURCHASE_COMPLETE', 'SWITCH_PLAN']);
  const refundEvents = new Set(['PURCHASE_REFUNDED', 'PURCHASE_CHARGEBACK']);
  const cancelEvents = new Set([
    'SUBSCRIPTION_CANCELLATION',
    'PURCHASE_CANCELED',
    'PURCHASE_EXPIRED',
    'PURCHASE_DELAYED',
    'PURCHASE_PROTEST',
  ]);

  const existing = hotmartEntitlements.get(rawEmail);
  const existingIsActiveSubscription =
    existing?.status === 'active' && (existing.accessType ?? 'assinatura') === 'assinatura';

  let nextStatus: EntitlementStatus | null = null;
  let action: 'activated' | 'revoked' | 'ignored' = 'ignored';

  if (is30DiasProduct) {
    if (event === 'PURCHASE_APPROVED' || event === 'PURCHASE_COMPLETE') {
      nextStatus = 'active';
      action = 'activated';
    } else if (refundEvents.has(event)) {
      nextStatus = 'refunded';
      action = 'revoked';
    } else if (cancelEvents.has(event)) {
      nextStatus = 'canceled';
      action = 'revoked';
    }

    if (!nextStatus) {
      return { processed: true, action: 'ignored', capi: 'skipped' };
    }

    const purchaseMs =
      parseHotmartDateMs(purchase.approved_date ?? purchase.order_date ?? payload.creation_date) ??
      Date.now();
    const expiresAtIso =
      nextStatus === 'active' ? new Date(purchaseMs + THIRTY_DAYS_MS).toISOString() : null;

    const passRecord: HotmartEntitlementRecord = {
      email: rawEmail,
      buyerName: buyerName || existing?.buyerName || '',
      plan: 'basic',
      billingCycle: 'one_time',
      status: nextStatus,
      accessType: '30dias',
      expiresAt: expiresAtIso,
      offerCode: offerCode || existing?.offerCode || '',
      transaction: transaction || existing?.transaction || '',
      lastEvent: event,
      updatedAt: new Date().toISOString(),
    };

    // Active subscriptions always have priority over 30-day one-time passes
    if (!existingIsActiveSubscription) {
      hotmartEntitlements.set(rawEmail, passRecord);
      persistHotmartStore();
    }

    let capi: MetaCapiResult = 'skipped';
    if (event === 'PURCHASE_APPROVED' || event === 'PURCHASE_COMPLETE') {
      try {
        const isTestEvent = isHotmartTestOrSandboxPayload({
          payload,
          data,
          purchase,
          transaction: passRecord.transaction,
          email: rawEmail,
        });
        capi = await sendMetaPurchase({
          email: rawEmail,
          buyerName: passRecord.buyerName,
          firstName: buyerFirstName,
          lastName: buyerLastName,
          phone: buyerPhone,
          phoneCode: buyerPhoneCode,
          transaction: passRecord.transaction,
          approvedDate: purchase.approved_date ?? purchase.order_date ?? payload.creation_date,
          priceValue,
          currency: currencyValue,
          plan: 'basic',
          billingCycle: 'one_time',
          contentName: 'NUTRIX 30 Dias',
          offerCode: passRecord.offerCode,
          isTestEvent,
        });
      } catch (err) {
        console.error('[Hotmart Webhook] Unexpected error invoking Meta CAPI (30dias):', err);
        capi = 'error';
      }
    }

    return {
      processed: true,
      action,
      record: existingIsActiveSubscription ? existing : passRecord,
      capi,
    };
  }

  const hasOfferSignal = Boolean(offerCode || planName || priceValue > 0);
  const resolvedPlan = hasOfferSignal
    ? resolvePlanFromHotmartOffer(offerCode, planName, priceValue)
    : existing?.plan === 'premium'
      ? 'premium'
      : 'basic';
  const resolvedBillingCycle: 'monthly' | 'annual' = hasOfferSignal
    ? resolveBillingCycleFromHotmartOffer(offerCode, planName, priceValue)
    : existing?.billingCycle === 'annual'
      ? 'annual'
      : 'monthly';

  if (activateEvents.has(event)) {
    nextStatus = 'active';
    action = 'activated';
  } else if (refundEvents.has(event)) {
    nextStatus = 'refunded';
    action = 'revoked';
  } else if (cancelEvents.has(event)) {
    nextStatus = 'canceled';
    action = 'revoked';
  }

  if (!nextStatus) {
    return { processed: true, action: 'ignored', capi: 'skipped' };
  }

  // Subscriptions (monthly or annual) stay active without any artificial 30-day expiration
  // until Hotmart explicitly sends a cancellation, refund, or chargeback webhook event.
  const record: HotmartEntitlementRecord = {
    email: rawEmail,
    buyerName: buyerName || existing?.buyerName || '',
    plan: resolvedPlan,
    billingCycle: resolvedBillingCycle,
    status: nextStatus,
    accessType: 'assinatura',
    expiresAt: null,
    offerCode: offerCode || existing?.offerCode || '',
    transaction: transaction || existing?.transaction || '',
    lastEvent: event,
    updatedAt: new Date().toISOString(),
  };

  hotmartEntitlements.set(rawEmail, record);
  persistHotmartStore();

  let capi: MetaCapiResult = 'skipped';
  const isApprovedPurchase = event === 'PURCHASE_APPROVED' || event === 'PURCHASE_COMPLETE';
  if (isApprovedPurchase) {
    try {
      const isTestEvent = isHotmartTestOrSandboxPayload({
        payload,
        data,
        purchase,
        transaction: record.transaction,
        email: rawEmail,
      });
      capi = await sendMetaPurchase({
        email: rawEmail,
        buyerName: record.buyerName,
        firstName: buyerFirstName,
        lastName: buyerLastName,
        phone: buyerPhone,
        phoneCode: buyerPhoneCode,
        transaction: record.transaction,
        approvedDate: purchase.approved_date ?? purchase.order_date ?? payload.creation_date,
        priceValue,
        currency: currencyValue,
        plan: resolvedPlan === 'premium' ? 'premium' : 'basic',
        billingCycle: resolvedBillingCycle,
        offerCode: record.offerCode,
        isTestEvent,
      });
    } catch (err) {
      console.error('[Hotmart Webhook] Unexpected error invoking Meta CAPI:', err);
      capi = 'error';
    }
  }

  return { processed: true, action, record, capi };
}

async function getHotmartApiAccessToken(): Promise<string | null> {
  const clientId = process.env.HOTMART_CLIENT_ID;
  const clientSecret = process.env.HOTMART_CLIENT_SECRET;
  const basicToken = process.env.HOTMART_BASIC_TOKEN;
  if (!clientId || !clientSecret || !basicToken) return null;

  if (hotmartOAuthCache && Date.now() < hotmartOAuthCache.expiresAt - 60_000) {
    return hotmartOAuthCache.token;
  }

  try {
    const tokenUrl = new URL('https://api-sec-vlc.hotmart.com/security/oauth/token');
    tokenUrl.searchParams.set('grant_type', 'client_credentials');
    tokenUrl.searchParams.set('client_id', clientId);
    tokenUrl.searchParams.set('client_secret', clientSecret);

    const authHeader = basicToken.startsWith('Basic ') ? basicToken : `Basic ${basicToken}`;
    const res = await fetch(tokenUrl.toString(), {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;
    hotmartOAuthCache = {
      token: json.access_token,
      expiresAt: Date.now() + (Number(json.expires_in) || 3600) * 1000,
    };
    return json.access_token;
  } catch (err) {
    console.warn('Hotmart API token fetch failed:', err);
    return null;
  }
}

interface HotmartSalesHistoryItem {
  product?: { id?: number | string; name?: string };
  buyer?: { name?: string; email?: string };
  purchase?: {
    transaction?: string;
    status?: string;
    approved_date?: number | string;
    order_date?: number | string;
    offer?: { code?: string };
  };
}

async function lookupHotmart30DiasSaleViaApi(
  email: string,
  accessToken: string,
  product30DiasId: string,
): Promise<ServerEntitlementResponse | null> {
  try {
    const statuses = ['APPROVED', 'COMPLETE'] as const;
    const responses = await Promise.all(
      statuses.map(async (txStatus) => {
        const url = new URL('https://developers.hotmart.com/payments/api/v1/sales/history');
        url.searchParams.set('buyer_email', email);
        url.searchParams.set('product_id', product30DiasId);
        url.searchParams.set('transaction_status', txStatus);

        const res = await fetch(url.toString(), {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });
        if (!res.ok) return [] as HotmartSalesHistoryItem[];
        const json = (await res.json()) as { items?: HotmartSalesHistoryItem[] };
        return Array.isArray(json.items) ? json.items : [];
      }),
    );

    const allItems = responses.flat();
    let bestSale: {
      purchaseMs: number;
      transaction: string;
      buyerName: string;
      offerCode: string;
    } | null = null;

    for (const item of allItems) {
      const txStatus = String(item.purchase?.status || '').trim().toUpperCase();
      if (txStatus && txStatus !== 'APPROVED' && txStatus !== 'COMPLETE') {
        continue;
      }
      const itemProductId =
        item.product?.id !== undefined && item.product?.id !== null
          ? String(item.product.id).trim()
          : '';
      if (itemProductId && itemProductId !== product30DiasId) {
        continue;
      }

      const purchaseMs = parseHotmartDateMs(
        item.purchase?.approved_date ?? item.purchase?.order_date,
      );
      if (!purchaseMs) continue;

      if (!bestSale || purchaseMs > bestSale.purchaseMs) {
        bestSale = {
          purchaseMs,
          transaction: String(item.purchase?.transaction || '').slice(0, 80),
          buyerName: String(item.buyer?.name || '').slice(0, 120),
          offerCode: String(item.purchase?.offer?.code || '').slice(0, 40),
        };
      }
    }

    if (!bestSale) return null;

    const expiresAtMs = bestSale.purchaseMs + THIRTY_DAYS_MS;
    const expiresAtIso = new Date(expiresAtMs).toISOString();
    const nowIso = new Date().toISOString();

    if (expiresAtMs > Date.now()) {
      const record: HotmartEntitlementRecord = {
        email,
        buyerName: bestSale.buyerName,
        plan: 'basic',
        billingCycle: 'one_time',
        status: 'active',
        accessType: '30dias',
        expiresAt: expiresAtIso,
        offerCode: bestSale.offerCode,
        transaction: bestSale.transaction,
        lastEvent: 'HOTMART_SALES_API_30DIAS',
        updatedAt: nowIso,
      };
      hotmartEntitlements.set(email, record);
      persistHotmartStore();

      return {
        active: true,
        plan: 'basic',
        status: 'active',
        provider: 'hotmart',
        accessType: '30dias',
        expiresAt: expiresAtIso,
        transaction: bestSale.transaction,
        source: 'hotmart_api',
        updatedAt: nowIso,
      };
    }

    return {
      active: false,
      plan: null,
      status: 'expired',
      provider: 'hotmart',
      accessType: '30dias',
      expiresAt: expiresAtIso,
      transaction: bestSale.transaction,
      source: 'hotmart_api',
      updatedAt: nowIso,
    };
  } catch (err) {
    console.warn('Hotmart 30-day sales history lookup failed:', err);
    return null;
  }
}

export async function lookupHotmartEntitlementForEmail(
  email: string,
): Promise<ServerEntitlementResponse> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return {
      active: false,
      plan: null,
      status: 'none',
      provider: 'none',
      accessType: null,
      expiresAt: null,
      source: 'none',
    };
  }

  const cached = hotmartEntitlements.get(normalized);
  const cachedAccessType: AccessType = cached?.accessType === '30dias' ? '30dias' : 'assinatura';

  // 1. Active subscription in cache always has top priority
  if (cached && cachedAccessType === 'assinatura' && cached.status === 'active') {
    const normalizedPlan: PlanType = cached.plan === 'premium' ? 'premium' : 'basic';
    return {
      active: true,
      plan: normalizedPlan,
      status: 'active',
      provider: 'hotmart',
      accessType: 'assinatura',
      expiresAt: null,
      transaction: cached.transaction,
      source: 'webhook',
      updatedAt: cached.updatedAt,
    };
  }

  // 2. Optional live check via official Hotmart Developers API (Subscriptions first — subscription has priority!)
  const accessToken = await getHotmartApiAccessToken();
  if (accessToken) {
    try {
      const apiUrl = `https://developers.hotmart.com/payments/api/v1/subscriptions?subscriber_email=${encodeURIComponent(normalized)}&status=ACTIVE`;
      const res = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      if (res.ok) {
        const json = (await res.json()) as {
          items?: Array<{
            status?: string;
            subscriber?: { name?: string; email?: string; code?: string };
            plan?: { name?: string; offer_code?: string };
            price?: { value?: number };
          }>;
        };
        const activeSub = (json.items || []).find(
          (item) => String(item.status || '').toUpperCase() === 'ACTIVE',
        );
        if (activeSub) {
          const offerCode = String(activeSub.plan?.offer_code || '');
          const planName = String(activeSub.plan?.name || '');
          const priceValue = Number(activeSub.price?.value || 0);
          const resolvedPlan = resolvePlanFromHotmartOffer(offerCode, planName, priceValue);
          const resolvedBillingCycle = resolveBillingCycleFromHotmartOffer(
            offerCode,
            planName,
            priceValue,
          );
          const record: HotmartEntitlementRecord = {
            email: normalized,
            buyerName: String(activeSub.subscriber?.name || '').slice(0, 120),
            plan: resolvedPlan,
            billingCycle: resolvedBillingCycle,
            status: 'active',
            accessType: 'assinatura',
            expiresAt: null,
            offerCode: offerCode.slice(0, 40),
            transaction: String(activeSub.subscriber?.code || '').slice(0, 80),
            lastEvent: 'HOTMART_API_ACTIVE',
            updatedAt: new Date().toISOString(),
          };
          hotmartEntitlements.set(normalized, record);
          persistHotmartStore();
          return {
            active: true,
            plan: resolvedPlan,
            status: 'active',
            provider: 'hotmart',
            accessType: 'assinatura',
            expiresAt: null,
            transaction: record.transaction,
            source: 'hotmart_api',
            updatedAt: record.updatedAt,
          };
        }
      }
    } catch (err) {
      console.warn('Hotmart live subscription check failed:', err);
    }
  }

  // 3. Active 30-day one-time purchase cached from webhook
  if (cached && cachedAccessType === '30dias' && cached.status === 'active' && cached.expiresAt) {
    const expiresMs = Date.parse(cached.expiresAt);
    if (Number.isFinite(expiresMs) && expiresMs > Date.now()) {
      return {
        active: true,
        plan: 'basic',
        status: 'active',
        provider: 'hotmart',
        accessType: '30dias',
        expiresAt: cached.expiresAt,
        transaction: cached.transaction,
        source: 'webhook',
        updatedAt: cached.updatedAt,
      };
    }
  }

  // 4. Optional live check for NUTRIX 30 Dias one-time purchase via Hotmart Sales History API
  const product30DiasId = getHotmart30DiasProductId();
  if (product30DiasId && accessToken) {
    const sale30Dias = await lookupHotmart30DiasSaleViaApi(
      normalized,
      accessToken,
      product30DiasId,
    );
    if (sale30Dias) {
      return sale30Dias;
    }
  }

  // 5. Non-active or expired cached entitlement fallback
  if (cached) {
    if (cachedAccessType === '30dias') {
      const expiresMs = cached.expiresAt ? Date.parse(cached.expiresAt) : NaN;
      const isExpired =
        cached.status === 'active' && Number.isFinite(expiresMs) && expiresMs <= Date.now();
      return {
        active: false,
        plan: null,
        status: isExpired ? 'expired' : cached.status,
        provider: 'hotmart',
        accessType: '30dias',
        expiresAt: cached.expiresAt ?? null,
        transaction: cached.transaction,
        source: 'webhook',
        updatedAt: cached.updatedAt,
      };
    }

    return {
      active: false,
      plan: cached.plan,
      status: cached.status,
      provider: 'hotmart',
      accessType: 'assinatura',
      expiresAt: null,
      transaction: cached.transaction,
      source: 'webhook',
      updatedAt: cached.updatedAt,
    };
  }

  return {
    active: false,
    plan: null,
    status: 'none',
    provider: 'none',
    accessType: null,
    expiresAt: null,
    source: 'none',
  };
}

export function listRecentHotmartWebhookEntitlements(): HotmartEntitlementRecord[] {
  return [...hotmartEntitlements.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}
