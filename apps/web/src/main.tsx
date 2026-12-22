import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useMatchStream } from './hooks/useMatchStream';
import './index.css';

function App() {
  const { balls, status, latestBall } = useMatchStream('demo');

  return (
    <div className="min-h-screen p-4 max-w-4xl mx-auto">
      <header className="flex items-center justify-between border-b border-[var(--border)] pb-3 mb-4">
        <h1 className="font-score text-3xl font-bold tracking-tight">KRIKBUZZ LIVE</h1>
        <span className="text-xs uppercase px-2 py-1 border border-[var(--border)] rounded-[4px]">
          {status}
        </span>
      </header>

      {latestBall ? (
        <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] mb-4">
          <div className="font-score text-4xl font-bold">
            {latestBall.score.runs}/{latestBall.score.wickets}{' '}
            <span className="text-xl text-[var(--muted)]">({latestBall.score.overs})</span>
          </div>
          <div className="text-sm text-[var(--muted)] mt-1">
            Innings {latestBall.innings} • Cycle {latestBall.cycle}
            {latestBall.score.target ? ` • Target ${latestBall.score.target}` : ''}
          </div>
        </section>
      ) : (
        <div className="text-sm text-[var(--muted)] mb-4">Waiting for live deliveries...</div>
      )}

      <section className="space-y-2">
        {[...balls].reverse().slice(0, 20).map((b) => (
          <div
            key={b.seq}
            className="border border-[var(--border)] bg-[var(--surface)] p-3 rounded-[4px] text-sm"
          >
            <span className="font-score font-bold mr-2">
              {b.over}.{b.ball}
            </span>
            <span>{b.commentary}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
