import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { installSafeApiFetchGuard } from './lib/safeFetch';
import './index.css';

installSafeApiFetchGuard();

const OmniverseApp = lazy(() => import('../omniverse/dashboard/OmniverseApp.tsx'));
const isOmniverseRoute =
  typeof window !== 'undefined' && window.location.pathname.startsWith('/omniverse');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {isOmniverseRoute ? (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
            Loading FINDIT OMNIVERSE...
          </div>
        }
      >
        <OmniverseApp />
      </Suspense>
    ) : (
      <App />
    )}
  </ErrorBoundary>
);
