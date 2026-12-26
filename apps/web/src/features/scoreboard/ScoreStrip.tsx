import { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import type { Ball } from '@krikbuzz/shared';
import type { LiveCelebration } from '../../hooks/useMatchStream';
import { apiFetch } from '../../lib/api';

export function ScoreStrip({
  matchId,
  latestBall,
  currentOverBalls,
  status,
  battingTeamName,
  bowlingTeamName,
  celebration,
}: {
  matchId?: string;
  latestBall: Ball | null;
  currentOverBalls: Ball[];
  status: string;
  battingTeamName?: string;
  bowlingTeamName?: string;
  celebration?: LiveCelebration | null;
}) {
  const [pushEnabled, setPushEnabled] = useState(false);

  const togglePush = async () => {
    if (!matchId || !('serviceWorker' in navigator) || !('Notification' in window)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      if (pushEnabled) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await apiFetch(`/api/matches/${matchId}/push/unsubscribe`, {
            method: 'POST',
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        setPushEnabled(false);
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return;
      const { publicKey } = await apiFetch<{ publicKey: string | null }>(`/api/matches/${matchId}/push/vapid-public-key`);
      if (!publicKey) return;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      const json = sub.toJSON();
      await apiFetch(`/api/matches/${matchId}/push/subscribe`, {
        method: 'POST',
        body: JSON.stringify({ endpoint: sub.endpoint, keys: json.keys }),
      });
      setPushEnabled(true);
    } catch {
      // Keep app usable if push is denied or unsupported
    }
  };
  if (!latestBall) {
    return (
      <div className="border-b border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="text-sm text-[var(--muted)]">
          Waking the server / connecting to live match... ({status})
        </div>
      </div>
    );
  }

  const { score, innings, cycle, striker, nonStriker, bowler } = latestBall;

  return (
    <section
      aria-live="polite"
      className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3"
    >
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div>
          {(battingTeamName || bowlingTeamName) && (
            <div className="text-xs font-semibold text-[var(--emerald)] uppercase tracking-wide">
              {battingTeamName ?? 'Batting'} vs {bowlingTeamName ?? 'Bowling'}
            </div>
          )}
          <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
            <span className="font-score text-3xl sm:text-4xl font-bold tracking-tight">
              {score.runs}/{score.wickets}
            </span>
            <span className="font-score text-lg sm:text-xl text-[var(--muted)]">({score.overs} ov)</span>
            {score.target !== null && (
              <span className="text-xs font-semibold px-2 py-0.5 border border-[var(--border)] rounded-[4px]">
                Target {score.target} • Need {Math.max(0, score.target - score.runs)}
              </span>
            )}
          </div>
          <div className="text-xs text-[var(--muted)] mt-0.5">
            Innings {innings} • Cycle {cycle} • Striker: <strong>{striker.name}*</strong> |{' '}
            {nonStriker.name} • Bowler: {bowler.name}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {matchId && 'Notification' in window && (
            <button
              type="button"
              onClick={() => void togglePush()}
              title={pushEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center border border-[var(--border)] rounded-[4px] mr-1"
            >
              {pushEnabled ? <BellOff size={13} /> : <Bell size={13} />}
            </button>
          )}
          {currentOverBalls.map((b) => {
            const label = b.wicket
              ? 'W'
              : b.extraType
                ? `${b.totalRuns}${b.extraType}`
                : String(b.batterRuns);
            const cls = b.wicket
              ? 'border-[var(--red)] text-[var(--red)]'
              : b.batterRuns === 6
                ? 'border-[var(--purple)] text-[var(--purple)]'
                : b.batterRuns === 4
                  ? 'border-[var(--emerald)] text-[var(--emerald)]'
                  : 'border-[var(--border)] text-[var(--text)]';
            return (
              <span
                key={b.seq}
                className={`font-score text-sm font-bold px-2 py-0.5 border rounded-[4px] ${cls}`}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>

      {celebration && (
        <div
          key={celebration.seq}
          className={`animate-celebration max-w-6xl mx-auto mt-2 px-3 py-1.5 rounded-[4px] font-score font-bold text-sm flex items-center justify-between ${
            celebration.type === 'WICKET'
              ? 'bg-[var(--red)] text-black'
              : celebration.type === 'SIX'
                ? 'bg-[var(--purple)] text-black'
                : 'bg-[var(--emerald)] text-black'
          }`}
        >
          <span className="text-base tracking-wider">{celebration.type}!</span>
          <span className="font-sans text-xs font-semibold">{celebration.subtitle}</span>
        </div>
      )}
    </section>
  );
}
