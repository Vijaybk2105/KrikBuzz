import { useEffect, useRef, useState } from 'react';
import type { Ball } from '@krikbuzz/shared';

export type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'stale' | 'offline';

const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function useMatchStream(matchId: string) {
  const [balls, setBalls] = useState<Ball[]>([]);
  const [status, setStatus] = useState<StreamStatus>('connecting');
  const lastSeqRef = useRef(0);
  const lastBallTimeRef = useRef(Date.now());
  const retryCountRef = useRef(0);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const staleTimer = window.setInterval(() => {
      if (Date.now() - lastBallTimeRef.current > 8000 && status === 'live') {
        setStatus('stale');
      }
    }, 2000);

    const connect = () => {
      if (!active) return;
      setStatus(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');

      const url = `${WS_BASE}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}&channels=all`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (!active) return;
        retryCountRef.current = 0;
        setStatus('live');
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 5 * 60 * 1000);
      };

      ws.onmessage = async (event) => {
        if (!active) return;
        if (event.data === 'pong') return;
        try {
          const frame = JSON.parse(event.data as string);
          if (frame.type === 'resync') {
            lastSeqRef.current = 0;
            setBalls([]);
            return;
          }
          if (frame.type === 'ball') {
            const ball = frame as Ball;
            if (ball.seq <= lastSeqRef.current) return;

            if (lastSeqRef.current > 0 && ball.seq > lastSeqRef.current + 1) {
              // Gap detected: fetch missing balls via REST
              try {
                const res = await fetch(`${API_BASE}/api/matches/${matchId}/balls?since=${lastSeqRef.current}`);
                if (res.ok) {
                  const data = (await res.json()) as { balls: Ball[] };
                  setBalls((prev) => {
                    const merged = [...prev];
                    for (const b of data.balls) {
                      if (b.seq > lastSeqRef.current) {
                        merged.push(b);
                        lastSeqRef.current = b.seq;
                      }
                    }
                    return merged.slice(-200);
                  });
                }
              } catch {
                // Will retry on next reconnect
              }
            }

            if (ball.seq > lastSeqRef.current) {
              lastSeqRef.current = ball.seq;
              lastBallTimeRef.current = Date.now();
              setStatus('live');
              setBalls((prev) => [...prev.slice(-199), ball]);
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!active) return;
        if (pingTimer) clearInterval(pingTimer);
        setStatus(navigator.onLine ? 'reconnecting' : 'offline');
        const base = Math.min(10000, 500 * Math.pow(2, retryCountRef.current));
        const jitter = Math.random() * 500;
        retryCountRef.current += 1;
        reconnectTimer = window.setTimeout(connect, base + jitter);
      };
    };

    connect();

    return () => {
      active = false;
      clearInterval(staleTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [matchId]);

  return { balls, status, latestBall: balls[balls.length - 1] ?? null };
}
