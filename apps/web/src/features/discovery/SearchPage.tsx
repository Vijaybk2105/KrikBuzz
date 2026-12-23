import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface SearchResponse {
  query: string;
  players: Array<{ id: string; name: string; jerseyNumber: number; team: { name: string; shortName: string } }>;
  teams: Array<{ id: string; name: string; shortName: string; color: string }>;
  matches: Array<{ id: string; title: string; status: string; venue: string }>;
}

export function SearchPage() {
  const [input, setInput] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input.trim()), 250);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debounced],
    queryFn: () => apiFetch<SearchResponse>(`/api/search?q=${encodeURIComponent(debounced)}`),
    enabled: debounced.length > 0,
  });

  const hasResults =
    (data?.players.length ?? 0) + (data?.teams.length ?? 0) + (data?.matches.length ?? 0) > 0;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5">
      <h1 className="font-score text-3xl font-bold tracking-tight">SEARCH CRICKET</h1>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-2.5 text-[var(--muted)]" />
        <input
          type="search"
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search players, teams, matches, or venues..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-[var(--border)] bg-[var(--surface)] rounded-[4px]"
        />
      </div>

      {!debounced ? (
        <p className="text-xs text-[var(--muted)]">Type a player, team, match, or venue name to search.</p>
      ) : isFetching ? (
        <p className="text-xs text-[var(--muted)]">Searching...</p>
      ) : !hasResults ? (
        <p className="text-xs text-[var(--muted)]">No results found for "{debounced}".</p>
      ) : (
        <div className="space-y-4">
          {data && data.teams.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-score text-lg font-bold">TEAMS</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {data.teams.map((t) => (
                  <Link
                    key={t.id}
                    to={`/teams/${t.id}`}
                    className="border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-3 rounded-[4px] flex items-center gap-2 text-xs font-semibold"
                  >
                    <span
                      className="font-score text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] text-black"
                      style={{ backgroundColor: t.color }}
                    >
                      {t.shortName}
                    </span>
                    {t.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {data && data.players.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-score text-lg font-bold">PLAYERS</h2>
              <div className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--surface)] rounded-[4px] text-xs">
                {data.players.map((p) => (
                  <Link
                    key={p.id}
                    to={`/players/${p.id}`}
                    className="p-3 flex justify-between hover:text-[var(--emerald)]"
                  >
                    <span className="font-semibold">#{p.jerseyNumber} {p.name}</span>
                    <span className="text-[var(--muted)]">{p.team.name}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {data && data.matches.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-score text-lg font-bold">MATCHES</h2>
              <div className="space-y-2">
                {data.matches.map((m) => (
                  <Link
                    key={m.id}
                    to={`/match/${m.id}`}
                    className="block border border-[var(--border)] hover:border-[var(--emerald)] bg-[var(--surface)] p-3 rounded-[4px] text-xs"
                  >
                    <div className="font-semibold">{m.title}</div>
                    <div className="text-[var(--muted)]">{m.status} • {m.venue}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
