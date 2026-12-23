import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Newspaper } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface NewsResponse {
  providerConfigured: boolean;
  note: string;
  demoRecaps: Array<{
    id: string;
    matchId: string;
    title: string;
    excerpt: string;
    source: string;
    playerOfMatchName: string;
    publishedAt: string;
  }>;
}

export function NewsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['news'],
    queryFn: () => apiFetch<NewsResponse>('/api/news'),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto p-4 text-xs text-[var(--muted)]">Loading news...</div>;

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-2">
          <Newspaper size={20} className="text-[var(--emerald)]" />
          <h1 className="font-score text-3xl font-bold tracking-tight">NEWS &amp; RECAPS</h1>
        </div>
        <p className="text-xs text-[var(--muted)] mt-1">{data?.note}</p>
      </div>

      <section className="space-y-3">
        <h2 className="font-score text-xl font-bold">DEMO MATCH RECAPS</h2>
        {data?.demoRecaps.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.demoRecaps.map((r) => (
              <Link
                key={r.id}
                to={`/match/${r.matchId}/presentation`}
                className="border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-4 rounded-[4px] space-y-1.5"
              >
                <div className="flex justify-between text-[10px] text-[var(--muted)] uppercase">
                  <span>{r.source}</span>
                  <span>{new Date(r.publishedAt).toLocaleDateString()}</span>
                </div>
                <div className="font-semibold text-sm">{r.title}</div>
                <p className="text-xs text-[var(--muted)]">{r.excerpt}</p>
                <div className="text-[11px] text-[var(--gold)]">POTM: {r.playerOfMatchName}</div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] text-xs text-[var(--muted)]">
            No completed demo match recaps yet.
          </div>
        )}
      </section>
    </div>
  );
}
