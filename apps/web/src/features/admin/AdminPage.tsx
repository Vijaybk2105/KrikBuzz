import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Database,
  FileText,
  LayoutDashboard,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Server,
  Shield,
  Square,
  Trophy,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type {
  AdminAiStats,
  AdminAuditLogItem,
  AdminHealth,
  AdminMatchItem,
  AdminOverview,
  AdminPresentationItem,
  AdminTeamItem,
  AdminUserItem,
} from './types';

type AdminTab =
  | 'overview'
  | 'matches'
  | 'teams'
  | 'presentations'
  | 'ai'
  | 'users'
  | 'health'
  | 'audit';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; group: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', group: 'Operations', icon: LayoutDashboard },
  { id: 'matches', label: 'Match Operations', group: 'Operations', icon: Activity },
  { id: 'teams', label: 'Teams & Squads', group: 'Cricket', icon: Shield },
  { id: 'presentations', label: 'Presentations', group: 'Cricket', icon: Trophy },
  { id: 'ai', label: 'AI Centre', group: 'Intelligence', icon: Bot },
  { id: 'users', label: 'Users & Roles', group: 'Platform', icon: Users },
  { id: 'health', label: 'System Health', group: 'Platform', icon: Server },
  { id: 'audit', label: 'Audit & Settings', group: 'Platform', icon: ScrollText },
];

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    body: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const notify = (kind: 'ok' | 'err', text: string) => {
    setBanner({ kind, text });
  };

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin'] });
  };

  const runEmergencyStop = async () => {
    setBusyKey('stop-all');
    try {
      const res = await apiFetch<{ status: string; matchIds: string[] }>('/api/admin/matches/stop-all', {
        method: 'POST',
      });
      notify('ok', `Stopped all simulations: ${res.matchIds.join(', ')}`);
      await refreshAll();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Emergency stop failed');
    } finally {
      setBusyKey(null);
      setConfirmModal(null);
    }
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-[calc(100vh-57px)] flex flex-col lg:flex-row bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex items-center justify-between px-3 py-3 border-b border-[var(--border)]">
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <Shield size={16} className="text-[var(--primary)] shrink-0" />
              <span className="font-score font-bold text-sm tracking-wide truncate">
                OPS CONSOLE
              </span>
            </div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle admin sidebar"
            className="p-1.5 rounded-[4px] border border-[var(--border)] hover:bg-[var(--hover-bg)]"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text)] hover:bg-[var(--hover-bg)]'
                }`}
              >
                <Icon size={15} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-[var(--border)]">
            <button
              onClick={() =>
                setConfirmModal({
                  title: 'STOP ALL SIMULATIONS',
                  body: 'This will immediately halt all running match simulators (demo and demo-2). Persisted scores and deliveries are preserved.',
                  onConfirm: runEmergencyStop,
                })
              }
              disabled={busyKey === 'stop-all'}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold uppercase tracking-wide rounded-[4px] bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
            >
              <Square size={12} />
              Stop All Simulators
            </button>
          </div>
        )}
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top operations header */}
        <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              KrikBuzz Admin / {currentNav.group}
            </div>
            <h1 className="font-score text-2xl font-bold tracking-tight">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[4px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--hover-bg)]"
            >
              <RefreshCw size={13} />
              Refresh
            </button>
            <button
              onClick={() =>
                setConfirmModal({
                  title: 'STOP ALL SIMULATIONS',
                  body: 'Immediately pause both live demo match simulators? You can resume them independently at any time.',
                  onConfirm: runEmergencyStop,
                })
              }
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-[4px] bg-red-600 text-white"
            >
              <Square size={11} />
              Stop All
            </button>
          </div>
        </div>

        {/* Mobile horizontal nav */}
        <div className="lg:hidden flex gap-1.5 overflow-x-auto px-3 py-2 border-b border-[var(--border)] bg-[var(--surface)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-[11px] font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-[var(--primary)] text-white'
                    : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
                }`}
              >
                <Icon size={12} />
                {item.label}
              </button>
            );
          })}
        </div>

        {banner && (
          <div
            className={`mx-4 mt-3 px-3 py-2 rounded-[4px] border text-xs flex items-center justify-between gap-2 ${
              banner.kind === 'ok'
                ? 'border-[var(--emerald)] bg-[var(--surface)] text-[var(--text)]'
                : 'border-red-500 bg-[var(--surface)] text-red-600 dark:text-red-400'
            }`}
          >
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} className="underline text-[11px]">
              Dismiss
            </button>
          </div>
        )}

        <div className="p-4 max-w-7xl w-full mx-auto space-y-4">
          {activeTab === 'overview' && <OverviewSection onNavigate={setActiveTab} />}
          {activeTab === 'matches' && (
            <MatchOperationsSection
              onNotify={notify}
              onConfirm={setConfirmModal}
              refreshAll={refreshAll}
            />
          )}
          {activeTab === 'teams' && <TeamsSection onNotify={notify} />}
          {activeTab === 'presentations' && <PresentationsSection />}
          {activeTab === 'ai' && <AiSection onNotify={notify} />}
          {activeTab === 'users' && <UsersSection onNotify={notify} />}
          {activeTab === 'health' && <HealthSection />}
          {activeTab === 'audit' && <AuditAndSettingsSection onNotify={notify} />}
        </div>
      </div>

      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-score text-lg font-bold">{confirmModal.title}</h2>
                <p className="text-xs text-[var(--muted)] mt-1">{confirmModal.body}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-3 py-1.5 text-xs font-semibold rounded-[4px] border border-[var(--border)] hover:bg-[var(--hover-bg)]"
              >
                Cancel
              </button>
              <button
                onClick={() => void confirmModal.onConfirm()}
                className="px-3 py-1.5 text-xs font-bold rounded-[4px] bg-red-600 hover:bg-red-700 text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewSection({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => apiFetch<AdminOverview>('/api/admin/overview'),
    refetchInterval: 5000,
  });

  if (isLoading) return <LoadingCard label="Loading operations overview..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'Overview unavailable'} />;

  const kpis = [
    { label: 'Registered Users', value: data.kpis.usersCount, sub: `${data.kpis.adminCount} admin`, tab: 'users' as AdminTab },
    { label: 'Live Matches', value: data.kpis.liveMatchesCount, sub: `${data.kpis.matchesCount} total`, tab: 'matches' as AdminTab, live: true },
    { label: 'Total Deliveries', value: data.kpis.totalDeliveries.toLocaleString(), sub: 'persisted balls', tab: 'matches' as AdminTab },
    { label: 'Completed Games', value: data.kpis.presentationsCount, sub: 'presentations stored', tab: 'presentations' as AdminTab },
    { label: 'Fan Chat Messages', value: data.kpis.chatMessagesCount.toLocaleString(), sub: 'persisted messages', tab: 'overview' as AdminTab },
    { label: 'Predictions Placed', value: data.kpis.predictionsCount.toLocaleString(), sub: 'over predictions', tab: 'overview' as AdminTab },
    { label: 'AI Requests', value: data.ai.totalRequests, sub: data.ai.configured ? data.ai.model : 'Key not set', tab: 'ai' as AdminTab },
    { label: 'Pro Subscriptions', value: data.kpis.proSubscriptionsCount, sub: 'active paid', tab: 'users' as AdminTab },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <button
            key={k.label}
            onClick={() => onNavigate(k.tab)}
            className="text-left p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--hover-bg)] transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {k.label}
              </span>
              {k.live && <span className="h-2 w-2 rounded-full bg-[var(--live)] animate-pulse" />}
            </div>
            <div className="font-score text-3xl font-bold mt-1">{k.value}</div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">{k.sub}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <h2 className="font-score text-lg font-bold flex items-center gap-2">
            <Database size={16} className="text-[var(--primary)]" />
            Service Status
          </h2>
          <StatusRow label="API Server" ok={data.health.api === 'up'} value={data.health.api.toUpperCase()} />
          <StatusRow label="PostgreSQL (Neon)" ok={data.health.db === 'up'} value={data.health.db.toUpperCase()} />
          <StatusRow
            label="Event Bus"
            ok={data.health.redis.ready}
            value={`${data.health.redis.mode.toUpperCase()}${data.health.redis.ready ? ' (ready)' : ' (degraded)'}`}
          />
          <StatusRow
            label="Gemini AI"
            ok={data.ai.configured && data.ai.enabled && !data.ai.circuitOpen}
            value={
              !data.ai.configured
                ? 'UNCONFIGURED'
                : data.ai.circuitOpen
                  ? 'CIRCUIT OPEN'
                  : data.ai.enabled
                    ? 'ENABLED'
                    : 'DISABLED'
            }
          />
        </div>

        <div className="lg:col-span-2 p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <h2 className="font-score text-lg font-bold flex items-center gap-2">
            <FileText size={16} className="text-[var(--primary)]" />
            Recent Activity Feed
          </h2>
          {data.recentActivity.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">No recent events recorded yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border)] max-h-72 overflow-y-auto">
              {data.recentActivity.map((ev) => (
                <div key={ev.id} className="py-2 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{ev.title}</div>
                    <div className="text-[var(--muted)] truncate">{ev.detail}</div>
                  </div>
                  <span className="text-[10px] text-[var(--muted)] whitespace-nowrap">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MatchOperationsSection({
  onNotify,
  onConfirm,
  refreshAll,
}: {
  onNotify: (kind: 'ok' | 'err', text: string) => void;
  onConfirm: (m: { title: string; body: string; onConfirm: () => Promise<void> } | null) => void;
  refreshAll: () => Promise<void>;
}) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'matches'],
    queryFn: () => apiFetch<{ matches: AdminMatchItem[] }>('/api/admin/matches'),
    refetchInterval: 2500,
  });

  const [weatherInfo, setWeatherInfo] = useState('Light rain, covers on');
  const [oversLost, setOversLost] = useState(4);
  const [targetMatchId, setTargetMatchId] = useState('demo');

  const control = async (matchId: string, action: 'start' | 'stop' | 'reset') => {
    try {
      await apiFetch(`/api/admin/matches/${matchId}/control`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      onNotify('ok', `${matchId}: simulator ${action} completed`);
      await refreshAll();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : `Failed to ${action} ${matchId}`);
    }
  };

  const sendWeather = async (action: 'interrupt' | 'dls' | 'resume' | 'abandon') => {
    try {
      const res = await apiFetch<{ interruption?: { state: string; revisedTarget?: number | null } }>(
        `/api/matches/${targetMatchId}/weather`,
        {
          method: 'POST',
          body: JSON.stringify({ action, weatherInfo, oversLost }),
        },
      );
      onNotify(
        'ok',
        `${targetMatchId} weather (${action}): ${res.interruption?.state ?? 'updated'}${
          res.interruption?.revisedTarget ? ` | DLS target ${res.interruption.revisedTarget}` : ''
        }`,
      );
      await refreshAll();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Weather action failed');
    }
  };

  if (isLoading) return <LoadingCard label="Loading match operations..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'Matches unavailable'} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {data.matches.map((m) => (
          <div
            key={m.id}
            className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] border border-[var(--border)] text-[var(--muted)]">
                    {m.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] ${
                      m.simulator.running && !m.simulator.degraded
                        ? 'bg-[var(--emerald)] text-white'
                        : m.simulator.degraded
                          ? 'bg-red-600 text-white'
                          : 'bg-[var(--bg)] text-[var(--muted)] border border-[var(--border)]'
                    }`}
                  >
                    {m.simulator.running ? 'RUNNING' : 'STOPPED'}
                    {m.simulator.degraded ? ' (DEGRADED)' : ''}
                  </span>
                </div>
                <h3 className="font-score text-xl font-bold mt-1">{m.title}</h3>
                <p className="text-xs text-[var(--muted)]">{m.venue}</p>
              </div>
              <div className="text-right text-xs">
                <div className="font-mono font-bold">seq {m.lastSeq}</div>
                <div className="text-[10px] text-[var(--muted)]">
                  {m.simulator.lastBallAt
                    ? new Date(m.simulator.lastBallAt).toLocaleTimeString()
                    : 'No tick yet'}
                </div>
              </div>
            </div>

            {m.currentGame && (
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-xs">
                {m.currentGame.innings.map((inn) => (
                  <div key={inn.id}>
                    <div className="text-[10px] font-semibold uppercase text-[var(--muted)]">
                      Inn {inn.number} • {inn.battingShortName}
                    </div>
                    <div className="font-score text-lg font-bold">
                      {inn.runs}/{inn.wickets}{' '}
                      <span className="text-xs font-normal text-[var(--muted)]">
                        ({formatOvers(inn.legalBalls)})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {m.activeInterruption && (
              <div className="px-2.5 py-1.5 rounded-[4px] border border-amber-500/60 bg-amber-500/10 text-xs">
                <strong>Weather:</strong> {m.activeInterruption.state} • {m.activeInterruption.oversLost} overs lost
                {m.activeInterruption.revisedTarget ? ` • Target ${m.activeInterruption.revisedTarget}` : ''}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => void control(m.id, 'start')}
                disabled={m.simulator.running}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] text-xs font-bold rounded-[4px] bg-[var(--emerald)] text-white disabled:opacity-40"
              >
                <Play size={12} /> Start
              </button>
              <button
                onClick={() => void control(m.id, 'stop')}
                disabled={!m.simulator.running}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] text-xs font-bold rounded-[4px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--hover-bg)] disabled:opacity-40"
              >
                <Pause size={12} /> Pause
              </button>
              <button
                onClick={() =>
                  onConfirm({
                    title: `Reset Match ${m.id}?`,
                    body: `Starts a new game cycle for ${m.title}. Previous deliveries remain stored in PostgreSQL.`,
                    onConfirm: async () => {
                      await control(m.id, 'reset');
                      onConfirm(null);
                    },
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] text-xs font-bold rounded-[4px] border border-red-500/50 text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                <RotateCcw size={12} /> Reset Game
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Weather & Approximate DLS controls */}
      <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-score text-lg font-bold flex items-center gap-2">
            <CloudRain size={16} className="text-[var(--primary)]" />
            Weather Interruption & Approximate DLS
          </h2>
          <span className="text-[10px] font-semibold uppercase text-[var(--muted)]">
            Approximate model (non-ICC)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <select
            value={targetMatchId}
            onChange={(e) => setTargetMatchId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-[4px] border border-[var(--border)] bg-[var(--bg)]"
          >
            {data.matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id} — {m.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={weatherInfo}
            onChange={(e) => setWeatherInfo(e.target.value)}
            placeholder="Weather condition"
            className="px-3 py-1.5 text-xs rounded-[4px] border border-[var(--border)] bg-[var(--bg)]"
          />
          <input
            type="number"
            min={0}
            max={20}
            value={oversLost}
            onChange={(e) => setOversLost(Number(e.target.value))}
            placeholder="Overs lost"
            className="px-3 py-1.5 text-xs rounded-[4px] border border-[var(--border)] bg-[var(--bg)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void sendWeather('interrupt')}
            className="px-3 py-1.5 text-xs font-bold rounded-[4px] bg-amber-500 text-black"
          >
            Trigger Rain Delay
          </button>
          <button
            onClick={() => void sendWeather('dls')}
            className="px-3 py-1.5 text-xs font-bold rounded-[4px] bg-[var(--primary)] text-white"
          >
            Apply Revised Overs / DLS
          </button>
          <button
            onClick={() => void sendWeather('resume')}
            className="px-3 py-1.5 text-xs font-bold rounded-[4px] bg-[var(--emerald)] text-white"
          >
            Resume Play
          </button>
          <button
            onClick={() =>
              onConfirm({
                title: `Abandon ${targetMatchId}?`,
                body: `Marks ${targetMatchId} as abandoned due to weather.`,
                onConfirm: async () => {
                  await sendWeather('abandon');
                  onConfirm(null);
                },
              })
            }
            className="px-3 py-1.5 text-xs font-bold rounded-[4px] bg-red-600 text-white"
          >
            Abandon Match
          </button>
        </div>
      </div>
    </div>
  );
}

function TeamsSection({ onNotify }: { onNotify: (kind: 'ok' | 'err', text: string) => void }) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: () => apiFetch<{ teams: AdminTeamItem[] }>('/api/admin/teams'),
  });
  const [selectedShort, setSelectedShort] = useState<string>('RCB');
  const [jerseyDraft, setJerseyDraft] = useState<Record<string, string>>({});

  if (isLoading) return <LoadingCard label="Loading IPL franchises..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'Teams unavailable'} />;

  const activeTeam = data.teams.find((t) => t.shortName === selectedShort) ?? data.teams[0];

  const saveJersey = async (playerId: string, name: string) => {
    const val = Number(jerseyDraft[playerId]);
    if (!Number.isInteger(val) || val < 0 || val > 999) {
      onNotify('err', 'Jersey number must be an integer between 0 and 999.');
      return;
    }
    try {
      await apiFetch(`/api/admin/players/${playerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ jerseyNumber: val }),
      });
      onNotify('ok', `Updated jersey number for ${name} to #${val}`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'teams'] });
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to update jersey number');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {data.teams.map((t) => (
          <button
            key={t.id}
            onClick={() => setSelectedShort(t.shortName)}
            className={`px-3 py-1.5 text-xs font-bold rounded-[4px] border transition-colors ${
              activeTeam?.id === t.id
                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--hover-bg)]'
            }`}
          >
            {t.shortName} — {t.name} ({t.players.length})
          </button>
        ))}
      </div>

      {activeTeam && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
            <h2 className="font-score text-lg font-bold mb-3">{activeTeam.name} Squad</h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Player</th>
                  <th className="py-2 pr-2">Role</th>
                  <th className="py-2 pr-2">Bat / Bowl</th>
                  <th className="py-2">Jersey Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {activeTeam.players.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-2 font-mono font-bold">#{p.jerseyNumber}</td>
                    <td className="py-2 pr-2 font-semibold">
                      {p.name}{' '}
                      {p.isCaptain && <span className="text-[10px] text-[var(--primary)]">(C)</span>}
                      {p.isWicketkeeper && <span className="text-[10px] text-[var(--muted)]"> (WK)</span>}
                    </td>
                    <td className="py-2 pr-2 text-[var(--muted)]">{p.role}</td>
                    <td className="py-2 pr-2 font-mono">{p.battingRating} / {p.bowlingRating}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={jerseyDraft[p.id] ?? String(p.jerseyNumber)}
                          onChange={(e) =>
                            setJerseyDraft((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="w-16 px-2 py-1 rounded-[3px] border border-[var(--border)] bg-[var(--bg)]"
                        />
                        <button
                          onClick={() => void saveJersey(p.id, p.name)}
                          className="px-2 py-1 rounded-[3px] bg-[var(--primary)] text-white text-[11px] font-semibold"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-2">
            <h2 className="font-score text-lg font-bold">Coaching Staff</h2>
            {activeTeam.coachingStaff.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">No coaching staff entries.</p>
            ) : (
              activeTeam.coachingStaff.map((s) => (
                <div key={s.id} className="p-2.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-xs">
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-[11px] text-[var(--primary)]">{s.role}</div>
                  <p className="text-[11px] text-[var(--muted)] mt-1">{s.bio}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PresentationsSection() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'presentations'],
    queryFn: () => apiFetch<{ presentations: AdminPresentationItem[] }>('/api/admin/presentations'),
  });

  if (isLoading) return <LoadingCard label="Loading post-match presentations..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'Presentations unavailable'} />;

  return (
    <div className="space-y-3">
      {data.presentations.length === 0 ? (
        <div className="p-6 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--muted)]">
          No canonical IPL 2025 post-match presentations generated yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.presentations.map((p) => (
            <div key={p.id} className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border)]">
                  {p.matchId}
                </span>
                <span className="text-[10px] text-[var(--muted)]">
                  {new Date(p.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="font-score text-lg font-bold">{p.winnerName} • {p.margin}</div>
              <p className="text-[var(--muted)]">{p.summary}</p>
              <div className="pt-1 border-t border-[var(--border)]">
                <strong>Player of the Match:</strong> {p.playerOfMatchName} — {p.playerOfMatchReason}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AiSection({ onNotify }: { onNotify: (kind: 'ok' | 'err', text: string) => void }) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'ai'],
    queryFn: () => apiFetch<{ ai: AdminAiStats }>('/api/admin/ai'),
    refetchInterval: 5000,
  });

  if (isLoading) return <LoadingCard label="Loading AI management centre..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'AI status unavailable'} />;

  const ai = data.ai;

  const update = async (patch: Record<string, unknown>) => {
    try {
      await apiFetch('/api/admin/ai', { method: 'PATCH', body: JSON.stringify(patch) });
      onNotify('ok', 'AI configuration updated');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'ai'] });
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to update AI settings');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="API Key" value={ai.configured ? 'Configured' : 'Missing'} />
        <MetricCard label="Model" value={ai.model} />
        <MetricCard label="Total Requests" value={String(ai.totalRequests)} />
        <MetricCard label="Failures" value={String(ai.totalFailures)} />
      </div>

      <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-score text-lg font-bold">Feature Toggles & Quotas</h2>
            <p className="text-xs text-[var(--muted)]">
              Secrets are never exposed. Deterministic fallback runs when AI is disabled or unconfigured.
            </p>
          </div>
          <button
            onClick={() => void update({ enabled: !ai.enabled })}
            className={`px-3 py-1.5 text-xs font-bold rounded-[4px] ${
              ai.enabled ? 'bg-[var(--emerald)] text-white' : 'bg-red-600 text-white'
            }`}
          >
            {ai.enabled ? 'AI Enabled' : 'AI Disabled'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {(['commentary', 'overSummary', 'ask', 'moderation'] as const).map((key) => (
            <button
              key={key}
              onClick={() => void update({ features: { [key]: !ai.features[key] } })}
              className={`p-3 rounded-[4px] border text-left text-xs ${
                ai.features[key]
                  ? 'border-[var(--emerald)] bg-[var(--bg)]'
                  : 'border-[var(--border)] bg-[var(--bg)] opacity-60'
              }`}
            >
              <div className="font-semibold capitalize">{key}</div>
              <div className="text-[11px] text-[var(--muted)]">
                {ai.features[key] ? 'Active' : 'Disabled'}
              </div>
            </button>
          ))}
        </div>

        <div className="text-xs text-[var(--muted)]">
          RPM: {ai.minuteCount}/{ai.rpmLimit} • RPD: {ai.dayCount}/{ai.rpdLimit}
          {ai.lastErrorCode ? ` • Last error: ${ai.lastErrorCode}` : ''}
        </div>
      </div>
    </div>
  );
}

function UsersSection({ onNotify }: { onNotify: (kind: 'ok' | 'err', text: string) => void }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'users', search, roleFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (roleFilter) qs.set('role', roleFilter);
      return apiFetch<{ users: AdminUserItem[] }>(`/api/admin/users?${qs.toString()}`);
    },
  });

  const changeRole = async (user: AdminUserItem, nextRole: 'FAN' | 'ADMIN') => {
    try {
      await apiFetch(`/api/admin/users/${user.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      onNotify('ok', `Updated ${user.email} role to ${nextRole}`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Role update failed');
    }
  };

  return (
    <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="px-3 py-1.5 text-xs rounded-[4px] border border-[var(--border)] bg-[var(--bg)] min-w-[220px]"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-[4px] border border-[var(--border)] bg-[var(--bg)]"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">ADMIN</option>
          <option value="FAN">FAN</option>
        </select>
      </div>

      {isLoading ? (
        <p className="text-xs text-[var(--muted)]">Loading users...</p>
      ) : error || !data ? (
        <p className="text-xs text-red-500">{(error as Error)?.message ?? 'Users unavailable'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Joined</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2 pr-3 font-semibold">{u.name}</td>
                  <td className="py-2 pr-3 text-[var(--muted)]">{u.email}</td>
                  <td className="py-2 pr-3 font-bold">{u.role}</td>
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-2">
                    <button
                      onClick={() => void changeRole(u, u.role === 'ADMIN' ? 'FAN' : 'ADMIN')}
                      className="px-2.5 py-1 rounded-[3px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--hover-bg)] text-[11px] font-semibold"
                    >
                      Make {u.role === 'ADMIN' ? 'FAN' : 'ADMIN'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function HealthSection() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => apiFetch<AdminHealth>('/api/admin/health'),
    refetchInterval: 5000,
  });

  if (isLoading) return <LoadingCard label="Probing system health..." />;
  if (error || !data) return <ErrorCard message={(error as Error)?.message ?? 'Health check failed'} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="API Uptime" value={`${data.uptimeSec}s`} />
        <MetricCard label="DB Latency" value={data.db.latencyMs !== null ? `${data.db.latencyMs}ms` : 'DOWN'} />
        <MetricCard label="Memory RSS" value={`${data.memory.rssMb} MB`} />
        <MetricCard label="Node Runtime" value={data.nodeVersion} />
      </div>

      <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <h2 className="font-score text-lg font-bold">Component Status</h2>
        <StatusRow label="PostgreSQL" ok={data.db.status === 'up'} value={data.db.status.toUpperCase()} />
        <StatusRow
          label={`Event Bus (${data.redis.mode})`}
          ok={data.redis.ready}
          value={`${data.redis.ready ? 'READY' : 'DEGRADED'} • errors: ${data.redis.errorCount}`}
        />
        {Object.entries(data.simulators).map(([id, s]) => (
          <StatusRow
            key={id}
            label={`Simulator (${id})`}
            ok={s.running && !s.degraded}
            value={`${s.running ? 'RUNNING' : 'STOPPED'} • seq ${s.lastSeq}`}
          />
        ))}
      </div>
    </div>
  );
}

function AuditAndSettingsSection({
  onNotify,
}: {
  onNotify: (kind: 'ok' | 'err', text: string) => void;
}) {
  const queryClient = useQueryClient();
  const { data: logsData } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => apiFetch<{ logs: AdminAuditLogItem[] }>('/api/admin/audit-logs'),
  });
  const { data: settingsData } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => apiFetch<{ settings: Record<string, unknown> }>('/api/admin/settings'),
  });

  const toggleSetting = async (key: string, current: boolean) => {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: !current }),
      });
      onNotify('ok', `Updated setting ${key}`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Settings update failed');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-3">
        <h2 className="font-score text-lg font-bold">System Settings</h2>
        <div className="flex items-center justify-between text-xs p-2.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border)]">
          <span>Maintenance Mode</span>
          <button
            onClick={() =>
              void toggleSetting('maintenanceMode', Boolean(settingsData?.settings.maintenanceMode))
            }
            className="px-2.5 py-1 rounded-[3px] border border-[var(--border)] font-semibold"
          >
            {settingsData?.settings.maintenanceMode ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="flex items-center justify-between text-xs p-2.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border)]">
          <span>Public Registration</span>
          <button
            onClick={() =>
              void toggleSetting(
                'publicRegistrationEnabled',
                settingsData?.settings.publicRegistrationEnabled !== false,
              )
            }
            className="px-2.5 py-1 rounded-[3px] border border-[var(--border)] font-semibold"
          >
            {settingsData?.settings.publicRegistrationEnabled !== false ? 'ENABLED' : 'PAUSED'}
          </button>
        </div>
      </div>

      <div className="xl:col-span-2 p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <h2 className="font-score text-lg font-bold">Audit Log</h2>
        {!logsData || logsData.logs.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">No admin audit entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border)] max-h-96 overflow-y-auto">
            {logsData.logs.map((l) => (
              <div key={l.id} className="py-2 text-xs flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold">{l.action}</div>
                  <div className="text-[var(--muted)]">
                    {l.targetType}:{l.targetId ?? '-'} • {l.actorEmail ?? 'system'}
                  </div>
                </div>
                <span className="text-[10px] text-[var(--muted)] whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatusRow({ label, ok, value }: { label: string; ok: boolean; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[var(--border)] last:border-b-0">
      <span className="text-[var(--muted)]">{label}</span>
      <span
        className={`inline-flex items-center gap-1.5 font-semibold ${
          ok ? 'text-[var(--emerald)]' : 'text-red-500'
        }`}
      >
        <span className={`h-2 w-2 rounded-full ${ok ? 'bg-[var(--emerald)]' : 'bg-red-500'}`} />
        {value}
      </span>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 rounded-[6px] border border-[var(--border)] bg-[var(--surface)]">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
        {label}
      </div>
      <div className="font-score text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function LoadingCard({ label }: { label: string }) {
  return (
    <div className="p-6 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--muted)]">
      {label}
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="p-6 rounded-[6px] border border-red-500/60 bg-[var(--surface)] text-xs text-red-500">
      {message}
    </div>
  );
}
