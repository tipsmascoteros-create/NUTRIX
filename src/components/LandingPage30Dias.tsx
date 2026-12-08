import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Refrigerator,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import heroImg800 from '../assets/images/nutrix-hero-800.webp';
import heroImg1600 from '../assets/images/nutrix-hero-1600.webp';
import { trackViewContent } from '../lib/checkoutLinks.ts';
import {
  AfterPaymentSection,
  AppShotsGrid,
  DeliveryCalloutSection,
  GUARANTEE_TEXT,
  GuaranteeBannerSection,
  LandingFooter,
  SampleWeekSection,
  SHOW_APP_SHOTS,
  TestimonialsSection,
  UnifiedPlansSection,
  WELCOME_BONUS_TEXT,
} from './LandingSharedSections.tsx';
import type { LegalTab } from './LegalModal.tsx';

interface LandingPage30DiasProps {
  onOpenLogin: () => void;
  onOpenLegal: (tab: LegalTab) => void;
  viewContentName?: string;
}

const PAIN_POINTS = [
  {
    icon: Refrigerator,
    text: 'Abre a geladeira e não sabe o que fazer',
  },
  {
    icon: Trash2,
    text: 'Compra demais e joga comida fora',
  },
  {
    icon: ShoppingBag,
    text: 'No fim, acaba pedindo delivery de novo',
  },
];

const HOW_IT_WORKS = [
  {
    icon: Camera,
    text: '1. Diga o que tem em casa (ou tire uma foto da geladeira)',
  },
  {
    icon: ChefHat,
    text: '2. Receba receitas e o cardápio da semana',
  },
  {
    icon: ClipboardList,
    text: '3. Gere a lista de compras só com o que falta',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Posso cancelar quando quiser?',
    a: 'Sim. Você pode cancelar sua assinatura a qualquer momento direto pela Hotmart, sem fidelidade e sem multa.',
  },
  {
    q: 'O que recebo ao assinar?',
    a: 'Você escolhe entre o plano Básico (a partir de R$ 15,83/mês no anual ou R$ 19,00/mês) ou Premium (a partir de R$ 30,83/mês no anual ou R$ 37,00/mês) e ainda recebe como bônus de boas-vindas o Cardápio Econômico de 30 Dias em PDF.',
  },
  {
    q: 'Como recebo o acesso e o PDF bônus?',
    a: 'Logo após a confirmação do pagamento pela Hotmart, você recebe o e-mail de acesso. É só entrar no app com o mesmo e-mail da compra e baixar seu PDF bônus.',
  },
  {
    q: 'Posso pagar com Pix?',
    a: 'Sim, Pix ou cartão de crédito pela Hotmart.',
  },
  {
    q: 'E se eu não gostar?',
    a: GUARANTEE_TEXT,
  },
];

export function LandingPage30Dias({
  onOpenLogin,
  onOpenLegal,
  viewContentName = 'NUTRIX 30 Dias LP',
}: LandingPage30DiasProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const viewContentTrackedRef = useRef<string | null>(null);

  useEffect(() => {
    if (viewContentTrackedRef.current === viewContentName) return;
    viewContentTrackedRef.current = viewContentName;
    trackViewContent(viewContentName, 19);
  }, [viewContentName]);

  const scrollToPlans = () => {
    const el = document.getElementById('planos');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] pb-20 md:pb-0">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 bg-[#0F3D2E] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-6">
          <a
            href="#inicio-30dias"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            NUTRIX
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80">
            <a
              href="#como-funciona-30dias"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              Como funciona
            </a>
            <a
              href="#exemplo-semana"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              Exemplo
            </a>
            <a
              href="#planos"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              Planos
            </a>
            <a
              href="#faq-30dias"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              Dúvidas
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenLogin}
            className="px-3.5 py-2 rounded-xl border border-white/25 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            Já sou aluno
          </button>
        </div>
      </header>

      {/* HERO */}
      <section
        id="inicio-30dias"
        className="max-w-5xl mx-auto px-5 sm:px-8 pt-7 pb-12 sm:pt-12 sm:pb-16"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-5 text-left">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#111B17] leading-[1.12] text-balance">
              Sua família comendo bem, gastando menos no mercado.
            </h1>

            <p className="text-base sm:text-lg text-[#455750] leading-relaxed">
              O NUTRIX monta o cardápio da semana com o que você já tem em casa e gera a lista de
              compras só com o que falta. Sem desperdício, sem delivery de última hora.
            </p>

            <div className="pt-1 space-y-3">
              <button
                type="button"
                onClick={scrollToPlans}
                className="w-full sm:w-auto px-7 py-4 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-sm sm:text-base hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm text-center"
              >
                <span>QUERO COMEÇAR AGORA</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <p className="rounded-xl bg-[#E7EFEA] border border-[#C5D5CC] px-3.5 py-2.5 text-xs text-[#0F3D2E] font-medium leading-relaxed">
                {WELCOME_BONUS_TEXT}
              </p>

              <p className="text-xs text-[#52635B] font-medium">
                A partir de R$&nbsp;19,00/mês · Cancele quando quiser · 🛡️ {GUARANTEE_TEXT}
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            {SHOW_APP_SHOTS ? (
              <AppShotsGrid eager />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#0F3D2E]">
                {!heroImgFailed ? (
                  <img
                    src={heroImg1600}
                    srcSet={`${heroImg800} 800w, ${heroImg1600} 1600w`}
                    sizes="(max-width: 1024px) 100vw, 520px"
                    alt="NUTRIX — Cardápio da semana e receitas com o que você já tem em casa"
                    width={1600}
                    height={900}
                    loading="eager"
                    fetchPriority="high"
                    decoding="sync"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-auto block object-cover"
                  />
                ) : (
                  <div className="aspect-[16/9] bg-gradient-to-br from-[#0F3D2E] to-[#1A5844] flex flex-col items-center justify-center p-8 text-center text-white">
                    <p className="font-display text-2xl font-bold text-[#B8E63C]">NUTRIX</p>
                    <p className="text-sm text-white/85 mt-2 max-w-xs">
                      Cardápio semanal e lista de compras inteligente no seu celular.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SEÇÃO DOR */}
      <section className="bg-white border-y border-[#E1E8E4] py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
            Você se identifica?
          </h2>

          <ul className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {PAIN_POINTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.text}
                  className="rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#0F3D2E] text-[#B8E63C] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="font-display text-base sm:text-lg font-semibold text-[#111B17] leading-snug">
                    {item.text}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* SEÇÃO DINHEIRO */}
      <DeliveryCalloutSection maxWidthClass="max-w-4xl" />

      {/* COMO FUNCIONA (3 PASSOS) */}
      <section
        id="como-funciona-30dias"
        className="bg-white border-y border-[#E1E8E4] py-12 sm:py-16"
      >
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
            Como funciona
          </h2>

          <ol className="mt-7 divide-y divide-[#E1E8E4] border-y border-[#E1E8E4]">
            {HOW_IT_WORKS.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.text} className="py-5 sm:py-6 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#E7EFEA] text-[#0F3D2E] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="font-display text-lg sm:text-xl font-semibold text-[#111B17] leading-snug">
                    {step.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* VEJA UMA SEMANA DE EXEMPLO */}
      <SampleWeekSection id="exemplo-semana" maxWidthClass="max-w-4xl" />

      {/* PLANOS UNIFICADOS (mesmos cards, preços e links da página principal) */}
      <UnifiedPlansSection id="planos" maxWidthClass="max-w-5xl" />

      {/* O QUE ACONTECE DEPOIS DE PAGAR */}
      <AfterPaymentSection maxWidthClass="max-w-4xl" />

      {/* DEPOIMENTOS (somente se SHOW_TESTIMONIALS = true e TESTIMONIALS tiver itens) */}
      <TestimonialsSection maxWidthClass="max-w-5xl" />

      {/* GARANTIA */}
      <GuaranteeBannerSection maxWidthClass="max-w-4xl" />

      {/* FAQ */}
      <section id="faq-30dias" className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] mb-7">
          Perguntas frequentes
        </h2>

        <div className="divide-y divide-[#DCE4DF] border-y border-[#DCE4DF]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left py-1"
                >
                  <span className="font-display text-base sm:text-lg font-semibold text-[#111B17]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#0F3D2E] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-sm sm:text-base text-[#455750] leading-relaxed pr-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer unificado */}
      <LandingFooter
        onOpenLegal={onOpenLegal}
        darkBgClass="bg-[#0F3D2E]"
        accentHoverClass="hover:text-[#B8E63C]"
      />

      {/* Mobile Fixed Bottom Bar (compact) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F3D2E]/95 backdrop-blur-md border-t border-white/15 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-bold text-white tabular-nums whitespace-nowrap">
              A partir de R$&nbsp;19/mês
            </p>
            <p className="text-[11px] text-white/80 whitespace-nowrap">
              Cancele quando quiser
            </p>
          </div>
          <button
            type="button"
            onClick={scrollToPlans}
            className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-xs hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>Ver planos</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
