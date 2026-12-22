import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { apiFetch } from '../../lib/api';

interface AnalyticsResponse {
  battingTeamName?: string;
  bowlingTeamName?: string;
  crr: number | null;
  rrr: number | null;
  projectedScore: number | null;
  pulse: { value: number; state: string };
  winProbability: {
    battingWinPct: number;
    bowlingWinPct: number;
    uncertaintyBand: number;
    factors: string[];
    label: string;
  } | null;
  runsPerOver: Array<{ over: number; runs: number; wickets: number }>;
}

export function AnalyticsPanel({ matchId }: { matchId: string }) {
  const { data } = useQuery({
    queryKey: ['analytics', matchId],
    queryFn: () => apiFetch<AnalyticsResponse>(`/api/matches/${matchId}/analytics`),
    refetchInterval: 5000,
  });

  if (!data) return null;

  return (
    <div className="space-y-4">
      {data.winProbability && (
        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
          <div className="flex justify-between items-center">
            <h2 className="font-score text-lg font-bold">WIN PROBABILITY</h2>
            <span className="text-xs text-[var(--muted)]">±{data.winProbability.uncertaintyBand}%</span>
          </div>
          <div className="flex h-3 rounded-[2px] overflow-hidden border border-[var(--border)]">
            <div
              style={{ width: `${data.winProbability.battingWinPct}%` }}
              className="bg-[var(--emerald)]"
            />
            <div
              style={{ width: `${data.winProbability.bowlingWinPct}%` }}
              className="bg-[var(--purple)]"
            />
          </div>
          <div className="flex justify-between text-xs font-score font-bold">
            <span>{data.battingTeamName ?? 'Batting'} – {data.winProbability.battingWinPct}%</span>
            <span>{data.bowlingTeamName ?? 'Bowling'} – {data.winProbability.bowlingWinPct}%</span>
          </div>
          <p className="text-[11px] text-[var(--muted)]">{data.winProbability.label}</p>
        </div>
      )}

      <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
        <div className="flex justify-between items-center">
          <h2 className="font-score text-lg font-bold">MATCH PULSE</h2>
          <span className="text-xs uppercase px-2 py-0.5 border border-[var(--border)] rounded-[4px]">
            {data.pulse.state.replace('_', ' ')} ({data.pulse.value})
          </span>
        </div>
        <div className="text-xs text-[var(--muted)] flex gap-4">
          <span>CRR: {data.crr ?? '-'}</span>
          <span>RRR: {data.rrr ?? '-'}</span>
          <span>Projected: {data.projectedScore ?? '-'}</span>
        </div>
      </div>

      {data.runsPerOver.length > 0 && (
        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px]">
          <h2 className="font-score text-lg font-bold mb-2">RUN FLOW (PER OVER)</h2>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.runsPerOver}>
                <XAxis dataKey="over" stroke="var(--muted)" fontSize={11} />
                <YAxis stroke="var(--muted)" fontSize={11} />
                <Tooltip />
                <Bar dataKey="runs" fill="var(--emerald)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
