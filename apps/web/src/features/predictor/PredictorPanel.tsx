import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';

const BUCKETS = ['0-3', '4-6', '7-9', '10-12', '13+'] as const;

interface MyPrediction {
  id: string;
  innings: number;
  over: number;
  bucket: string;
  points: number | null;
  status: string;
  actualRuns: number | null;
}

export function PredictorPanel({ matchId, isLoggedIn }: { matchId: string; isLoggedIn: boolean }) {
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lastBucket, setLastBucket] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: lb, refetch, isFetching } = useQuery({
    queryKey: ['leaderboard', matchId],
    queryFn: () =>
      apiFetch<{ leaderboard: Array<{ rank: number; userId: string; name: string; points: number; exact: number }> }>(
        `/api/matches/${matchId}/leaderboard`,
      ),
    refetchInterval: 10_000,
  });

  const { data: myPreds, refetch: refetchMine } = useQuery({
    queryKey: ['predictions-me', matchId, isLoggedIn],
    queryFn: () => apiFetch<{ predictions: MyPrediction[] }>(`/api/matches/${matchId}/predictions/me`),
    enabled: isLoggedIn,
    refetchInterval: 10_000,
  });

  const submitPrediction = async (bucket: string) => {
    setSubmitting(true);
    setLastBucket(bucket);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ prediction: { over: number; bucket: string } }>(
        `/api/matches/${matchId}/predictions`,
        { method: 'POST', body: JSON.stringify({ bucket }) },
      );
      setStatusMsg({
        kind: 'ok',
        text: `Locked in ${res.prediction.bucket} runs for over ${res.prediction.over + 1}.`,
      });
      await Promise.all([refetch(), refetchMine()]);
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Prediction failed. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[6px] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-score text-lg font-bold tracking-wide">NEXT OVER PREDICTOR</h2>
        <button
          type="button"
          onClick={() => {
            void refetch();
            if (isLoggedIn) void refetchMine();
          }}
          aria-label="Refresh predictions"
          className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[4px] border border-[var(--border)] hover:bg-[var(--hover-bg)]"
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
        </button>
      </div>

      {isLoggedIn ? (
        <div className="space-y-2">
          <p className="text-[11px] text-[var(--muted)]">
            Predict runs scored in the next open over (available to registered users and admins).
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {BUCKETS.map((b) => (
              <button
                key={b}
                type="button"
                disabled={submitting}
                onClick={() => void submitPrediction(b)}
                className="font-score text-sm font-bold min-h-[44px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--emerald)] hover:bg-[var(--hover-bg)] rounded-[4px] disabled:opacity-50 flex items-center justify-center"
              >
                {submitting && lastBucket === b ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  b
                )}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--muted)]">
          <Link to="/login" className="underline font-semibold text-[var(--primary)]">
            Sign in
          </Link>{' '}
          to predict runs in the next over. Guests can view the leaderboard.
        </p>
      )}

      {statusMsg && (
        <div
          className={`flex items-center justify-between gap-2 text-xs px-2.5 py-2 rounded-[4px] border ${
            statusMsg.kind === 'ok'
              ? 'border-[var(--emerald)] bg-[var(--bg)] text-[var(--emerald)]'
              : 'border-red-500/60 bg-[var(--bg)] text-red-500'
          }`}
        >
          <span>{statusMsg.text}</span>
          {statusMsg.kind === 'err' && lastBucket && (
            <button
              type="button"
              onClick={() => void submitPrediction(lastBucket)}
              className="underline font-semibold whitespace-nowrap"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {isLoggedIn && myPreds && myPreds.predictions.length > 0 && (
        <div className="pt-2 border-t border-[var(--border)] space-y-1">
          <h3 className="font-score text-xs font-bold uppercase text-[var(--muted)]">
            Your Recent Predictions
          </h3>
          <div className="space-y-1 text-xs">
            {myPreds.predictions.slice(0, 3).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <span>
                  Inn {p.innings} Ov {p.over + 1}: <strong>{p.bucket}</strong>
                </span>
                <span className="text-[var(--muted)]">
                  {p.points !== null
                    ? `${p.points} pts (${p.actualRuns ?? 0} runs)`
                    : p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--border)]">
        <h3 className="font-score text-sm font-bold text-[var(--muted)] mb-2">LEADERBOARD</h3>
        {lb?.leaderboard.length ? (
          <div className="space-y-1 text-xs">
            {lb.leaderboard.slice(0, 5).map((r) => (
              <div key={r.userId} className="flex justify-between gap-2">
                <span className="truncate">
                  #{r.rank} {r.name}
                </span>
                <span className="font-score font-bold whitespace-nowrap">{r.points} pts</span>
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
