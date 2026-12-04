import { useState } from 'react';
import {
  Check,
  Clock,
  CreditCard,
  ExternalLink,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  getCheckout30DiasUrl,
  track30DiasInitiateCheckout,
} from '../config/offers.ts';
import {
  buildHotmartCheckoutUrl,
  trackPlanCheckoutClick,
  type BillingCycle,
  type CheckoutPlan,
} from '../lib/checkoutLinks.ts';
import { logAnalyticsEvent } from '../lib/nutrixService.ts';
import type { UserProfile } from '../types/nutrix.ts';
import type { LegalTab } from './LegalModal.tsx';

interface PaywallGateProps {
  profile: UserProfile;
  userEmail: string;
  emailVerified: boolean;
  expired30Dias?: boolean;
  waitingHotmartConfirmation: boolean;
  rechecking: boolean;
  statusMessage: string;
  resendingVerification: boolean;
  checkingVerification: boolean;
  verificationFeedback: string;
  onRefreshPlan: () => void;
  onResendVerification: () => void;
  onConfirmVerification: () => void;
  onLogout: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

const BASIC_FEATURES = [
  'Perfil alimentar completo com alergias, restrições e orçamento',
  'Até 30 ingredientes ativos organizados na sua despensa',
  'Até 12 receitas personalizadas por semana no Chef',
  'Calorias, proteínas, carboidratos, gorduras e fibras por porção',
  'Ajuste dinâmico de porções, favoritos e avaliação de receitas',
  'Lista de compras integrada aos ingredientes faltantes',
  'Histórico completo das últimas 15 receitas salvas',
];

const PREMIUM_FEATURES = [
  'Tudo do plano Básico, com geração ampliada de receitas no Chef',
  'Reconhecimento de ingredientes por fotografia (geladeira e bancada)',
  'Despensa ilimitada com alertas inteligentes de validade',
  'Análise nutricional completa com micronutrientes e histórico ilimitado',
  'Planejamento alimentar semanal automático (café, almoço, lanche e jantar)',
  'Lista de compras automática descontando o estoque da despensa',
  'Calculadora de custo por porção e substituições econômicas inteligentes',
  'Painel Zero Desperdício e memória adaptativa de preferências',
];

export function PaywallGate({
  profile,
  userEmail,
  emailVerified,
  expired30Dias = false,
  waitingHotmartConfirmation,
  rechecking,
  statusMessage,
  resendingVerification,
  checkingVerification,
  verificationFeedback,
  onRefreshPlan,
  onResendVerification,
  onConfirmVerification,
  onLogout,
  onOpenLegal,
}: PaywallGateProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const isAnnual = billingCycle === 'annual';
  const resolvedEmail = userEmail || profile.email;
  const checkout30DiasHref = getCheckout30DiasUrl({
    email: resolvedEmail,
    name: profile.displayName,
  });

  const handleCheckoutClick = (plan: CheckoutPlan) => {
    trackPlanCheckoutClick(plan, billingCycle);
    void logAnalyticsEvent({
      userId: profile.uid,
      eventName: 'checkout_started',
      plan: profile.plan,
      metadata: `provider:hotmart;target:${plan};cycle:${billingCycle};source:paywall_gate`,
      analyticsConsent: profile.analyticsConsent,
    });
  };

  const handle30DiasCheckoutClick = () => {
    track30DiasInitiateCheckout();
    void logAnalyticsEvent({
      userId: profile.uid,
      eventName: 'checkout_started',
      plan: profile.plan,
      metadata: `provider:hotmart;target:30dias;cycle:one_time;source:${expired30Dias ? 'paywall_30dias_expired' : 'paywall_gate'}`,
      analyticsConsent: profile.analyticsConsent,
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#173D32] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-xl font-bold tracking-tight text-white shrink-0">
              NUTRIX
            </span>
            {resolvedEmail && (
              <span className="hidden sm:inline-block text-xs text-white/75 truncate">
                {resolvedEmail}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-6">
        {/* Pending Hotmart Confirmation Banner (when returning from ?compra=ok) */}
        {waitingHotmartConfirmation && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#111B17] leading-snug">
                  Estamos confirmando seu pagamento com a Hotmart. Isso leva até alguns minutos.
                  Confira se você entrou com o e-mail usado na compra:{' '}
                  <strong className="font-semibold break-all">{resolvedEmail}</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={rechecking}
              onClick={onRefreshPlan}
              className="px-4 py-2 rounded-xl bg-[#173D32] text-white text-xs font-semibold hover:bg-[#0F2B23] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C3F28B] ${rechecking ? 'animate-spin' : ''}`}
              />
              <span>{rechecking ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
          </div>
        )}

        {/* Email verification helper when signed up with email/password */}
        {!emailVerified && (
          <div className="rounded-2xl bg-[#E7EFEA] border border-[#173D32]/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0 mt-0.5">
                <Mail className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#111B17] leading-snug">
                  Confirme seu e-mail para liberar sua assinatura automaticamente
                </p>
                {resolvedEmail && (
                  <p className="text-xs text-[#455750]">
                    Enviamos um link de confirmação para{' '}
                    <strong className="break-all">{resolvedEmail}</strong> (verifique também o spam).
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
                onClick={onResendVerification}
                className="px-3.5 py-2 rounded-xl border border-[#173D32] bg-white text-[#173D32] text-xs font-semibold hover:bg-[#F5F7F5] disabled:opacity-60 whitespace-nowrap"
              >
                {resendingVerification ? 'Reenviando...' : 'Reenviar e-mail'}
              </button>
              <button
                type="button"
                disabled={checkingVerification}
                onClick={onConfirmVerification}
                className="px-3.5 py-2 rounded-xl bg-[#173D32] text-white text-xs font-semibold hover:bg-[#0F2B23] disabled:opacity-60 whitespace-nowrap"
              >
                {checkingVerification ? 'Verificando...' : 'Já confirmei'}
              </button>
            </div>
          </div>
        )}

        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111B17] leading-tight text-balance">
            {expired30Dias ? 'Seus 30 dias terminaram 💚' : 'Ative seu plano para começar'}
          </h1>
          <p className="text-sm sm:text-base text-[#455750] leading-relaxed">
            {expired30Dias
              ? 'Continue organizando suas refeições e economizando no mercado.'
              : 'Escolha seu plano abaixo para liberar o Chef NUTRIX, sua despensa inteligente e todas as ferramentas da plataforma.'}
          </p>
        </div>

        {/* Already bought / Refresh Box */}
        <div className="rounded-2xl bg-white border border-[#DCE4DF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#111B17]">
              Já comprou? Use o mesmo e-mail da compra na Hotmart
            </p>
            <p className="text-xs text-[#455750] leading-relaxed">
              Você está conectado como{' '}
              <strong className="text-[#111B17] break-all">{resolvedEmail}</strong>. Se acabou de
              concluir o pagamento, toque em atualizar. Se comprou com outro e-mail, saia e entre
              com o e-mail da compra.
            </p>
            {statusMessage && (
              <p className="text-xs font-medium text-[#173D32] pt-1 leading-snug">
                {statusMessage}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={rechecking}
            onClick={onRefreshPlan}
            className="px-5 py-2.5 rounded-xl bg-[#173D32] text-white text-xs sm:text-sm font-semibold hover:bg-[#0F2B23] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 text-[#C3F28B] ${rechecking ? 'animate-spin' : ''}`}
            />
            <span>{rechecking ? 'Verificando...' : 'Já comprei — atualizar'}</span>
          </button>
        </div>

        {/* FIRST OPTION on normal PaywallGate: NUTRIX 30 Dias (one-time payment) */}
        {!expired30Dias && (
          <div className="rounded-2xl bg-[#0F3D2E] text-white border-2 border-[#0F3D2E] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-semibold text-[#B8E63C]">
                Entrada rápida · Sem renovação automática · Pix ou cartão
              </p>
              <h2 className="font-display text-2xl sm:text-[1.7rem] font-bold text-white leading-snug">
                NUTRIX 30 Dias — R$&nbsp;19,90 pagamento único
              </h2>
              <p className="text-sm text-white/85 leading-relaxed">
                30 dias de acesso completo ao app NUTRIX, cardápio da semana, receitas com calorias,
                macros e custo estimado, mais garantia de 7 dias.
              </p>
            </div>
            <div className="shrink-0 w-full md:w-auto">
              <a
                href={checkout30DiasHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handle30DiasCheckoutClick}
                className="w-full md:w-auto px-6 py-3.5 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-sm hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </a>
            </div>
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="flex justify-center pt-1">
          <div
            role="group"
            aria-label="Periodicidade da assinatura"
            className="inline-flex items-center p-1.5 rounded-full bg-[#E7EFEA] border border-[#C5D5CC] max-w-full"
          >
            <button
              type="button"
              aria-pressed={!isAnnual}
              onClick={() => setBillingCycle('monthly')}
              className={`px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                !isAnnual
                  ? 'bg-[#173D32] text-white shadow-xs'
                  : 'text-[#3D5248] hover:text-[#111B17]'
              }`}
            >
              Mensal
            </button>
            <button
              type="button"
              aria-pressed={isAnnual}
              onClick={() => setBillingCycle('annual')}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-2 whitespace-nowrap ${
                isAnnual
                  ? 'bg-[#173D32] text-white shadow-xs'
                  : 'text-[#3D5248] hover:text-[#111B17]'
              }`}
            >
              <span>Anual</span>
              <span className="px-2 py-0.5 rounded-full bg-[#C3F28B] text-[#173D32] text-[10px] sm:text-[11px] font-bold leading-none">
                2 meses inclusos
              </span>
            </button>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-stretch">
          {/* BÁSICO */}
          <div className="border border-[#C5D5CC] rounded-2xl p-6 sm:p-8 bg-[#E7EFEA] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#3D5248]">
                {isAnnual
                  ? 'Essencial para o dia a dia · Menos de R$ 0,53 por dia'
                  : 'Essencial para o dia a dia · Menos de R$ 0,65 por dia'}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#111B17] mt-1">
                NUTRIX BÁSICO
              </h2>

              {isAnnual ? (
                <div className="mt-4 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                    <span className="font-display text-4xl font-bold tabular-nums text-[#111B17] whitespace-nowrap shrink-0">
                      R$&nbsp;190
                    </span>
                    <span className="text-sm font-medium text-[#3D5248]">/ano</span>
                  </div>
                  <p className="text-sm font-semibold text-[#173D32]">
                    equivale a R$&nbsp;15,83/mês
                  </p>
                  <p className="text-xs text-[#3D5248]">ou 6x de R$&nbsp;35,65 no cartão</p>
                  <p className="pt-0.5 text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="line-through text-[#52635B] tabular-nums">R$&nbsp;228</span>
                    <span className="font-semibold text-[#173D32]">economize R$&nbsp;38</span>
                  </p>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-4xl font-bold tabular-nums text-[#111B17] whitespace-nowrap shrink-0">
                    R$&nbsp;19,00
                  </span>
                  <span className="text-sm text-[#3D5248]">/ mês · cancele quando quiser</span>
                </div>
              )}

              <ul className="mt-6 space-y-2.5 text-sm text-[#1D2E27]">
                {BASIC_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#173D32] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 space-y-3">
              <a
                href={buildHotmartCheckoutUrl(
                  'basic',
                  { email: resolvedEmail, name: profile.displayName },
                  billingCycle,
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleCheckoutClick('basic')}
                className="w-full py-3.5 px-5 rounded-xl bg-white border border-[#173D32] text-[#173D32] font-semibold text-sm hover:bg-[#173D32] hover:text-white transition-colors inline-flex items-center justify-center gap-2 text-center"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{isAnnual ? 'ASSINAR BÁSICO ANUAL' : 'ASSINAR NUTRIX BÁSICO'}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-75 shrink-0" />
              </a>
              <div className="rounded-xl bg-white/80 border border-[#C5D5CC] px-3.5 py-2.5 text-xs text-[#1D2E27] leading-snug text-center sm:text-left">
                🛡️ <strong className="font-semibold">Garantia Geladeira Inteligente de 7 dias</strong>{' '}
                · 100% do seu dinheiro de volta
              </div>
            </div>
          </div>

          {/* PREMIUM */}
          <div className="border-2 border-[#173D32] rounded-2xl p-6 sm:p-8 bg-[#173D32] text-white flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#C3F28B]">
                Recomendado · Experiência completa
              </p>
              <h2 className="font-display text-2xl font-bold mt-1">NUTRIX PREMIUM</h2>

              {isAnnual ? (
                <div className="mt-4 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                    <span className="font-display text-4xl font-bold tabular-nums text-[#C3F28B] whitespace-nowrap shrink-0">
                      R$&nbsp;370
                    </span>
                    <span className="text-sm font-medium text-white/80">/ano</span>
                  </div>
                  <p className="text-sm font-semibold text-white">
                    equivale a R$&nbsp;30,83/mês
                  </p>
                  <p className="text-xs text-white/80">ou 6x de R$&nbsp;69,41 no cartão</p>
                  <p className="pt-0.5 text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="line-through text-white/60 tabular-nums">R$&nbsp;444</span>
                    <span className="font-semibold text-[#C3F28B]">economize R$&nbsp;74</span>
                  </p>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-4xl font-bold tabular-nums text-[#C3F28B] whitespace-nowrap shrink-0">
                    R$&nbsp;37,00
                  </span>
                  <span className="text-sm text-white/80">/ mês · cancele quando quiser</span>
                </div>
              )}

              <ul className="mt-6 space-y-2.5 text-sm text-white/95">
                {PREMIUM_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#C3F28B] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 space-y-3">
              <a
                href={buildHotmartCheckoutUrl(
                  'premium',
                  { email: resolvedEmail, name: profile.displayName },
                  billingCycle,
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleCheckoutClick('premium')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm hover:bg-[#B1E872] transition-colors inline-flex items-center justify-center gap-2 text-center"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{isAnnual ? 'QUERO O PREMIUM ANUAL' : 'QUERO MEU NUTRIX PREMIUM'}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </a>
              <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-white/90 leading-snug text-center sm:text-left">
                🛡️{' '}
                <strong className="font-semibold text-[#C3F28B]">
                  Garantia Geladeira Inteligente de 7 dias
                </strong>{' '}
                · 100% do seu dinheiro de volta
              </div>
            </div>
          </div>
        </div>

        {/* Below Básico and Premium when 30-day pass expired: renewal option */}
        {expired30Dias && (
          <div className="rounded-2xl bg-white border border-[#C5D5CC] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-lg font-bold text-[#111B17]">
                Mais 30 dias · R$&nbsp;19,90 pagamento único
              </p>
              <p className="text-xs sm:text-sm text-[#455750]">
                Prefere renovar por mais 30 dias sem assinatura recorrente? Pix ou cartão.
              </p>
            </div>
            <a
              href={checkout30DiasHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handle30DiasCheckoutClick}
              className="px-5 py-3 rounded-xl bg-[#0F3D2E] text-[#B8E63C] font-bold text-xs sm:text-sm hover:bg-[#0B2E22] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Mais 30 dias · R$&nbsp;19,90</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
            </a>
          </div>
        )}

        {/* Security Note */}
        <div className="flex items-center justify-center gap-2 text-xs text-[#52635B] text-center pt-2">
          <ShieldCheck className="w-4 h-4 text-[#173D32] shrink-0" />
          <span>
            Pagamento seguro via Hotmart (Cartão ou Pix) · Garantia de 7 dias com devolução de 100%
            do valor.
          </span>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#173D32] border-t border-white/10 mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-center">
          <div className="flex flex-nowrap items-center justify-center gap-2.5 sm:gap-5 text-[11px] sm:text-xs font-medium text-white/85 whitespace-nowrap">
            <button
              type="button"
              onClick={() => onOpenLegal('termos')}
              className="hover:text-[#C3F28B] transition-colors"
            >
              Termos de Uso
            </button>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacidade')}
              className="hover:text-[#C3F28B] transition-colors"
            >
              Política de Privacidade (LGPD)
            </button>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('contato')}
              className="hover:text-[#C3F28B] transition-colors"
            >
              Contato
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
