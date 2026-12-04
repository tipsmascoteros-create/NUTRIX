import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  CalendarDays,
  ChefHat,
  Crown,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  Shield,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ChefAiModule } from './components/ChefAiModule.tsx';
import { DashboardHome, type WorkspaceTab } from './components/DashboardHome.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LegalModal, type LegalTab } from './components/LegalModal.tsx';
import { MealPlannerModule } from './components/MealPlannerModule.tsx';
import { NutritionEconomyModule } from './components/NutritionEconomyModule.tsx';
import { OnboardingModal } from './components/OnboardingModal.tsx';
import { PantryModule } from './components/PantryModule.tsx';
import { PaywallGate } from './components/PaywallGate.tsx';
import { ProfileAccountModule } from './components/ProfileAccountModule.tsx';
import {
  UpgradeModal,
  type LockedFeatureKey,
  type UpgradeModalRequest,
} from './components/UpgradeModal.tsx';
import { apiFetch } from './lib/apiClient.ts';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  logoutUser,
  OperationType,
  resendVerificationEmail,
} from './lib/firebase.ts';
import { getCurrentIsoWeekKey } from './lib/formatters.ts';
import {
  ensureUserProfile,
  fetchMyFirestoreEntitlement,
  getAppConfig,
  logAnalyticsEvent,
  updateUserProfileFields,
} from './lib/nutrixService.ts';
import {
  DEFAULT_APP_CONFIG,
  normalizeEffectivePlan,
  type AppConfig,
  type EconomyEntry,
  type NutritionLog,
  type PantryItem,
  type PlanType,
  type SavedRecipe,
  type ServerEntitlementResponse,
  type ShoppingItem,
  type SubscriptionEntitlement,
  type SubscriptionProvider,
  type UserProfile,
  type WeeklyMealPlan,
} from './types/nutrix.ts';

const COMPRA_OK_SESSION_KEY = 'nutrix_compra_ok_pending';
// Only show the one-time paid welcome modal to activations occurring on or after this rollout
const PAID_WELCOME_ROLLOUT_MS = Date.parse('2026-12-01T13:55:00.000Z');

function toEpochMs(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function hasPendingCompraOk(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('compra') === 'ok') return true;
    return window.sessionStorage.getItem(COMPRA_OK_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export interface AuthenticatedAppProps {
  initialOpenAuthModal?: boolean;
  initialAuthMode?: 'login' | 'register';
  initialFromCompraOk?: boolean;
}

function NutrixWorkspace({
  initialOpenAuthModal = false,
  initialAuthMode = 'login',
  initialFromCompraOk = false,
}: AuthenticatedAppProps) {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);

  const [entitlementChecked, setEntitlementChecked] = useState(false);
  const [entitlementRechecking, setEntitlementRechecking] = useState(false);
  const [entitlementStatusMsg, setEntitlementStatusMsg] = useState('');
  const [firestoreEntitlement, setFirestoreEntitlement] =
    useState<SubscriptionEntitlement | null>(null);
  const [serverEntitlement, setServerEntitlement] =
    useState<ServerEntitlementResponse | null>(null);

  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [recipes, setRecipes] = useState<SavedRecipe[]>([]);
  const [mealPlan, setMealPlan] = useState<WeeklyMealPlan | null>(null);
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([]);
  const [economyEntries, setEconomyEntries] = useState<EconomyEntry[]>([]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [prioritizeExpiringInChef, setPrioritizeExpiringInChef] = useState(false);
  const [initialChefRecipeId, setInitialChefRecipeId] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(
    initialOpenAuthModal || initialFromCompraOk,
  );
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>(
    initialFromCompraOk ? 'register' : initialAuthMode,
  );
  const [fromHotmartPurchase, setFromHotmartPurchase] = useState<boolean>(
    () => initialFromCompraOk || hasPendingCompraOk(),
  );
  const [waitingHotmartConfirmation, setWaitingHotmartConfirmation] = useState<boolean>(
    () => initialFromCompraOk || hasPendingCompraOk(),
  );
  const [paidWelcomeDismissed, setPaidWelcomeDismissed] = useState(false);
  const [upgradeRequest, setUpgradeRequest] = useState<UpgradeModalRequest | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState('');
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);

  const isAdmin = Boolean(
    emailVerified &&
      fbUser &&
      (fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL || profile?.role === 'admin'),
  );

  // Detect Hotmart post-purchase redirect (?compra=ok, ?acesso=hotmart, ?hotmart=1, or ?checkout=sucesso)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const isCompraOk = initialFromCompraOk || params.get('compra') === 'ok';
    const isLegacyHotmart =
      params.get('acesso') === 'hotmart' ||
      params.get('hotmart') === '1' ||
      params.get('checkout') === 'sucesso';

    if (isCompraOk) {
      try {
        window.sessionStorage.setItem(COMPRA_OK_SESSION_KEY, '1');
      } catch {
        // ignore storage errors
      }
      setFromHotmartPurchase(true);
      setWaitingHotmartConfirmation(true);
      setAuthModalMode('register');
      setAuthModalOpen(true);
      if (params.get('compra') === 'ok') {
        window.history.replaceState({}, '', '/');
      }
      return;
    }

    if (isLegacyHotmart) {
      setFromHotmartPurchase(true);
      setAuthModalMode('login');
      setAuthModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [initialFromCompraOk]);

  const verifyEntitlements = useCallback(async (email: string, showFeedback = false) => {
    if (showFeedback) {
      setEntitlementRechecking(true);
      setEntitlementStatusMsg('');
    }
    try {
      const [fsEnt, srvEnt] = await Promise.all([
        fetchMyFirestoreEntitlement(email),
        apiFetch<ServerEntitlementResponse>('/api/payments/entitlement').catch(
          (): ServerEntitlementResponse => ({
            active: false,
            plan: null,
            status: 'none',
            provider: 'none',
            accessType: null,
            expiresAt: null,
            source: 'none',
          }),
        ),
      ]);
      setFirestoreEntitlement(fsEnt);
      setServerEntitlement(srvEnt);

      if (showFeedback) {
        const unlocked = fsEnt?.status === 'active' || srvEnt?.active === true;
        if (unlocked) {
          const unlockedPlan = normalizeEffectivePlan(
            srvEnt?.plan || fsEnt?.plan || 'basic',
            true,
          );
          setEntitlementStatusMsg(
            `Assinatura confirmada! Seu acesso ao NUTRIX ${unlockedPlan === 'premium' ? 'Premium' : 'Básico'} já está liberado.`,
          );
        } else {
          setEntitlementStatusMsg(
            'Ainda não localizamos uma assinatura ativa da Hotmart para este e-mail. Se acabou de pagar via Pix ou cartão, aguarde alguns segundos e tente novamente, ou confira se o e-mail é o mesmo usado na compra.',
          );
        }
      }
    } finally {
      setEntitlementChecked(true);
      if (showFeedback) setEntitlementRechecking(false);
    }
  }, []);

  // 1. Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user) {
        try {
          window.localStorage.removeItem('nutrix_has_session');
        } catch {
          // ignore storage errors
        }
        setEmailVerified(false);
        setProfile(null);
        setFirestoreEntitlement(null);
        setServerEntitlement(null);
        setEntitlementChecked(false);
        setEntitlementStatusMsg('');
        setVerificationFeedback('');
        setPantry([]);
        setRecipes([]);
        setMealPlan(null);
        setShoppingList([]);
        setNutritionLogs([]);
        setEconomyEntries([]);
        setAuthReady(true);
        return;
      }

      try {
        window.localStorage.setItem('nutrix_has_session', '1');
      } catch {
        // ignore storage errors
      }

      setEmailVerified(Boolean(user.emailVerified));
      setEntitlementChecked(false);
      try {
        const [ensured, appCfg] = await Promise.all([
          ensureUserProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || '',
          }),
          getAppConfig(),
        ]);
        setProfile(ensured);
        setConfig(appCfg);
        if (user.emailVerified) {
          await verifyEntitlements(user.email || '');
        } else {
          setEntitlementChecked(true);
        }
      } catch (err) {
        console.error('Failed to bootstrap profile:', err);
        setEntitlementChecked(true);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [verifyEntitlements]);

  // Resolve effective plan from trusted sources (Admin, Firestore Admin-managed profile/entitlement, or Server-verified Hotmart).
  // Users without an active paid subscription remain on 'free' and are gated by PaywallGate until they activate a plan.
  const accessState = useMemo(() => {
    if (!profile) {
      return {
        hasPaidSubscription: false,
        effectivePlan: 'free' as PlanType,
        effectiveProvider: 'none' as SubscriptionProvider,
      };
    }

    if (isAdmin) {
      return {
        hasPaidSubscription: true,
        effectivePlan: 'premium' as PlanType,
        effectiveProvider: 'hotmart' as SubscriptionProvider,
      };
    }

    if (profile.subscriptionStatus === 'active') {
      return {
        hasPaidSubscription: true,
        effectivePlan: normalizeEffectivePlan(profile.plan, true),
        effectiveProvider:
          profile.subscriptionProvider === 'none' ? 'hotmart' : profile.subscriptionProvider,
      };
    }

    if (firestoreEntitlement?.status === 'active') {
      return {
        hasPaidSubscription: true,
        effectivePlan: normalizeEffectivePlan(firestoreEntitlement.plan, true),
        effectiveProvider: 'hotmart' as SubscriptionProvider,
      };
    }

    if (serverEntitlement?.active && serverEntitlement.plan) {
      return {
        hasPaidSubscription: true,
        effectivePlan: normalizeEffectivePlan(serverEntitlement.plan, true),
        effectiveProvider: 'hotmart' as SubscriptionProvider,
      };
    }

    return {
      hasPaidSubscription: false,
      effectivePlan: 'free' as PlanType,
      effectiveProvider: 'none' as SubscriptionProvider,
    };
  }, [profile, isAdmin, firestoreEntitlement, serverEntitlement]);

  const effectiveProfile = useMemo<UserProfile | null>(() => {
    if (!profile) return null;
    if (!accessState.hasPaidSubscription) {
      return {
        ...profile,
        plan: 'free',
        subscriptionStatus: 'none',
        subscriptionProvider: 'none',
        freeRecipesUsed: typeof profile.freeRecipesUsed === 'number' ? profile.freeRecipesUsed : 0,
      };
    }
    return {
      ...profile,
      plan: accessState.effectivePlan,
      subscriptionStatus: 'active',
      subscriptionProvider: accessState.effectiveProvider,
    };
  }, [profile, accessState]);

  // Clear pending ?compra=ok waiting state once the paid plan is active
  useEffect(() => {
    if (accessState.hasPaidSubscription) {
      setWaitingHotmartConfirmation(false);
      try {
        window.sessionStorage.removeItem(COMPRA_OK_SESSION_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }, [accessState.hasPaidSubscription]);

  // Show the one-time Paid Welcome Modal only to newly activated Basic/Premium accounts
  const shouldShowPaidWelcome = useMemo(() => {
    if (paidWelcomeDismissed || isAdmin || !profile || !effectiveProfile) return false;
    if (effectiveProfile.plan !== 'basic' && effectiveProfile.plan !== 'premium') return false;
    if (!effectiveProfile.onboardingCompleted) return false;
    if (profile.paidWelcomeShown === true) return false;

    if (
      profile.subscriptionStatus === 'active' &&
      toEpochMs(profile.updatedAt) > 0 &&
      toEpochMs(profile.updatedAt) < PAID_WELCOME_ROLLOUT_MS
    ) {
      return false;
    }

    const activationMs = Math.max(
      serverEntitlement?.active ? toEpochMs(serverEntitlement.updatedAt) : 0,
      firestoreEntitlement?.status === 'active'
        ? toEpochMs(firestoreEntitlement.updatedAt || firestoreEntitlement.createdAt)
        : 0,
      profile.subscriptionStatus === 'active' ? toEpochMs(profile.updatedAt) : 0,
    );

    return activationMs >= PAID_WELCOME_ROLLOUT_MS;
  }, [
    paidWelcomeDismissed,
    isAdmin,
    profile,
    effectiveProfile,
    serverEntitlement,
    firestoreEntitlement,
  ]);

  const dismissPaidWelcome = useCallback(
    (nextTab?: WorkspaceTab) => {
      setPaidWelcomeDismissed(true);
      if (nextTab) {
        setActiveTab(nextTab);
        if (nextTab !== 'chef') setPrioritizeExpiringInChef(false);
      }
      if (effectiveProfile && profile?.paidWelcomeShown !== true) {
        void updateUserProfileFields(effectiveProfile.uid, { paidWelcomeShown: true });
      }
    },
    [effectiveProfile, profile?.paidWelcomeShown],
  );

  // 2. Real-time Firestore listeners (attached for all authenticated users, including newly registered email accounts)
  useEffect(() => {
    if (!authReady || !fbUser || !profile) return;
    const uid = fbUser.uid;

    // Always listen to own user doc so Admin/server updates (plan, freeRecipesUsed) reflect in real time
    const userUnsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as UserProfile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const weekId = getCurrentIsoWeekKey().replace(/[^a-zA-Z0-9_-]/g, '_');

    const getMillis = (val: unknown): number => {
      if (
        val &&
        typeof val === 'object' &&
        'toMillis' in val &&
        typeof (val as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (val as { toMillis: () => number }).toMillis();
      }
      if (typeof val === 'string') {
        const t = Date.parse(val);
        return Number.isNaN(t) ? 0 : t;
      }
      return 0;
    };
    const sortDesc = <T extends { createdAt?: unknown }>(arr: T[]): T[] =>
      [...arr].sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

    const unsubs = [
      userUnsub,
      onSnapshot(
        query(collection(db, 'users', uid, 'pantry'), where('userId', '==', uid)),
        (snap) => {
          setPantry(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PantryItem, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/pantry`),
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'recipes'), where('userId', '==', uid)),
        (snap) => {
          setRecipes(
            sortDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedRecipe, 'id'>) })),
            ),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/recipes`),
      ),
      onSnapshot(
        doc(db, 'users', uid, 'mealPlans', weekId),
        (snap) => {
          setMealPlan(
            snap.exists()
              ? ({ id: snap.id, ...(snap.data() as Omit<WeeklyMealPlan, 'id'>) })
              : null,
          );
        },
        (err) =>
          handleFirestoreError(err, OperationType.GET, `users/${uid}/mealPlans/${weekId}`),
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'shoppingList'), where('userId', '==', uid)),
        (snap) => {
          setShoppingList(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShoppingItem, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/shoppingList`),
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'nutritionLogs'), where('userId', '==', uid)),
        (snap) => {
          setNutritionLogs(
            sortDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NutritionLog, 'id'>) })),
            ),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/nutritionLogs`),
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'purchases'), where('userId', '==', uid)),
        (snap) => {
          setEconomyEntries(
            sortDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EconomyEntry, 'id'>) })),
            ),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/purchases`),
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, fbUser, profile?.uid]);

  const openUpgrade = useCallback(
    (reason: string, initialPlan: 'basic' | 'premium' = 'premium') => {
      setUpgradeRequest({ mode: 'plans', reason, initialPlan });
      if (effectiveProfile) {
        void logAnalyticsEvent({
          userId: effectiveProfile.uid,
          eventName: 'premium_clicked',
          plan: effectiveProfile.plan,
          metadata: reason.slice(0, 200),
          analyticsConsent: effectiveProfile.analyticsConsent,
        });
      }
    },
    [effectiveProfile],
  );

  const openFeatureLock = useCallback(
    (featureKey: LockedFeatureKey) => {
      setUpgradeRequest({ mode: 'feature_lock', featureKey });
      if (effectiveProfile) {
        void logAnalyticsEvent({
          userId: effectiveProfile.uid,
          eventName: 'premium_clicked',
          plan: effectiveProfile.plan,
          metadata: `feature_lock:${featureKey}`,
          analyticsConsent: effectiveProfile.analyticsConsent,
        });
      }
    },
    [effectiveProfile],
  );

  const handleConfirmEmailCheck = useCallback(async () => {
    if (!fbUser) return;
    setCheckingVerification(true);
    setVerificationFeedback('');
    try {
      await fbUser.reload();
      if (auth.currentUser?.emailVerified) {
        await auth.currentUser.getIdToken(true);
        setEmailVerified(true);
        setVerificationFeedback('E-mail confirmado com sucesso!');
        await verifyEntitlements(auth.currentUser.email || '');
      } else {
        setVerificationFeedback(
          'Seu e-mail ainda não foi confirmado. Clique no link enviado para sua caixa de entrada (ou spam) e tente novamente.',
        );
      }
    } catch {
      setVerificationFeedback(
        'Não foi possível verificar agora. Recarregue a página ou tente novamente em alguns segundos.',
      );
    } finally {
      setCheckingVerification(false);
    }
  }, [fbUser, verifyEntitlements]);

  const handleResendEmail = useCallback(async () => {
    if (!fbUser) return;
    setResendingVerification(true);
    setVerificationFeedback('');
    try {
      await resendVerificationEmail();
      setVerificationFeedback(
        `Novo link de verificação enviado para ${fbUser.email}. Confira também a caixa de spam.`,
      );
    } catch {
      setVerificationFeedback(
        'Aguarde alguns instantes antes de solicitar outro e-mail de verificação.',
      );
    } finally {
      setResendingVerification(false);
    }
  }, [fbUser]);

  const handleRefreshPaidPlan = useCallback(async () => {
    if (!fbUser) return;
    setEntitlementRechecking(true);
    setEntitlementStatusMsg('');
    try {
      // Re-read user profile directly from Firestore first
      const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
      let latestProfileActive = false;
      if (userSnap.exists()) {
        const latestProfile = userSnap.data() as UserProfile;
        setProfile(latestProfile);
        if (latestProfile.subscriptionStatus === 'active') {
          latestProfileActive = true;
          const unlockedPlan = normalizeEffectivePlan(latestProfile.plan, true);
          setEntitlementStatusMsg(
            `Assinatura confirmada! Seu acesso ao NUTRIX ${unlockedPlan === 'premium' ? 'Premium' : 'Básico'} já está liberado.`,
          );
        }
      }

      let verified = emailVerified;
      if (!verified) {
        await fbUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
          setEmailVerified(true);
          verified = true;
        }
      }

      if (latestProfileActive) {
        return;
      }

      if (!verified) {
        setEntitlementStatusMsg(
          'Confirme primeiro o link enviado para o seu e-mail para podermos sincronizar seu plano da Hotmart.',
        );
        return;
      }
      await verifyEntitlements(auth.currentUser?.email || fbUser.email || '', true);
    } catch {
      setEntitlementStatusMsg(
        'Não foi possível consultar seu plano agora. Tente novamente em alguns segundos.',
      );
    } finally {
      setEntitlementRechecking(false);
    }
  }, [fbUser, emailVerified, verifyEntitlements]);

  // Loading boot state
  if (!authReady || (fbUser && emailVerified && profile && !entitlementChecked)) {
    return (
      <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-bold text-[#173D32]">NUTRIX</p>
          <p className="text-xs text-[#52635B]">Carregando sua conta...</p>
        </div>
      </div>
    );
  }

  // Public Landing Page when signed out
  if (!fbUser || !effectiveProfile) {
    return (
      <>
        <LandingPage
          onStartBasic={() => {
            setAuthModalMode('register');
            setAuthModalOpen(true);
          }}
          onStartPremium={() => {
            setAuthModalMode('register');
            setAuthModalOpen(true);
          }}
          onOpenLogin={() => {
            setAuthModalMode('login');
            setAuthModalOpen(true);
          }}
          onOpenLegal={(tab) => setLegalTab(tab)}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          fromHotmartPurchase={fromHotmartPurchase}
          onClose={() => setAuthModalOpen(false)}
          onOpenLegal={(tab) => setLegalTab(tab)}
        />
        <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} onChangeTab={setLegalTab} />
      </>
    );
  }

  const isExpired30Dias =
    serverEntitlement?.accessType === '30dias' &&
    !serverEntitlement.active &&
    serverEntitlement.status === 'expired';

  // Paid-only gate: signed-in users without an active paid subscription cannot access the workspace
  if (effectiveProfile.plan === 'free') {
    return (
      <>
        <PaywallGate
          profile={effectiveProfile}
          userEmail={fbUser.email || effectiveProfile.email}
          emailVerified={emailVerified}
          expired30Dias={isExpired30Dias}
          waitingHotmartConfirmation={waitingHotmartConfirmation}
          rechecking={entitlementRechecking}
          statusMessage={entitlementStatusMsg}
          resendingVerification={resendingVerification}
          checkingVerification={checkingVerification}
          verificationFeedback={verificationFeedback}
          onRefreshPlan={() => void handleRefreshPaidPlan()}
          onResendVerification={() => void handleResendEmail()}
          onConfirmVerification={() => void handleConfirmEmailCheck()}
          onLogout={() => void logoutUser()}
          onOpenLegal={(tab) => setLegalTab(tab)}
        />
        <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} onChangeTab={setLegalTab} />
      </>
    );
  }

  const isActive30DiasPass =
    !isAdmin &&
    profile?.subscriptionStatus !== 'active' &&
    firestoreEntitlement?.status !== 'active' &&
    serverEntitlement?.active === true &&
    serverEntitlement?.accessType === '30dias' &&
    Boolean(serverEntitlement.expiresAt);

  const daysRemaining30Dias = (() => {
    if (!isActive30DiasPass || !serverEntitlement?.expiresAt) return null;
    const expiresMs = Date.parse(serverEntitlement.expiresAt);
    if (!Number.isFinite(expiresMs)) return null;
    const diffMs = expiresMs - Date.now();
    if (diffMs <= 0) return null;
    return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  })();

  const show30DiasRenewalBanner = daysRemaining30Dias !== null && daysRemaining30Dias <= 5;

  const isBasicPlan = effectiveProfile.plan === 'basic';

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Painel Inicial', shortLabel: 'Início', icon: LayoutDashboard },
    { id: 'pantry', label: 'Minha Despensa', shortLabel: 'Despensa', icon: Package },
    { id: 'chef', label: 'Chef', shortLabel: 'Chef', icon: ChefHat },
    {
      id: 'planner',
      label: 'Planejador & Compras',
      shortLabel: 'Semana',
      icon: CalendarDays,
    },
    {
      id: 'nutrition_economy',
      label: 'Nutrição & Economia',
      shortLabel: 'Economia',
      icon: BarChart3,
    },
    { id: 'account', label: 'Conta & LGPD', shortLabel: 'Conta', icon: UserIcon },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Administração', shortLabel: 'Admin', icon: Shield });
  }

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (tab !== 'chef') setPrioritizeExpiringInChef(false);
  };

  const safeActiveTab: WorkspaceTab = activeTab;

  const planBadgeLabel =
    effectiveProfile.plan === 'premium' ? 'Plano Premium' : 'Plano Básico';

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#173D32] text-white flex-col justify-between p-5 sticky top-0 h-screen">
        <div>
          <div className="px-2 pb-6 border-b border-white/15">
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              NUTRIX
            </span>
            <p className="text-[11px] text-[#C3F28B] mt-0.5">Sua alimentação, mais inteligente.</p>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = safeActiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#C3F28B] text-[#173D32] font-semibold'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/15">
          {isBasicPlan && (
            <button
              type="button"
              onClick={() =>
                openUpgrade(
                  'Evolua para o NUTRIX Premium (R$ 37,00/mês) e desbloqueie foto da geladeira, despensa ilimitada, planejador semanal e análise econômica.',
                )
              }
              className="w-full p-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C3F28B]">
                <Crown className="w-4 h-4" />
                <span>NUTRIX Premium</span>
              </div>
              <p className="text-[11px] text-white/80 mt-1">
                Desbloquear todos os recursos por R$ {config.premiumPriceBrl},00/mês
              </p>
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{effectiveProfile.displayName}</p>
              <p className="text-[11px] text-white/70 truncate">{planBadgeLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => logoutUser()}
              aria-label="Sair"
              className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-13 bg-[#173D32] text-white px-4 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight">NUTRIX</span>
          <div className="flex items-center gap-3">
            {isBasicPlan && (
              <button
                type="button"
                onClick={() =>
                  openUpgrade('Desbloqueie o NUTRIX Premium por R$ 37,00/mês.')
                }
                className="px-3 py-1 rounded-lg bg-[#C3F28B] text-[#173D32] text-xs font-bold whitespace-nowrap"
              >
                Premium
              </button>
            )}
            <button
              type="button"
              onClick={() => logoutUser()}
              aria-label="Sair"
              className="p-1.5 text-white/80"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 pb-24 lg:pb-10">
          {show30DiasRenewalBanner && daysRemaining30Dias !== null && (
            <div className="mb-4 rounded-xl bg-[#E7EFEA] border border-[#0F3D2E]/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium text-[#111B17] leading-snug">
                Seu acesso termina em{' '}
                <strong className="font-bold text-[#0F3D2E] tabular-nums">
                  {daysRemaining30Dias} {daysRemaining30Dias === 1 ? 'dia' : 'dias'}
                </strong>
                . Continue com o NUTRIX a partir de R$&nbsp;15,83/mês.
              </p>
              <button
                type="button"
                onClick={() =>
                  openUpgrade(
                    'Continue organizando suas refeições e economizando no mercado sem perder sua despensa e suas receitas.',
                  )
                }
                className="px-4 py-2 rounded-lg bg-[#0F3D2E] text-[#B8E63C] text-xs font-bold hover:bg-[#0B2E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Ver planos
              </button>
            </div>
          )}

          {!emailVerified && safeActiveTab !== 'chef' && (
            <div className="mb-5 rounded-2xl bg-[#E7EFEA] border border-[#173D32]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111B17] leading-snug">
                    Enviamos um link para seu e-mail. Confirme para liberar o Chef NUTRIX
                  </p>
                  {fbUser.email && (
                    <p className="text-xs text-[#455750]">
                      Verifique a caixa de entrada ou spam de <strong>{fbUser.email}</strong>. Você
                      já pode montar sua despensa normalmente enquanto isso.
                    </p>
                  )}
                  {verificationFeedback && (
                    <p className="text-xs font-medium text-[#173D32]">{verificationFeedback}</p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={resendingVerification}
                  onClick={() => void handleResendEmail()}
                  className="px-3.5 py-2 rounded-xl border border-[#173D32] bg-white text-[#173D32] text-xs font-semibold hover:bg-[#F5F7F5] disabled:opacity-60 whitespace-nowrap"
                >
                  {resendingVerification ? 'Reenviando...' : 'Reenviar e-mail'}
                </button>
                <button
                  type="button"
                  disabled={checkingVerification}
                  onClick={() => void handleConfirmEmailCheck()}
                  className="px-3.5 py-2 rounded-xl bg-[#173D32] text-white text-xs font-semibold hover:bg-[#0F2B23] disabled:opacity-60 whitespace-nowrap"
                >
                  {checkingVerification ? 'Verificando...' : 'Já confirmei'}
                </button>
              </div>
            </div>
          )}

          {safeActiveTab === 'dashboard' && (
            <DashboardHome
              profile={effectiveProfile}
              config={config}
              pantry={pantry}
              recipes={recipes}
              mealPlan={mealPlan}
              shoppingList={shoppingList}
              nutritionLogs={nutritionLogs}
              economyEntries={economyEntries}
              onNavigate={handleSelectTab}
              onOpenUpgrade={openUpgrade}
              onOpenFeatureLock={openFeatureLock}
              onQuickCookExpiring={() => {
                setPrioritizeExpiringInChef(true);
                setActiveTab('chef');
              }}
            />
          )}

          {safeActiveTab === 'pantry' && (
            <PantryModule
              profile={effectiveProfile}
              config={config}
              pantry={pantry}
              onOpenUpgrade={openUpgrade}
              onOpenFeatureLock={openFeatureLock}
            />
          )}

          {safeActiveTab === 'chef' && (
            <ChefAiModule
              profile={effectiveProfile}
              config={config}
              pantry={pantry}
              recipes={recipes}
              emailVerified={emailVerified}
              userEmail={fbUser.email || ''}
              resendingVerification={resendingVerification}
              checkingVerification={checkingVerification}
              verificationFeedback={verificationFeedback}
              onResendVerification={() => void handleResendEmail()}
              onConfirmVerification={() => void handleConfirmEmailCheck()}
              initialPrioritizeExpiring={prioritizeExpiringInChef}
              initialRecipeId={initialChefRecipeId}
              onOpenUpgrade={openUpgrade}
            />
          )}

          {safeActiveTab === 'planner' && (
            <MealPlannerModule
              profile={effectiveProfile}
              config={config}
              pantry={pantry}
              recipes={recipes}
              mealPlan={mealPlan}
              shoppingList={shoppingList}
              onOpenUpgrade={openUpgrade}
            />
          )}

          {safeActiveTab === 'nutrition_economy' && (
            <NutritionEconomyModule
              profile={effectiveProfile}
              pantry={pantry}
              recipes={recipes}
              nutritionLogs={nutritionLogs}
              economyEntries={economyEntries}
              onOpenUpgrade={openUpgrade}
              onCookExpiring={() => {
                setPrioritizeExpiringInChef(true);
                setActiveTab('chef');
              }}
            />
          )}

          {safeActiveTab === 'account' && (
            <ProfileAccountModule
              profile={effectiveProfile}
              recheckingEntitlement={entitlementRechecking}
              entitlementStatusMsg={entitlementStatusMsg}
              onRecheckEntitlement={() => void verifyEntitlements(fbUser.email || '', true)}
              onOpenUpgrade={openUpgrade}
              onOpenLegal={(tab) => setLegalTab(tab)}
            />
          )}

          {safeActiveTab === 'admin' && isAdmin && (
            <AdminPanel config={config} onConfigUpdated={setConfig} />
          )}
        </main>

        {/* Compact Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCE4DF] h-14 px-2 flex items-center justify-around">
          {navItems.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const active = safeActiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                  active ? 'text-[#173D32] font-bold' : 'text-[#6B7D75]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      {!effectiveProfile.onboardingCompleted && (
        <OnboardingModal
          profile={effectiveProfile}
          emailVerified={emailVerified}
          onComplete={(result) => {
            if (result?.openChefWithRecipeId) {
              setInitialChefRecipeId(result.openChefWithRecipeId);
              setActiveTab('chef');
            } else if (result?.openChef) {
              setActiveTab('chef');
            }
          }}
        />
      )}

      {/* One-time Paid Plan Welcome Modal */}
      {shouldShowPaidWelcome && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paid-welcome-modal-title"
          onClick={() => dismissPaidWelcome()}
          className="fixed inset-0 z-50 bg-[#0D1E18]/65 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl bg-white border border-[#DCE4DF] shadow-2xl p-6 sm:p-7 text-center"
          >
            <button
              type="button"
              onClick={() => dismissPaidWelcome()}
              aria-label="Fechar"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-[#52635B] hover:text-[#111B17] hover:bg-[#F5F7F5] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>

            <h2
              id="paid-welcome-modal-title"
              className="mt-4 font-display text-2xl font-bold text-[#111B17] leading-tight"
            >
              Seu plano {effectiveProfile.plan === 'premium' ? 'Premium' : 'Básico'} está ativo! 🎉
            </h2>

            <p className="mt-3 text-sm sm:text-[15px] text-[#455750] leading-relaxed">
              Obrigado por assinar o NUTRIX. Comece assim: cadastre alguns ingredientes e peça sua
              primeira receita ao Chef.
            </p>

            {effectiveProfile.plan === 'premium' && (
              <p className="mt-3 rounded-xl bg-[#E7EFEA] border border-[#C5D5CC] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#173D32] leading-snug">
                Você também pode tirar uma foto da geladeira e montar sua semana inteira no
                Planejador.
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => dismissPaidWelcome('pantry')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#173D32] text-white font-bold text-sm sm:text-base hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <Package className="w-4 h-4 text-[#C3F28B] shrink-0" />
                <span>Adicionar ingredientes</span>
              </button>

              <button
                type="button"
                onClick={() => dismissPaidWelcome('chef')}
                className="w-full py-3 px-5 rounded-xl border border-[#173D32] bg-white text-[#173D32] font-semibold text-sm hover:bg-[#F5F7F5] transition-colors inline-flex items-center justify-center gap-2"
              >
                <ChefHat className="w-4 h-4 shrink-0" />
                <span>Abrir o Chef</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <UpgradeModal
        request={upgradeRequest}
        profile={effectiveProfile}
        basicPriceBrl={19}
        priceBrl={config.premiumPriceBrl}
        onClose={() => setUpgradeRequest(null)}
      />

      <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} onChangeTab={setLegalTab} />
    </div>
  );
}

export default function AuthenticatedApp(props: AuthenticatedAppProps) {
  return (
    <ErrorBoundary>
      <NutrixWorkspace {...props} />
    </ErrorBoundary>
  );
}
