import { useState } from 'react';
import { apiFetch } from '../../lib/api';

export function AdminPage() {
  const [status, setStatus] = useState<string | null>(null);
  const [weatherInfo, setWeatherInfo] = useState('Light rain, covers on');
  const [inspectionTime, setInspectionTime] = useState('7:30 PM IST');
  const [expectedResumption, setExpectedResumption] = useState('');
  const [oversLost, setOversLost] = useState(4);

  const sendAction = async (action: 'start' | 'stop' | 'reset') => {
    try {
      const res = await apiFetch<{ status: string; lastSeq: number }>(
        '/api/matches/demo/simulate',
        { method: 'POST', body: JSON.stringify({ action }) },
      );
      setStatus(`Simulator: ${res.status} (lastSeq: ${res.lastSeq})`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const sendWeather = async (action: 'interrupt' | 'update' | 'dls' | 'resume' | 'abandon') => {
    try {
      const res = await apiFetch<{ interruption?: { state: string; revisedTarget?: number | null } }>(
        '/api/matches/demo/weather',
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            weatherInfo,
            inspectionTime: inspectionTime || undefined,
            expectedResumption: expectedResumption || undefined,
            oversLost,
          }),
        },
      );
      setStatus(
        `Weather (${action}): ${res.interruption?.state ?? 'updated'}${
          res.interruption?.revisedTarget ? ` | DLS Target: ${res.interruption.revisedTarget}` : ''
        }`,
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Weather action failed');
    }
  };

  return (
    <div className="max-w-xl mx-auto mt-8 space-y-6 p-4">
      <div className="border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px] space-y-4">
        <h1 className="font-score text-2xl font-bold">ADMIN SIMULATOR CONTROL</h1>
        <div className="flex gap-2">
          <button onClick={() => void sendAction('start')} className="px-4 py-2 text-xs font-bold bg-[var(--emerald)] text-black rounded-[4px]">Start</button>
          <button onClick={() => void sendAction('stop')} className="px-4 py-2 text-xs font-bold bg-[var(--gold)] text-black rounded-[4px]">Stop</button>
          <button onClick={() => void sendAction('reset')} className="px-4 py-2 text-xs font-bold bg-[var(--red)] text-black rounded-[4px]">Reset Game</button>
        </div>
      </div>

      <div className="border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px] space-y-3">
        <h2 className="font-score text-xl font-bold">RAIN DELAY & DLS MANAGEMENT</h2>
        <input
          type="text"
          value={weatherInfo}
          onChange={(e) => setWeatherInfo(e.target.value)}
          placeholder="Weather conditions"
          className="w-full px-3 py-1.5 text-xs border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={inspectionTime}
            onChange={(e) => setInspectionTime(e.target.value)}
            placeholder="Next inspection (e.g. 7:30 PM IST)"
            className="px-3 py-1.5 text-xs border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
          />
          <input
            type="text"
            value={expectedResumption}
            onChange={(e) => setExpectedResumption(e.target.value)}
            placeholder="Expected resumption (optional)"
            className="px-3 py-1.5 text-xs border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span>Overs lost:</span>
          <input
            type="number"
            min={0}
            max={20}
            value={oversLost}
            onChange={(e) => setOversLost(Number(e.target.value))}
            className="w-20 px-2 py-1 border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
          />
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <button onClick={() => void sendWeather('interrupt')} className="px-3 py-1.5 text-xs font-bold bg-[var(--gold)] text-black rounded-[4px]">Trigger Rain Delay</button>
          <button onClick={() => void sendWeather('update')} className="px-3 py-1.5 text-xs font-bold border border-[var(--border)] rounded-[4px]">Update Inspection</button>
          <button onClick={() => void sendWeather('dls')} className="px-3 py-1.5 text-xs font-bold bg-[var(--purple)] text-black rounded-[4px]">Calculate DLS Target</button>
          <button onClick={() => void sendWeather('resume')} className="px-3 py-1.5 text-xs font-bold bg-[var(--emerald)] text-black rounded-[4px]">Resume Play</button>
          <button onClick={() => void sendWeather('abandon')} className="px-3 py-1.5 text-xs font-bold bg-[var(--red)] text-black rounded-[4px]">Abandon Match</button>
        </div>
      </div>

      {status && <p className="text-xs text-[var(--gold)]">{status}</p>}
    </div>
  );
}
