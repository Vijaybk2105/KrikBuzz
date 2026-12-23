import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface StandingRow {
  position: number;
  teamId: string;
  name: string;
  shortName: string;
  color: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
}

interface StandingsResponse {
  tournament: { id: string; name: string; format: string; isDemo: boolean };
  standings: StandingRow[];
}

export function StandingsPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['standings', 'krikbuzz-t20-demo-series'],
    queryFn: () =>
      apiFetch<StandingsResponse>('/api/tournaments/krikbuzz-t20-demo-series/standings'),
    refetchInterval: 15_000,
  });

  if (isLoading) {
    return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--muted)]">Loading points table...</div>;
  }

  if (isError || !data) {
    return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--red)]">Unable to load standings.</div>;
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-score text-3xl font-bold tracking-tight">POINTS TABLE</h1>
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
            Demo Standings
          </span>
        </div>
        <p className="text-xs text-[var(--muted)]">
          {data.tournament.name} • Derived from completed simulated games (2 pts win, 1 pt tie/NR).
        </p>
      </div>

      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b border-[var(--border)] text-[var(--muted)]">
            <tr>
              <th className="text-left p-2.5">#</th>
              <th className="text-left p-2.5">Team</th>
              <th className="text-right p-2.5">M</th>
              <th className="text-right p-2.5">W</th>
              <th className="text-right p-2.5">L</th>
              <th className="text-right p-2.5">T</th>
              <th className="text-right p-2.5">NR</th>
              <th className="text-right p-2.5">NRR</th>
              <th className="text-right p-2.5">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {data.standings.map((r) => (
              <tr key={r.teamId}>
                <td className="p-2.5 font-score font-bold text-[var(--muted)]">{r.position}</td>
                <td className="p-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-score text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] text-black shrink-0"
                      style={{ backgroundColor: r.color }}
                    >
                      {r.shortName}
                    </span>
                    <span className="font-semibold">{r.name}</span>
                  </div>
                </td>
                <td className="text-right p-2.5 font-score">{r.played}</td>
                <td className="text-right p-2.5 font-score">{r.won}</td>
                <td className="text-right p-2.5 font-score">{r.lost}</td>
                <td className="text-right p-2.5 font-score">{r.tied}</td>
                <td className="text-right p-2.5 font-score">{r.noResult}</td>
                <td className="text-right p-2.5 font-score">
                  {r.nrr >= 0 ? `+${r.nrr.toFixed(3)}` : r.nrr.toFixed(3)}
                </td>
                <td className="text-right p-2.5 font-score font-bold text-sm text-[var(--emerald)]">
                  {r.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
