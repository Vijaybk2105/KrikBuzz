import { WebSocket } from 'ws';

const baseUrl = (process.argv[2] || 'http://localhost:3001').replace(/\/$/, '');
const wsUrl = baseUrl.replace(/^http/, 'ws');

async function req(path, opts = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function run() {
  console.log(`Running smoke test against ${baseUrl}...`);

  const health = await req('/api/health');
  if (health.status !== 200) throw new Error(`Health failed: ${health.status}`);
  console.log('✓ GET /api/health -> 200');

  const email = `smoke_${Date.now()}@example.com`;
  const signup = await req('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name: 'Smoke Fan', email, password: 'password123' }),
  });
  if (signup.status !== 201) throw new Error(`Signup failed: ${signup.status}`);
  const token = signup.body.token;
  console.log('✓ POST /api/auth/signup -> 201');

  const login = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'password123' }),
  });
  if (login.status !== 200) throw new Error(`Login failed: ${login.status}`);
  console.log('✓ POST /api/auth/login -> 200');

  const matches = await req('/api/matches');
  if (matches.status !== 200) throw new Error(`Matches failed: ${matches.status}`);
  console.log('✓ GET /api/matches -> 200');

  const balls = await req('/api/matches/demo/balls?since=0');
  if (balls.status !== 200) throw new Error(`Balls failed: ${balls.status}`);
  console.log('✓ GET /api/matches/demo/balls -> 200');

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
    const timer = setTimeout(() => {
      ws.close();
      resolve();
    }, 3000);
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  console.log('✓ WS /ws connected');

  const chatOk = await req('/api/matches/demo/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'Great match!' }),
  });
  if (chatOk.status !== 201) throw new Error(`Chat 201 failed: ${chatOk.status}`);
  console.log('✓ POST /api/matches/demo/chat -> 201');

  const chatBad = await req('/api/matches/demo/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'you are a fucking idiot' }),
  });
  if (chatBad.status !== 422) throw new Error(`Chat 422 failed: ${chatBad.status}`);
  console.log('✓ POST /api/matches/demo/chat (abusive) -> 422');

  const ask = await req('/api/matches/demo/ask', {
    method: 'POST',
    body: JSON.stringify({ question: 'What is the score?' }),
  });
  if (ask.status !== 200) throw new Error(`Ask failed: ${ask.status}`);
  console.log('✓ POST /api/matches/demo/ask -> 200');

  const adminForbidden = await req('/api/matches/demo/simulate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'start' }),
  });
  if (adminForbidden.status !== 403) throw new Error(`Admin 403 failed: ${adminForbidden.status}`);
  console.log('✓ POST /api/matches/demo/simulate (fan) -> 403');

  console.log('All smoke checks passed!');
}

run().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
