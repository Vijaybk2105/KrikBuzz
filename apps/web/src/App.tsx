import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Moon, Sun, Home, Radio, ClipboardList, Users, Clock } from 'lucide-react';
import type { UserPublic } from '@krikbuzz/shared';
import { apiFetch, fetchMe, setToken } from './lib/api';
import { useMatchStream } from './hooks/useMatchStream';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { ScoreStrip } from './features/scoreboard/ScoreStrip';
import { CommentaryFeed } from './features/commentary/CommentaryFeed';
import { PredictorPanel } from './features/predictor/PredictorPanel';
import { ChatPanel } from './features/chat/ChatPanel';
import { AskPanel } from './features/ask/AskPanel';
import { RainDelayBanner } from './features/scoreboard/RainDelayBanner';
import { MatchCentrePage } from './features/scoreboard/MatchCentrePage';

const AnalyticsPanel = lazy(() => import('./features/runflow/AnalyticsPanel').then((m) => ({ default: m.AnalyticsPanel })));

const AdminPage = lazy(() => import('./features/admin/AdminPage').then((m) => ({ default: m.AdminPage })));
const ScorecardPage = lazy(() => import('./features/scoreboard/ScorecardPage').then((m) => ({ default: m.ScorecardPage })));
const SquadsPage = lazy(() => import('./features/players/SquadsPage').then((m) => ({ default: m.SquadsPage })));
const PostMatchPage = lazy(() => import('./features/commentary/PostMatchPage').then((m) => ({ default: m.PostMatchPage })));
const TimelinePage = lazy(() => import('./features/runflow/TimelinePage').then((m) => ({ default: m.TimelinePage })));
const PlayerComparisonPage = lazy(() => import('./features/players/PlayerComparisonPage').then((m) => ({ default: m.PlayerComparisonPage })));
const PricingPage = lazy(() => import('./features/subscriptions/PricingPage').then((m) => ({ default: m.PricingPage })));
const FixturesPage = lazy(() => import('./features/discovery/FixturesPage').then((m) => ({ default: m.FixturesPage })));
const SeriesListPage = lazy(() => import('./features/discovery/SeriesPage').then((m) => ({ default: m.SeriesListPage })));
const SeriesDetailPage = lazy(() => import('./features/discovery/SeriesPage').then((m) => ({ default: m.SeriesDetailPage })));
const StandingsPage = lazy(() => import('./features/discovery/StandingsPage').then((m) => ({ default: m.StandingsPage })));
const PlayerProfilePage = lazy(() => import('./features/discovery/PlayerProfilePage').then((m) => ({ default: m.PlayerProfilePage })));
const TeamProfilePage = lazy(() => import('./features/discovery/TeamProfilePage').then((m) => ({ default: m.TeamProfilePage })));
const SearchPage = lazy(() => import('./features/discovery/SearchPage').then((m) => ({ default: m.SearchPage })));
const NewsPage = lazy(() => import('./features/discovery/NewsPage').then((m) => ({ default: m.NewsPage })));
const RankingsPage = lazy(() => import('./features/discovery/RankingsPage').then((m) => ({ default: m.RankingsPage })));

function MatchSubNav({ id }: { id: string }) {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg)] px-4 py-2">
      <div className="max-w-6xl mx-auto flex items-center gap-4 text-xs overflow-x-auto">
        <Link to={`/match/${id}`} className="hover:underline whitespace-nowrap">Overview</Link>
        <Link to={`/match/${id}/scorecard`} className="hover:underline whitespace-nowrap">Scorecard</Link>
        <Link to={`/match/${id}/squads`} className="hover:underline whitespace-nowrap">Squads</Link>
        <Link to={`/match/${id}/staff`} className="hover:underline whitespace-nowrap">Coaching Staff</Link>
        <Link to={`/match/${id}/timeline`} className="hover:underline whitespace-nowrap">Match Timeline</Link>
        <Link to={`/match/${id}/compare`} className="hover:underline whitespace-nowrap">Player Comparison</Link>
        <Link to={`/match/${id}/presentation`} className="hover:underline whitespace-nowrap">Post-Match</Link>
      </div>
    </div>
  );
}

function ScorecardRoute() {
  const { id = 'demo' } = useParams();
  return <><MatchSubNav id={id} /><ScorecardPage matchId={id} /></>;
}
function SquadsRoute({ view }: { view: 'squads' | 'staff' }) {
  const { id = 'demo' } = useParams();
  return <><MatchSubNav id={id} /><SquadsPage matchId={id} view={view} /></>;
}
function PostMatchRoute() {
  const { id = 'demo' } = useParams();
  return <><MatchSubNav id={id} /><PostMatchPage matchId={id} /></>;
}
function TimelineRoute() {
  const { id = 'demo' } = useParams();
  return <><MatchSubNav id={id} /><TimelinePage matchId={id} /></>;
}
function CompareRoute() {
  const { id = 'demo' } = useParams();
  return <><MatchSubNav id={id} /><PlayerComparisonPage matchId={id} /></>;
}

const queryClient = new QueryClient();

function LiveMatchPage({ user }: { user: UserPublic | null }) {
  const { id = 'demo' } = useParams();
  const { balls, status, latestBall, celebration } = useMatchStream(id);
  const { data: analytics } = useQuery({
    queryKey: ['analytics', id],
    queryFn: () => apiFetch<{ battingTeamName?: string; bowlingTeamName?: string }>(`/api/matches/${id}/analytics`),
    refetchInterval: 5000,
  });
  const [mobileTab, setMobileTab] = useState<'commentary' | 'analytics' | 'fan'>('commentary');

  const currentOverBalls = latestBall
    ? balls.filter((b) => b.innings === latestBall.innings && b.over === latestBall.over)
    : [];

  return (
    <div>
      <MatchSubNav id={id} />
      <RainDelayBanner matchId={id} />
      <ScoreStrip
        matchId={id}
        latestBall={latestBall}
        currentOverBalls={currentOverBalls}
        status={status}
        battingTeamName={analytics?.battingTeamName}
        bowlingTeamName={analytics?.bowlingTeamName}
        celebration={celebration}
      />

      <div className="max-w-6xl mx-auto p-4">
        <div className="flex lg:hidden gap-2 mb-4 border-b border-[var(--border)] pb-2">
          {(['commentary', 'analytics', 'fan'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setMobileTab(t)}
              className={`px-3 py-1 text-xs font-semibold uppercase rounded-[4px] ${
                mobileTab === t ? 'bg-[var(--emerald)] text-black' : 'text-[var(--muted)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`lg:col-span-7 space-y-4 ${mobileTab !== 'commentary' ? 'hidden lg:block' : ''}`}>
            <CommentaryFeed balls={balls} />
          </div>

          <div className={`lg:col-span-5 space-y-4 ${mobileTab === 'commentary' ? 'hidden lg:block' : ''}`}>
            <div className={mobileTab === 'fan' ? 'hidden lg:block' : ''}>
              <Suspense fallback={<div className="p-4 text-xs text-[var(--muted)]">Loading analytics...</div>}>
                <AnalyticsPanel matchId={id} />
              </Suspense>
            </div>
            <div className={mobileTab === 'analytics' ? 'hidden lg:block space-y-4' : 'space-y-4'}>
              <PredictorPanel matchId={id} isLoggedIn={Boolean(user)} />
              <AskPanel matchId={id} />
              <ChatPanel matchId={id} isLoggedIn={Boolean(user)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileBottomNav() {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/match\/([^/]+)/);
  const activeId = match?.[1] ?? 'demo';

  const items = [
    { to: '/', label: 'Matches', icon: Home, active: pathname === '/' },
    { to: `/match/${activeId}`, label: 'Live', icon: Radio, active: pathname === `/match/${activeId}` },
    { to: `/match/${activeId}/scorecard`, label: 'Scorecard', icon: ClipboardList, active: pathname.endsWith('/scorecard') },
    { to: `/match/${activeId}/squads`, label: 'Squads', icon: Users, active: pathname.endsWith('/squads') },
    { to: `/match/${activeId}/timeline`, label: 'Timeline', icon: Clock, active: pathname.endsWith('/timeline') },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 text-[10px]">
        {items.map(({ to, label, icon: Icon, active }) => (
          <Link
            key={to}
            to={to}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 ${
              active ? 'text-[var(--emerald)] font-semibold' : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <Icon size={16} />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function App() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const refreshUser = () => {
    void fetchMe().then((res) => setUser(res?.user ?? null));
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('krikbuzz-theme', next);
    } catch {
      // Ignore storage errors
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col overflow-x-hidden">
          <nav className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
              <div className="flex items-center gap-4">
                <Link to="/" className="font-score text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
                  KRIKBUZZ LIVE
                </Link>
                <div className="hidden md:flex items-center gap-3 text-xs">
                  <Link to="/" className="hover:underline">Match Centre</Link>
                  <Link to="/fixtures" className="hover:underline">Fixtures</Link>
                  <Link to="/series" className="hover:underline">Series</Link>
                  <Link to="/standings" className="hover:underline">Points Table</Link>
                  <Link to="/search" className="hover:underline">Search</Link>
                  <Link to="/news" className="hover:underline">News</Link>
                  <Link to="/rankings" className="hover:underline">Rankings</Link>
                  <Link to="/match/demo" className="hover:underline">Match 1</Link>
                  <Link to="/match/demo-2" className="hover:underline">Match 2</Link>
                  <Link to="/pricing" className="hover:underline text-[var(--emerald)] font-semibold">Plans</Link>
                  {user?.role === 'ADMIN' && (
                    <Link to="/admin" className="font-semibold text-[var(--gold)]">
                      Admin
                    </Link>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 text-xs">
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center border border-[var(--border)] rounded-[4px]"
                >
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                </button>
                {user ? (
                  <>
                    <span className="hidden sm:inline text-[var(--muted)]">{user.name}</span>
                    {user.role === 'ADMIN' && (
                      <Link to="/admin" className="md:hidden font-semibold text-[var(--gold)]">
                        Admin
                      </Link>
                    )}
                    <button onClick={logout} className="underline">
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="underline">
                      Login
                    </Link>
                    <Link
                      to="/signup"
                      className="px-2.5 py-1.5 bg-[var(--emerald)] text-black font-semibold rounded-[4px] whitespace-nowrap"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </div>
          </nav>

          <main className="flex-1 pb-16 md:pb-0">
            <Suspense fallback={<div className="p-4 text-xs text-[var(--muted)]">Loading...</div>}>
              <Routes>
                <Route path="/" element={<MatchCentrePage />} />
                <Route path="/login" element={<LoginPage onAuth={refreshUser} />} />
                <Route path="/signup" element={<SignupPage onAuth={refreshUser} />} />
                <Route path="/pricing" element={<PricingPage isLoggedIn={Boolean(user)} />} />
                <Route path="/fixtures" element={<FixturesPage />} />
                <Route path="/series" element={<SeriesListPage />} />
                <Route path="/series/:id" element={<SeriesDetailPage />} />
                <Route path="/standings" element={<StandingsPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/news" element={<NewsPage />} />
                <Route path="/rankings" element={<RankingsPage />} />
                <Route path="/players/:id" element={<PlayerProfilePage />} />
                <Route path="/teams/:id" element={<TeamProfilePage />} />
                <Route path="/match/:id" element={<LiveMatchPage user={user} />} />
                <Route path="/match/:id/scorecard" element={<ScorecardRoute />} />
                <Route path="/match/:id/squads" element={<SquadsRoute view="squads" />} />
                <Route path="/match/:id/staff" element={<SquadsRoute view="staff" />} />
                <Route path="/match/:id/timeline" element={<TimelineRoute />} />
                <Route path="/match/:id/compare" element={<CompareRoute />} />
                <Route path="/match/:id/presentation" element={<PostMatchRoute />} />
                <Route
                  path="/admin"
                  element={user?.role === 'ADMIN' ? <AdminPage /> : <Navigate to="/match/demo" replace />}
                />
              </Routes>
            </Suspense>
          </main>

          <MobileBottomNav />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
