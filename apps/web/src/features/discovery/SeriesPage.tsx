import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface SeriesListItem {
  id: string;
  name: string;
  format: string;
  isDemo: boolean;
  status: string;
  matchCount: number;
  teams: Array<{ id: string; name: string; shortName: string; color: string }>;
}

interface SeriesDetailResponse {
  series: { id: string; name: string; format: string; isDemo: boolean; status: string };
  teams: Array<{ id: string; name: string; shortName: string; color: string; playerCount: number }>;
  matches: Array<{
    id: string;
    title: string;
    status: string;
    venue: string;
    score: { runs: number; wickets: number; overs: string; target: number | null } | null;
  }>;
  recentResults: Array<{
    id: string;
    matchId: string;
    winnerName: string;
    margin: string;
    playerOfMatchName: string;
    summary: string;
    completedAt: string;
  }>;
  topRunScorers: Array<{ id: string; name: string; runs: number; balls: number }>;
  topWicketTakers: Array<{ id: string; name: string; wickets: number; runsConceded: number }>;
}

export function SeriesListPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['series-list'],
    queryFn: () => apiFetch<{ series: SeriesListItem[] }>('/api/series'),
  });

  if (isLoading) return <div className="max-w-6xl mx-auto p-4 text-xs text-[var(--muted)]">Loading series...</div>;

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3">
        <h1 className="font-score text-3xl font-bold tracking-tight">SERIES &amp; TOURNAMENTS</h1>
        <p className="text-xs text-[var(--muted)]">
          Browse active demo series derived from persisted matches.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(data?.series ?? []).map((s) => (
          <Link
            key={s.id}
            to={`/series/${s.id}`}
            className="border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-5 rounded-[4px] space-y-3 transition-colors"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-score font-bold text-[var(--emerald)] uppercase">
                {s.status} • {s.format}
              </span>
              {s.isDemo && (
                <span className="text-[10px] uppercase px-1.5 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
                  Demo
                </span>
              )}
            </div>
            <h2 className="font-score text-2xl font-bold">{s.name}</h2>
            <div className="flex flex-wrap gap-1.5">
              {s.teams.map((t) => (
                <span
                  key={t.id}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-[3px] text-black"
                  style={{ backgroundColor: t.color }}
                >
                  {t.shortName}
                </span>
              ))}
            </div>
            <div className="text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border)] flex justify-between">
              <span>{s.matchCount} matches • {s.teams.length} teams</span>
              <span className="text-[var(--emerald)] font-semibold">View Series →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SeriesDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['series-detail', id],
    queryFn: () => apiFetch<SeriesDetailResponse>(`/api/series/${id}`),
    enabled: Boolean(id),
    refetchInterval: 8000,
  });

  if (isLoading) return <div className="max-w-6xl mx-auto p-4 text-xs text-[var(--muted)]">Loading series overview...</div>;
  if (isError || !data) return <div className="max-w-6xl mx-auto p-4 text-xs text-[var(--red)]">Series not found.</div>;

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="border-b border-[var(--border)] pb-3 space-y-1">
        <Link to="/series" className="text-xs text-[var(--muted)] hover:underline">
          ← All Series
        </Link>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-score text-3xl font-bold">{data.series.name}</h1>
          {data.series.isDemo && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
              Demo Data
            </span>
          )}
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="font-score text-xl font-bold">MATCHES</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.matches.map((m) => (
            <Link
              key={m.id}
              to={`/match/${m.id}`}
              className="border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-4 rounded-[4px] flex justify-between items-center gap-2"
            >
              <div>
                <div className="text-xs font-score font-bold text-[var(--emerald)]">{m.status}</div>
                <div className="text-sm font-semibold">{m.title}</div>
                <div className="text-[11px] text-[var(--muted)]">{m.venue}</div>
              </div>
              {m.score && (
                <div className="font-score text-lg font-bold whitespace-nowrap">
                  {m.score.runs}/{m.score.wickets} ({m.score.overs})
                </div>
              )}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
          <h2 className="font-score text-lg font-bold">TOP RUN SCORERS (CURRENT MATCHES)</h2>
          {data.topRunScorers.length ? (
            <div className="divide-y divide-[var(--border)] text-xs">
              {data.topRunScorers.map((b, i) => (
                <div key={b.id} className="py-1.5 flex justify-between">
                  <span>{i + 1}. {b.name}</span>
                  <span className="font-score font-bold">{b.runs} ({b.balls})</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">No batting stats recorded yet.</p>
          )}
        </section>

        <section className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
          <h2 className="font-score text-lg font-bold">TOP WICKET TAKERS (CURRENT MATCHES)</h2>
          {data.topWicketTakers.length ? (
            <div className="divide-y divide-[var(--border)] text-xs">
              {data.topWicketTakers.map((bw, i) => (
                <div key={bw.id} className="py-1.5 flex justify-between">
                  <span>{i + 1}. {bw.name}</span>
                  <span className="font-score font-bold">{bw.wickets}/{bw.runsConceded}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">No bowling stats recorded yet.</p>
          )}
        </section>
      </div>

      {data.recentResults.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <Trophy size={15} className="text-[var(--gold)]" />
            <h2 className="font-score text-xl font-bold">RECENT RESULTS</h2>
          </div>
          <div className="space-y-2">
            {data.recentResults.map((r) => (
              <div key={r.id} className="border border-[var(--border)] bg-[var(--surface)] p-3 rounded-[4px] text-xs">
                <span className="font-semibold text-[var(--emerald)]">{r.winnerName} won by {r.margin}</span>
                <span className="text-[var(--muted)] ml-2">• POTM: {r.playerOfMatchName}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
