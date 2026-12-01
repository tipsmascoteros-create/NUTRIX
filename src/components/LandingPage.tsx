import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';
import heroImg800 from '../assets/images/nutrix-hero-800.webp';
import heroImg1600 from '../assets/images/nutrix-hero-1600.webp';
import {
  getHotmartCheckoutUrl,
  HOTMART_CHECKOUT_URLS,
  trackFreeTrialLead,
  trackPlanCheckoutClick,
  type BillingCycle,
  type CheckoutPlan,
} from '../lib/checkoutLinks.ts';
import type { LegalTab } from './LegalModal.tsx';

const AppShowcaseCarousel = lazy(() =>
  import('./AppShowcaseCarousel.tsx').then((m) => ({ default: m.AppShowcaseCarousel })),
);

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function ShieldCheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ProblemAlertIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function DatabaseCheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

const PRE_CHECKOUT_SKIPPED_KEY = 'nutrix_pre_checkout_modal_skipped';

function hasSkippedPreCheckoutModal(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(PRE_CHECKOUT_SKIPPED_KEY) === '1';
  } catch {
    return false;
  }
}

function markPreCheckoutModalSkipped(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PRE_CHECKOUT_SKIPPED_KEY, '1');
  } catch {
    // Ignore storage errors (e.g., restricted private mode)
  }
}

function DeferredDemoVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const video = videoRef.current;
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

    if (typeof IntersectionObserver === 'undefined') {
      isVisibleRef.current = true;
      tryPlay();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          tryPlay();
        } else {
          video.pause();
        }
      },
      { threshold: 0.3 },
    );

    const handleCanPlay = () => {
      if (isVisibleRef.current && video.paused) {
        tryPlay();
      }
    };

    observer.observe(video);
    video.addEventListener('canplay', handleCanPlay);

    return () => {
      observer.disconnect();
      video.removeEventListener('canplay', handleCanPlay);
    };
  }, []);

  return (
    <figure className="mt-8 flex flex-col items-center">
      <div className="w-[80%] max-w-[360px] mx-auto rounded-[28px] overflow-hidden border-[5px] border-[#111B17]/90 bg-[#173D32] shadow-[0_20px_50px_rgba(17,27,23,0.18)]">
        <video
          ref={videoRef}
          src="/media/nutrix-demo.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/media/nutrix-demo-poster.webp"
          width={720}
          height={1280}
          aria-label="Demonstração real do Chef NUTRIX"
          className="w-full aspect-[9/16] object-cover block"
        />
      </div>
      <figcaption className="mt-3 text-xs sm:text-sm font-medium text-[#52635B] text-center">
        Demonstração real do Chef NUTRIX
      </figcaption>
    </figure>
  );
}

interface LandingPageProps {
  onStartBasic: () => void;
  onStartPremium: () => void;
  onOpenLogin: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

const PROBLEMS = [
  {
    num: '1.',
    title: 'Você abre a geladeira e não sabe o que preparar.',
    desc: 'Tem ingredientes, mas falta ideia de como combiná-los para montar uma refeição.',
  },
  {
    num: '2.',
    title: 'Você compra alimentos e acaba desperdiçando.',
    desc: 'Verduras, frutas e outros ingredientes ficam esquecidos até perderem a validade.',
  },
  {
    num: '3.',
    title: 'O dinheiro parece desaparecer no supermercado.',
    desc: 'Você compra, compra e nem sempre consegue entender quanto está gastando com cada refeição.',
  },
  {
    num: '4.',
    title: 'Você quer comer melhor, mas falta tempo.',
    desc: 'Entre trabalho, casa e compromissos, planejar a alimentação acaba ficando para depois.',
  },
  {
    num: '5.',
    title: 'Você quer equilibrar melhor suas refeições.',
    desc: 'Mas calcular calorias, proteínas e outros nutrientes manualmente é cansativo.',
  },
  {
    num: '6.',
    title: 'Decidir o que cozinhar virou uma tarefa diária.',
    desc: 'Todos os dias a mesma pergunta: o que vamos comer hoje?',
  },
];

const DIFFERENTIATORS = [
  {
    num: '01.',
    title: 'Descubra o que preparar com o que você já tem',
    desc: 'Encontre sugestões de receitas usando os ingredientes disponíveis na sua geladeira e despensa.',
    highlights: 'Receitas personalizadas, filtros por tempo, preferências e restrições alimentares.',
  },
  {
    num: '02.',
    title: 'Tenha sua despensa sempre sob controle',
    desc: 'Saiba o que você tem em casa, acompanhe quantidades e receba alertas sobre alimentos próximos do vencimento.',
    highlights: 'Controle de estoque, fotografia de ingredientes e alertas de validade.',
  },
  {
    num: '03.',
    title: 'Entenda melhor o que coloca no prato',
    desc: 'Consulte calorias, proteínas, carboidratos, gorduras, fibras e outros nutrientes das suas receitas.',
    highlights: 'Informações nutricionais e ajuste de porções.',
  },
  {
    num: '04.',
    title: 'Planeje suas refeições e compras com facilidade',
    desc: 'Organize café da manhã, almoço, lanche e jantar e gere uma lista de compras considerando o que já existe na sua despensa.',
    highlights: 'Planejamento semanal e lista de compras integrada.',
  },
  {
    num: '05.',
    title: 'Aproveite melhor seu dinheiro e evite desperdícios',
    desc: 'Acompanhe o custo das refeições, organize seu orçamento e encontre alternativas econômicas para seus ingredientes.',
    highlights: 'Custo por porção, orçamento semanal e sistema Zero Desperdício.',
  },
];

const FAQS = [
  {
    q: 'Posso testar antes de pagar?',
    a: 'Sim! Você pode criar sua conta grátis agora mesmo, sem cartão de crédito, cadastrar até 10 ingredientes que tem em casa e gerar 3 receitas personalizadas com o Chef NUTRIX antes de decidir assinar um plano.',
  },
  {
    q: 'E se eu não gostar?',
    a: 'Você tem a Garantia Geladeira Inteligente: 7 dias para usar o NUTRIX. Se não conseguir preparar pelo menos 3 refeições com o que já tinha em casa, ou simplesmente não gostar, é só solicitar o reembolso pela Hotmart e devolvemos 100% do valor. Sem perguntas.',
  },
  {
    q: 'O que é o NUTRIX?',
    a: 'O NUTRIX é uma plataforma de organização alimentar que ajuda você a descobrir receitas com os ingredientes que tem em casa, controlar sua despensa, acompanhar informações nutricionais, planejar refeições e organizar seus gastos com alimentação.',
  },
  {
    q: 'Preciso entender de nutrição para usar o NUTRIX?',
    a: 'Não. A plataforma foi pensada para facilitar sua rotina, apresentando sugestões de receitas e informações nutricionais de forma organizada e prática.',
  },
  {
    q: 'Como funcionam as sugestões de receitas?',
    a: 'Você informa os ingredientes disponíveis e suas preferências. A plataforma utiliza essas informações para apresentar sugestões de receitas compatíveis com o que você tem em casa e com os filtros disponíveis.',
  },
  {
    q: 'Posso usar o NUTRIX pelo celular?',
    a: 'Sim, desde que a versão disponibilizada da plataforma seja compatível com seu dispositivo e navegador. Você poderá acessar sua conta sem precisar utilizar um computador.',
  },
  {
    q: 'Qual a diferença entre o Básico e o Premium?',
    a: 'O Básico oferece as ferramentas essenciais para organizar sua alimentação. O Premium amplia os recursos, incluindo reconhecimento de ingredientes por fotografia, despensa ilimitada, planejamento semanal automático e funcionalidades adicionais.',
  },
  {
    q: 'Posso cancelar minha assinatura?',
    a: 'Sim. Você pode cancelar sua assinatura a qualquer momento pela Hotmart, sem fidelidade. Além disso, você conta com a Garantia Geladeira Inteligente de 7 dias: se não conseguir preparar pelo menos 3 refeições com o que já tinha em casa, ou simplesmente não gostar, devolvemos 100% do valor sem perguntas.',
  },
  {
    q: 'As informações nutricionais são precisas?',
    a: 'Os valores são estimativas calculadas a partir dos ingredientes, quantidades e dados nutricionais utilizados pela plataforma. Podem variar conforme marcas, preparações e porções. Não substituem uma avaliação nutricional profissional.',
  },
  {
    q: 'Como funciona o reconhecimento de ingredientes por fotografia?',
    a: 'Você fotografa os alimentos da geladeira ou bancada. O NUTRIX apresenta os itens identificados para que você revise e confirme antes de salvá-los.',
  },
  {
    q: 'Meus dados estão protegidos?',
    a: 'Consulte nossa Política de Privacidade para conhecer as medidas de proteção e o tratamento dos seus dados pessoais.',
  },
];

export function LandingPage({
  onStartBasic,
  onOpenLogin,
  onOpenLegal,
}: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [pendingCheckout, setPendingCheckout] = useState<{
    plan: CheckoutPlan;
    billingCycle: BillingCycle;
  } | null>(null);
  const [preCheckoutSkipped, setPreCheckoutSkipped] = useState<boolean>(() =>
    hasSkippedPreCheckoutModal(),
  );

  const isAnnual = billingCycle === 'annual';

  useEffect(() => {
    if (!pendingCheckout) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingCheckout(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingCheckout]);

  const handleStartFreeTrial = () => {
    trackFreeTrialLead();
    onStartBasic();
  };

  const handlePlanCheckoutLinkClick = (
    plan: CheckoutPlan,
    cycle: BillingCycle,
    event: MouseEvent<HTMLAnchorElement>,
  ) => {
    if (!preCheckoutSkipped && !hasSkippedPreCheckoutModal()) {
      event.preventDefault();
      setPendingCheckout({ plan, billingCycle: cycle });
      return;
    }
    trackPlanCheckoutClick(plan, cycle);
  };

  const handleTryFreeFromModal = () => {
    setPendingCheckout(null);
    handleStartFreeTrial();
  };

  const handleContinueToHotmart = (plan: CheckoutPlan, cycle: BillingCycle) => {
    markPreCheckoutModalSkipped();
    setPreCheckoutSkipped(true);
    trackPlanCheckoutClick(plan, cycle);
    setPendingCheckout(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#173D32]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#inicio"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            NUTRIX
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80">
            <a href="#como-funciona" className="hover:text-[#C3F28B] transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#recursos" className="hover:text-[#C3F28B] transition-colors whitespace-nowrap shrink-0">
              Recursos
            </a>
            <a href="#planos" className="hover:text-[#C3F28B] transition-colors whitespace-nowrap shrink-0">
              Planos
            </a>
            <a href="#duvidas" className="hover:text-[#C3F28B] transition-colors whitespace-nowrap shrink-0">
              Dúvidas
            </a>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 mr-1 sm:mr-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="text-xs sm:text-sm font-semibold text-white hover:text-[#C3F28B] transition-colors whitespace-nowrap shrink-0"
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={handleStartFreeTrial}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#C3F28B] text-[#0F2B23] text-xs font-bold hover:bg-[#B1E872] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Testar grátis</span>
              <span className="hidden sm:inline">TESTAR GRÁTIS — 3 receitas, sem cartão</span>
            </button>
          </div>
        </div>
      </header>

      {/* SEÇÃO 1 — HERO */}
      <section id="inicio" className="max-w-7xl mx-auto px-5 sm:px-8 pt-5 pb-12 lg:pt-8 lg:pb-16">
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold tracking-tight text-[#111B17] leading-[1.12] text-balance max-w-3xl">
            Chega de abrir a geladeira e não saber o que preparar!
          </h1>
          <div className="mt-7 w-full max-w-3xl overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white">
            <img
              src={heroImg1600}
              srcSet={`${heroImg800} 800w, ${heroImg1600} 1600w`}
              sizes="(max-width: 768px) 100vw, 768px"
              alt="NUTRIX — Sua alimentação, mais inteligente"
              width={1600}
              height={900}
              loading="eager"
              fetchPriority="high"
              decoding="sync"
              className="w-full h-auto block"
            />
          </div>
          <p className="mt-6 text-base sm:text-lg italic text-[#455750] leading-[1.35] max-w-2xl">
            <strong className="font-bold text-[#111B17]">Conheça o NUTRIX</strong>: a plataforma
            que ajuda você a descobrir receitas com o que já tem em casa, organizar sua despensa,
            planejar suas refeições e economizar nas compras
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleStartFreeTrial}
              className="px-6 py-3.5 rounded-xl bg-[#173D32] text-white font-bold text-sm sm:text-base hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm"
            >
              <span>TESTAR GRÁTIS — 3 receitas, sem cartão</span>
              <ArrowRightIcon className="w-4 h-4 text-[#C3F28B] shrink-0" />
            </button>
            <span className="text-xs sm:text-sm font-medium text-[#52635B]">
              Sem cartão de crédito · Gostou? Assine com garantia de 7 dias
            </span>
          </div>
        </div>
      </section>

      {/* SEÇÃO 2 — IDENTIFICAÇÃO DO PROBLEMA */}
      <section className="bg-white border-y border-[#E1E8E4] py-10 lg:py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-3xl">
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#111B17] leading-tight text-balance">
              Você também sente que organizar a alimentação dá mais trabalho do que deveria?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#455750] leading-snug max-w-2xl">
              Se todos os dias você enfrenta alguma dessas situações, saiba que não precisa
              continuar fazendo tudo do jeito mais difícil.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
            {PROBLEMS.map((problem) => (
              <div
                key={problem.num}
                className="pt-3.5 border-t border-[#E1E8E4] flex items-start gap-2.5"
              >
                <ProblemAlertIcon className="w-4 h-4 text-[#C97D45] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm sm:text-[15px] font-semibold text-[#111B17] leading-snug">
                    {problem.title}
                  </p>
                  <p className="text-sm text-[#455750] leading-snug">{problem.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] px-5 py-4 sm:px-7 sm:py-5">
            <p className="font-display text-base sm:text-lg font-semibold text-[#173D32] leading-snug text-center max-w-3xl mx-auto">
              E se você pudesse organizar tudo isso em um só lugar, sem depender de planilhas,
              anotações espalhadas ou improvisos todos os dias?
            </p>
          </div>
        </div>
      </section>

      {/* SEÇÃO 3 — APRESENTAÇÃO DA SOLUÇÃO */}
      <section id="recursos" className="max-w-5xl mx-auto px-5 sm:px-8 pt-12 pb-12 lg:pt-16 lg:pb-16">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#111B17] leading-tight text-balance">
            Conheça o NUTRIX: muito mais do que receitas, uma nova forma de organizar sua
            alimentação.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#455750] leading-[1.4] max-w-2xl mx-auto">
            O NUTRIX é uma plataforma inteligente que ajuda você a aproveitar melhor os alimentos
            que já tem em casa, descobrir novas receitas, acompanhar informações nutricionais,
            planejar suas refeições e controlar seus gastos.
          </p>
        </div>

        <DeferredDemoVideo />

        <p className="mt-6 text-sm sm:text-base font-medium text-[#173D32] leading-[1.4] max-w-2xl mx-auto text-center">
          Tudo conectado em um só lugar, para que você tenha mais praticidade na cozinha, menos
          desperdício e mais controle sobre sua alimentação.
        </p>
      </section>

      {/* SEÇÃO 4 — PRÉVIA DO APP POR DENTRO (CARROSSEL DINÂMICO) */}
      <section id="como-funciona" className="bg-[#173D32] text-white py-7 lg:py-9 overflow-hidden min-h-[340px]">
        {/* Carrossel horizontal responsivo com telas reais do NUTRIX por dentro */}
        <Suspense fallback={<div className="h-[280px]" aria-hidden="true" />}>
          <AppShowcaseCarousel />
        </Suspense>
      </section>

      {/* SEÇÃO 5 — DIFERENCIAIS (5 pilares em grid editorial) */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
          {DIFFERENTIATORS.map((item, idx) => {
            const isBottomWide = idx >= 3;
            return (
              <article
                key={item.num}
                className={`bg-white border border-[#DCE4DF] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                  isBottomWide ? 'lg:col-span-3' : 'lg:col-span-2'
                }`}
              >
                <div className="space-y-2">
                  <p className="font-mono text-xs text-[#173D32] font-semibold">{item.num}</p>
                  <h3 className="font-display text-lg font-bold text-[#111B17] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#455750] leading-snug">{item.desc}</p>
                </div>
                <p className="pt-3 border-t border-[#E8EFEA] text-xs font-medium text-[#173D32] leading-snug">
                  {item.highlights}
                </p>
              </article>
            );
          })}
        </div>
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={handleStartFreeTrial}
            className="px-6 py-3 rounded-xl border border-[#173D32] bg-white text-[#173D32] font-semibold text-sm hover:bg-[#173D32] hover:text-white transition-colors inline-flex items-center justify-center gap-2"
          >
            <span>Testar grátis agora</span>
            <ArrowRightIcon className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* SEÇÃO 6 — BLOCO EMOCIONAL */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-14 lg:pb-20">
        <div className="rounded-3xl bg-[#173D32] text-white px-6 py-9 sm:px-12 sm:py-12">
          <div className="max-w-2xl mx-auto">
            <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-bold leading-tight text-balance text-center">
              Imagine ter sua alimentação muito mais organizada todos os dias
            </h2>

            <ul className="mt-7 space-y-3.5 text-sm sm:text-base text-white/95">
              {[
                'Saber o que preparar sem ficar horas pensando.',
                'Aproveitar melhor os alimentos que já comprou.',
                'Ter suas refeições planejadas com mais facilidade.',
                'Conhecer melhor os nutrientes do que você come.',
                'Fazer compras com mais planejamento e controle.',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 leading-snug">
                  <CheckIcon className="w-5 h-5 text-[#C3F28B] shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <p className="mt-7 pt-5 border-t border-white/15 font-display text-lg sm:text-xl font-bold text-[#C3F28B] text-center leading-snug">
              Tudo isso pode começar com o NUTRIX.
            </p>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={handleStartFreeTrial}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm sm:text-base hover:bg-[#B1E872] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm text-center"
              >
                <span>TESTAR GRÁTIS — 3 receitas, sem cartão</span>
                <ArrowRightIcon className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SEÇÃO 7 — PLANOS */}
      <section id="planos" className="bg-white border-y border-[#E1E8E4] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#173D32] mb-2">Transparência total</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111B17] text-balance">
              Escolha o plano ideal para a sua cozinha
            </h2>
            {isAnnual ? (
              <p className="mt-3 text-base text-[#455750] leading-snug">
                No plano anual o Básico sai por{' '}
                <strong className="font-bold text-[#111B17]">menos de R$&nbsp;0,53 por dia</strong>{' '}
                e o Premium por{' '}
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

          <div className="mb-8 rounded-2xl bg-[#F5F7F5] border border-[#DCE4DF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg font-bold text-[#173D32]">
                Ainda em dúvida? Comece grátis
              </p>
              <p className="text-sm text-[#455750] mt-0.5">
                Crie sua conta em 30 segundos e teste 3 receitas personalizadas com os ingredientes da sua casa — sem cartão de crédito.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartFreeTrial}
              className="px-5 py-2.5 rounded-xl border border-[#173D32] bg-white text-[#173D32] font-semibold text-sm hover:bg-[#173D32] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Criar conta grátis
            </button>
          </div>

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
                  2 meses grátis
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
                <h3 className="font-display text-2xl font-bold text-[#111B17] mt-1">
                  NUTRIX BÁSICO
                </h3>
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
                    <p className="text-xs text-[#3D5248]">
                      ou 6x de R$&nbsp;35,65 no cartão
                    </p>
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

                <ul className="mt-7 space-y-3 text-sm text-[#1D2E27]">
                  {[
                    'Perfil alimentar completo com alergias, restrições e orçamento',
                    'Até 30 ingredientes ativos organizados na sua despensa',
                    'Até 12 receitas personalizadas por semana no Chef',
                    'Calorias, proteínas, carboidratos, gorduras e fibras por porção',
                    'Ajuste dinâmico de porções, favoritos e avaliação de receitas',
                    'Lista de compras integrada aos ingredientes faltantes',
                    'Histórico completo das últimas 15 receitas salvas',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckIcon className="w-4 h-4 text-[#173D32] shrink-0 mt-0.5" />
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
                  onClick={(e) => handlePlanCheckoutLinkClick('basic', billingCycle, e)}
                  className="w-full py-3.5 px-5 rounded-xl bg-white border border-[#173D32] text-[#173D32] font-semibold text-sm hover:bg-[#173D32] hover:text-white transition-colors block text-center"
                >
                  {isAnnual ? 'ASSINAR BÁSICO ANUAL' : 'ASSINAR NUTRIX BÁSICO'}
                </a>
                <div className="rounded-xl bg-white/80 border border-[#C5D5CC] px-3.5 py-2.5 text-xs text-[#1D2E27] leading-snug text-center sm:text-left">
                  🛡️ <strong className="font-semibold">Garantia Geladeira Inteligente de 7 dias</strong> · 100% do seu dinheiro de volta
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
                    <p className="text-sm font-semibold text-white">
                      equivale a R$&nbsp;30,83/mês
                    </p>
                    <p className="text-xs text-white/80">
                      ou 6x de R$&nbsp;69,41 no cartão
                    </p>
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

                <ul className="mt-7 space-y-3 text-sm text-white/95">
                  {[
                    'Tudo do plano Básico, com geração ampliada de receitas no Chef',
                    'Reconhecimento de ingredientes por fotografia (geladeira e bancada)',
                    'Despensa ilimitada com alertas inteligentes de validade',
                    'Análise nutricional completa com micronutrientes e histórico ilimitado',
                    'Planejamento alimentar semanal automático (café, almoço, lanche e jantar)',
                    'Lista de compras automática descontando o estoque da despensa',
                    'Calculadora de custo por porção e substituições econômicas inteligentes',
                    'Painel Zero Desperdício e memória adaptativa de preferências',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckIcon className="w-4 h-4 text-[#C3F28B] shrink-0 mt-0.5" />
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
                  onClick={(e) => handlePlanCheckoutLinkClick('premium', billingCycle, e)}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm hover:bg-[#B1E872] transition-colors block text-center"
                >
                  {isAnnual ? 'QUERO O PREMIUM ANUAL' : 'QUERO MEU NUTRIX PREMIUM'}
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

          <div className="mt-8 pt-6 border-t border-[#E1E8E4] flex flex-wrap items-center justify-center gap-x-3 gap-y-2.5 text-xs sm:text-sm font-medium text-[#455750] text-center">
            <span className="inline-flex items-center gap-1.5">
              <DatabaseCheckIcon className="w-4 h-4 text-[#173D32] shrink-0" />
              <span>Dados nutricionais baseados na Tabela TACO (Unicamp)</span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[#9AB0A6]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <LockIcon className="w-4 h-4 text-[#173D32] shrink-0" />
              <span>Pagamento seguro via Hotmart</span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[#9AB0A6]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-[#173D32] shrink-0" />
              <span>Garantia de 7 dias</span>
            </span>
          </div>
        </div>
      </section>

      {/* SEÇÃO 7B — GARANTIA GELADEIRA INTELIGENTE */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-12 sm:pt-14 pb-2">
        <div className="rounded-2xl sm:rounded-3xl bg-[#E7EFEA] border-2 border-[#173D32] p-6 sm:p-8 lg:p-10 shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#111B17] leading-snug">
                🛡️ Garantia Geladeira Inteligente — 7 dias
              </h2>
              <p className="text-sm sm:text-base text-[#1D2E27] leading-relaxed">
                Use o NUTRIX por 7 dias. Se você não conseguir preparar pelo menos 3 refeições com
                o que já tinha em casa, ou simplesmente não gostar, devolvemos 100% do seu
                dinheiro. Sem perguntas, sem burocracia — é só um clique na Hotmart.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SEÇÃO 8 — PERGUNTAS FREQUENTES */}
      <section id="duvidas" className="max-w-4xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="mb-10">
          <p className="text-xs font-medium text-[#173D32] mb-2">Dúvidas frequentes</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111B17]">
            Perguntas respondidas com clareza
          </h2>
        </div>

        <div className="divide-y divide-[#DCE4DF] border-y border-[#DCE4DF]">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-1"
                >
                  <span className="font-display text-base sm:text-lg font-semibold text-[#111B17]">
                    {item.q}
                  </span>
                  <ChevronDownIcon
                    className={`w-5 h-5 text-[#173D32] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-[#455750] leading-relaxed pr-8">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SEÇÃO 9 — CTA FINAL */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-8 lg:pb-10">
        <div className="bg-[#173D32] text-white rounded-3xl p-7 sm:p-11 lg:p-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
            {[
              {
                title: 'Acesse pelo celular',
                desc: 'Organize sua alimentação diretamente pelo celular, sem depender de planilhas.',
              },
              {
                title: 'Seus dados com proteção',
                desc: 'Consulte nossa Política de Privacidade e saiba como suas informações são tratadas.',
              },
              {
                title: 'Assinatura transparente',
                desc: 'Conheça as condições do seu plano, os valores e as regras de cancelamento antes de contratar.',
              },
              {
                title: 'Tudo em um só lugar',
                desc: 'Receitas, despensa, planejamento e informações nutricionais integrados.',
              },
            ].map((item) => (
              <div key={item.title} className="border-t border-white/15 pt-4 space-y-1.5">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#C3F28B] leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-white/85 leading-snug">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-7 border-t border-white/15 flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleStartFreeTrial}
                className="w-full sm:w-auto px-7 py-4 rounded-xl bg-[#C3F28B] text-[#173D32] font-bold text-sm sm:text-base hover:bg-[#B1E872] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm text-center"
              >
                <span>TESTAR GRÁTIS — 3 receitas, sem cartão</span>
                <ArrowRightIcon className="w-4 h-4 shrink-0" />
              </button>
              <span className="text-xs text-white/75 text-center">
                Sem cartão de crédito · Gostou? Assine com garantia de 7 dias
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
              <a
                href={HOTMART_CHECKOUT_URLS.basic}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => handlePlanCheckoutLinkClick('basic', 'monthly', e)}
                className="w-full sm:w-auto px-6 py-3 rounded-xl border border-white/30 text-white font-semibold text-sm hover:bg-white/10 transition-colors text-center whitespace-nowrap"
              >
                Assinar Básico · R$&nbsp;19,00/mês
              </a>
              <a
                href={HOTMART_CHECKOUT_URLS.premium}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => handlePlanCheckoutLinkClick('premium', 'monthly', e)}
                className="w-full sm:w-auto px-6 py-3 rounded-xl border border-[#C3F28B]/75 text-[#C3F28B] font-bold text-sm hover:bg-[#C3F28B]/15 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span>QUERO MEU NUTRIX PREMIUM</span>
                <ArrowRightIcon className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#173D32] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-center">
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
      {/* Modal pré-checkout: convite para testar grátis antes de assinar */}
      {pendingCheckout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pre-checkout-modal-title"
          onClick={() => setPendingCheckout(null)}
          className="fixed inset-0 z-50 bg-[#0D1E18]/65 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl bg-white border border-[#DCE4DF] shadow-2xl p-6 sm:p-7 text-center"
          >
            <button
              type="button"
              onClick={() => setPendingCheckout(null)}
              aria-label="Fechar"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-[#52635B] hover:text-[#111B17] hover:bg-[#F5F7F5] transition-colors"
            >
              <CloseIcon className="w-5 h-5" />
            </button>

            <h2
              id="pre-checkout-modal-title"
              className="font-display text-2xl font-bold text-[#111B17] leading-tight pr-6 sm:pr-0"
            >
              Que tal testar antes? 🍳
            </h2>

            <p className="mt-3 text-sm sm:text-[15px] text-[#455750] leading-relaxed">
              Crie sua conta grátis e gere 3 receitas com o que você tem em casa — sem cartão. Se
              gostar, assina depois com a Garantia Geladeira Inteligente de 7 dias.
            </p>

            <div className="mt-6 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={handleTryFreeFromModal}
                className="w-full py-3.5 px-5 rounded-xl bg-[#173D32] text-white font-bold text-sm sm:text-base hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <span>Testar grátis primeiro</span>
                <ArrowRightIcon className="w-4 h-4 text-[#C3F28B] shrink-0" />
              </button>

              <a
                href={getHotmartCheckoutUrl(pendingCheckout.plan, pendingCheckout.billingCycle)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  handleContinueToHotmart(pendingCheckout.plan, pendingCheckout.billingCycle)
                }
                className="text-xs sm:text-sm font-medium text-[#52635B] hover:text-[#111B17] underline underline-offset-4 transition-colors py-1"
              >
                Não, quero assinar agora
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
