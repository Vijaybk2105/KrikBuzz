import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface MatchSummary {
  id: string;
  title: string;
  status: string;
  seriesName?: string;
  venue?: string;
  teams: Array<{ id: string; name: string; shortName: string; color: string }>;
  score: { runs: number; wickets: number; overs: string; target: number | null } | null;
  lastSeq: number;
}

export function MatchCentrePage() {
  const { data, isLoading } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiFetch<{ matches: MatchSummary[] }>('/api/matches'),
    refetchInterval: 4000,
  });

  if (isLoading) {
    return <div className="max-w-5xl mx-auto p-4 text-sm text-[var(--muted)]">Loading Match Centre...</div>;
  }

  const matches = (data?.matches ?? []).slice(0, 2);

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <div className="border-b border-[var(--border)] pb-3">
        <h1 className="font-score text-3xl font-bold tracking-tight">MATCH CENTRE</h1>
        <p className="text-xs text-[var(--muted)]">
          Select a live demo match to view its independent scoreboard, squads, and commentary.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matches.map((m, idx) => (
          <Link
            key={m.id}
            to={`/match/${m.id}`}
            className="block border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-5 rounded-[4px] space-y-3 transition-colors"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-score font-bold text-[var(--emerald)] uppercase">
                MATCH {idx + 1} • {m.status}
              </span>
              <span className="text-[var(--muted)]">{m.seriesName ?? 'KrikBuzz T20 Demo Series'}</span>
            </div>

            <div className="space-y-1.5">
              {m.teams.length >= 2 ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-sm">{m.teams[0]!.name} (Batting)</span>
                    <span className="font-score text-xl font-bold">
                      {m.score ? `${m.score.runs}/${m.score.wickets} (${m.score.overs})` : '0/0 (0.0)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[var(--muted)]">
                    <span className="text-sm">{m.teams[1]!.name} (Bowling)</span>
                    <span className="text-xs">
                      {m.score?.target ? `Target ${m.score.target}` : 'Yet to bat'}
                    </span>
                  </div>
                </>
              ) : (
                <div className="font-semibold text-sm">{m.title}</div>
              )}
            </div>

            <div className="pt-2 border-t border-[var(--border)] flex justify-between text-[11px] text-[var(--muted)]">
              <span>{m.venue ?? 'Aurelia National Stadium'}</span>
              <span className="text-[var(--emerald)] font-semibold">Open Match Centre →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
