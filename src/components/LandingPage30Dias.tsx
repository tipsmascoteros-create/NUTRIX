import { type MouseEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Refrigerator,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import heroImg800 from '../assets/images/nutrix-hero-800.webp';
import heroImg1600 from '../assets/images/nutrix-hero-1600.webp';
import {
  getCheckout30DiasUrl,
  track30DiasInitiateCheckout,
  track30DiasViewContent,
} from '../config/offers.ts';
import type { LegalTab } from './LegalModal.tsx';

// Feature flags waiting for real visual/social-proof assets
const SHOW_APP_SHOTS = false;
const SHOW_PDF_PRINT = false;
const SHOW_TESTIMONIALS = false;
const SUPPORT_EMAIL = '';

interface TestimonialItem {
  name: string;
  photo: string;
  text: string;
}

const TESTIMONIALS: TestimonialItem[] = [];

interface LandingPage30DiasProps {
  onOpenLogin: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

const APP_SHOTS = [
  { src: '/30dias/shot1.png', label: 'Foto da geladeira', alt: 'Tela do NUTRIX identificando ingredientes pela foto da geladeira' },
  { src: '/30dias/shot2.png', label: 'Receita gerada', alt: 'Receita personalizada gerada pelo Chef NUTRIX com calorias e macros' },
  { src: '/30dias/shot3.png', label: 'Lista de compras', alt: 'Lista de compras automática organizada apenas com o que falta' },
];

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

const SAMPLE_WEEK = [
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

const AFTER_PAYMENT_STEPS = [
  { num: '1', text: 'Pague com Pix ou cartão' },
  { num: '2', text: 'Receba o e-mail de acesso da Hotmart' },
  { num: '3', text: 'Baixe o PDF e entre no app com o mesmo e-mail' },
  { num: '4', text: 'Use o Premium por 30 dias' },
];

const FAQ_ITEMS = [
  {
    q: 'É uma assinatura?',
    a: 'Não. Você paga uma única vez R$ 19,90 e tem 30 dias de acesso Premium ao app NUTRIX, mais o Cardápio Econômico de 30 Dias em PDF. Não há renovação automática e nada é cobrado depois.',
  },
  {
    q: 'O que acontece depois dos 30 dias?',
    a: 'O acesso Premium simplesmente termina e nada é cobrado automaticamente. Se quiser continuar usando o NUTRIX, você pode assinar o plano Básico por R$ 19,00/mês.',
  },
  {
    q: 'Como recebo?',
    a: 'Na hora, no seu e-mail, logo após a confirmação do pagamento pela Hotmart.',
  },
  {
    q: 'Posso pagar com Pix?',
    a: 'Sim, Pix ou cartão.',
  },
  {
    q: 'E se eu não gostar?',
    a: 'Teste por 7 dias. Se não gostar, devolvemos 100% do seu dinheiro, sem perguntas.',
  },
];

export function LandingPage30Dias({ onOpenLogin, onOpenLegal }: LandingPage30DiasProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const viewContentTrackedRef = useRef(false);

  const checkoutUrl = getCheckout30DiasUrl();
  const cleanSupportEmail = SUPPORT_EMAIL.trim();

  useEffect(() => {
    if (viewContentTrackedRef.current) return;
    viewContentTrackedRef.current = true;
    track30DiasViewContent();
  }, []);

  const handleCheckoutClick = (e: MouseEvent<HTMLAnchorElement>) => {
    track30DiasInitiateCheckout();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    window.setTimeout(() => {
      window.location.assign(checkoutUrl);
    }, 150);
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
              Pagamento único · R$&nbsp;19,90 · 30 dias de acesso Premium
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
                className="w-full sm:w-auto px-7 py-4 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-sm sm:text-base hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm text-center"
              >
                <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
              <p className="text-xs text-[#52635B] font-medium">
                R$&nbsp;19,90 · pagamento único · sem renovação automática · Pix ou cartão
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            {SHOW_APP_SHOTS ? (
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {APP_SHOTS.map((shot) => (
                  <figure
                    key={shot.src}
                    className="rounded-2xl overflow-hidden border border-[#DCE4DF] bg-white flex flex-col"
                  >
                    <img
                      src={shot.src}
                      alt={shot.alt}
                      loading="eager"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[9/16] object-cover block bg-[#E7EFEA]"
                    />
                    <figcaption className="px-2.5 py-2 text-[11px] sm:text-xs font-semibold text-[#0F3D2E] text-center">
                      {shot.label}
                    </figcaption>
                  </figure>
                ))}
              </div>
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
                    <p className="font-display text-2xl font-bold text-[#B8E63C]">NUTRIX 30 Dias</p>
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
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="rounded-3xl bg-[#0F3D2E] text-white px-6 py-9 sm:px-12 sm:py-12 text-center">
          <p className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold leading-snug text-balance max-w-2xl mx-auto">
            Um único delivery de <span className="text-[#B8E63C]">R$&nbsp;35</span> já custa mais
            que os 30 dias de NUTRIX.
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

      {/* O QUE VOCÊ RECEBE */}
      <section id="o-que-recebe" className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 pb-8 sm:pt-16">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
          O que você recebe
        </h2>

        <ul className="mt-6 space-y-4">
          <li className="rounded-2xl bg-white border border-[#DCE4DF] px-5 py-4 space-y-1.5">
            <p className="text-sm sm:text-base font-semibold text-[#111B17] leading-snug">
              ✅ 30 dias de acesso Premium ao app NUTRIX
            </p>
            <p className="text-xs sm:text-sm text-[#455750] leading-relaxed">
              Durante os 30 dias você usa os recursos do plano Premium: foto da geladeira, despensa
              ilimitada, planejamento semanal automático e geração ampliada de receitas. Depois dos
              30 dias o acesso Premium termina, não há renovação automática e você pode assinar o
              plano Básico por R$&nbsp;19,00/mês se quiser continuar.
            </p>
          </li>

          <li className="rounded-2xl bg-white border border-[#DCE4DF] px-5 py-4">
            <p className="text-sm sm:text-base font-medium text-[#111B17] leading-relaxed">
              ✅ Cardápio Econômico de 30 Dias em PDF: 30 jantares práticos para a família, lista
              de compras por semana (para 4 pessoas), custo estimado por porção e calorias
              aproximadas de cada prato. É um cardápio modelo, pronto para seguir; para receitas com
              os seus ingredientes, use o app.
            </p>
          </li>

          <li className="rounded-2xl bg-white border border-[#DCE4DF] px-5 py-4 text-sm sm:text-base font-medium text-[#111B17] leading-snug">
            ✅ Receitas com calorias, macros e custo estimado
          </li>

          <li className="rounded-2xl bg-white border border-[#DCE4DF] px-5 py-4 text-sm sm:text-base font-medium text-[#111B17] leading-snug">
            ✅ Teste por 7 dias. Se não gostar, devolvemos 100% do seu dinheiro, sem perguntas.
          </li>
        </ul>

        {SHOW_PDF_PRINT && (
          <figure className="mt-8 rounded-2xl overflow-hidden border border-[#DCE4DF] bg-white p-3 sm:p-4">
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
      </section>

      {/* VEJA UMA SEMANA DE EXEMPLO */}
      <section
        id="exemplo-semana"
        className="bg-white border-y border-[#E1E8E4] py-12 sm:py-16"
      >
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111B17] text-balance">
              Veja uma semana de exemplo
            </h2>
            <p className="text-sm sm:text-base text-[#455750]">
              Uma amostra dos jantares incluídos no Cardápio Econômico de 30 Dias em PDF.
            </p>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block mt-7 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0F3D2E] text-white text-xs font-semibold">
                  <th className="py-3.5 px-5 w-24">Dia</th>
                  <th className="py-3.5 px-5">Jantar</th>
                  <th className="py-3.5 px-5 text-right w-40 whitespace-nowrap">
                    Custo por porção
                  </th>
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
        </div>
      </section>

      {/* DEPOIMENTOS (somente se SHOW_TESTIMONIALS = true e TESTIMONIALS tiver itens) */}
      {SHOW_TESTIMONIALS && TESTIMONIALS.length > 0 && (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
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
      )}

      {/* O QUE ACONTECE DEPOIS DE PAGAR */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 pb-4 sm:pt-16">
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

      {/* CAIXA DE PREÇO */}
      <section id="oferta-30dias" className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
        <p className="text-xs sm:text-sm font-medium text-[#32433C] text-center mb-4">
          Pagamento seguro via Hotmart · Pix ou cartão · Acesso enviado por e-mail logo após o
          pagamento
        </p>

        <div className="rounded-3xl bg-white border-2 border-[#0F3D2E] p-7 sm:p-11 text-center shadow-sm">
          <p className="text-xs sm:text-sm font-bold text-[#0F3D2E]">
            NUTRIX 30 Dias · Acesso Premium + Cardápio em PDF
          </p>

          <p className="mt-3 font-display text-5xl sm:text-6xl font-bold tracking-tight tabular-nums text-[#0F3D2E]">
            R$&nbsp;19,90
          </p>

          <p className="mt-3 text-sm sm:text-base text-[#455750]">
            pagamento único · sem renovação automática · Pix ou cartão
          </p>

          <p className="mt-2 text-xs sm:text-sm text-[#52635B] max-w-md mx-auto leading-relaxed">
            30 dias de acesso Premium ao app NUTRIX (foto da geladeira, despensa ilimitada,
            planejamento semanal automático e geração ampliada de receitas) + PDF com 30 jantares e
            listas semanais.
          </p>

          <div className="mt-7 flex flex-col items-center gap-2">
            <a
              href={checkoutUrl}
              onClick={handleCheckoutClick}
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#0F3D2E] text-white font-bold text-sm sm:text-base hover:bg-[#0B2E22] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm"
            >
              <span>QUERO MEU CARDÁPIO DE 30 DIAS</span>
              <ArrowRight className="w-4 h-4 text-[#B8E63C] shrink-0" />
            </a>
            <p className="text-xs sm:text-sm font-semibold text-[#0F3D2E] tabular-nums">
              R$&nbsp;19,90 · pagamento único
            </p>
          </div>

          <div className="mt-7 pt-5 border-t border-[#E5ECE8] flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#32433C] max-w-lg mx-auto">
            <ShieldCheck className="w-5 h-5 text-[#0F3D2E] shrink-0" />
            <span>
              Teste por 7 dias. Se não gostar, devolvemos 100% do seu dinheiro, sem perguntas.
            </span>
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
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 flex flex-col items-center justify-center gap-2.5 text-center">
          <p className="text-xs font-medium text-white/80">
            Produto vendido e entregue pela Hotmart
          </p>

          {cleanSupportEmail && (
            <p className="text-xs text-white/75">
              Suporte:{' '}
              <a
                href={`mailto:${cleanSupportEmail}`}
                className="underline hover:text-[#B8E63C] transition-colors"
              >
                {cleanSupportEmail}
              </a>
            </p>
          )}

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
              Privacidade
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

      {/* Mobile Fixed Bottom Bar (compact) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F3D2E]/95 backdrop-blur-md border-t border-white/15 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-bold text-white tabular-nums whitespace-nowrap">
              R$&nbsp;19,90
            </p>
            <p className="text-[11px] text-white/80 whitespace-nowrap">pagamento único</p>
          </div>
          <a
            href={checkoutUrl}
            onClick={handleCheckoutClick}
            className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#B8E63C] text-[#0F3D2E] font-bold text-xs hover:bg-[#A6D62D] transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>Garantir meus 30 dias</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      </div>
    </div>
  );
}
