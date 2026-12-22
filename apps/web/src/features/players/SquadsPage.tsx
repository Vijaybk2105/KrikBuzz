import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface PlayerProfile {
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
}

interface StaffProfile {
  id: string;
  name: string;
  role: string;
  bio: string;
}

interface TeamData {
  id: string;
  name: string;
  shortName: string;
  color: string;
  players: PlayerProfile[];
  coachingStaff: StaffProfile[];
}

export function SquadsPage({ matchId, view }: { matchId: string; view: 'squads' | 'staff' }) {
  const { data, isLoading } = useQuery({
    queryKey: ['squads', matchId],
    queryFn: () => apiFetch<{ teams: TeamData[]; isFictionalDemo: boolean }>(`/api/matches/${matchId}/squads`),
  });

  if (isLoading) return <div className="p-4 text-sm text-[var(--muted)]">Loading {view}...</div>;
  if (!data?.teams.length) return null;

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="text-xs text-[var(--muted)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 rounded-[4px]">
        Fictional Demo Squads — Aurelia Strikers & Zephyr Titans (data-driven from PostgreSQL).
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {data.teams.map((team) => (
          <div key={team.id} className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2">
              <span
                className="font-score font-bold text-xs px-2 py-0.5 rounded-[3px] text-black"
                style={{ backgroundColor: team.color }}
              >
                {team.shortName}
              </span>
              <h2 className="font-score text-xl font-bold">{team.name}</h2>
            </div>

            {view === 'squads' ? (
              <div className="divide-y divide-[var(--border)] text-xs">
                {team.players.map((p) => (
                  <div key={p.id} className="py-2 flex justify-between items-center">
                    <div>
                      <div className="font-semibold">
                        #{p.jerseyNumber} {p.name}{' '}
                        {p.isCaptain && <span className="text-[var(--gold)]">(C)</span>}
                        {p.isViceCaptain && <span className="text-[var(--muted)]">(VC)</span>}
                        {p.isWicketkeeper && <span className="text-[var(--emerald)]">(WK)</span>}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {p.role.replace('_', ' ')} • {p.battingStyle} • {p.bowlingStyle}
                      </div>
                    </div>
                    <div className="font-score text-right text-[var(--muted)]">
                      BAT {p.battingRating} | BOWL {p.bowlingRating}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] text-xs">
                {team.coachingStaff.map((s) => (
                  <div key={s.id} className="py-2">
                    <div className="font-semibold">
                      {s.name} — <span className="text-[var(--emerald)]">{s.role}</span>
                    </div>
                    <div className="text-[11px] text-[var(--muted)] mt-0.5">{s.bio}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
