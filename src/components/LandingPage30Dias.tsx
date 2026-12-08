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
import { trackViewContent } from '../lib/checkoutLinks.ts';
import {
  AfterPaymentSection,
  APP_SHOTS,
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
    text: 'São 19h, você abre a geladeira… e nada parece virar uma refeição.',
  },
  {
    icon: Trash2,
    text: 'Verdura murcha, frango esquecido: comida (e dinheiro) indo pro lixo toda semana.',
  },
  {
    icon: ShoppingBag,
    text: 'Cansada, acaba pedindo delivery de novo — e a conta do mês só aumenta.',
  },
];

const HOW_IT_WORKS = [
  {
    icon: Camera,
    text: '1. Diga o que tem em casa (ou tire uma foto da geladeira)',
    shot: APP_SHOTS[0],
  },
  {
    icon: ChefHat,
    text: '2. Receba receitas e o cardápio da semana',
    shot: APP_SHOTS[1],
  },
  {
    icon: ClipboardList,
    text: '3. Gere a lista de compras só com o que falta',
    shot: APP_SHOTS[2],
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
  const viewContentTrackedRef = useRef<string | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (viewContentTrackedRef.current === viewContentName) return;
    viewContentTrackedRef.current = viewContentName;
    trackViewContent(viewContentName, 19);
  }, [viewContentName]);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    const tryPlay = () => {
      video.muted = true;
      video.defaultMuted = true;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    };

    tryPlay();

    const handleCanPlay = () => {
      if (video.paused) {
        tryPlay();
      }
    };

    video.addEventListener('canplay', handleCanPlay);
    return () => {
      video.removeEventListener('canplay', handleCanPlay);
    };
  }, []);

  const scrollToPlans = () => {
    const el = document.getElementById('planos');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] pb-20 md:pb-0">
      {/* Top Bar minimalista para página de anúncios */}
      <header className="sticky top-0 z-40 bg-[#0F3D2E] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <a
            href="#inicio-30dias"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            NUTRIX
          </a>

          <button
            type="button"
            onClick={scrollToPlans}
            className="px-4 py-2 rounded-xl bg-[#B8E63C] text-[#0F3D2E] text-xs sm:text-sm font-bold hover:bg-[#A6D62D] transition-colors whitespace-nowrap shrink-0"
          >
            Ver planos
          </button>
        </div>
      </header>

      {/* HERO alinhado ao anúncio em vídeo */}
      <section
        id="inicio-30dias"
        className="max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-12 sm:pt-10 sm:pb-16"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-x-10 lg:gap-y-5 items-center">
          {/* Título e subtítulo */}
          <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:self-end space-y-4 text-left">
            <h1 className="font-display text-[1.85rem] sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#111B17] leading-[1.14] text-balance">
              Abre a geladeira e não sabe o que fazer pro jantar?
            </h1>

            <p className="text-[15px] sm:text-lg text-[#455750] leading-relaxed">
              O NUTRIX transforma o que você já tem em casa em receitas prontas, monta o cardápio
              da semana e a lista de compras só com o que falta. Menos desperdício, menos delivery,
              mais dinheiro no bolso.
            </p>
          </div>

          {/* Vídeo vertical em moldura de celular (no celular: logo abaixo do título/subtítulo e acima do botão) */}
          <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 flex justify-center">
            <div className="w-full max-w-[240px] sm:max-w-[260px] lg:max-w-[300px] rounded-[32px] overflow-hidden border-[6px] border-[#0F3D2E] bg-[#0F3D2E] shadow-[0_20px_50px_rgba(15,61,46,0.18)]">
              <video
                ref={heroVideoRef}
                src="/comecar/demo.mp4"
                poster="/comecar/poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Demonstração do app NUTRIX funcionando no celular"
                className="w-full aspect-[9/16] object-cover block"
              />
            </div>
          </div>

          {/* CTA + bônus PDF + linha de garantia */}
          <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 lg:self-start space-y-3 text-left">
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

            <p className="text-xs text-[#52635B] font-medium leading-relaxed">
              A partir de R$&nbsp;19,00/mês · Cancele quando quiser · 🛡️ {GUARANTEE_TEXT}
            </p>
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
                  <p className="font-display text-base sm:text-[17px] font-semibold text-[#111B17] leading-snug">
                    {item.text}
                  </p>
                </li>
              );
            })}
          </ul>

          <p className="mt-7 pt-6 border-t border-[#E5ECE8] font-display text-base sm:text-lg font-semibold text-[#0F3D2E] leading-snug text-center max-w-2xl mx-auto text-balance">
            Não é falta de vontade. É falta de um plano simples — e é isso que o NUTRIX faz por
            você.
          </p>
        </div>
      </section>

      {/* SEÇÃO DINHEIRO */}
      <DeliveryCalloutSection maxWidthClass="max-w-4xl" />

      {/* COMO FUNCIONA (3 PASSOS + 3 CAPTURAS DO APP) */}
      <section
        id="como-funciona-30dias"
        className="bg-white border-y border-[#E1E8E4] py-12 sm:py-16"
      >
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
            Como funciona
          </h2>

          <ol className="mt-8 space-y-6 sm:space-y-8">
            {HOW_IT_WORKS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.text}
                  className="rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-center"
                >
                  <div className="md:col-span-7 flex items-start gap-4">
                    <div className="w-11 h-11 rounded-xl bg-[#0F3D2E] text-[#B8E63C] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-display text-lg sm:text-xl font-bold text-[#111B17] leading-snug">
                        {step.text}
                      </p>
                      {SHOW_APP_SHOTS && step.shot && (
                        <p className="text-xs sm:text-sm text-[#455750]">{step.shot.label}</p>
                      )}
                    </div>
                  </div>

                  {SHOW_APP_SHOTS && step.shot && (
                    <div className="md:col-span-5 flex justify-center md:justify-end">
                      <figure className="w-full max-w-[230px] sm:max-w-[250px] rounded-2xl overflow-hidden border border-[#C5D5CC] bg-white shadow-xs">
                        <img
                          src={step.shot.src}
                          alt={step.shot.alt}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[9/16] object-cover block bg-[#E7EFEA]"
                        />
                        <figcaption className="px-3 py-2 text-xs font-semibold text-[#0F3D2E] text-center">
                          {step.shot.label}
                        </figcaption>
                      </figure>
                    </div>
                  )}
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

      {/* Footer unificado com link discreto "Já sou aluno" */}
      <LandingFooter
        onOpenLegal={onOpenLegal}
        onOpenLogin={onOpenLogin}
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
