import { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LandingPage30Dias } from './components/LandingPage30Dias.tsx';
import type { LegalTab } from './components/LegalModal.tsx';
import { ObrigadoPage } from './components/ObrigadoPage.tsx';

const AuthenticatedApp = lazy(() => import('./AuthenticatedApp.tsx'));
const LegalModal = lazy(() =>
  import('./components/LegalModal.tsx').then((m) => ({ default: m.LegalModal })),
);

function isObrigadoPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/obrigado';
}

type ShortLandingRoute = '30dias' | 'comecar' | null;

function getShortLandingRoute(): ShortLandingRoute {
  if (typeof window === 'undefined') return null;
  const normalized = window.location.pathname.replace(/\/+$/, '');
  if (normalized === '/30dias') return '30dias';
  if (normalized === '/comecar') return 'comecar';
  return null;
}

function hasCompraOkParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('compra') === 'ok';
  } catch {
    return false;
  }
}

function shouldBootAuthImmediately(): boolean {
  if (typeof window === 'undefined') return false;
  if (isObrigadoPath() || getShortLandingRoute() !== null) return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('compra') === 'ok' ||
      params.get('acesso') === 'hotmart' ||
      params.get('hotmart') === '1' ||
      params.get('checkout') === 'sucesso'
    ) {
      return true;
    }
    return window.localStorage.getItem('nutrix_has_session') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [showObrigado, setShowObrigado] = useState<boolean>(() => isObrigadoPath());
  const [shortLandingRoute, setShortLandingRoute] = useState<ShortLandingRoute>(() =>
    getShortLandingRoute(),
  );
  const [authActivated, setAuthActivated] = useState<boolean>(() => shouldBootAuthImmediately());
  const [initialAuthIntent, setInitialAuthIntent] = useState<{
    openModal: boolean;
    mode: 'login' | 'register';
    fromCompraOk: boolean;
  }>(() => {
    const compraOk = hasCompraOkParam();
    return {
      openModal: compraOk,
      mode: compraOk ? 'register' : 'login',
      fromCompraOk: compraOk,
    };
  });
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const onObrigado = isObrigadoPath();
      const shortRoute = getShortLandingRoute();
      setShowObrigado(onObrigado);
      setShortLandingRoute(shortRoute);
      if (!onObrigado && shortRoute === null && shouldBootAuthImmediately()) {
        const compraOk = hasCompraOkParam();
        if (compraOk) {
          setInitialAuthIntent({ openModal: true, mode: 'register', fromCompraOk: true });
        }
        setAuthActivated(true);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (showObrigado) {
    return (
      <ErrorBoundary>
        <ObrigadoPage
          onAccessNutrix={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/?compra=ok');
            }
            setShowObrigado(false);
            setInitialAuthIntent({ openModal: true, mode: 'register', fromCompraOk: true });
            setAuthActivated(true);
          }}
        />
      </ErrorBoundary>
    );
  }

  if (shortLandingRoute !== null) {
    const viewContentName =
      shortLandingRoute === 'comecar' ? 'NUTRIX Comecar LP' : 'NUTRIX 30 Dias LP';

    return (
      <ErrorBoundary>
        <LandingPage30Dias
          viewContentName={viewContentName}
          onOpenLogin={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/');
            }
            setShortLandingRoute(null);
            setInitialAuthIntent({ openModal: true, mode: 'login', fromCompraOk: false });
            setAuthActivated(true);
          }}
          onOpenLegal={(tab) => setLegalTab(tab)}
        />
        {legalTab !== null && (
          <Suspense fallback={null}>
            <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} onChangeTab={setLegalTab} />
          </Suspense>
        )}
      </ErrorBoundary>
    );
  }

  if (authActivated) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center">
              <div className="text-center space-y-2">
                <p className="font-display text-2xl font-bold text-[#173D32]">NUTRIX</p>
                <p className="text-xs text-[#52635B]">Carregando sua conta...</p>
              </div>
            </div>
          }
        >
          <AuthenticatedApp
            initialOpenAuthModal={initialAuthIntent.openModal}
            initialAuthMode={initialAuthIntent.mode}
            initialFromCompraOk={initialAuthIntent.fromCompraOk}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <LandingPage
        onStartBasic={() => {
          setInitialAuthIntent({ openModal: true, mode: 'register', fromCompraOk: false });
          setAuthActivated(true);
        }}
        onStartPremium={() => {
          setInitialAuthIntent({ openModal: true, mode: 'register', fromCompraOk: false });
          setAuthActivated(true);
        }}
        onOpenLogin={() => {
          setInitialAuthIntent({ openModal: true, mode: 'login', fromCompraOk: false });
          setAuthActivated(true);
        }}
        onOpenLegal={(tab) => setLegalTab(tab)}
      />
      {legalTab !== null && (
        <Suspense fallback={null}>
          <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} onChangeTab={setLegalTab} />
        </Suspense>
      )}
    </ErrorBoundary>
  );
}
