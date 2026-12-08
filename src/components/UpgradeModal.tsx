import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Camera,
  Check,
  CreditCard,
  ExternalLink,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildHotmartCheckoutUrl,
  trackPlanCheckoutClick,
  type BillingCycle,
  type CheckoutPlan,
} from '../lib/checkoutLinks.ts';
import { logAnalyticsEvent } from '../lib/nutrixService.ts';
import type { UserProfile } from '../types/nutrix.ts';
import { GUARANTEE_TEXT, WELCOME_BONUS_TEXT } from './LandingSharedSections.tsx';

export type LockedFeatureKey = 'photo' | 'planner' | 'economy';

export interface UpgradeModalRequest {
  mode: 'plans' | 'feature_lock';
  reason?: string;
  featureKey?: LockedFeatureKey;
  initialPlan?: CheckoutPlan;
}

interface UpgradeModalProps {
  request: UpgradeModalRequest | null;
  profile: UserProfile | null;
  basicPriceBrl?: number;
  priceBrl?: number;
  onClose: () => void;
}

const FEATURE_LOCK_COPY: Record<
  LockedFeatureKey,
  {
    icon: typeof Camera;
    badge: string;
    title: string;
    description: string;
    benefits: string[];
  }
> = {
  photo: {
    icon: Camera,
    badge: 'Recurso exclusivo dos planos pagos',
    title: 'Foto da geladeira e despensa',
    description:
      'Tire uma foto da sua geladeira ou bancada e deixe o NUTRIX identificar os ingredientes automaticamente — sem precisar digitar um por um.',
    benefits: [
      'Cadastre vários alimentos em segundos com confirmação rápida',
      'Despensa ilimitada com alertas de validade para evitar desperdício',
      'Receitas personalizadas instantâneas com tudo o que a foto reconheceu',
    ],
  },
  planner: {
    icon: CalendarDays,
    badge: 'Recurso exclusivo dos planos pagos',
    title: 'Planejamento Semanal & Lista de Compras',
    description:
      'Monte café da manhã, almoço, lanche e jantar de segunda a domingo e gere sua lista de compras já descontando o que você tem em casa.',
    benefits: [
      'Cardápio completo para os 7 dias adaptado ao seu objetivo e orçamento',
      'Lista de compras organizada por categoria sem comprar repetido',
      'Menos tempo decidindo o que cozinhar todos os dias',
    ],
  },
  economy: {
    icon: BarChart3,
    badge: 'Recurso exclusivo dos planos pagos',
    title: 'Economia Doméstica & Zero Desperdício',
    description:
      'Descubra quanto custa cada refeição, controle seu orçamento semanal e receba sugestões de substituições econômicas que preservam os nutrientes.',
    benefits: [
      'Custo real por porção e comparativo de receitas econômicas',
      'Painel Zero Desperdício com prioridade para alimentos perto de vencer',
      'Evolução nutricional dos últimos 7 dias e substituições inteligentes',
    ],
  },
};

const BASIC_HIGHLIGHTS = [
  'Até 30 ingredientes ativos na despensa',
  'Até 12 receitas personalizadas por semana no Chef',
  'Perfil alimentar completo com alergias e restrições',
  'Calorias, proteínas, carboidratos, gorduras e fibras',
  'Lista de compras integrada aos ingredientes faltantes',
];

const PREMIUM_HIGHLIGHTS = [
  'Geração ampliada de receitas no Chef sem aperto',
  'Foto da geladeira com reconhecimento automático',
  'Despensa ilimitada com alertas de vencimento',
  'Planejamento alimentar semanal automático (7 dias)',
  'Economia doméstica, custo por porção e Zero Desperdício',
  'Micronutrientes completos e histórico ilimitado',
];

export function UpgradeModal({
  request,
  profile,
  basicPriceBrl = 19,
  priceBrl = 37,
  onClose,
}: UpgradeModalProps) {
  const [showingPlans, setShowingPlans] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const isAnnual = billingCycle === 'annual';

  useEffect(() => {
    if (!request) return;
    setShowingPlans(request.mode !== 'feature_lock');
  }, [request]);

  if (!request) return null;

  const featureInfo =
    request.mode === 'feature_lock' && request.featureKey
      ? FEATURE_LOCK_COPY[request.featureKey]
      : null;

  const basicCheckoutHref = buildHotmartCheckoutUrl(
    'basic',
    {
      email: profile?.email,
      name: profile?.displayName,
    },
    billingCycle,
  );

  const premiumCheckoutHref = buildHotmartCheckoutUrl(
    'premium',
    {
      email: profile?.email,
      name: profile?.displayName,
    },
    billingCycle,
  );

  const handleCheckoutClick = (plan: CheckoutPlan) => {
    trackPlanCheckoutClick(plan, billingCycle);
    if (profile) {
      void logAnalyticsEvent({
        userId: profile.uid,
        eventName: 'checkout_started',
        plan: profile.plan,
        metadata: `provider:hotmart;target:${plan};cycle:${billingCycle};mode:${request.mode};reason:${(request.reason || request.featureKey || 'upgrade_modal').slice(0, 120)}`,
        analyticsConsent: profile.analyticsConsent,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Planos NUTRIX"
    >
      <div className="bg-white border border-[#DCE4DF] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Feature Lock Intro View (before clicking "Ver planos") */}
        {featureInfo && !showingPlans ? (
          <div>
            <div className="bg-[#173D32] text-white p-6 sm:p-8 relative">
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="absolute top-5 right-5 p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-[#C3F28B] mb-4">
                <Lock className="w-3.5 h-3.5" />
                <span>{featureInfo.badge}</span>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#C3F28B] text-[#173D32] flex items-center justify-center shrink-0">
                  <featureInfo.icon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold leading-snug">
                    {featureInfo.title}
                  </h2>
                  <p className="text-sm text-white/85 mt-1.5 leading-relaxed">
                    {featureInfo.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#52635B]">
                  O que você ganha ao desbloquear
                </p>
                <ul className="space-y-2.5">
                  {featureInfo.benefits.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2.5 text-sm text-[#1D2E27]"
                    >
                      <Check className="w-4 h-4 text-[#173D32] shrink-0 mt-0.5" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E5ECE8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl border border-[#DCE4DF] text-sm font-medium text-[#455750] hover:bg-[#F5F7F5]"
                >
                  Continuar no plano Básico
                </button>
                <button
                  type="button"
                  onClick={() => setShowingPlans(true)}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#173D32] text-white text-sm font-bold hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Ver planos</span>
                  <ArrowRight className="w-4 h-4 text-[#C3F28B]" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Plans Comparison View */
          <div>
            <div className="bg-[#173D32] text-white p-6 sm:p-7 relative">
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="absolute top-5 right-5 p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="pr-8">
                <p className="text-xs font-medium text-[#C3F28B] mb-1">
                  Escolha seu plano · Cancele quando quiser
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                  {featureInfo
                    ? `Desbloqueie ${featureInfo.title} e muito mais`
                    : 'Desbloqueie todo o potencial do NUTRIX'}
                </h2>
                {request.reason && (
                  <p className="text-sm text-white/85 mt-2 leading-relaxed">{request.reason}</p>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-5">
              {/* Billing Cycle Toggle */}
              <div className="flex justify-center">
                <div
                  role="group"
                  aria-label="Periodicidade da assinatura"
                  className="inline-flex items-center p-1 rounded-full bg-[#E7EFEA] border border-[#C5D5CC]"
                >
                  <button
                    type="button"
                    aria-pressed={!isAnnual}
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                      !isAnnual
                        ? 'bg-[#173D32] text-white'
                        : 'text-[#3D5248] hover:text-[#111B17]'
                    }`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    aria-pressed={isAnnual}
                    onClick={() => setBillingCycle('annual')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isAnnual
                        ? 'bg-[#173D32] text-white'
                        : 'text-[#3D5248] hover:text-[#111B17]'
                    }`}
                  >
                    <span>Anual</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#C3F28B] text-[#173D32] text-[10px] font-bold leading-none">
                      pague 10 meses, use 12
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                {/* BÁSICO CARD */}
                <div className="border border-[#C5D5CC] rounded-2xl p-5 sm:p-6 bg-[#F5F7F5] flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#455750]">
                      {isAnnual
                        ? 'Essencial · Menos de R$ 0,53/dia'
                        : 'Essencial · Menos de R$ 0,65/dia'}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#111B17] mt-1">
                      NUTRIX Básico
                    </h3>
                    {isAnnual ? (
                      <div className="mt-3 space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl font-bold tabular-nums text-[#111B17]">
                            R$&nbsp;190
                          </span>
                          <span className="text-xs text-[#455750]">/ ano</span>
                        </div>
                        <p className="text-xs font-semibold text-[#173D32]">
                          equivale a R$&nbsp;15,83/mês · ou 6x de R$&nbsp;35,65
                        </p>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-baseline gap-1.5">
                        <span className="font-display text-3xl font-bold tabular-nums text-[#111B17]">
                          R$&nbsp;{basicPriceBrl},00
                        </span>
                        <span className="text-xs text-[#455750]">/ mês</span>
                      </div>
                    )}

                    <div className="mt-4 rounded-xl bg-white border border-[#C5D5CC] px-3 py-2.5 text-[11px] text-[#173D32] leading-relaxed">
                      {WELCOME_BONUS_TEXT}
                    </div>

                    <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-[#24342D]">
                      {BASIC_HIGHLIGHTS.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#173D32] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2.5">
                    <a
                      href={basicCheckoutHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleCheckoutClick('basic')}
                      className="w-full py-3 px-4 rounded-xl bg-white border border-[#173D32] text-[#173D32] font-bold text-sm hover:bg-[#173D32] hover:text-white transition-colors flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>
                        {isAnnual
                          ? 'Assinar Básico Anual · R$ 190/ano'
                          : `Assinar Básico · R$ ${basicPriceBrl}/mês`}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                    </a>
                    <p className="text-[11px] text-[#455750] text-center leading-snug">
                      🛡️ {GUARANTEE_TEXT}
                    </p>
                  </div>
                </div>

                {/* PREMIUM CARD */}
                <div className="border-2 border-[#173D32] rounded-2xl p-5 sm:p-6 bg-[#173D32] text-white flex flex-col justify-between relative">
                  <div>
                    <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#C3F28B] text-[#173D32] text-[11px] font-bold mb-2">
                      Recomendado
                    </div>
                    <h3 className="font-display text-xl font-bold">NUTRIX Premium</h3>
                    {isAnnual ? (
                      <div className="mt-2.5 space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl font-bold tabular-nums text-[#C3F28B]">
                            R$&nbsp;370
                          </span>
                          <span className="text-xs text-white/80">/ ano</span>
                        </div>
                        <p className="text-xs font-semibold text-white">
                          equivale a R$&nbsp;30,83/mês · ou 6x de R$&nbsp;69,41
                        </p>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex items-baseline gap-1.5">
                        <span className="font-display text-3xl font-bold tabular-nums text-[#C3F28B]">
                          R$&nbsp;{priceBrl},00
                        </span>
                        <span className="text-xs text-white/80">/ mês</span>
                      </div>
                    )}

                    <div className="mt-4 rounded-xl bg-white/10 border border-[#C3F28B]/35 px-3 py-2.5 text-[11px] text-white/95 leading-relaxed">
                      {WELCOME_BONUS_TEXT}
                    </div>

                    <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-white/95">
                      {PREMIUM_HIGHLIGHTS.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#C3F28B] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2.5">
                    <a
                      href={premiumCheckoutHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleCheckoutClick('premium')}
                      className="w-full py-3 px-4 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm hover:bg-[#B1E872] transition-colors flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>
                        {isAnnual
                          ? 'Assinar Premium Anual · R$ 370/ano'
                          : `Assinar Premium · R$ ${priceBrl}/mês`}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                    <p className="text-[11px] text-white/80 text-center leading-snug">
                      🛡️ {GUARANTEE_TEXT}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-[#E5ECE8] text-xs text-[#52635B]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#173D32] shrink-0" />
                  <span>
                    Pagamento seguro via Hotmart (Cartão ou Pix) usando seu e-mail{' '}
                    <strong className="text-[#111B17]">{profile?.email}</strong>.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
