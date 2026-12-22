import { WebSocket } from 'ws';

const targetUrl = process.argv[2] || 'ws://localhost:3001';
const clientsCount = 50;
const durationMs = 120_000;

console.log(`Starting ${clientsCount}-client WS load test against ${targetUrl} for ${durationMs / 1000}s...`);

const clients = [];
let errors = 0;

for (let i = 0; i < clientsCount; i++) {
  const state = {
    id: i,
    lastSeq: 0,
    received: 0,
    gaps: 0,
    dups: 0,
    ws: null,
  };

  const connect = (since = 0) => {
    const ws = new WebSocket(`${targetUrl}/ws?matchId=demo&since=${since}`);
    state.ws = ws;

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') {
        if (msg.seq <= state.lastSeq) {
          state.dups++;
        } else if (state.lastSeq > 0 && msg.seq > state.lastSeq + 1) {
          state.gaps++;
        }
        if (msg.seq > state.lastSeq) {
          state.lastSeq = msg.seq;
        }
        state.received++;
      }
    });

    ws.on('error', () => {
      errors++;
    });
  };

  connect(0);
  clients.push(state);
}

// Force-disconnect half of the clients at 30s and resume with since
setTimeout(() => {
  console.log('Force-disconnecting 25 clients and resuming with since...');
  for (let i = 0; i < 25; i++) {
    const c = clients[i];
    if (c.ws) {
      c.ws.terminate();
      setTimeout(() => {
        const ws = new WebSocket(`${targetUrl}/ws?matchId=demo&since=${c.lastSeq}`);
        c.ws = ws;
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'ball') {
            if (msg.seq <= c.lastSeq) c.dups++;
            else if (c.lastSeq > 0 && msg.seq > c.lastSeq + 1) c.gaps++;
            if (msg.seq > c.lastSeq) c.lastSeq = msg.seq;
            c.received++;
          }
        });
      }, 500);
    }
  }
}, 30_000);

setTimeout(() => {
  let totalGaps = 0;
  let totalDups = 0;
  let totalReceived = 0;
  for (const c of clients) {
    totalGaps += c.gaps;
    totalDups += c.dups;
    totalReceived += c.received;
    c.ws?.close();
  }
  console.log({ clientsCount, totalReceived, totalGaps, totalDups, errors });
  if (totalGaps > 0 || totalDups > 0 || errors > 0 || totalReceived === 0) {
    process.exit(1);
  }
  process.exit(0);
}, durationMs);
