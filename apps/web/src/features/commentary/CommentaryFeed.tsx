import type { Ball } from '@krikbuzz/shared';

export function CommentaryFeed({ balls }: { balls: Ball[] }) {
  if (balls.length === 0) {
    return <div className="text-sm text-[var(--muted)] p-4">No deliveries yet.</div>;
  }

  return (
    <div className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--surface)] rounded-[4px]">
      {[...balls].reverse().slice(0, 40).map((b) => {
        const isWicket = Boolean(b.wicket);
        const isSix = b.batterRuns === 6 && !b.extraType;
        const isFour = b.batterRuns === 4 && !b.extraType;

        const borderClass = isWicket
          ? 'border-l-4 border-l-[var(--red)]'
          : isSix
            ? 'border-l-4 border-l-[var(--purple)]'
            : isFour
              ? 'border-l-4 border-l-[var(--emerald)]'
              : '';

        return (
          <div key={b.seq} className={`p-3 text-sm ${borderClass}`}>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-score font-bold text-base">
                {b.over}.{b.ball}
              </span>
              {isWicket && (
                <span className="font-score text-xs font-bold px-1.5 py-0.5 bg-[var(--red)] text-black rounded-[3px]">
                  WICKET
                </span>
              )}
              {isSix && (
                <span className="font-score text-xs font-bold px-1.5 py-0.5 bg-[var(--purple)] text-black rounded-[3px]">
                  SIX
                </span>
              )}
              {isFour && (
                <span className="font-score text-xs font-bold px-1.5 py-0.5 bg-[var(--emerald)] text-black rounded-[3px]">
                  FOUR
                </span>
              )}
              {b.extraType && (
                <span className="font-score text-xs font-semibold px-1.5 py-0.5 border border-[var(--border)] rounded-[3px]">
                  {b.extraType}
                </span>
              )}
            </div>
            <p className="leading-snug">{b.commentary}</p>
          </div>
        );
      })}
    </div>
  );
}
