import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Radio } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface FixtureTeam {
  id: string;
  name: string;
  shortName: string;
  color: string;
}

interface FixtureItem {
  id: string;
  title: string;
  status: string;
  format: string;
  isDemo: boolean;
  seriesId: string;
  seriesName: string;
  venue: string;
  startedAt: string | null;
  teams: FixtureTeam[];
  score: { runs: number; wickets: number; overs: string; target: number | null } | null;
}

const TABS = ['ALL', 'LIVE', 'UPCOMING', 'COMPLETED'] as const;

export function FixturesPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('ALL');
  const [teamQuery, setTeamQuery] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['fixtures', tab, teamQuery],
    queryFn: () => {
      const params = new URLSearchParams();
      if (tab !== 'ALL') params.set('status', tab);
      if (teamQuery.trim()) params.set('team', teamQuery.trim());
      return apiFetch<{ fixtures: FixtureItem[]; lastUpdated: string }>(
        `/api/fixtures?${params.toString()}`,
      );
    },
    refetchInterval: 8000,
  });

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-score text-3xl font-bold tracking-tight">FIXTURES</h1>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
              Demo Data
            </span>
          </div>
          <p className="text-xs text-[var(--muted)]">
            Match schedules derived from persisted database records. Times shown in your local timezone.
          </p>
        </div>
        <input
          type="search"
          value={teamQuery}
          onChange={(e) => setTeamQuery(e.target.value)}
          placeholder="Filter by team..."
          className="px-3 py-1.5 text-xs border border-[var(--border)] bg-[var(--surface)] rounded-[4px] w-full sm:w-52"
        />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1 font-semibold rounded-[4px] border whitespace-nowrap ${
              tab === t
                ? 'bg-[var(--emerald)] text-black border-[var(--emerald)]'
                : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {t === 'ALL' ? 'All' : t.charAt(0) + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-xs text-[var(--muted)]">Loading fixtures...</div>
      ) : isError ? (
        <div className="text-xs text-[var(--red)]">
          {error instanceof Error ? error.message : 'Failed to load fixtures.'}
        </div>
      ) : !data?.fixtures.length ? (
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] text-xs text-[var(--muted)]">
          No fixtures match your current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {data.fixtures.map((f) => (
            <div
              key={f.id}
              className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] flex-wrap">
                  <span className="font-score font-bold uppercase text-[var(--emerald)] inline-flex items-center gap-1">
                    {f.status === 'LIVE' && <Radio size={11} />}
                    {f.status.replace(/_/g, ' ')} • {f.format}
                  </span>
                  <Link to={`/series/${f.seriesId}`} className="text-[var(--muted)] hover:underline">
                    {f.seriesName}
                  </Link>
                </div>
                <div className="font-semibold text-sm">{f.title}</div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} /> {f.venue}
                  </span>
                  {f.startedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={11} /> {new Date(f.startedAt).toLocaleString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                {f.score && (
                  <div className="font-score text-lg font-bold">
                    {f.score.runs}/{f.score.wickets} ({f.score.overs})
                  </div>
                )}
                <Link
                  to={`/match/${f.id}`}
                  className="text-xs font-semibold text-[var(--emerald)] hover:underline"
                >
                  Open Match →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
