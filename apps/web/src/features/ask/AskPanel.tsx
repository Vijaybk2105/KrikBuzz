import { useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';

export function AskPanel({ matchId }: { matchId: string }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ answer: string; grounded: boolean }>(
        `/api/matches/${matchId}/ask`,
        { method: 'POST', body: JSON.stringify({ question }) },
      );
      setAnswer(res.answer);
    } catch (err) {
      setAnswer(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] space-y-3">
      <h2 className="font-score text-lg font-bold tracking-wide">ASK THE MATCH</h2>
      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Who is the top scorer?"
          className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-3 py-1.5 text-xs font-semibold bg-[var(--purple)] text-black rounded-[4px] disabled:opacity-50"
        >
          {loading ? '...' : 'Ask'}
        </button>
      </form>
      {answer && <p className="text-xs leading-relaxed border-t border-[var(--border)] pt-2">{answer}</p>}
    </div>
  );
}
