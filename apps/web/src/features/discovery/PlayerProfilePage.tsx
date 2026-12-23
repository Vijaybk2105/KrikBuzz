import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface PlayerProfileResponse {
  player: {
    id: string;
    name: string;
    role: string;
    jerseyNumber: number;
    battingStyle: string;
    bowlingStyle: string;
    nationality: string;
    isCaptain: boolean;
    isViceCaptain: boolean;
    isWicketkeeper: boolean;
    battingRating: number;
    bowlingRating: number;
    careerStats: { matches?: number; runs?: number; wickets?: number } | null;
    team: { id: string; name: string; shortName: string; color: string };
    recentDemoStats: {
      batting: { runs: number; balls: number; fours: number; sixes: number; strikeRate: number } | null;
      bowling: { overs: string; runsConceded: number; wickets: number; economy: number } | null;
    };
  };
}

export function PlayerProfilePage() {
  const { id = '' } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['player-profile', id],
    queryFn: () => apiFetch<PlayerProfileResponse>(`/api/players/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-4 text-xs text-[var(--muted)]">Loading player...</div>;
  if (isError || !data) return <div className="max-w-4xl mx-auto p-4 text-xs text-[var(--red)]">Player not found.</div>;

  const p = data.player;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5">
      <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] space-y-2">
        <div className="flex items-center gap-2 text-xs">
          <Link
            to={`/teams/${p.team.id}`}
            className="font-score font-bold px-2 py-0.5 rounded-[3px] text-black"
            style={{ backgroundColor: p.team.color }}
          >
            {p.team.shortName}
          </Link>
          <Link to={`/teams/${p.team.id}`} className="text-[var(--muted)] hover:underline">
            {p.team.name}
          </Link>
          <span className="text-[10px] uppercase px-1.5 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
            Demo Profile
          </span>
        </div>
        <h1 className="font-score text-3xl font-bold">
          #{p.jerseyNumber} {p.name}{' '}
          {p.isCaptain && <span className="text-[var(--gold)] text-xl">(C)</span>}
          {p.isViceCaptain && <span className="text-[var(--muted)] text-xl">(VC)</span>}
          {p.isWicketkeeper && <span className="text-[var(--emerald)] text-xl">(WK)</span>}
        </h1>
        <p className="text-xs text-[var(--muted)]">
          {p.role.replace('_', ' ')} • {p.battingStyle} • {p.bowlingStyle} • {p.nationality}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2 text-xs">
          <h2 className="font-score text-lg font-bold">DEMO CAREER SUMMARY</h2>
          {p.careerStats ? (
            <div className="grid grid-cols-3 gap-2 font-score">
              <div><div className="text-[var(--muted)] text-[10px] font-sans">Matches</div><div className="text-xl font-bold">{p.careerStats.matches ?? 'N/A'}</div></div>
              <div><div className="text-[var(--muted)] text-[10px] font-sans">Runs</div><div className="text-xl font-bold">{p.careerStats.runs ?? 'N/A'}</div></div>
              <div><div className="text-[var(--muted)] text-[10px] font-sans">Wickets</div><div className="text-xl font-bold">{p.careerStats.wickets ?? 'N/A'}</div></div>
            </div>
          ) : (
            <p className="text-[var(--muted)]">No demo career summary available.</p>
          )}
        </div>

        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2 text-xs">
          <h2 className="font-score text-lg font-bold">RECENT SIMULATED FORM</h2>
          <div className="space-y-1">
            <div>
              <strong>Batting:</strong>{' '}
              {p.recentDemoStats.batting
                ? `${p.recentDemoStats.batting.runs} (${p.recentDemoStats.batting.balls}) • SR ${p.recentDemoStats.batting.strikeRate} • ${p.recentDemoStats.batting.fours}x4 ${p.recentDemoStats.batting.sixes}x6`
                : 'N/A'}
            </div>
            <div>
              <strong>Bowling:</strong>{' '}
              {p.recentDemoStats.bowling
                ? `${p.recentDemoStats.bowling.overs} ov • ${p.recentDemoStats.bowling.wickets}/${p.recentDemoStats.bowling.runsConceded} • Econ ${p.recentDemoStats.bowling.economy}`
                : 'N/A'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
