import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import {
  Moon,
  Sun,
  Home,
  Radio,
  ClipboardList,
  Users,
  Clock,
  Calendar,
  Trophy,
  Newspaper,
  BarChart3,
  Search,
  GitCompare,
  Sparkles,
  Shield,
  Menu,
  X,
} from 'lucide-react';
import type { UserPublic } from '@krikbuzz/shared';
import { apiFetch, fetchMe, setToken } from './lib/api';
import { useMatchStream } from './hooks/useMatchStream';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { ScoreStrip } from './features/scoreboard/ScoreStrip';
import { LiveMiniScorecard } from './features/scoreboard/LiveMiniScorecard';
import { CommentaryFeed } from './features/commentary/CommentaryFeed';
import { PredictorPanel } from './features/predictor/PredictorPanel';
import { ChatPanel } from './features/chat/ChatPanel';
import { AskPanel } from './features/ask/AskPanel';
import { RainDelayBanner } from './features/scoreboard/RainDelayBanner';
import { MatchCentrePage } from './features/scoreboard/MatchCentrePage';
import { CricketAnimation } from './components/CricketAnimation';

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
    <div className="border-b border-[var(--border)] bg-[var(--bg)] px-3 sm:px-4 py-1.5">
      <div className="max-w-6xl mx-auto flex items-center gap-3 sm:gap-4 text-xs overflow-x-auto">
        <Link to={`/match/${id}`} className="py-1.5 hover:underline whitespace-nowrap">Overview</Link>
        <Link to={`/match/${id}/scorecard`} className="py-1.5 hover:underline whitespace-nowrap">Scorecard</Link>
        <Link to={`/match/${id}/squads`} className="py-1.5 hover:underline whitespace-nowrap">Squads</Link>
        <Link to={`/match/${id}/staff`} className="py-1.5 hover:underline whitespace-nowrap">Coaching Staff</Link>
        <Link to={`/match/${id}/timeline`} className="py-1.5 hover:underline whitespace-nowrap">Match Timeline</Link>
        <Link to={`/match/${id}/compare`} className="py-1.5 hover:underline whitespace-nowrap">Player Comparison</Link>
        <Link to={`/match/${id}/presentation`} className="py-1.5 hover:underline whitespace-nowrap">Post-Match</Link>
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
            <LiveMiniScorecard matchId={id} latestBall={latestBall} />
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

function DesktopSidebar({ user }: { user: UserPublic | null }) {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/match\/([^/]+)/);
  const activeId = match?.[1] ?? 'demo';

  const navGroups = [
    {
      heading: 'MATCHES',
      items: [
        { to: '/', label: 'Home', icon: Home, active: pathname === '/' },
        { to: `/match/${activeId}`, label: 'Live Match Centre', icon: Radio, active: pathname === `/match/${activeId}` },
        { to: '/fixtures', label: 'Fixtures', icon: Calendar, active: pathname === '/fixtures' },
        { to: '/series', label: 'Series', icon: Trophy, active: pathname.startsWith('/series') },
        { to: '/standings', label: 'Points Table', icon: BarChart3, active: pathname === '/standings' },
      ],
    },
    {
      heading: 'EXPLORE',
      items: [
        { to: `/match/${activeId}/squads`, label: 'Squads', icon: Users, active: pathname.endsWith('/squads') },
        { to: `/match/${activeId}/compare`, label: 'Player Comparison', icon: GitCompare, active: pathname.endsWith('/compare') },
        { to: '/search', label: 'Search', icon: Search, active: pathname === '/search' },
        { to: '/news', label: 'News & Recaps', icon: Newspaper, active: pathname === '/news' },
        { to: '/rankings', label: 'Rankings', icon: Trophy, active: pathname === '/rankings' },
      ],
    },
    {
      heading: 'ACCOUNT',
      items: [
        { to: '/pricing', label: 'Plans & Pro', icon: Sparkles, active: pathname === '/pricing' },
        ...(user?.role === 'ADMIN'
          ? [{ to: '/admin', label: 'Admin Dashboard', icon: Shield, active: pathname === '/admin' }]
          : []),
      ],
    },
  ];

  return (
    <aside className="hidden md:flex md:w-56 md:shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface-2)] px-3 py-4 gap-5">
      {navGroups.map((group) => (
        <div key={group.heading} className="space-y-1">
          <div className="px-2.5 text-[10px] font-bold tracking-wider text-[var(--muted)]">
            {group.heading}
          </div>
          {group.items.map(({ to, label, icon: Icon, active }) => (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-xs font-medium transition-colors ${
                active
                  ? 'bg-[var(--primary)] text-white font-semibold'
                  : 'text-[var(--text)] hover:bg-[var(--hover-bg)]'
              }`}
            >
              <Icon size={15} className={active ? 'text-white' : 'text-[var(--muted)]'} />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      ))}
    </aside>
  );
}

function MobileDrawer({
  open,
  onClose,
  user,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  user: UserPublic | null;
  onLogout: () => void;
}) {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/match\/([^/]+)/);
  const activeId = match?.[1] ?? 'demo';

  if (!open) return null;

  const links = [
    { to: '/', label: 'Home / Match Centre', icon: Home },
    { to: `/match/${activeId}`, label: 'Live Match Centre', icon: Radio },
    { to: `/match/${activeId}/scorecard`, label: 'Scorecard', icon: ClipboardList },
    { to: `/match/${activeId}/squads`, label: 'Squads', icon: Users },
    { to: `/match/${activeId}/timeline`, label: 'Match Timeline', icon: Clock },
    { to: `/match/${activeId}/compare`, label: 'Player Comparison', icon: GitCompare },
    { to: '/fixtures', label: 'Fixtures', icon: Calendar },
    { to: '/series', label: 'Series', icon: Trophy },
    { to: '/standings', label: 'Points Table', icon: BarChart3 },
    { to: '/news', label: 'News & Recaps', icon: Newspaper },
    { to: '/rankings', label: 'Rankings', icon: Trophy },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/pricing', label: 'Plans & Pro', icon: Sparkles },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin Dashboard', icon: Shield }]
      : []),
  ];

  return (
    <div className="md:hidden fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[var(--surface)] border-r border-[var(--border)] flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <span className="font-score text-lg font-bold tracking-tight">KrikBuzz Menu</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[4px] border border-[var(--border)] hover:bg-[var(--hover-bg)]"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {links.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 min-h-[44px] rounded-[4px] text-sm font-medium ${
                  active
                    ? 'bg-[var(--primary)] text-white font-semibold'
                    : 'text-[var(--text)] hover:bg-[var(--hover-bg)]'
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border)] space-y-2 text-xs">
          {user ? (
            <>
              <div className="text-[var(--muted)] px-1">
                Signed in as <strong className="text-[var(--text)]">{user.name}</strong> ({user.role})
              </div>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="w-full min-h-[42px] rounded-[4px] border border-[var(--border)] font-semibold hover:bg-[var(--hover-bg)]"
              >
                Logout
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/login"
                onClick={onClose}
                className="flex items-center justify-center min-h-[42px] rounded-[4px] border border-[var(--border)] font-semibold"
              >
                Login
              </Link>
              <Link
                to="/signup"
                onClick={onClose}
                className="flex items-center justify-center min-h-[42px] rounded-[4px] bg-[var(--primary)] text-white font-semibold"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export function App() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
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
        <div className="min-h-screen flex flex-col overflow-x-hidden bg-[var(--bg)] text-[var(--text)]">
          <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 sticky top-0 z-30">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open navigation menu"
                  className="md:hidden p-2 min-h-[40px] min-w-[40px] flex items-center justify-center border border-[var(--border)] rounded-[4px] hover:bg-[var(--hover-bg)] shrink-0"
                >
                  <Menu size={18} />
                </button>
                <Link to="/" className="flex items-center gap-2 whitespace-nowrap min-w-0">
                  <span className="h-7 w-7 rounded-[4px] bg-[var(--primary)] text-white font-score font-bold text-sm flex items-center justify-center shrink-0">
                    KB
                  </span>
                  <span className="font-score text-lg sm:text-2xl font-bold tracking-tight truncate">
                    KrikBuzz
                  </span>
                </Link>
                <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[3px] border border-[var(--border)] text-[var(--muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--live)] animate-pulse" />
                  IPL Simulation
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-3 text-xs shrink-0">
                <div className="hidden sm:block">
                  <CricketAnimation />
                </div>
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center border border-[var(--border)] rounded-[4px] hover:bg-[var(--hover-bg)]"
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
                {user ? (
                  <>
                    <span className="hidden sm:inline text-[var(--muted)]">{user.name}</span>
                    <button onClick={logout} className="hidden sm:inline underline">
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="hidden sm:inline underline">
                      Login
                    </Link>
                    <Link
                      to="/signup"
                      className="px-2.5 py-2 min-h-[38px] flex items-center bg-[var(--primary)] text-white font-semibold rounded-[4px] whitespace-nowrap"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </div>
          </header>

          <div className="flex flex-1 min-h-0">
            <DesktopSidebar user={user} />
            <main className="flex-1 min-w-0 pb-16 md:pb-6">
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
          </div>

          <MobileDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            user={user}
            onLogout={logout}
          />
          <MobileBottomNav />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
