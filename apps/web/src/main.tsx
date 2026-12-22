import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

function App() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px]">
        <h1 className="font-score text-3xl font-bold tracking-tight">KRIKBUZZ LIVE</h1>
        <p className="text-sm text-[var(--muted)] mt-2">
          Every Ball. Every Fan. Every Moment.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
