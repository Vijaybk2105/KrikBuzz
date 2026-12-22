import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

export function ChatPanel({ matchId, isLoggedIn }: { matchId: string; isLoggedIn: boolean }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ['chat', matchId],
    queryFn: () =>
      apiFetch<{ messages: Array<{ id: string; userName: string; body: string; createdAt: string }> }>(
        `/api/matches/${matchId}/chat`,
      ),
    refetchInterval: 4000,
  });

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setError(null);
    try {
      await apiFetch(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      setMessage('');
      void refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send');
    }
  };

  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-3">
      <h2 className="font-score text-lg font-bold tracking-wide">FAN CHAT</h2>
      <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
        {data?.messages.length ? (
          data.messages.map((m) => (
            <div key={m.id}>
              <strong className="text-[var(--emerald)]">{m.userName}:</strong> {m.body}
            </div>
          ))
        ) : (
          <p className="text-[var(--muted)]">No messages yet.</p>
        )}
      </div>
      {error && <p className="text-xs text-[var(--red)]">{error}</p>}
      {isLoggedIn ? (
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            maxLength={280}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Say something..."
            className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-semibold bg-[var(--emerald)] text-black rounded-[4px]"
          >
            Send
          </button>
        </form>
      ) : (
        <p className="text-xs text-[var(--muted)]">Sign in to join the chat.</p>
      )}
    </div>
  );
}
