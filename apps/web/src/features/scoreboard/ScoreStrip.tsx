import type { Ball } from '@krikbuzz/shared';
import type { LiveCelebration } from '../../hooks/useMatchStream';

export function ScoreStrip({
  latestBall,
  currentOverBalls,
  status,
  battingTeamName,
  bowlingTeamName,
  celebration,
}: {
  latestBall: Ball | null;
  currentOverBalls: Ball[];
  status: string;
  battingTeamName?: string;
  bowlingTeamName?: string;
  celebration?: LiveCelebration | null;
}) {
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
          <div className="flex items-baseline gap-3">
            <span className="font-score text-4xl font-bold tracking-tight">
              {score.runs}/{score.wickets}
            </span>
            <span className="font-score text-xl text-[var(--muted)]">({score.overs} ov)</span>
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
