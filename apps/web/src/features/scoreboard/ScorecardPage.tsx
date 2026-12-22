import { useQuery } from '@tanstack/react-query';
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

interface InningsScorecard {
  number: number;
  battingTeam: { name: string; shortName: string };
  bowlingTeam: { name: string; shortName: string };
  runs: number;
  wickets: number;
  overs: string;
  target: number | null;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; total: number };
  batters: BatterRow[];
  bowlers: BowlerRow[];
  fallOfWickets: Array<{ wicketNumber: number; runs: number; overs: string }>;
}

export function ScorecardPage({ matchId }: { matchId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['scorecard', matchId],
    queryFn: () => apiFetch<{ scorecard: InningsScorecard[] }>(`/api/matches/${matchId}/scorecard`),
    refetchInterval: 4000,
  });

  if (isLoading) return <div className="p-4 text-sm text-[var(--muted)]">Loading scorecard...</div>;
  if (!data?.scorecard.length) return <div className="p-4 text-sm text-[var(--muted)]">No innings data yet.</div>;

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      {data.scorecard.map((inn) => (
        <div key={inn.number} className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border)] flex justify-between items-center">
            <h2 className="font-score text-xl font-bold">
              {inn.battingTeam.name} — Innings {inn.number}
            </h2>
            <span className="font-score text-xl font-bold">
              {inn.runs}/{inn.wickets} ({inn.overs} ov)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="text-left p-2.5">Batter</th>
                  <th className="text-right p-2.5">R</th>
                  <th className="text-right p-2.5">B</th>
                  <th className="text-right p-2.5">4s</th>
                  <th className="text-right p-2.5">6s</th>
                  <th className="text-right p-2.5">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {inn.batters
                  .filter((b) => b.balls > 0 || b.isOut)
                  .map((b) => {
                    const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={b.id}>
                        <td className="p-2.5">
                          <div className="font-medium">{b.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {b.isOut ? b.dismissalText ?? 'Out' : 'not out'}
                          </div>
                        </td>
                        <td className="text-right p-2.5 font-score font-bold text-sm">{b.runs}</td>
                        <td className="text-right p-2.5 font-score">{b.balls}</td>
                        <td className="text-right p-2.5 font-score">{b.fours}</td>
                        <td className="text-right p-2.5 font-score">{b.sixes}</td>
                        <td className="text-right p-2.5 font-score">{sr}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 border-t border-b border-[var(--border)] text-xs text-[var(--muted)]">
            Extras: {inn.extras.total} (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="text-left p-2.5">Bowler</th>
                  <th className="text-right p-2.5">O</th>
                  <th className="text-right p-2.5">M</th>
                  <th className="text-right p-2.5">R</th>
                  <th className="text-right p-2.5">W</th>
                  <th className="text-right p-2.5">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {inn.bowlers
                  .filter((b) => b.legalBalls > 0)
                  .map((b) => {
                    const ov = `${Math.floor(b.legalBalls / 6)}.${b.legalBalls % 6}`;
                    const econ = b.legalBalls > 0 ? ((b.runsConceded * 6) / b.legalBalls).toFixed(2) : '0.00';
                    return (
                      <tr key={b.id}>
                        <td className="p-2.5 font-medium">{b.name}</td>
                        <td className="text-right p-2.5 font-score">{ov}</td>
                        <td className="text-right p-2.5 font-score">{b.maidens}</td>
                        <td className="text-right p-2.5 font-score">{b.runsConceded}</td>
                        <td className="text-right p-2.5 font-score font-bold text-sm">{b.wickets}</td>
                        <td className="text-right p-2.5 font-score">{econ}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
