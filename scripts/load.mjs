import { WebSocket } from 'ws';

const targetUrl = process.argv[2] || 'ws://localhost:3001';
const clientsCount = Number(process.argv[3] || 50);
const durationMs = Number(process.argv[4] || 120) * 1000;
const matchId = process.argv[5] || 'demo';

console.log(`Starting ${clientsCount}-client WS load test against ${targetUrl} (${matchId}) for ${durationMs / 1000}s...`);

const clients = [];
const payloadBySeq = new Map();
let errors = 0;
let payloadMismatches = 0;
let reconnectAttempted = 0;
let reconnectSucceeded = 0;
let reconnectFailed = 0;

function attach(ws, state, isReconnect = false) {
  ws.on('open', () => {
    if (isReconnect) reconnectSucceeded++;
  });
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.type === 'ball') {
      const key = `${msg.seq}`;
      const fingerprint = `${msg.score?.runs}/${msg.score?.wickets}/${msg.score?.overs}`;
      const existing = payloadBySeq.get(key);
      if (existing && existing !== fingerprint) payloadMismatches++;
      else payloadBySeq.set(key, fingerprint);

      if (msg.seq <= state.lastSeq) {
        state.dups++;
      } else if (state.lastSeq > 0 && msg.seq > state.lastSeq + 1) {
        state.gaps++;
      }
      if (msg.seq > state.lastSeq) state.lastSeq = msg.seq;
      if (Date.now() - state.connectedAt < 2000) state.replay++;
      else state.live++;
      state.received++;
    }
  });
  ws.on('error', () => {
    errors++;
    if (isReconnect) reconnectFailed++;
  });
}

for (let i = 0; i < clientsCount; i++) {
  const state = {
    id: i,
    connectedAt: Date.now(),
    lastSeq: 0,
    received: 0,
    replay: 0,
    live: 0,
    gaps: 0,
    dups: 0,
    ws: null,
  };
  const ws = new WebSocket(`${targetUrl}/ws?matchId=${matchId}&since=0`);
  state.ws = ws;
  attach(ws, state, false);
  clients.push(state);
}

// Force-disconnect half of the clients at 1/3 duration and resume with since
setTimeout(() => {
  const half = Math.floor(clientsCount / 2);
  console.log(`Force-disconnecting ${half} clients and resuming with since...`);
  for (let i = 0; i < half; i++) {
    const c = clients[i];
    if (c.ws) {
      reconnectAttempted++;
      c.ws.terminate();
      setTimeout(() => {
        const ws = new WebSocket(`${targetUrl}/ws?matchId=${matchId}&since=${c.lastSeq}`);
        c.ws = ws;
        attach(ws, c, true);
      }, 500);
    }
  }
}, Math.floor(durationMs / 4));

setTimeout(() => {
  let totalGaps = 0;
  let totalDups = 0;
  let totalReceived = 0;
  let totalReplay = 0;
  let totalLive = 0;
  for (const c of clients) {
    totalGaps += c.gaps;
    totalDups += c.dups;
    totalReceived += c.received;
    totalReplay += c.replay;
    totalLive += c.live;
    c.ws?.close();
  }
  console.log({
    clientsCount,
    totalReceived,
    totalReplay,
    totalLive,
    totalGaps,
    totalDups,
    payloadMismatches,
    reconnectAttempted,
    reconnectSucceeded,
    reconnectFailed,
    errors,
  });
  if (totalGaps > 0 || totalDups > 0 || payloadMismatches > 0 || errors > 0 || totalReceived === 0) {
    process.exit(1);
  }
  process.exit(0);
}, durationMs);
