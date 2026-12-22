import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { apiFetch } from '../../lib/api';

interface PlayerOption {
  id: string;
  name: string;
  jerseyNumber: number;
  role: string;
  battingStyle: string;
  bowlingStyle: string;
  team: { name: string; shortName: string };
}

interface CompareResponse {
  player1: PlayerOption & {
    matchStats: {
      batting: { runs: number; balls: number; fours: number; sixes: number; strikeRate: number | null; dotPct: number | null } | null;
      bowling: { overs: string; runsConceded: number; wickets: number; economy: number; dotPct: number } | null;
    };
  };
  player2: PlayerOption & {
    matchStats: {
      batting: { runs: number; balls: number; fours: number; sixes: number; strikeRate: number | null; dotPct: number | null } | null;
      bowling: { overs: string; runsConceded: number; wickets: number; economy: number; dotPct: number } | null;
    };
  };
  summary: string;
}

export function PlayerComparisonPage({ matchId }: { matchId: string }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');

  const { data: playersData } = useQuery({
    queryKey: ['match-players', matchId],
    queryFn: () => apiFetch<{ players: PlayerOption[] }>(`/api/matches/${matchId}/players`),
  });

  useEffect(() => {
    const list = playersData?.players ?? [];
    if (list.length >= 2 && (!p1 || !p2)) {
      setP1(list[0]!.id);
      setP2(list[1]!.id);
    }
  }, [playersData, p1, p2]);

  const { data: cmp } = useQuery({
    queryKey: ['player-compare', matchId, p1, p2],
    queryFn: () => apiFetch<CompareResponse>(`/api/matches/${matchId}/players/compare?player1=${p1}&player2=${p2}`),
    enabled: Boolean(p1 && p2),
  });

  const players = playersData?.players ?? [];

  const chartData = cmp
    ? [
        {
          metric: 'Runs',
          [cmp.player1.name]: cmp.player1.matchStats.batting?.runs ?? 0,
          [cmp.player2.name]: cmp.player2.matchStats.batting?.runs ?? 0,
        },
        {
          metric: 'Balls',
          [cmp.player1.name]: cmp.player1.matchStats.batting?.balls ?? 0,
          [cmp.player2.name]: cmp.player2.matchStats.batting?.balls ?? 0,
        },
        {
          metric: 'Wickets',
          [cmp.player1.name]: cmp.player1.matchStats.bowling?.wickets ?? 0,
          [cmp.player2.name]: cmp.player2.matchStats.bowling?.wickets ?? 0,
        },
      ]
    : [];

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <h1 className="font-score text-2xl font-bold border-b border-[var(--border)] pb-2">
        PLAYER STATISTICS COMPARISON
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={p1}
          onChange={(e) => setP1(e.target.value)}
          className="px-3 py-2 text-xs border border-[var(--border)] bg-[var(--surface)] rounded-[4px]"
        >
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              #{p.jerseyNumber} {p.name} ({p.team.shortName})
            </option>
          ))}
        </select>
        <select
          value={p2}
          onChange={(e) => setP2(e.target.value)}
          className="px-3 py-2 text-xs border border-[var(--border)] bg-[var(--surface)] rounded-[4px]"
        >
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              #{p.jerseyNumber} {p.name} ({p.team.shortName})
            </option>
          ))}
        </select>
      </div>

      {cmp && (
        <>
          <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px] text-xs leading-relaxed">
            <strong className="text-[var(--emerald)]">Comparison Summary:</strong> {cmp.summary}
          </div>

          <div className="border border-[var(--border)] bg-[var(--surface)] rounded-[4px] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="text-left p-2.5">Current Match Stat</th>
                  <th className="text-right p-2.5">#{cmp.player1.jerseyNumber} {cmp.player1.name}</th>
                  <th className="text-right p-2.5">#{cmp.player2.jerseyNumber} {cmp.player2.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="p-2.5">Runs (Balls)</td>
                  <td className="p-2.5 text-right font-score font-bold">
                    {cmp.player1.matchStats.batting ? `${cmp.player1.matchStats.batting.runs} (${cmp.player1.matchStats.batting.balls})` : 'N/A'}
                  </td>
                  <td className="p-2.5 text-right font-score font-bold">
                    {cmp.player2.matchStats.batting ? `${cmp.player2.matchStats.batting.runs} (${cmp.player2.matchStats.batting.balls})` : 'N/A'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2.5">Strike Rate</td>
                  <td className="p-2.5 text-right font-score">{cmp.player1.matchStats.batting?.strikeRate ?? 'N/A'}</td>
                  <td className="p-2.5 text-right font-score">{cmp.player2.matchStats.batting?.strikeRate ?? 'N/A'}</td>
                </tr>
                <tr>
                  <td className="p-2.5">4s / 6s</td>
                  <td className="p-2.5 text-right font-score">
                    {cmp.player1.matchStats.batting ? `${cmp.player1.matchStats.batting.fours} / ${cmp.player1.matchStats.batting.sixes}` : 'N/A'}
                  </td>
                  <td className="p-2.5 text-right font-score">
                    {cmp.player2.matchStats.batting ? `${cmp.player2.matchStats.batting.fours} / ${cmp.player2.matchStats.batting.sixes}` : 'N/A'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2.5">Bowling (O - R - W)</td>
                  <td className="p-2.5 text-right font-score">
                    {cmp.player1.matchStats.bowling
                      ? `${cmp.player1.matchStats.bowling.overs} - ${cmp.player1.matchStats.bowling.runsConceded} - ${cmp.player1.matchStats.bowling.wickets}`
                      : 'N/A'}
                  </td>
                  <td className="p-2.5 text-right font-score">
                    {cmp.player2.matchStats.bowling
                      ? `${cmp.player2.matchStats.bowling.overs} - ${cmp.player2.matchStats.bowling.runsConceded} - ${cmp.player2.matchStats.bowling.wickets}`
                      : 'N/A'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2.5">Economy</td>
                  <td className="p-2.5 text-right font-score">{cmp.player1.matchStats.bowling?.economy ?? 'N/A'}</td>
                  <td className="p-2.5 text-right font-score">{cmp.player2.matchStats.bowling?.economy ?? 'N/A'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-[4px]">
            <h2 className="font-score text-lg font-bold mb-2">PERFORMANCE VISUALIZATION</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="metric" stroke="var(--muted)" fontSize={11} />
                  <YAxis stroke="var(--muted)" fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey={cmp.player1.name} fill="var(--emerald)" />
                  <Bar dataKey={cmp.player2.name} fill="var(--purple)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
