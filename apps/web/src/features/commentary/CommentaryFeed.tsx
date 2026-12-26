import { formatDismissalLine, type Ball } from '@krikbuzz/shared';

function getBallBadge(b: Ball): { text: string; isIllegal: boolean } {
  const isIllegal = !b.isLegal || b.extraType === 'WD' || b.extraType === 'NB';
  if (isIllegal) {
    if (b.extraType === 'NB') return { text: 'NB', isIllegal: true };
    if (b.extraType === 'WD') return { text: 'WD', isIllegal: true };
    return { text: b.displayLabel ?? 'EXTRA', isIllegal: true };
  }
  return { text: b.displayLabel ?? `${b.over}.${b.ball}`, isIllegal: false };
}

function getWicketDescription(b: Ball): string | null {
  if (!b.wicket) return null;
  if (b.wicket.description) return b.wicket.description;
  return formatDismissalLine({
    playerOutName: b.wicket.playerOut.name,
    dismissalType: b.wicket.type,
    bowlerName: b.bowler.name,
    fielderName: b.wicket.fielder?.name ?? null,
    bowlerId: b.bowler.id,
    fielderId: b.wicket.fielder?.id ?? null,
  });
}

export function CommentaryFeed({ balls }: { balls: Ball[] }) {
  if (balls.length === 0) {
    return <div className="text-sm text-[var(--muted)] p-4">No deliveries yet.</div>;
  }

  // Always preserve chronological event order using monotonically increasing seq (newest first)
  const ordered = [...balls].sort((a, b) => b.seq - a.seq).slice(0, 40);

  return (
    <div className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--surface)] rounded-[4px]">
      {ordered.map((b) => {
        const isWicket = Boolean(b.wicket);
        const isSix = b.batterRuns === 6 && !b.extraType;
        const isFour = b.batterRuns === 4 && !b.extraType;
        const badge = getBallBadge(b);
        const wicketDesc = getWicketDescription(b);

        const borderClass = isWicket
          ? 'border-l-4 border-l-[var(--red)]'
          : isSix
            ? 'border-l-4 border-l-[var(--purple)]'
            : isFour
              ? 'border-l-4 border-l-[var(--emerald)]'
              : '';

        return (
          <div key={b.seq} className={`p-3 text-sm ${borderClass}`}>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {badge.isIllegal ? (
                <span className="font-score text-xs font-bold px-2 py-0.5 rounded-[3px] border border-amber-500/70 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {badge.text}
                </span>
              ) : (
                <span className="font-score font-bold text-base">
                  {badge.text}
                </span>
              )}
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
              {!badge.isIllegal && b.extraType && (
                <span className="font-score text-xs font-semibold px-1.5 py-0.5 border border-[var(--border)] rounded-[3px]">
                  {b.extraType}
                </span>
              )}
            </div>
            {wicketDesc && (
              <div className="text-xs font-semibold text-[var(--red)] mb-0.5">
                {wicketDesc}
              </div>
            )}
            <p className="leading-snug">{b.commentary}</p>
          </div>
        );
      })}
    </div>
  );
}
