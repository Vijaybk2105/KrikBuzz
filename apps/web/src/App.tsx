import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Moon, Sun } from 'lucide-react';
import type { UserPublic } from '@krikbuzz/shared';
import { apiFetch, fetchMe, setToken } from './lib/api';
import { useMatchStream } from './hooks/useMatchStream';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { ScoreStrip } from './features/scoreboard/ScoreStrip';
import { CommentaryFeed } from './features/commentary/CommentaryFeed';
import { PredictorPanel } from './features/predictor/PredictorPanel';
import { ChatPanel } from './features/chat/ChatPanel';
import { AskPanel } from './features/ask/AskPanel';
import { AnalyticsPanel } from './features/runflow/AnalyticsPanel';
import { AdminPage } from './features/admin/AdminPage';
import { ScorecardPage } from './features/scoreboard/ScorecardPage';
import { SquadsPage } from './features/players/SquadsPage';
import { RainDelayBanner } from './features/scoreboard/RainDelayBanner';
import { PostMatchPage } from './features/commentary/PostMatchPage';
import { MatchCentrePage } from './features/scoreboard/MatchCentrePage';
import { TimelinePage } from './features/runflow/TimelinePage';
import { PlayerComparisonPage } from './features/players/PlayerComparisonPage';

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
              <AnalyticsPanel matchId={id} />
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
        <div className="min-h-screen flex flex-col">
          <nav className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
            <div className="max-w-6xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-4 flex-wrap">
                <Link to="/" className="font-score text-2xl font-bold tracking-tight">
                  KRIKBUZZ LIVE
                </Link>
                <div className="flex items-center gap-3 text-xs">
                  <Link to="/" className="hover:underline">Match Centre</Link>
                  <Link to="/match/demo" className="hover:underline">Match 1</Link>
                  <Link to="/match/demo-2" className="hover:underline">Match 2</Link>
                  {user?.role === 'ADMIN' && (
                    <Link to="/admin" className="font-semibold text-[var(--gold)]">
                      Admin
                    </Link>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="p-1.5 border border-[var(--border)] rounded-[4px]"
                >
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                </button>
                {user ? (
                  <>
                    <span className="text-[var(--muted)]">{user.name}</span>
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
                      className="px-2.5 py-1 bg-[var(--emerald)] text-black font-semibold rounded-[4px]"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </div>
          </nav>

          <main className="flex-1">
            <Routes>
              <Route path="/" element={<MatchCentrePage />} />
              <Route path="/login" element={<LoginPage onAuth={refreshUser} />} />
              <Route path="/signup" element={<SignupPage onAuth={refreshUser} />} />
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
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
