import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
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
  Lock,
  LogOut,
  Mail,
  Package,
  Shield,
  User as UserIcon,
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
} from './lib/nutrixService.ts';
import {
  DEFAULT_APP_CONFIG,
  FREE_PLAN_MAX_RECIPES,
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

export interface AuthenticatedAppProps {
  initialOpenAuthModal?: boolean;
  initialAuthMode?: 'login' | 'register';
}

function NutrixWorkspace({
  initialOpenAuthModal = false,
  initialAuthMode = 'login',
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

  const [authModalOpen, setAuthModalOpen] = useState(initialOpenAuthModal);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>(initialAuthMode);
  const [fromHotmartPurchase, setFromHotmartPurchase] = useState(false);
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

  // Detect Hotmart post-purchase redirect (?acesso=hotmart or ?hotmart=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('acesso') === 'hotmart' ||
      params.get('hotmart') === '1' ||
      params.get('checkout') === 'sucesso'
    ) {
      setFromHotmartPurchase(true);
      setAuthModalMode('login');
      setAuthModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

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
  // Users without an active paid subscription automatically start on Plano Grátis ('free') with 3 free recipes.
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

  const openFreeLimitModal = useCallback(() => {
    setUpgradeRequest({ mode: 'free_limit' });
    if (effectiveProfile) {
      void logAnalyticsEvent({
        userId: effectiveProfile.uid,
        eventName: 'free_limit_reached',
        plan: effectiveProfile.plan,
        metadata: 'free_3_recipes_exhausted',
        analyticsConsent: effectiveProfile.analyticsConsent,
      });
    }
  }, [effectiveProfile]);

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
        setVerificationFeedback('E-mail confirmado! Suas 3 receitas grátis já estão liberadas.');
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

  const isFreePlan = effectiveProfile.plan === 'free';
  const isBasicPlan = effectiveProfile.plan === 'basic';
  const freeRecipesRemaining = Math.max(
    0,
    FREE_PLAN_MAX_RECIPES - (effectiveProfile.freeRecipesUsed ?? 0),
  );

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
    lockedFeature?: LockedFeatureKey;
  }> = [
    { id: 'dashboard', label: 'Painel Inicial', shortLabel: 'Início', icon: LayoutDashboard },
    { id: 'pantry', label: 'Minha Despensa', shortLabel: 'Despensa', icon: Package },
    { id: 'chef', label: 'Chef', shortLabel: 'Chef', icon: ChefHat },
    {
      id: 'planner',
      label: 'Planejador & Compras',
      shortLabel: 'Semana',
      icon: CalendarDays,
      lockedFeature: isFreePlan ? 'planner' : undefined,
    },
    {
      id: 'nutrition_economy',
      label: 'Nutrição & Economia',
      shortLabel: 'Economia',
      icon: BarChart3,
      lockedFeature: isFreePlan ? 'economy' : undefined,
    },
    { id: 'account', label: 'Conta & LGPD', shortLabel: 'Conta', icon: UserIcon },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Administração', shortLabel: 'Admin', icon: Shield });
  }

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (isFreePlan && tab === 'planner') {
      openFeatureLock('planner');
      return;
    }
    if (isFreePlan && tab === 'nutrition_economy') {
      openFeatureLock('economy');
      return;
    }
    setActiveTab(tab);
    if (tab !== 'chef') setPrioritizeExpiringInChef(false);
  };

  const safeActiveTab: WorkspaceTab =
    isFreePlan && (activeTab === 'planner' || activeTab === 'nutrition_economy')
      ? 'dashboard'
      : activeTab;

  const planBadgeLabel =
    effectiveProfile.plan === 'premium'
      ? 'Plano Premium'
      : effectiveProfile.plan === 'basic'
        ? 'Plano Básico'
        : 'Plano Grátis';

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
              const isLocked = Boolean(item.lockedFeature);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#C3F28B] text-[#173D32] font-semibold'
                      : isLocked
                        ? 'text-white/60 hover:bg-white/10 hover:text-white'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isLocked && (
                    <Lock className="w-3.5 h-3.5 shrink-0 text-[#C3F28B]/80" aria-label="Bloqueado no plano grátis" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/15">
          {(isFreePlan || isBasicPlan) && (
            <button
              type="button"
              onClick={() =>
                openUpgrade(
                  isFreePlan
                    ? 'Escolha o Básico (R$ 19/mês) ou Premium (R$ 37/mês) para cozinhar sem limites e liberar foto da geladeira, planejador semanal e economia.'
                    : 'Evolua para o NUTRIX Premium (R$ 37,00/mês) e desbloqueie foto da geladeira, despensa ilimitada, planejador semanal e análise econômica.',
                )
              }
              className="w-full p-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C3F28B]">
                <Crown className="w-4 h-4" />
                <span>{isFreePlan ? 'Ver planos NUTRIX' : 'NUTRIX Premium'}</span>
              </div>
              <p className="text-[11px] text-white/80 mt-1">
                {isFreePlan
                  ? `${freeRecipesRemaining} de ${FREE_PLAN_MAX_RECIPES} receitas grátis restantes · Planos a partir de R$ 19/mês`
                  : `Desbloquear todos os recursos por R$ ${config.premiumPriceBrl},00/mês`}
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
            {(isFreePlan || isBasicPlan) && (
              <button
                type="button"
                onClick={() =>
                  openUpgrade(
                    isFreePlan
                      ? 'Assine o NUTRIX Básico (R$ 19/mês) ou Premium (R$ 37/mês) e desbloqueie todos os recursos.'
                      : 'Desbloqueie o NUTRIX Premium por R$ 37,00/mês.',
                  )
                }
                className="px-3 py-1 rounded-lg bg-[#C3F28B] text-[#173D32] text-xs font-bold whitespace-nowrap"
              >
                {isFreePlan ? 'Ver planos' : 'Premium'}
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
          {!emailVerified && safeActiveTab !== 'chef' && (
            <div className="mb-5 rounded-2xl bg-[#E7EFEA] border border-[#173D32]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111B17] leading-snug">
                    Enviamos um link para seu e-mail. Confirme para liberar suas 3 receitas grátis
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
              onOpenFreeLimit={openFreeLimitModal}
            />
          )}

          {safeActiveTab === 'planner' && !isFreePlan && (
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

          {safeActiveTab === 'nutrition_economy' && !isFreePlan && (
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
            const isLocked = Boolean(item.lockedFeature);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                  active
                    ? 'text-[#173D32] font-bold'
                    : isLocked
                      ? 'text-[#899992]'
                      : 'text-[#6B7D75]'
                }`}
              >
                <span className="relative">
                  <Icon className="w-4 h-4" />
                  {isLocked && (
                    <Lock className="w-2.5 h-2.5 text-[#173D32] absolute -top-1 -right-2" />
                  )}
                </span>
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
