import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface RankingsResponse {
  providerConfigured: boolean;
  format: string;
  category: string;
  note: string;
  rankings: Array<{ rank: number; name: string; team: string; rating: number }>;
}

const FORMATS = ['TEST', 'ODI', 'T20I'] as const;
const CATEGORIES = ['batting', 'bowling', 'all-rounder', 'teams'] as const;

export function RankingsPage() {
  const [format, setFormat] = useState<(typeof FORMATS)[number]>('T20I');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('batting');

  const { data } = useQuery({
    queryKey: ['rankings', format, category],
    queryFn: () => apiFetch<RankingsResponse>(`/api/rankings?format=${format}&category=${category}`),
  });

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-5">
      <div className="border-b border-[var(--border)] pb-3">
        <h1 className="font-score text-3xl font-bold tracking-tight">CRICKET RANKINGS</h1>
        <p className="text-xs text-[var(--muted)]">
          Official format rankings require a licensed data provider.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {FORMATS.map((f) => (
          <button
            key={f}
            onClick={() => setFormat(f)}
            className={`px-3 py-1 font-score font-bold rounded-[4px] border ${
              format === f
                ? 'bg-[var(--emerald)] text-black border-[var(--emerald)]'
                : 'border-[var(--border)] text-[var(--muted)]'
            }`}
          >
            {f}
          </button>
        ))}
        <span className="mx-1 border-r border-[var(--border)]" />
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1 uppercase font-semibold rounded-[4px] border ${
              category === c
                ? 'border-[var(--purple)] text-[var(--purple)]'
                : 'border-[var(--border)] text-[var(--muted)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px] text-xs text-[var(--muted)]">
        {data?.note ?? 'Rankings provider unavailable.'}
      </div>
    </div>
  );
}
