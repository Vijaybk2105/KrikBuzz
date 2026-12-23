import { useState, type FormEvent } from 'react';
import { Mic, Volume2, Square } from 'lucide-react';
import { apiFetch } from '../../lib/api';

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

export function AskPanel({ matchId }: { matchId: string }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const SpeechRec =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor }).webkitSpeechRecognition)
      : undefined;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const startVoice = () => {
    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }
    setVoiceError(null);
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript ?? '';
      if (transcript) setQuestion(transcript);
    };
    rec.onerror = () => {
      setVoiceError('Microphone permission denied or unavailable.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const speakAnswer = (text: string) => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  const stopSpeaking = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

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
        {SpeechRec && (
          <button
            type="button"
            onClick={startVoice}
            aria-label="Voice input"
            className={`px-2.5 py-1.5 border border-[var(--border)] rounded-[4px] ${
              listening ? 'bg-[var(--red)] text-black' : ''
            }`}
          >
            <Mic size={14} />
          </button>
        )}
        <button
          type="submit"
          disabled={loading}
          className="px-3 py-1.5 text-xs font-semibold bg-[var(--purple)] text-black rounded-[4px] disabled:opacity-50"
        >
          {loading ? '...' : 'Ask'}
        </button>
      </form>
      {voiceError && <p className="text-[11px] text-[var(--muted)]">{voiceError}</p>}
      {answer && (
        <div className="text-xs leading-relaxed border-t border-[var(--border)] pt-2 flex items-start justify-between gap-2">
          <p>{answer}</p>
          {canSpeak && (
            <button
              type="button"
              onClick={() => (speaking ? stopSpeaking() : speakAnswer(answer))}
              aria-label={speaking ? 'Stop speaking' : 'Read answer aloud'}
              className="p-1 border border-[var(--border)] rounded-[4px] shrink-0"
            >
              {speaking ? <Square size={12} /> : <Volume2 size={12} />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
