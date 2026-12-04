import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react';
import heroImg800 from '../assets/images/nutrix-hero-800.webp';
import heroImg1600 from '../assets/images/nutrix-hero-1600.webp';
import {
  getCheckout30DiasUrl,
  track30DiasInitiateCheckout,
  track30DiasViewContent,
} from '../config/offers.ts';
import type { LegalTab } from './LegalModal.tsx';

interface LandingPage30DiasProps {
  onOpenLogin: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

const PAIN_POINTS = [
  'Abre a geladeira e não sabe o que fazer',
  'Compra demais e joga comida fora',
  'No fim, acaba pedindo delivery de novo',
];

const HOW_IT_WORKS = [
  '1. Diga o que tem em casa (ou tire uma foto da geladeira)',
  '2. Receba receitas e o cardápio da semana',
  '3. Gere a lista de compras só com o que falta',
];

const DELIVERABLES = [
  '✅ 30 dias de acesso completo ao app NUTRIX',
  '✅ Cardápio de 30 dias em PDF com lista de compras por semana',
  '✅ Receitas com calorias, macros e custo estimado',
  '✅ Garantia de 7 dias: não gostou, devolvemos seu dinheiro',
];

const FAQ_ITEMS = [
  {
    q: 'É uma assinatura?',
    a: 'Não. Você paga uma única vez R$ 19,90 e tem 30 dias de acesso. Nada é cobrado depois.',
  },
  {
    q: 'O que acontece depois dos 30 dias?',
    a: 'Você decide se quer continuar, a partir de R$ 15,83/mês no plano anual. Se não quiser, o acesso simplesmente termina.',
  },
  {
    q: 'Como recebo?',
    a: 'Na hora, no seu e-mail, logo após a confirmação do pagamento.',
  },
  {
    q: 'Posso pagar com Pix?',
    a: 'Sim, Pix ou cartão.',
  },
  {
    q: 'E se eu não gostar?',
    a: 'Você tem 7 dias de garantia para pedir o reembolso.',
  },
];

export function LandingPage30Dias({ onOpenLogin, onOpenLegal }: LandingPage30DiasProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const viewContentTrackedRef = useRef(false);

  const checkoutUrl = getCheckout30DiasUrl();

  useEffect(() => {
    if (viewContentTrackedRef.current) return;
    viewContentTrackedRef.current = true;
    track30DiasViewContent();
  }, []);

  const handleCheckoutClick = (e: MouseEvent<HTMLAnchorElement>) => {
    track30DiasInitiateCheckout();
    // Preserve native behavior when user opens in a new tab with modifier keys
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    window.setTimeout(() => {
      window.location.assign(checkoutUrl);
    }, 150);
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] pb-24 md:pb-0">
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
              href="#o-que-recebe"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              O que inclui
            </a>
            <a
              href="#oferta-30dias"
              className="hover:text-[#B8E63C] transition-colors whitespace-nowrap shrink-0"
            >
              Valor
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
            <p className="text-xs sm:text-sm font-bold text-[#0F3D2E] tracking-tight">
              Pagamento único · R$&nbsp;19,90 · 30 dias de acesso
            </p>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#111B17] leading-[1.12] text-balance">
              Sua família comendo bem, gastando menos no mercado.
            </h1>

            <p className="text-base sm:text-lg text-[#455750] leading-relaxed">
              O NUTRIX monta o cardápio da semana com o que você já tem em casa e gera a lista de
              compras só com o que falta. Sem desperdício, sem delivery de última hora.
            </p>

            <div className="pt-1 space-y-2.5">
              <a
                href={checkoutUrl}
                onClick={handleCheckoutClick}
                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-[#0F3D2E] text-[#B8E63C] font-bold text-sm sm:text-base hover:bg-[#0B2E22] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm text-center"
              >
                <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
              <p className="text-xs text-[#52635B] font-medium">
                Pagamento único · sem renovação automática · Pix ou cartão
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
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
                  <p className="font-display text-2xl font-bold text-[#B8E63C]">NUTRIX 30 Dias</p>
                  <p className="text-sm text-white/85 mt-2 max-w-xs">
                    Cardápio semanal e lista de compras inteligente no seu celular.
                  </p>
                </div>
              )}
            </div>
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
            {PAIN_POINTS.map((item, idx) => (
              <li
                key={item}
                className="rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] p-5 flex flex-col justify-between gap-3"
              >
                <span className="font-mono text-xs font-semibold text-[#0F3D2E] tabular-nums">
                  0{idx + 1}.
                </span>
                <p className="font-display text-base sm:text-lg font-semibold text-[#111B17] leading-snug">
                  {item}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* SEÇÃO DINHEIRO */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="rounded-3xl bg-[#0F3D2E] text-white px-6 py-9 sm:px-12 sm:py-12 text-center">
          <p className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold leading-snug text-balance max-w-2xl mx-auto">
            Um único delivery pode custar mais do que o{' '}
            <span className="text-[#B8E63C]">NUTRIX 30 Dias</span> inteiro.
          </p>
        </div>
      </section>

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
            {HOW_IT_WORKS.map((step) => (
              <li key={step} className="py-5 sm:py-6">
                <p className="font-display text-lg sm:text-xl font-semibold text-[#111B17] leading-snug">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* O QUE VOCÊ RECEBE */}
      <section id="o-que-recebe" className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 pb-6 sm:pt-16">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
          O que você recebe
        </h2>

        <ul className="mt-6 space-y-3.5">
          {DELIVERABLES.map((item) => (
            <li
              key={item}
              className="rounded-2xl bg-white border border-[#DCE4DF] px-5 py-4 text-sm sm:text-base font-medium text-[#111B17] leading-snug"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* CAIXA DE PREÇO */}
      <section id="oferta-30dias" className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <div className="rounded-3xl bg-[#0F3D2E] text-white p-7 sm:p-11 text-center shadow-sm">
          <p className="text-xs sm:text-sm font-semibold text-[#B8E63C]">NUTRIX 30 Dias</p>

          <p className="mt-3 font-display text-5xl sm:text-6xl font-bold tracking-tight tabular-nums text-white">
            R$&nbsp;19,90
          </p>

          <p className="mt-3 text-sm sm:text-base text-white/85">
            pagamento único · sem renovação automática · Pix ou cartão
          </p>

          <div className="mt-7 flex justify-center">
            <a
              href={checkoutUrl}
              onClick={handleCheckoutClick}
              className="w-full sm:w-auto px-7 py-4 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-sm sm:text-base hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm"
            >
              <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
          </div>

          <div className="mt-6 pt-5 border-t border-white/15 inline-flex items-center justify-center gap-2 text-xs text-white/80">
            <ShieldCheck className="w-4 h-4 text-[#B8E63C] shrink-0" />
            <span>Pagamento seguro via Hotmart · Garantia de 7 dias</span>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq-30dias" className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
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

      {/* Quiet Footer */}
      <footer className="bg-[#0F3D2E] border-t border-white/10 mt-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-5 flex items-center justify-center">
          <div className="flex flex-nowrap items-center justify-center gap-2.5 sm:gap-5 text-[11px] sm:text-xs font-medium text-white/85 whitespace-nowrap">
            <button
              type="button"
              onClick={() => onOpenLegal('termos')}
              className="hover:text-[#B8E63C] transition-colors"
            >
              Termos de Uso
            </button>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacidade')}
              className="hover:text-[#B8E63C] transition-colors"
            >
              Política de Privacidade (LGPD)
            </button>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('contato')}
              className="hover:text-[#B8E63C] transition-colors"
            >
              Contato
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom CTA */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F3D2E]/95 backdrop-blur-md border-t border-white/15 px-4 py-2.5">
        <a
          href={checkoutUrl}
          onClick={handleCheckoutClick}
          className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-xs sm:text-sm hover:bg-[#A6D62D] transition-colors flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
        >
          <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </a>
      </div>
    </div>
  );
}
