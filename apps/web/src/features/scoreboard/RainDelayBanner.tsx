import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface Interruption {
  id: string;
  state: string;
  reason: string;
  weatherInfo: string | null;
  interruptedAt: string;
  inspectionTime: string | null;
  inspectionStatus: string | null;
  expectedResumption: string | null;
  oversLost: number;
  revisedTarget: number | null;
}

export function RainDelayBanner({ matchId }: { matchId: string }) {
  const { data } = useQuery({
    queryKey: ['weather', matchId],
    queryFn: () => apiFetch<{ interruption: Interruption | null }>(`/api/matches/${matchId}/weather`),
    refetchInterval: 4000,
  });

  const intr = data?.interruption;
  if (!intr) return null;

  return (
    <div className="border-b border-[var(--gold)] bg-[var(--surface)] px-4 py-3">
      <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-3 text-xs">
        <div>
          <span className="font-score text-sm font-bold text-[var(--gold)] uppercase mr-2">
            {intr.state.replace(/_/g, ' ')}
          </span>
          <span>{intr.reason}</span>
          {intr.weatherInfo && <span className="text-[var(--muted)] ml-2">({intr.weatherInfo})</span>}
        </div>
        <div className="flex flex-wrap gap-4 text-[var(--muted)]">
          <span>
            Next ground inspection: <strong>{intr.inspectionTime || 'To be confirmed'}</strong>
          </span>
          <span>
            Expected resumption: <strong>{intr.expectedResumption || 'Resumption time not yet confirmed'}</strong>
          </span>
          {intr.oversLost > 0 && <span>Overs lost: {intr.oversLost}</span>}
          {intr.revisedTarget && (
            <span className="text-[var(--emerald)] font-semibold">
              Revised DLS Target (Approx): {intr.revisedTarget}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
