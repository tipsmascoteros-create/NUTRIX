import { useEffect, useRef } from 'react';

interface ObrigadoPageProps {
  onAccessNutrix: () => void;
}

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

function CheckCircleIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function InfoIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

const POST_PURCHASE_STEPS = [
  {
    num: '1',
    text: 'Toque no botão abaixo para abrir o NUTRIX.',
  },
  {
    num: '2',
    text: 'Crie sua conta com o mesmo e-mail que você usou na compra. É assim que liberamos seu plano automaticamente.',
  },
  {
    num: '3',
    text: 'Pronto! Cadastre 3 ingredientes da sua despensa e peça sua primeira receita ao Chef.',
  },
];

function ObrigadoDemoVideo() {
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
    <figure className="mt-10 flex flex-col items-center">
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
        Veja como é rápido gerar sua primeira receita no Chef NUTRIX
      </figcaption>
    </figure>
  );
}

export function ObrigadoPage({ onAccessNutrix }: ObrigadoPageProps) {
  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#111B17] flex flex-col">
      {/* Top Bar matching LandingPage */}
      <header className="sticky top-0 z-40 bg-[#173D32]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <a
            href="/"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap"
          >
            NUTRIX
          </a>
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#C3F28B]">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>Acesso liberado</span>
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <div className="text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#173D32] text-[#C3F28B] flex items-center justify-center shadow-sm">
            <CheckCircleIcon className="w-7 h-7" />
          </div>

          <h1 className="mt-5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111B17] leading-[1.15] text-balance">
            Pagamento confirmado! Bem-vindo(a) ao NUTRIX 🎉
          </h1>

          <p className="mt-3.5 text-base sm:text-lg text-[#455750] leading-relaxed max-w-2xl mx-auto">
            Falta só um passo para começar a cozinhar com o que você já tem em casa.
          </p>
        </div>

        {/* 3 large numbered steps */}
        <ol className="mt-8 sm:mt-10 space-y-4">
          {POST_PURCHASE_STEPS.map((step) => (
            <li
              key={step.num}
              className="rounded-2xl bg-white border border-[#DCE4DF] p-5 sm:p-6 flex items-start gap-4 shadow-xs"
            >
              <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#173D32] text-[#C3F28B] font-display text-lg sm:text-xl font-bold flex items-center justify-center shrink-0">
                {step.num}
              </span>
              <p className="text-sm sm:text-base font-medium text-[#111B17] leading-relaxed pt-1">
                {step.text}
              </p>
            </li>
          ))}
        </ol>

        {/* Primary CTA — intentionally does NOT fire Lead or InitiateCheckout */}
        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={onAccessNutrix}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#173D32] text-white font-bold text-base hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm"
          >
            <span>ACESSAR O NUTRIX AGORA</span>
            <ArrowRightIcon className="w-5 h-5 text-[#C3F28B] shrink-0" />
          </button>
        </div>

        {/* Helpful troubleshooting notice */}
        <div className="mt-7 rounded-2xl bg-[#E7EFEA] border border-[#C5D5CC] p-4 sm:p-5 flex items-start gap-3">
          <InfoIcon className="w-5 h-5 text-[#173D32] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#1D2E27] leading-relaxed">
            Usou outro e-mail ou entrou com o Google em uma conta diferente? Saia e entre de novo
            com o e-mail da compra. Se o plano não aparecer em até 10 minutos, responda o e-mail da
            Hotmart que te ajudamos.
          </p>
        </div>

        {/* Demo video */}
        <ObrigadoDemoVideo />
      </main>

      {/* Footer with Guarantee reminder */}
      <footer className="bg-[#173D32] border-t border-white/10 mt-6">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-5 text-center">
          <p className="text-xs sm:text-sm font-medium text-white/95">
            🛡️ Lembre-se: você tem a Garantia Geladeira Inteligente de 7 dias.
          </p>
        </div>
      </footer>
    </div>
  );
}
