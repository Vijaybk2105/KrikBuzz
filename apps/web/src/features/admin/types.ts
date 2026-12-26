export interface AdminOverview {
  kpis: {
    usersCount: number;
    adminCount: number;
    matchesCount: number;
    liveMatchesCount: number;
    completedMatchesCount: number;
    totalDeliveries: number;
    chatMessagesCount: number;
    predictionsCount: number;
    presentationsCount: number;
    proSubscriptionsCount: number;
  };
  health: {
    api: string;
    db: string;
    redis: { mode: string; ready: boolean; errorCount: number; lastError: string | null };
    simulators: Record<string, SimulatorStatus>;
  };
  ai: AdminAiStats;
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    detail: string;
    timestamp: string;
  }>;
}

export interface SimulatorStatus {
  running: boolean;
  degraded: boolean;
  lastSeq: number;
  lastBallAt: string | null;
}

export interface AdminMatchItem {
  id: string;
  title: string;
  status: string;
  seriesName: string;
  venue: string;
  isDemo: boolean;
  lastSeq: number;
  team1: { id: string; name: string; shortName: string; color: string } | null;
  team2: { id: string; name: string; shortName: string; color: string } | null;
  simulator: SimulatorStatus;
  currentGame: {
    id: string;
    cycle: number;
    status: string;
    result: string | null;
    startedAt: string;
    innings: Array<{
      id: string;
      number: number;
      runs: number;
      wickets: number;
      legalBalls: number;
      target: number | null;
      battingTeamName: string;
      battingShortName: string;
    }>;
  } | null;
  activeInterruption: {
    id: string;
    state: string;
    reason: string;
    weatherInfo: string | null;
    oversLost: number;
    revisedTarget: number | null;
  } | null;
}

export interface AdminTeamItem {
  id: string;
  name: string;
  shortName: string;
  color: string;
  players: Array<{
    id: string;
    name: string;
    role: string;
    jerseyNumber: number;
    battingRating: number;
    bowlingRating: number;
    isCaptain: boolean;
    isViceCaptain: boolean;
    isWicketkeeper: boolean;
    isSubstitute: boolean;
  }>;
  coachingStaff: Array<{
    id: string;
    name: string;
    role: string;
    bio: string;
  }>;
}

export interface AdminPresentationItem {
  id: string;
  gameId: string;
  matchId: string;
  winnerName: string;
  margin: string;
  playerOfMatchName: string;
  playerOfMatchReason: string;
  summary: string;
  isFictionalScript: boolean;
  createdAt: string;
}

export interface AdminAiStats {
  configured: boolean;
  model: string;
  enabled: boolean;
  circuitOpen: boolean;
  circuitOpenUntil: string | null;
  rpmLimit: number;
  rpdLimit: number;
  minuteCount: number;
  dayCount: number;
  totalRequests: number;
  totalFailures: number;
  lastErrorAt: string | null;
  lastErrorCode: string | null;
  features: {
    commentary: boolean;
    overSummary: boolean;
    ask: boolean;
    moderation: boolean;
  };
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  role: 'FAN' | 'ADMIN';
  createdAt: string;
}

export interface AdminHealth {
  api: string;
  uptimeSec: number;
  nodeVersion: string;
  memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  db: { status: 'up' | 'down'; latencyMs: number | null };
  redis: { mode: string; ready: boolean; errorCount: number; lastError: string | null };
  simulators: Record<string, SimulatorStatus>;
  ai: { configured: boolean; enabled: boolean; circuitOpen: boolean };
  checkedAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}
