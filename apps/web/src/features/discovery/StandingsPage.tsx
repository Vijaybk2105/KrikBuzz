import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface TournamentSummary {
  id: string;
  name: string;
  format: string;
  isDemo: boolean;
  matchCount: number;
}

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
  const {
    data: tournamentsData,
    isLoading: loadingTournaments,
    isError: tournamentsError,
    refetch: refetchTournaments,
  } = useQuery({
    queryKey: ['tournaments'],
    queryFn: () => apiFetch<{ tournaments: TournamentSummary[] }>('/api/tournaments'),
  });

  const activeTournamentId = tournamentsData?.tournaments[0]?.id ?? null;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['standings', activeTournamentId],
    queryFn: () => apiFetch<StandingsResponse>(`/api/tournaments/${activeTournamentId}/standings`),
    enabled: Boolean(activeTournamentId),
    refetchInterval: 15_000,
  });

  if (loadingTournaments || (activeTournamentId && isLoading)) {
    return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--muted)]">Loading points table...</div>;
  }

  if (tournamentsError || isError || !data) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="border border-[var(--red)] bg-[var(--surface)] p-5 rounded-[4px] space-y-3">
          <h1 className="font-score text-2xl font-bold text-[var(--red)]">UNABLE TO LOAD STANDINGS</h1>
          <p className="text-xs text-[var(--muted)]">
            Could not fetch tournament standings from the server.
          </p>
          <button
            onClick={() => {
              void refetchTournaments();
              void refetch();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--primary)] text-white rounded-[4px]"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-score text-3xl font-bold tracking-tight">POINTS TABLE</h1>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
              IPL 2025 Simulation
            </span>
          </div>
          <p className="text-xs text-[var(--muted)]">
            {data.tournament.name} • 2 pts win, 1 pt tie/NR, NRR from completed simulated games.
          </p>
        </div>
        <button
          onClick={() => void refetch()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-[var(--border)] bg-[var(--surface)] rounded-[4px] hover:bg-[var(--hover-bg)]"
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b border-[var(--border)] text-[var(--muted)]">
            <tr>
              <th className="text-left p-2.5">Pos</th>
              <th className="text-left p-2.5">Team</th>
              <th className="text-right p-2.5">P</th>
              <th className="text-right p-2.5">W</th>
              <th className="text-right p-2.5">L</th>
              <th className="text-right p-2.5">NR</th>
              <th className="text-right p-2.5">Pts</th>
              <th className="text-right p-2.5">NRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {data.standings.map((r) => (
              <tr key={r.teamId} className="hover:bg-[var(--hover-bg)]">
                <td className="p-2.5 font-score font-bold text-[var(--muted)]">{r.position}</td>
                <td className="p-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-score text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] text-white shrink-0"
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
                <td className="text-right p-2.5 font-score">{r.noResult}</td>
                <td className="text-right p-2.5 font-score font-bold text-sm text-[var(--emerald)]">
                  {r.points}
                </td>
                <td className="text-right p-2.5 font-score">
                  {r.nrr >= 0 ? `+${r.nrr.toFixed(3)}` : r.nrr.toFixed(3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
