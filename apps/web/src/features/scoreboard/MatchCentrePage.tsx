import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { CloudRain, Radio, RefreshCw, Trophy, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  color: string;
}

interface InningsSummary {
  number: number;
  battingTeam: TeamRef;
  bowlingTeam: TeamRef;
  runs: number;
  wickets: number;
  overs: string;
  target: number | null;
}

interface LiveMatchCard {
  id: string;
  title: string;
  status: string;
  format: string;
  category: string;
  isDemo: boolean;
  seriesName: string;
  venue: string;
  currentInnings: number;
  teams: TeamRef[];
  inningsSummary: InningsSummary[];
  score: { runs: number; wickets: number; overs: string; target: number | null } | null;
  interruption: { state: string; reason: string; revisedTarget: number | null } | null;
  lastSeq: number;
}

interface RecentResult {
  id: string;
  matchId: string;
  format: string;
  isDemo: boolean;
  winnerName: string;
  margin: string;
  playerOfMatchName: string;
  summary: string;
  completedAt: string;
}

interface FeaturedTeam {
  id: string;
  name: string;
  shortName: string;
  color: string;
  playerCount: number;
  matchId: string;
}

interface HomeResponse {
  dataSource: string;
  lastUpdated: string;
  liveMatches: LiveMatchCard[];
  upcomingMatches: LiveMatchCard[];
  recentResults: RecentResult[];
  featuredTeams: FeaturedTeam[];
}

const STATUS_FILTERS = ['ALL', 'LIVE', 'UPCOMING', 'RESULTS'] as const;

export function MatchCentrePage() {
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('ALL');
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['home'],
    queryFn: () => apiFetch<HomeResponse>('/api/home'),
    refetchInterval: 2500,
  });

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-4 space-y-6">
        <div className="h-8 w-56 bg-[var(--surface)] border border-[var(--border)] rounded-[4px] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 bg-[var(--surface)] border border-[var(--border)] rounded-[4px] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-6xl mx-auto p-4">
        <div className="border border-[var(--red)] bg-[var(--surface)] p-5 rounded-[4px] space-y-3">
          <h1 className="font-score text-2xl font-bold text-[var(--red)]">MATCH CENTRE UNAVAILABLE</h1>
          <p className="text-xs text-[var(--muted)]">
            {error instanceof Error ? error.message : 'Unable to reach the server right now.'}
          </p>
          <button
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--emerald)] text-black rounded-[4px]"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const liveMatches = data?.liveMatches ?? [];
  const upcomingMatches = data?.upcomingMatches ?? [];
  const recentResults = data?.recentResults ?? [];
  const featuredTeams = data?.featuredTeams ?? [];

  const showLive = statusFilter === 'ALL' || statusFilter === 'LIVE';
  const showUpcoming = statusFilter === 'ALL' || statusFilter === 'UPCOMING';
  const showResults = statusFilter === 'ALL' || statusFilter === 'RESULTS';

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="border-b border-[var(--border)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-score text-3xl font-bold tracking-tight">MATCH CENTRE</h1>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 border border-[var(--gold)] text-[var(--gold)] rounded-[3px]">
              Demo Simulation
            </span>
          </div>
          <p className="text-xs text-[var(--muted)]">
            Independent simulated T20 matches with live ball-by-ball WebSocket updates. No real-world fixtures are connected.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <span>
            Updated {data?.lastUpdated ? new Date(data.lastUpdated).toLocaleTimeString() : 'just now'}
          </span>
          <button
            onClick={() => void refetch()}
            aria-label="Refresh matches"
            className="p-1.5 border border-[var(--border)] rounded-[4px] hover:border-[var(--emerald)]"
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 font-semibold rounded-[4px] border whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-[var(--emerald)] text-black border-[var(--emerald)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {s === 'ALL' ? 'All Matches' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="px-2.5 py-1 font-score font-bold tracking-wide rounded-[4px] border whitespace-nowrap border-[var(--purple)] text-[var(--purple)]">
            All Matches
          </span>
        </div>
      </div>

      {/* Live Matches */}
      {showLive && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Radio size={15} className="text-[var(--emerald)]" />
            <h2 className="font-score text-xl font-bold tracking-wide">LIVE MATCHES</h2>
          </div>

          {liveMatches.length === 0 ? (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] text-xs text-[var(--muted)]">
              No live matches available right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {liveMatches.map((m) => {
                const isRain = m.status === 'RAIN_DELAY';
                const inn1 = m.inningsSummary.find((i) => i.number === 1);
                const inn2 = m.inningsSummary.find((i) => i.number === 2);
                const activeTeam = m.teams[0];
                const bowlingTeam = m.teams[1];

                return (
                  <div
                    key={m.id}
                    role="link"
                    tabIndex={0}
                    aria-label={`Open Live Match Centre for ${m.title}`}
                    onClick={() => navigate(`/match/${m.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/match/${m.id}`);
                      }
                    }}
                    className="kb-card cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--primary)] hover:border-[var(--primary)] p-5 rounded-[4px] flex flex-col justify-between space-y-4 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-score font-bold uppercase ${
                            isRain ? 'text-[var(--gold)]' : 'text-[var(--emerald)]'
                          }`}
                        >
                          {isRain ? (
                            <CloudRain size={13} />
                          ) : (
                            <span className="h-2 w-2 rounded-full bg-[var(--emerald)] animate-pulse" />
                          )}
                          {m.status.replace(/_/g, ' ')} • {m.format}
                        </span>
                        <span className="text-[var(--muted)] truncate">{m.seriesName}</span>
                      </div>

                      <div className="space-y-2">
                        {inn1 && inn2 ? (
                          <>
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="font-score text-[11px] font-bold px-1.5 py-0.5 rounded-[3px] text-black shrink-0"
                                  style={{ backgroundColor: inn1.battingTeam.color }}
                                >
                                  {inn1.battingTeam.shortName}
                                </span>
                                <span className="text-sm text-[var(--muted)] truncate">
                                  {inn1.battingTeam.name}
                                </span>
                              </div>
                              <span className="font-score text-lg text-[var(--muted)] whitespace-nowrap">
                                {inn1.runs}/{inn1.wickets} ({inn1.overs})
                              </span>
                            </div>
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="font-score text-[11px] font-bold px-1.5 py-0.5 rounded-[3px] text-black shrink-0"
                                  style={{ backgroundColor: inn2.battingTeam.color }}
                                >
                                  {inn2.battingTeam.shortName}
                                </span>
                                <span className="font-semibold text-sm truncate">
                                  {inn2.battingTeam.name}
                                </span>
                              </div>
                              <span className="font-score text-xl font-bold whitespace-nowrap">
                                {inn2.runs}/{inn2.wickets} ({inn2.overs})
                              </span>
                            </div>
                            {inn2.target && (
                              <div className="text-[11px] text-[var(--gold)]">
                                Target {inn2.target} • Need {Math.max(0, inn2.target - inn2.runs)} runs
                              </div>
                            )}
                          </>
                        ) : activeTeam && bowlingTeam ? (
                          <>
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="font-score text-[11px] font-bold px-1.5 py-0.5 rounded-[3px] text-black shrink-0"
                                  style={{ backgroundColor: activeTeam.color }}
                                >
                                  {activeTeam.shortName}
                                </span>
                                <span className="font-semibold text-sm truncate">
                                  {activeTeam.name}
                                </span>
                              </div>
                              <span className="font-score text-xl font-bold whitespace-nowrap">
                                {m.score ? `${m.score.runs}/${m.score.wickets} (${m.score.overs})` : '0/0 (0.0)'}
                              </span>
                            </div>
                            <div className="flex justify-between items-center gap-2 text-[var(--muted)]">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="font-score text-[11px] font-bold px-1.5 py-0.5 rounded-[3px] text-black shrink-0"
                                  style={{ backgroundColor: bowlingTeam.color }}
                                >
                                  {bowlingTeam.shortName}
                                </span>
                                <span className="text-sm truncate">{bowlingTeam.name}</span>
                              </div>
                              <span className="text-xs">Yet to bat</span>
                            </div>
                          </>
                        ) : (
                          <div className="font-semibold text-sm">{m.title}</div>
                        )}
                      </div>

                      {m.interruption && (
                        <div className="text-[11px] text-[var(--gold)] border-t border-[var(--border)] pt-2">
                          {m.interruption.reason}
                          {m.interruption.revisedTarget
                            ? ` • Revised Target (Approx): ${m.interruption.revisedTarget}`
                            : ''}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--muted)] truncate">{m.venue}</span>
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/match/${m.id}/scorecard`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--muted)] hover:text-[var(--text)] hover:underline"
                        >
                          Scorecard
                        </Link>
                        <Link
                          to={`/match/${m.id}/squads`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--muted)] hover:text-[var(--text)] hover:underline"
                        >
                          Squads
                        </Link>
                        <Link
                          to={`/match/${m.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--primary)] font-semibold hover:underline"
                        >
                          Live →
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Upcoming Matches */}
      {showUpcoming && (
        <section className="space-y-3">
          <h2 className="font-score text-xl font-bold tracking-wide">UPCOMING MATCHES</h2>
          {upcomingMatches.length === 0 ? (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] text-xs text-[var(--muted)]">
              No scheduled upcoming fixtures. Connect a licensed cricket data provider to display real-world schedules.
            </div>
          ) : null}
        </section>
      )}

      {/* Recent Results */}
      {showResults && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Trophy size={15} className="text-[var(--gold)]" />
            <h2 className="font-score text-xl font-bold tracking-wide">RECENT RESULTS</h2>
          </div>

          {recentResults.length === 0 ? (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] text-xs text-[var(--muted)]">
              No completed matches recorded yet for this filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentResults.map((r) => (
                <Link
                  key={r.id}
                  to={`/match/${r.matchId}/presentation`}
                  className="border border-[var(--border)] hover:border-[var(--gold)] bg-[var(--surface)] p-4 rounded-[4px] space-y-1.5 transition-colors"
                >
                  <div className="flex justify-between text-[10px] text-[var(--muted)] uppercase">
                    <span>{r.format} • Demo</span>
                    <span>{new Date(r.completedAt).toLocaleDateString()}</span>
                  </div>
                  <div className="font-semibold text-sm text-[var(--emerald)]">
                    {r.winnerName} won by {r.margin}
                  </div>
                  <p className="text-xs text-[var(--muted)] line-clamp-2">{r.summary}</p>
                  <div className="text-[11px] text-[var(--gold)] pt-1">
                    POTM: {r.playerOfMatchName}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Featured Teams */}
      {featuredTeams.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Users size={15} className="text-[var(--purple)]" />
            <h2 className="font-score text-xl font-bold tracking-wide">FEATURED TEAMS</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {featuredTeams.map((t) => (
              <Link
                key={t.id}
                to={`/match/${t.matchId}/squads`}
                className="border border-[var(--border)] hover:border-[var(--purple)] bg-[var(--surface)] p-3 rounded-[4px] flex items-center gap-3 transition-colors"
              >
                <span
                  className="font-score text-xs font-bold px-2 py-1 rounded-[3px] text-black shrink-0"
                  style={{ backgroundColor: t.color }}
                >
                  {t.shortName}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{t.name}</div>
                  <div className="text-[10px] text-[var(--muted)]">{t.playerCount} players</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
