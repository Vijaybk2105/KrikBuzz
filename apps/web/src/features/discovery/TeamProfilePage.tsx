import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface TeamProfileResponse {
  team: {
    id: string;
    name: string;
    shortName: string;
    color: string;
    players: Array<{
      id: string;
      name: string;
      jerseyNumber: number;
      role: string;
      isCaptain: boolean;
      isViceCaptain: boolean;
      isWicketkeeper: boolean;
    }>;
    coachingStaff: Array<{ id: string; name: string; role: string; bio: string }>;
  };
  matches: Array<{ id: string; title: string; status: string; venue: string; seriesName: string }>;
}

export function TeamProfilePage() {
  const { id = '' } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['team-profile', id],
    queryFn: () => apiFetch<TeamProfileResponse>(`/api/teams/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--muted)]">Loading team...</div>;
  if (isError || !data) return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--red)]">Team not found.</div>;

  const { team, matches } = data;

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <div className="border-b border-[var(--border)] pb-3 flex items-center gap-3">
        <span
          className="font-score text-sm font-bold px-2.5 py-1 rounded-[3px] text-black"
          style={{ backgroundColor: team.color }}
        >
          {team.shortName}
        </span>
        <div>
          <h1 className="font-score text-3xl font-bold">{team.name}</h1>
          <p className="text-xs text-[var(--muted)]">Fictional demo team • {team.players.length} players</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
          <h2 className="font-score text-lg font-bold">SQUAD</h2>
          <div className="divide-y divide-[var(--border)] text-xs">
            {team.players.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className="py-2 flex justify-between items-center hover:text-[var(--emerald)]"
              >
                <span>
                  #{p.jerseyNumber} {p.name}{' '}
                  {p.isCaptain && <span className="text-[var(--gold)]">(C)</span>}
                  {p.isViceCaptain && <span className="text-[var(--muted)]">(VC)</span>}
                  {p.isWicketkeeper && <span className="text-[var(--emerald)]">(WK)</span>}
                </span>
                <span className="text-[var(--muted)]">{p.role.replace('_', ' ')}</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
            <h2 className="font-score text-lg font-bold">COACHING STAFF</h2>
            <div className="divide-y divide-[var(--border)] text-xs">
              {team.coachingStaff.map((s) => (
                <div key={s.id} className="py-2">
                  <div className="font-semibold">
                    {s.name} — <span className="text-[var(--emerald)]">{s.role}</span>
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">{s.bio}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
            <h2 className="font-score text-lg font-bold">MATCHES</h2>
            <div className="space-y-2 text-xs">
              {matches.map((m) => (
                <Link
                  key={m.id}
                  to={`/match/${m.id}`}
                  className="block p-2 border border-[var(--border)] hover:border-[var(--emerald)] rounded-[4px]"
                >
                  <div className="font-semibold">{m.title}</div>
                  <div className="text-[11px] text-[var(--muted)]">{m.status} • {m.venue}</div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
