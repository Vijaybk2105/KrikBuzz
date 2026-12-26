import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface TimelineEvent {
  id: string;
  seq: number;
  innings: number;
  over: number;
  ball: number;
  isLegal?: boolean;
  extraType?: string | null;
  displayLabel?: string;
  eventType: string;
  dismissalText?: string | null;
  score: string;
  playerName: string;
  description: string;
  timestamp: string;
}

interface OverSummary {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
  balls: string[];
}

export function TimelinePage({ matchId }: { matchId: string }) {
  const [innings, setInnings] = useState<string>('ALL');
  const [eventType, setEventType] = useState<string>('ALL');

  const { data: timelineData, isLoading } = useQuery({
    queryKey: ['timeline', matchId, innings, eventType],
    queryFn: () => {
      const params = new URLSearchParams();
      if (innings !== 'ALL') params.set('innings', innings);
      if (eventType !== 'ALL') params.set('eventType', eventType);
      return apiFetch<{ events: TimelineEvent[] }>(`/api/matches/${matchId}/timeline?${params.toString()}`);
    },
    refetchInterval: 4000,
  });

  const { data: oversData } = useQuery({
    queryKey: ['overs', matchId],
    queryFn: () =>
      apiFetch<{ overs: OverSummary[]; turningPoints: Array<{ innings: number; over: number; reason: string }> }>(
        `/api/matches/${matchId}/overs`,
      ),
    refetchInterval: 5000,
  });

  const markerClass = (type: string) => {
    switch (type) {
      case 'FOUR':
        return 'border-l-4 border-l-[var(--emerald)]';
      case 'SIX':
        return 'border-l-4 border-l-[var(--gold)]';
      case 'WICKET':
        return 'border-l-4 border-l-[var(--red)]';
      case 'DLS_UPDATE':
        return 'border-l-4 border-l-[var(--purple)]';
      case 'RAIN_DELAY':
        return 'border-l-4 border-l-sky-400';
      default:
        return '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <h1 className="font-score text-2xl font-bold">MATCH TIMELINE</h1>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={innings}
            onChange={(e) => setInnings(e.target.value)}
            className="px-2.5 py-1 border border-[var(--border)] bg-[var(--surface)] rounded-[4px]"
          >
            <option value="ALL">All Innings</option>
            <option value="1">Innings 1</option>
            <option value="2">Innings 2</option>
          </select>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            className="px-2.5 py-1 border border-[var(--border)] bg-[var(--surface)] rounded-[4px]"
          >
            <option value="ALL">All Events</option>
            <option value="FOUR">Fours</option>
            <option value="SIX">Sixes</option>
            <option value="WICKET">Wickets</option>
            <option value="RAIN_DELAY">Rain Delays</option>
          </select>
        </div>
      </div>

      {oversData && oversData.turningPoints.length > 0 && (
        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-2">
          <h2 className="font-score text-lg font-bold text-[var(--gold)]">TURNING POINTS</h2>
          <ul className="text-xs space-y-1">
            {oversData.turningPoints.map((tp, i) => (
              <li key={i}>• {tp.reason}</li>
            ))}
          </ul>
        </div>
      )}

      {oversData && oversData.overs.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-score text-lg font-bold">OVER-BY-OVER BREAKDOWN</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {oversData.overs.slice(0, 12).map((o) => (
              <div key={`${o.innings}-${o.over}`} className="border border-[var(--border)] bg-[var(--surface)] p-3 rounded-[4px] text-xs">
                <div className="flex justify-between font-score font-bold mb-1">
                  <span>INN {o.innings} • OVER {o.over}</span>
                  <span>{o.runs} RUNS {o.wickets > 0 ? `• ${o.wickets}W` : ''}</span>
                </div>
                <div className="text-[var(--muted)]">{o.balls.join(' | ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="font-score text-lg font-bold">CHRONOLOGICAL EVENTS</h2>
        {isLoading ? (
          <div className="text-xs text-[var(--muted)]">Loading timeline...</div>
        ) : timelineData?.events.length ? (
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--surface)] rounded-[4px]">
            {timelineData.events.map((ev) => (
              <div key={ev.id} className={`p-3 text-xs ${markerClass(ev.eventType)}`}>
                <div className="flex justify-between items-center mb-1 gap-2">
                  <span className="font-score font-bold text-sm flex items-center gap-1.5 flex-wrap">
                    <span>Inn {ev.innings} •</span>
                    {ev.isLegal === false || ev.extraType === 'WD' || ev.extraType === 'NB' ? (
                      <span className="text-[11px] px-1.5 py-0.5 rounded-[3px] border border-amber-500/70 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        {ev.displayLabel ?? (ev.extraType === 'NB' ? 'NB' : 'WD')}
                      </span>
                    ) : (
                      <span>{ev.displayLabel ?? `${ev.over}.${ev.ball}`}</span>
                    )}
                    <span>• {ev.eventType}</span>
                  </span>
                  <span className="font-score font-bold text-[var(--muted)]">{ev.score}</span>
                </div>
                {ev.dismissalText && (
                  <div className="font-semibold text-[var(--red)] mb-0.5">{ev.dismissalText}</div>
                )}
                <p>{ev.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-[var(--muted)]">No timeline events match the current filter.</div>
        )}
      </div>
    </div>
  );
}
