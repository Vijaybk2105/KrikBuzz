import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

const BUCKETS = ['0-3', '4-6', '7-9', '10-12', '13+'] as const;

export function PredictorPanel({ matchId, isLoggedIn }: { matchId: string; isLoggedIn: boolean }) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: lb, refetch } = useQuery({
    queryKey: ['leaderboard', matchId],
    queryFn: () =>
      apiFetch<{ leaderboard: Array<{ rank: number; userId: string; name: string; points: number; exact: number }> }>(
        `/api/matches/${matchId}/leaderboard`,
      ),
    refetchInterval: 10_000,
  });

  const submitPrediction = async (bucket: string) => {
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ prediction: { over: number; bucket: string } }>(
        `/api/matches/${matchId}/predictions`,
        { method: 'POST', body: JSON.stringify({ bucket }) },
      );
      setStatusMsg(`Locked in ${res.prediction.bucket} for over ${res.prediction.over + 1}`);
      void refetch();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Prediction failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-3">
      <h2 className="font-score text-lg font-bold tracking-wide">NEXT OVER PREDICTOR</h2>
      {isLoggedIn ? (
        <div className="grid grid-cols-5 gap-1.5">
          {BUCKETS.map((b) => (
            <button
              key={b}
              disabled={submitting}
              onClick={() => void submitPrediction(b)}
              className="font-score text-sm font-bold py-1.5 border border-[var(--border)] hover:border-[var(--emerald)] rounded-[4px] disabled:opacity-50"
            >
              {b}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--muted)]">Sign in to predict runs in the next over.</p>
      )}
      {statusMsg && <p className="text-xs text-[var(--gold)]">{statusMsg}</p>}

      <div className="pt-2 border-t border-[var(--border)]">
        <h3 className="font-score text-sm font-bold text-[var(--muted)] mb-2">LEADERBOARD</h3>
        {lb?.leaderboard.length ? (
          <div className="space-y-1 text-xs">
            {lb.leaderboard.slice(0, 5).map((r) => (
              <div key={r.userId} className="flex justify-between">
                <span>
                  #{r.rank} {r.name}
                </span>
                <span className="font-score font-bold">{r.points} pts</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--muted)]">No scored predictions yet.</p>
        )}
      </div>
    </div>
  );
}
