import { useState } from 'react';
import { Check, Database, Lock, ShieldCheck } from 'lucide-react';
import {
  getHotmartCheckoutUrl,
  trackPlanCheckoutClick,
  type BillingCycle,
} from '../lib/checkoutLinks.ts';
import type { LegalTab } from './LegalModal.tsx';

// Feature flags para seções que dependem de ativos reais
export const SHOW_APP_SHOTS = true;
export const SHOW_PDF_PRINT = false;
export const SHOW_TESTIMONIALS = false;
export const SUPPORT_EMAIL = '';

export interface TestimonialItem {
  name: string;
  photo: string;
  text: string;
}

export const TESTIMONIALS: TestimonialItem[] = [];

export const WELCOME_BONUS_TEXT =
  '🎁 Bônus para novos assinantes: Cardápio Econômico de 30 Dias em PDF — 30 jantares práticos, lista de compras por semana (4 pessoas), custo estimado por porção e calorias aproximadas.';

export const GUARANTEE_TEXT =
  'Teste por 7 dias. Se não gostar, devolvemos 100% do seu dinheiro, sem perguntas.';

export const TRUST_LINE_TEXT =
  'Pagamento seguro via Hotmart · Pix ou cartão · Acesso enviado por e-mail';

export const APP_SHOTS = [
  {
    src: '/30dias/shot1.png',
    label: 'Foto da geladeira',
    alt: 'Tela do NUTRIX identificando ingredientes pela foto da geladeira',
  },
  {
    src: '/30dias/shot2.png',
    label: 'Receita gerada',
    alt: 'Receita personalizada gerada pelo Chef NUTRIX com calorias e macros',
  },
  {
    src: '/30dias/shot3.png',
    label: 'Lista de compras',
    alt: 'Lista de compras automática organizada apenas com o que falta',
  },
];

export const SAMPLE_WEEK = [
  {
    day: 'Dia 1',
    dinner: 'Frango desfiado acebolado, arroz, feijão e salada de tomate',
    cost: '≈ R$ 5,50',
    calories: '≈ 520 kcal',
  },
  {
    day: 'Dia 2',
    dinner: 'Omelete de forno com legumes',
    cost: '≈ R$ 3,00',
    calories: '≈ 260 kcal',
  },
  {
    day: 'Dia 3',
    dinner: 'Macarrão alho e óleo com frango',
    cost: '≈ R$ 4,00',
    calories: '≈ 560 kcal',
  },
  {
    day: 'Dia 4',
    dinner: 'Arroz de forno com frango e milho',
    cost: '≈ R$ 4,50',
    calories: '≈ 540 kcal',
  },
  {
    day: 'Dia 5',
    dinner: 'Caldo de feijão com macarrãozinho',
    cost: '≈ R$ 2,00',
    calories: '≈ 330 kcal',
  },
  {
    day: 'Dia 6',
    dinner: 'Escondidinho de batata com frango',
    cost: '≈ R$ 4,50',
    calories: '≈ 480 kcal',
  },
  {
    day: 'Dia 7',
    dinner: 'Pizza de frigideira',
    cost: '≈ R$ 3,50',
    calories: '≈ 380 kcal',
  },
];

export const AFTER_PAYMENT_STEPS = [
  { num: '1', text: 'Escolha seu plano e pague com Pix ou cartão' },
  { num: '2', text: 'Receba o e-mail de acesso da Hotmart' },
  { num: '3', text: 'Entre no app com o mesmo e-mail e baixe seu PDF bônus' },
  { num: '4', text: 'Cancele quando quiser, sem multa' },
];

export const BASIC_PLAN_FEATURES = [
  'Perfil alimentar completo com alergias, restrições e orçamento',
  'Até 30 ingredientes ativos organizados na sua despensa',
  'Até 12 receitas personalizadas por semana no Chef',
  'Calorias, proteínas, carboidratos, gorduras e fibras por porção',
  'Ajuste dinâmico de porções, favoritos e avaliação de receitas',
  'Lista de compras integrada aos ingredientes faltantes',
  'Histórico completo das últimas 15 receitas salvas',
];

export const PREMIUM_PLAN_FEATURES = [
  'Tudo do plano Básico, com geração ampliada de receitas no Chef',
  'Reconhecimento de ingredientes por fotografia (geladeira e bancada)',
  'Despensa ilimitada com alertas inteligentes de validade',
  'Análise nutricional completa com micronutrientes e histórico ilimitado',
  'Planejamento alimentar semanal automático (café, almoço, lanche e jantar)',
  'Lista de compras automática descontando o estoque da despensa',
  'Calculadora de custo por porção e substituições econômicas inteligentes',
  'Painel Zero Desperdício e memória adaptativa de preferências',
];

export function AppShotsGrid({
  eager = false,
  className = '',
}: {
  eager?: boolean;
  className?: string;
}) {
  if (!SHOW_APP_SHOTS) return null;

  return (
    <div className={`grid grid-cols-3 gap-3 sm:gap-4 ${className}`}>
      {APP_SHOTS.map((shot) => (
        <figure
          key={shot.src}
          className="rounded-2xl overflow-hidden border border-[#DCE4DF] bg-white flex flex-col shadow-xs"
        >
          <img
            src={shot.src}
            alt={shot.alt}
            loading={eager ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            className="w-full aspect-[9/16] object-cover block bg-[#E7EFEA]"
          />
          <figcaption className="px-2.5 py-2 text-[11px] sm:text-xs font-semibold text-[#0F3D2E] text-center">
            {shot.label}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function DeliveryCalloutSection({ maxWidthClass = 'max-w-4xl' }: { maxWidthClass?: string }) {
  return (
    <section className={`${maxWidthClass} mx-auto px-5 sm:px-8 py-10 sm:py-14`}>
      <div className="rounded-3xl bg-[#0F3D2E] text-white px-6 py-8 sm:px-12 sm:py-11 text-center">
        <p className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold leading-snug text-balance max-w-2xl mx-auto">
          Um único delivery de <span className="text-[#B8E63C]">R$&nbsp;35</span> já custa mais que
          um mês de NUTRIX.
        </p>
      </div>
    </section>
  );
}

export function SampleWeekSection({
  id = 'exemplo-semana',
  maxWidthClass = 'max-w-4xl',
}: {
  id?: string;
  maxWidthClass?: string;
}) {
  return (
    <section id={id} className="bg-white border-y border-[#E1E8E4] py-12 sm:py-16">
      <div className={`${maxWidthClass} mx-auto px-5 sm:px-8`}>
        <div className="space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
            Veja uma semana de exemplo
          </h2>
          <p className="text-sm sm:text-base text-[#455750]">
            Uma amostra dos jantares incluídos no Cardápio Econômico de 30 Dias em PDF — bônus de
            boas-vindas para novos assinantes.
          </p>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block mt-7 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0F3D2E] text-white text-xs font-semibold">
                <th className="py-3.5 px-5 w-24">Dia</th>
                <th className="py-3.5 px-5">Jantar</th>
                <th className="py-3.5 px-5 text-right w-40 whitespace-nowrap">Custo por porção</th>
                <th className="py-3.5 px-5 text-right w-36 whitespace-nowrap">Calorias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5ECE8] text-sm">
              {SAMPLE_WEEK.map((row) => (
                <tr key={row.day} className="hover:bg-[#F5F7F5]/70 transition-colors">
                  <td className="py-3.5 px-5 font-semibold text-[#0F3D2E] whitespace-nowrap tabular-nums">
                    {row.day}
                  </td>
                  <td className="py-3.5 px-5 text-[#111B17] font-medium">{row.dinner}</td>
                  <td className="py-3.5 px-5 text-right font-semibold text-[#0F3D2E] whitespace-nowrap tabular-nums">
                    {row.cost}
                  </td>
                  <td className="py-3.5 px-5 text-right text-[#455750] whitespace-nowrap tabular-nums">
                    {row.calories}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <ul className="md:hidden mt-6 space-y-3">
          {SAMPLE_WEEK.map((row) => (
            <li
              key={row.day}
              className="rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F3D2E]">
                <span className="tabular-nums">{row.day}</span>
                <span className="tabular-nums">
                  {row.cost} · {row.calories}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#111B17] leading-snug">{row.dinner}</p>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs text-[#52635B] leading-relaxed">
          Valores estimados com preços médios de supermercado; variam conforme a cidade. Calorias
          aproximadas por porção de adulto.
        </p>

        {SHOW_PDF_PRINT && (
          <figure className="mt-7 rounded-2xl overflow-hidden border border-[#DCE4DF] bg-[#F5F7F5] p-3 sm:p-4">
            <img
              src="/30dias/pdf-print.png"
              alt="Prévia de uma página do Cardápio Econômico de 30 Dias em PDF"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-auto rounded-xl block"
            />
            <figcaption className="mt-2.5 text-xs text-[#52635B] text-center">
              Prévia real de uma página do Cardápio Econômico de 30 Dias em PDF
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

export function AfterPaymentSection({ maxWidthClass = 'max-w-5xl' }: { maxWidthClass?: string }) {
  return (
    <section className={`${maxWidthClass} mx-auto px-5 sm:px-8 py-12 sm:py-16`}>
      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
        O que acontece depois de pagar
      </h2>

      <ol className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AFTER_PAYMENT_STEPS.map((step) => (
          <li
            key={step.num}
            className="rounded-2xl bg-white border border-[#DCE4DF] p-5 space-y-2.5"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0F3D2E] text-[#B8E63C] font-mono text-sm font-bold tabular-nums">
              {step.num}
            </span>
            <p className="text-sm font-semibold text-[#111B17] leading-snug">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TestimonialsSection({ maxWidthClass = 'max-w-5xl' }: { maxWidthClass?: string }) {
  if (!SHOW_TESTIMONIALS || TESTIMONIALS.length === 0) return null;

  return (
    <section className={`${maxWidthClass} mx-auto px-5 sm:px-8 py-12 sm:py-16`}>
      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
        Quem já organizou a cozinha com o NUTRIX
      </h2>

      <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
        {TESTIMONIALS.slice(0, 3).map((item) => (
          <article
            key={item.name}
            className="rounded-2xl bg-white border border-[#DCE4DF] p-5 flex flex-col justify-between gap-4"
          >
            <p className="text-sm text-[#32433C] leading-relaxed">{item.text}</p>
            <div className="flex items-center gap-3 pt-3 border-t border-[#E8EFEA]">
              <img
                src={item.photo}
                alt={item.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover bg-[#E7EFEA] shrink-0"
              />
              <span className="text-sm font-semibold text-[#111B17]">{item.name}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function UnifiedPlansSection({
  id = 'planos',
  maxWidthClass = 'max-w-7xl',
}: {
  id?: string;
  maxWidthClass?: string;
}) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const isAnnual = billingCycle === 'annual';

  return (
    <section id={id} className="bg-white border-y border-[#E1E8E4] py-14 sm:py-20">
      <div className={`${maxWidthClass} mx-auto px-5 sm:px-8`}>
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium text-[#173D32] mb-2">Transparência total</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111B17] text-balance">
            Escolha o plano ideal para a sua cozinha
          </h2>
          {isAnnual ? (
            <p className="mt-3 text-base text-[#455750] leading-snug">
              No plano anual o Básico sai por{' '}
              <strong className="font-bold text-[#111B17]">menos de R$&nbsp;0,53 por dia</strong> e
              o Premium por{' '}
              <strong className="font-bold text-[#111B17]">pouco mais de R$&nbsp;1 por dia.</strong>
            </p>
          ) : (
            <p className="mt-3 text-base text-[#455750] leading-snug">
              Organize sua rotina a partir de{' '}
              <strong className="font-bold text-[#111B17]">
                menos de R$&nbsp;0,65 por dia no plano Básico
              </strong>{' '}
              ou libere toda a automação do{' '}
              <strong className="font-bold text-[#111B17]">
                NUTRIX Premium por menos de R$&nbsp;1,25 por dia.
              </strong>
            </p>
          )}
        </div>

        {/* Linha de confiança logo antes dos planos */}
        <p className="text-xs sm:text-sm font-medium text-[#32433C] text-center mb-5">
          {TRUST_LINE_TEXT}
        </p>

        {/* Seletor Mensal / Anual */}
        <div className="mb-8 flex justify-center">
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
                pague 10 meses, use 12
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {/* BÁSICO */}
          <div className="border border-[#C5D5CC] rounded-2xl p-7 sm:p-9 bg-[#E7EFEA] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#3D5248]">
                {isAnnual
                  ? 'Essencial para o dia a dia · Menos de R$ 0,53 por dia'
                  : 'Essencial para o dia a dia · Menos de R$ 0,65 por dia'}
              </p>
              <h3 className="font-display text-2xl font-bold text-[#111B17] mt-1">NUTRIX BÁSICO</h3>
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

              <div className="mt-5 rounded-xl bg-white border border-[#C5D5CC] px-3.5 py-3 text-xs text-[#173D32] leading-relaxed">
                {WELCOME_BONUS_TEXT}
              </div>

              <ul className="mt-6 space-y-3 text-sm text-[#1D2E27]">
                {BASIC_PLAN_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#173D32] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 space-y-3">
              <a
                href={getHotmartCheckoutUrl('basic', billingCycle)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackPlanCheckoutClick('basic', billingCycle)}
                className="w-full py-3.5 px-5 rounded-xl bg-white border border-[#173D32] text-[#173D32] font-semibold text-sm hover:bg-[#173D32] hover:text-white transition-colors block text-center"
              >
                {isAnnual ? 'ASSINAR BÁSICO ANUAL' : 'ASSINAR NUTRIX BÁSICO'}
              </a>
              <div className="rounded-xl bg-white/80 border border-[#C5D5CC] px-3.5 py-2.5 text-xs text-[#1D2E27] leading-snug text-center sm:text-left">
                🛡️ {GUARANTEE_TEXT}
              </div>
            </div>
          </div>

          {/* PREMIUM */}
          <div className="border-2 border-[#173D32] rounded-2xl p-7 sm:p-9 bg-[#173D32] text-white flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#C3F28B]">
                Recomendado · Experiência completa
              </p>
              <h3 className="font-display text-2xl font-bold mt-1">NUTRIX PREMIUM</h3>
              {isAnnual ? (
                <div className="mt-4 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                    <span className="font-display text-4xl font-bold tabular-nums text-[#C3F28B] whitespace-nowrap shrink-0">
                      R$&nbsp;370
                    </span>
                    <span className="text-sm font-medium text-white/80">/ano</span>
                  </div>
                  <p className="text-sm font-semibold text-white">equivale a R$&nbsp;30,83/mês</p>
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

              <div className="mt-5 rounded-xl bg-white/10 border border-[#C3F28B]/35 px-3.5 py-3 text-xs text-white/95 leading-relaxed">
                {WELCOME_BONUS_TEXT}
              </div>

              <ul className="mt-6 space-y-3 text-sm text-white/95">
                {PREMIUM_PLAN_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#C3F28B] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 space-y-3">
              <a
                href={getHotmartCheckoutUrl('premium', billingCycle)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackPlanCheckoutClick('premium', billingCycle)}
                className="w-full py-3.5 px-5 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm hover:bg-[#B1E872] transition-colors block text-center"
              >
                {isAnnual ? 'QUERO O PREMIUM ANUAL' : 'QUERO MEU NUTRIX PREMIUM'}
              </a>
              <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-white/90 leading-snug text-center sm:text-left">
                🛡️ {GUARANTEE_TEXT}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E1E8E4] flex flex-wrap items-center justify-center gap-x-3 gap-y-2.5 text-xs sm:text-sm font-medium text-[#455750] text-center">
          <span className="inline-flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[#173D32] shrink-0" />
            <span>Dados nutricionais baseados na Tabela TACO (Unicamp)</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#9AB0A6]">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[#173D32] shrink-0" />
            <span>Pagamento seguro via Hotmart</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#9AB0A6]">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#173D32] shrink-0" />
            <span>Garantia de 7 dias</span>
          </span>
        </div>
      </div>
    </section>
  );
}

export function GuaranteeBannerSection({
  maxWidthClass = 'max-w-5xl',
}: {
  maxWidthClass?: string;
}) {
  return (
    <section className={`${maxWidthClass} mx-auto px-5 sm:px-8 pt-10 sm:pt-12 pb-2`}>
      <div className="rounded-2xl sm:rounded-3xl bg-[#E7EFEA] border-2 border-[#173D32] p-6 sm:p-8 lg:p-10 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#111B17] leading-snug">
              🛡️ Garantia de 7 dias sem perguntas
            </h2>
            <p className="text-sm sm:text-base text-[#1D2E27] leading-relaxed">{GUARANTEE_TEXT}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({
  onOpenLegal,
  onOpenLogin,
  darkBgClass = 'bg-[#173D32]',
  accentHoverClass = 'hover:text-[#C3F28B]',
}: {
  onOpenLegal: (tab: LegalTab) => void;
  onOpenLogin?: () => void;
  darkBgClass?: string;
  accentHoverClass?: string;
}) {
  const cleanSupportEmail = SUPPORT_EMAIL.trim();

  return (
    <footer className={`${darkBgClass} border-t border-white/10`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-col items-center justify-center gap-2.5 text-center">
        <p className="text-xs font-medium text-white/80">Produto vendido e entregue pela Hotmart</p>

        {cleanSupportEmail && (
          <p className="text-xs text-white/75">
            Suporte:{' '}
            <a
              href={`mailto:${cleanSupportEmail}`}
              className={`underline ${accentHoverClass} transition-colors`}
            >
              {cleanSupportEmail}
            </a>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 sm:gap-x-5 text-[11px] sm:text-xs font-medium text-white/85">
          <button
            type="button"
            onClick={() => onOpenLegal('termos')}
            className={`${accentHoverClass} transition-colors whitespace-nowrap`}
          >
            Termos de Uso
          </button>
          <span aria-hidden="true" className="text-white/35">
            ·
          </span>
          <button
            type="button"
            onClick={() => onOpenLegal('privacidade')}
            className={`${accentHoverClass} transition-colors whitespace-nowrap`}
          >
            Privacidade
          </button>
          <span aria-hidden="true" className="text-white/35">
            ·
          </span>
          <button
            type="button"
            onClick={() => onOpenLegal('contato')}
            className={`${accentHoverClass} transition-colors whitespace-nowrap`}
          >
            Contato
          </button>
          {onOpenLogin && (
            <>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenLogin}
                className={`text-white/70 ${accentHoverClass} transition-colors whitespace-nowrap`}
              >
                Já sou aluno
              </button>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
