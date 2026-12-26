import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  computeEconomyRate,
  computeStrikeRate,
  formatOvers,
  type Ball,
} from '@krikbuzz/shared';
import { apiFetch } from '../../lib/api';

interface BatterRow {
  id: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText: string | null;
}

interface BowlerRow {
  id: string;
  name: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
}

interface LiveInningsScorecard {
  number: number;
  battingTeam: { name: string; shortName: string };
  bowlingTeam: { name: string; shortName: string };
  runs: number;
  wickets: number;
  overs: string;
  strikerId?: string | null;
  nonStrikerId?: string | null;
  bowlerId?: string | null;
  batters: BatterRow[];
  bowlers: BowlerRow[];
}

export function LiveMiniScorecard({
  matchId,
  latestBall,
}: {
  matchId: string;
  latestBall: Ball | null;
}) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['scorecard', matchId],
    queryFn: () =>
      apiFetch<{ scorecard: LiveInningsScorecard[] }>(`/api/matches/${matchId}/scorecard`),
    refetchInterval: 8000,
    staleTime: 1000,
  });

  // Trigger an authoritative refresh from stateAfter whenever a new WS ball commits
  useEffect(() => {
    if (latestBall?.seq) {
      void refetch();
    }
  }, [latestBall?.seq, refetch]);

  if (isLoading && !data) {
    return (
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] px-3 py-2.5 text-xs text-[var(--muted)]">
        Loading live batting & bowling scorecard...
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] px-3 py-2.5 text-xs text-[var(--muted)] flex items-center justify-between gap-2">
        <span>Live scorecard temporarily unavailable.</span>
        <button
          type="button"
          onClick={() => void refetch()}
          className="underline font-semibold text-[var(--primary)]"
        >
          Retry
        </button>
      </div>
    );
  }

  const scorecard = data?.scorecard ?? [];
  const activeInnings = scorecard.length > 0 ? scorecard[scorecard.length - 1] : null;

  if (!activeInnings || (activeInnings.batters.length === 0 && activeInnings.bowlers.length === 0)) {
    return (
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] px-3 py-2.5 text-xs text-[var(--muted)]">
        Waiting for first delivery to populate live batting & bowling figures.
      </div>
    );
  }

  // Prefer authoritative post-delivery IDs from GET /scorecard (stateAfter),
  // falling back safely to latestBall only if an older API response omits them.
  const strikerId = activeInnings.strikerId ?? latestBall?.striker.id ?? null;
  const nonStrikerId = activeInnings.nonStrikerId ?? latestBall?.nonStriker.id ?? null;
  const bowlerId = activeInnings.bowlerId ?? latestBall?.bowler.id ?? null;

  const activeBatters: BatterRow[] = [];
  if (strikerId) {
    const s = activeInnings.batters.find((b) => b.id === strikerId);
    if (s) activeBatters.push(s);
  }
  if (nonStrikerId && nonStrikerId !== strikerId) {
    const ns = activeInnings.batters.find((b) => b.id === nonStrikerId);
    if (ns) activeBatters.push(ns);
  }
  if (activeBatters.length === 0) {
    activeBatters.push(...activeInnings.batters.filter((b) => !b.isOut).slice(0, 2));
  }

  const currentBowler =
    (bowlerId ? activeInnings.bowlers.find((b) => b.id === bowlerId) : undefined) ??
    activeInnings.bowlers[0] ??
    null;

  return (
    <section
      aria-label="Live batting and bowling scorecard"
      className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] overflow-hidden text-xs"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]">
        <span className="font-score text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
          Live Crease • Inn {activeInnings.number}
        </span>
        <span className="text-[11px] font-semibold text-[var(--muted)] truncate">
          {activeInnings.battingTeam.shortName} vs {activeInnings.bowlingTeam.shortName}
        </span>
      </div>

      {/* Batting Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
              <th className="text-left px-3 py-1.5">Batter</th>
              <th className="text-right px-2 py-1.5 w-10">R</th>
              <th className="text-right px-2 py-1.5 w-10">B</th>
              <th className="text-right px-2 py-1.5 w-9">4s</th>
              <th className="text-right px-2 py-1.5 w-9">6s</th>
              <th className="text-right px-3 py-1.5 w-14">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {activeBatters.length > 0 ? (
              activeBatters.map((b) => {
                const isStriker = b.id === strikerId;
                const sr = computeStrikeRate(b.runs, b.balls);
                return (
                  <tr
                    key={b.id}
                    className={isStriker ? 'bg-[var(--hover-bg)]/60' : undefined}
                  >
                    <td className="px-3 py-1.5 font-semibold whitespace-nowrap">
                      <span className={isStriker ? 'text-[var(--primary)]' : 'text-[var(--text)]'}>
                        {b.name}
                        {isStriker ? '*' : ''}
                      </span>
                      {isStriker && (
                        <span className="ml-1.5 text-[9px] font-bold uppercase px-1 py-0.5 rounded-[2px] bg-[var(--emerald)] text-white align-middle">
                          Strike
                        </span>
                      )}
                    </td>
                    <td className="text-right px-2 py-1.5 font-score font-bold text-sm">
                      {b.runs}
                    </td>
                    <td className="text-right px-2 py-1.5 font-mono text-[var(--muted)]">
                      {b.balls}
                    </td>
                    <td className="text-right px-2 py-1.5 font-mono text-[var(--muted)]">
                      {b.fours}
                    </td>
                    <td className="text-right px-2 py-1.5 font-mono text-[var(--muted)]">
                      {b.sixes}
                    </td>
                    <td className="text-right px-3 py-1.5 font-mono">
                      {sr !== null ? sr.toFixed(1) : '—'}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="px-3 py-2 text-[var(--muted)]">
                  Active batter data unavailable.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bowling Table */}
      <div className="overflow-x-auto border-t border-[var(--border)]">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wide text-[var(--muted)] bg-[var(--surface-2)]/50">
              <th className="text-left px-3 py-1.5">Bowler</th>
              <th className="text-right px-2 py-1.5 w-10">O</th>
              <th className="text-right px-2 py-1.5 w-9">M</th>
              <th className="text-right px-2 py-1.5 w-10">R</th>
              <th className="text-right px-2 py-1.5 w-9">W</th>
              <th className="text-right px-3 py-1.5 w-14">ECO</th>
            </tr>
          </thead>
          <tbody>
            {currentBowler ? (
              <tr className="bg-[var(--hover-bg)]/30">
                <td className="px-3 py-1.5 font-semibold whitespace-nowrap">
                  <span className="text-[var(--text)]">{currentBowler.name}</span>
                  <span className="ml-1.5 text-[9px] font-bold uppercase px-1 py-0.5 rounded-[2px] border border-[var(--primary)] text-[var(--primary)] align-middle">
                    Bowling
                  </span>
                </td>
                <td className="text-right px-2 py-1.5 font-mono">
                  {formatOvers(currentBowler.legalBalls)}
                </td>
                <td className="text-right px-2 py-1.5 font-mono text-[var(--muted)]">
                  {currentBowler.maidens}
                </td>
                <td className="text-right px-2 py-1.5 font-mono text-[var(--muted)]">
                  {currentBowler.runsConceded}
                </td>
                <td className="text-right px-2 py-1.5 font-score font-bold text-sm">
                  {currentBowler.wickets}
                </td>
                <td className="text-right px-3 py-1.5 font-mono">
                  {(() => {
                    const eco = computeEconomyRate(
                      currentBowler.runsConceded,
                      currentBowler.legalBalls,
                    );
                    return eco !== null ? eco.toFixed(2) : '—';
                  })()}
                </td>
              </tr>
            ) : (
              <tr>
                <td colSpan={6} className="px-3 py-2 text-[var(--muted)]">
                  Active bowler data unavailable.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
