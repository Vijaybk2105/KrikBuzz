import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Moon, Sun } from 'lucide-react';
import type { UserPublic } from '@krikbuzz/shared';
import { fetchMe, setToken } from './lib/api';
import { useMatchStream } from './hooks/useMatchStream';
import { LoginPage, SignupPage } from './features/auth/AuthPages';
import { ScoreStrip } from './features/scoreboard/ScoreStrip';
import { CommentaryFeed } from './features/commentary/CommentaryFeed';
import { PredictorPanel } from './features/predictor/PredictorPanel';
import { ChatPanel } from './features/chat/ChatPanel';
import { AskPanel } from './features/ask/AskPanel';
import { AnalyticsPanel } from './features/runflow/AnalyticsPanel';
import { AdminPage } from './features/admin/AdminPage';

const queryClient = new QueryClient();

function LiveMatchPage({ user }: { user: UserPublic | null }) {
  const { id = 'demo' } = useParams();
  const { balls, status, latestBall } = useMatchStream(id);
  const [mobileTab, setMobileTab] = useState<'commentary' | 'analytics' | 'fan'>('commentary');

  const currentOverBalls = latestBall
    ? balls.filter((b) => b.innings === latestBall.innings && b.over === latestBall.over)
    : [];

  return (
    <div>
      <ScoreStrip latestBall={latestBall} currentOverBalls={currentOverBalls} status={status} />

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
              <div className="flex items-center gap-4">
                <Link to="/match/demo" className="font-score text-2xl font-bold tracking-tight">
                  KRIKBUZZ LIVE
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link to="/admin" className="text-xs font-semibold text-[var(--gold)]">
                    Admin
                  </Link>
                )}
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
              <Route path="/" element={<Navigate to="/match/demo" replace />} />
              <Route path="/login" element={<LoginPage onAuth={refreshUser} />} />
              <Route path="/signup" element={<SignupPage onAuth={refreshUser} />} />
              <Route path="/match/:id/*" element={<LiveMatchPage user={user} />} />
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
