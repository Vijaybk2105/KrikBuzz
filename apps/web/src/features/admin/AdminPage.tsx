import { useState } from 'react';
import { apiFetch } from '../../lib/api';

export function AdminPage() {
  const [status, setStatus] = useState<string | null>(null);

  const sendAction = async (action: 'start' | 'stop' | 'reset') => {
    try {
      const res = await apiFetch<{ status: string; lastSeq: number }>(
        '/api/matches/demo/simulate',
        { method: 'POST', body: JSON.stringify({ action }) },
      );
      setStatus(`Simulator: ${res.status} (lastSeq: ${res.lastSeq})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8 border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px] space-y-4">
      <h1 className="font-score text-2xl font-bold">ADMIN SIMULATOR CONTROL</h1>
      <div className="flex gap-2">
        <button
          onClick={() => void sendAction('start')}
          className="px-4 py-2 text-xs font-bold bg-[var(--emerald)] text-black rounded-[4px]"
        >
          Start
        </button>
        <button
          onClick={() => void sendAction('stop')}
          className="px-4 py-2 text-xs font-bold bg-[var(--gold)] text-black rounded-[4px]"
        >
          Stop
        </button>
        <button
          onClick={() => void sendAction('reset')}
          className="px-4 py-2 text-xs font-bold bg-[var(--red)] text-black rounded-[4px]"
        >
          Reset Game
        </button>
      </div>
      {status && <p className="text-xs text-[var(--muted)]">{status}</p>}
    </div>
  );
}
