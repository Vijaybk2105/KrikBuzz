import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

interface PresentationData {
  winnerName: string;
  margin: string;
  playerOfMatchName: string;
  playerOfMatchReason: string;
  summary: string;
  script: string;
  isFictionalScript: boolean;
}

export function PostMatchPage({ matchId }: { matchId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['presentation', matchId],
    queryFn: () => apiFetch<{ presentation: PresentationData | null }>(`/api/matches/${matchId}/presentation`),
  });

  if (isLoading) return <div className="p-4 text-sm text-[var(--muted)]">Loading presentation...</div>;
  if (!data?.presentation) {
    return (
      <div className="max-w-4xl mx-auto p-4 text-sm text-[var(--muted)]">
        Post-match presentation will appear here once a simulated game completes.
      </div>
    );
  }

  const p = data.presentation;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-4">
      <div className="border border-[var(--gold)] bg-[var(--surface)] p-5 rounded-[4px] space-y-2">
        <div className="text-xs uppercase text-[var(--gold)] font-semibold">Post-Match Presentation</div>
        <h1 className="font-score text-3xl font-bold">
          {p.winnerName} won by {p.margin}
        </h1>
        <p className="text-sm">{p.summary}</p>
        <div className="pt-2 border-t border-[var(--border)] text-xs">
          <strong>Player of the Match:</strong> {p.playerOfMatchName} — {p.playerOfMatchReason}
        </div>
      </div>

      <div className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-[4px] space-y-2">
        <div className="flex justify-between items-center">
          <h2 className="font-score text-xl font-bold">PRESENTATION SCRIPT</h2>
          {p.isFictionalScript && (
            <span className="text-[11px] text-[var(--muted)]">Fictional simulation script</span>
          )}
        </div>
        <div className="text-sm whitespace-pre-line leading-relaxed">{p.script}</div>
      </div>
    </div>
  );
}
