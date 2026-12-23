# KrikBuzz Live — Phase Zero Project Audit (`docs/PROJECT_AUDIT.md`)

## 1. Repository & Stack Overview
- **Monorepo** (`npm` workspaces):
  - `packages/shared`: Pure TypeScript cricket scoring reducer (`applyDelivery`), seeded PRNG, DLS demonstration model (`approx-t20-v1`), prediction scoring, Match Pulse & Monte Carlo win probability, Zod schemas.
  - `apps/api`: Node.js v24.19.0, Express 5, `ws` WebSockets, Prisma 7 (`@prisma/adapter-pg` + `PoolConfig`), Pino logger, JWT (HS256) + bcrypt, `ioredis` Pub/Sub, `web-push`, Gemini REST client (`AiService`).
  - `apps/web`: React 19, Vite 6, Tailwind CSS v4, React Router 7, TanStack Query, Recharts, Lucide, PWA (`manifest.webmanifest`, `sw.js`).
- **Baseline Verification**:
  - `npm run build`: **PASS** across `packages/shared`, `apps/api`, `apps/web` (route chunks code-split via `React.lazy`).
  - `npm test`: **20/20 PASS** across 6 test files (`dls.test.ts` 5/5, `scoring.test.ts` 4/4, `auth.test.ts` 5/5, `phase3.test.ts` 2/2, `resilience.test.ts` 2/2, `advanced.test.ts` 2/2).
  - Live API probe (`GET /api/health`, `GET /api/matches/demo/scorecard`, `GET /api/matches/demo-2/scorecard`): **200 OK** (`db: "up"`, `simulator.running: true`, `degraded: false`).

## 2. Feature Status
- **Working & Verified**:
  - Dual independent demo matches (`demo`, `demo-2`) with `simulator_lease` leader election and `(inningsId, over, deliveryIndex)` idempotency.
  - Pure scoring reducer (`applyDelivery`) + 1,000-game property test.
  - WebSocket replay-to-live handoff (`REPLAYING` -> `LIVE`), REST `/balls?since=`, exponential backoff reconnect.
  - Scorecards, Squads & Coaching Staff (unique `(teamId, jerseyNumber)`), Timeline & Overs, Player Comparison, Analytics & Win Probability (actual team names), Rain Delay & Approximate DLS (including `recoverOrInit` `oversLost` restoration).
  - Auth (JWT HS256 + bcrypt), Guest browsing, Fan Chat (EN+HI moderation + 429), Predictions (`SELECT ... FOR SHARE`), Ask the Match (deterministic router + Gemini fallback), Voice Ask (`SpeechRecognition` + `speechSynthesis`).
- **Implemented, Pending Live/Manual Verification**:
  - Redis Pub/Sub across 2 API instances (`docker-compose.yml`).
  - Wicket Web Push notifications with live VAPID keys.
  - PWA offline scorecard in browser DevTools.
  - 50+ concurrent WebSocket load test (`scripts/load.mjs`).
- **Not Yet Implemented (Planned in Phases 3–9)**:
  - Free/Pro subscription tiers, Razorpay/payment webhooks, server-side entitlement middleware.
  - Full cricket discovery modules (series/tournaments, points tables, NRR, news, rankings, global search).
  - User profile, favourites, reminders, fan polls.

## 3. Confirmed Bugs & Risks
- **Security Risks**:
  - `POST /api/matches/:id/ask` is public + rate-limited per `docs/CONTRACT.md` (conflict with guest-auth restriction; `CONTRACT.md` outranks).
  - No refresh token rotation yet (24h JWT).
- **Performance Bottlenecks**:
  - Opening a live match fetches `/analytics` (500-run Monte Carlo) and `/scorecard` alongside WS replay; progressive loading will ensure the initial scoreboard renders under 2s.
  - Main web bundle (`index.js`) is ~684 kB (gzip ~200 kB) due to Recharts; can be further split.
- **Database & Deployment Risks**:
  - Neon free-tier compute auto-suspends after 5 min inactivity (`connectionTimeoutMillis: 15_000` mitigates cold starts, but continuous 24/7 simulation consumes Neon CU-hours).
  - Render free tier sleeps after 15 min without inbound traffic.

## 4. Proposed Implementation Order
1. **Phase 1**: Reliability & Performance (progressive live-match loading, liveness/readiness separation, 15-min stability).
2. **Phase 2**: Real-Time Scalability (2-instance Redis Pub/Sub verification, 50/100/250/500 WS load tests).
3. **Phase 7**: Responsive UI & PWA (viewport audit `320`–`1440px`, offline scorecard verification).
4. **Phase 8**: Production Deployment Preparation.
5. **Phases 3–6, 9–10**: Complete Cricket Platform, AI Cost Controls, Personalisation, Free/Pro Subscriptions, Security Hardening, Full QA.

## 5. Phase Two — 50-Client WebSocket Load Test (Measured)
- **Command**: `node scripts/load.mjs ws://localhost:3001` (120s, 50 concurrent clients, 25 force-disconnected at 30s and resumed via `since=`).
- **Results**:
  - `clientsCount`: **50**
  - `totalReceived`: **11,550**
  - `totalGaps`: **0**
  - `totalDups`: **0**
  - `errors`: **0**
- **Resilience**: Transient Neon `P1017` / `DriverAdapterError: ConnectionClosed` events recovered automatically via `simulator_recovery` within ~2s with zero sequence gaps or duplicates.

## 6. Phase Two Completion Audit (Distributed-Systems Verification)

### 6.1 Audit of `scripts/load.mjs`
- Hardcodes `clientsCount = 50`, `durationMs = 120_000`, `matchId = demo`.
- Does **not** measure CPU, memory, API latency (p50/p95/p99), DB connections, Redis errors, or commit-to-receive latency.
- **Defects found**:
  - Reconnected sockets at 30s (`scripts/load.mjs:55-68`) have no `ws.on('error')` listener and no assertion that reconnection succeeded.
  - All clients connect with `since=0`, so the earlier `11,550` count mixed ~10,000 replay frames (200/client) with ~1,550 live frames.
  - No payload-equality check across clients per `seq`.

### 6.2 Multi-Instance & Redis Pub/Sub Verification
- **Environment**: `docker`, `redis-server`, `redis-cli`, and `memurai` are **not installed** on this host. `REDIS_URL` is **unset** in `.env`.
- **Missing artifact**: `apps/api/Dockerfile` referenced by `docker-compose.yml` does **not exist**.
- **Defects found in `apps/api/src/events/redisEventBus.ts`**:
  - No local fallback if `pub.publish()` fails — a Redis outage silently stops local WS broadcasts on the leader too.
  - `sub.subscribe(CHANNEL)` only runs inside the constructor's initial `.connect().then(...)`; if Redis is down at boot, subscription never retries on reconnect.
  - No Redis health status exposed by `GET /api/health`.
- **Defect found in `apps/api/src/ws/hub.ts`**:
  - `REPLAY_CACHE_LIMIT = 200` with no DB fallback when `since < earliestSeq` (triggers `{ type: 'resync' }`).
  - No 1-second DB polling fallback for non-leader instances when `REDIS_URL` is unset.

### 6.3 Inspection of `unhandledRejection` Handler (`apps/api/src/index.ts:33-39`)
- Confirmed it is a **catch-and-log safety net**, **not** a root-cause fix.
- Under load, `@prisma/adapter-pg@7.0.0` still threw `DriverAdapterError: ConnectionClosed` inside Prisma's internal `transaction-manager.ts:222` timeout callback (observed during the earlier 50-client run).

### 6.4 Executed Audit Matrix
| Test | Command | Result | Actual Output / Evidence |
|---|---|---|---|
| 100 WS clients (25s, 50% reconnect) | `node scratch/ws_audit.mjs ws://localhost:3001 100 25000 demo` | **PASS** | `openCount=100`, `reconnect=50/50`, `replay=20000`, `live=800`, `gaps=0`, `dups=0`, `errors=0`, `minLastSeq=maxLastSeq=3161`, health p50=`126.1ms` p95/p99=`175.3ms`, RSS=`150.6MB`, CPU=`2.5s` |
| 250 WS clients (25s, 50% reconnect) | `node scratch/ws_audit.mjs ws://localhost:3001 250 25000 demo` | **PASS (with transient DB P1017)** | `openCount=250`, `reconnect=125/125`, `replay=50000`, `live=1500`, `gaps=0`, `dups=0`, `errors=0`, `minLastSeq=maxLastSeq=3167`, health p50=`129.5ms` p95/p99=`4112.1ms`, RSS=`100.6MB`, CPU=`4.31s` |
| 500 WS clients (25s, 50% reconnect) | `node scratch/ws_audit.mjs ws://localhost:3001 500 25000 demo` | **PASS (latency spike)** | `openCount=500`, `reconnect=250/250`, `replay=100000`, `live=2000`, `gaps=0`, `dups=0`, `errors=0`, `minLastSeq=maxLastSeq=3172`, health p50=`178.1ms` p95/p99=`8103.8ms` (3 aborted on shutdown), RSS=`113.4MB`, CPU=`6.25s` |
| Dual instance leader election (no Redis) | `PORT=3001` & `PORT=3002` + WS check | **PASS** | `port3001LiveSeqs: [3176,3177,3178,3179]` — monotonic, no duplicate leaders |
| Dual instance fan-out (no Redis) | Same as above | **FAIL** | `port3002LiveSeqs: []` — non-leader receives no live events without Redis |
| Dual instance fan-out (with Redis) | — | **NOT RUN** | Blocked: Redis/Docker not installed, `REDIS_URL` unset, `apps/api/Dockerfile` missing |
| Redis disconnect & recovery | — | **NOT RUN** | Blocked: no Redis instance available |
| API-instance restart while clients stay connected | — | **NOT RUN** | Requires dual-instance fan-out or frontend failover proxy |
| DB disconnect & recovery (live fault injection) | — | **NOT RUN** | Only mocked unit test (`resilience.test.ts`) + observed organic Neon `P1017` auto-recovery |
| DB connection count & Redis error metrics | — | **NOT RUN** | Not instrumented in `/api/health` or `load.mjs` |

### 6.5 Remaining Blockers Before Claiming Multi-Instance Scalability
1. **No Redis / Docker on host** and `REDIS_URL` unset in `.env`.
2. **Missing `apps/api/Dockerfile`** referenced by `docker-compose.yml`.
3. **`RedisEventBus` lacks local publish fallback** and robust `subscribe()` retry on initial connect failure.
4. **No DB polling fallback in `hub.ts`** for non-leader instances when Redis is unavailable.
5. **`DriverAdapterError: ConnectionClosed`** still surfaces from Prisma's internal transaction timeout callback on Neon `P1017` closes (currently only caught by global `unhandledRejection` logger).
6. **`health` p95 latency spikes** (`4.1s` at 250 clients, `8.1s` at 500 clients) due to Neon round-trip stalls during simulator `P1017` recovery.

### 6.6 Post-Audit Fixes & Re-Verification
- **Created** `apps/api/Dockerfile` so `docker-compose.yml` is runnable when Docker/Redis is available.
- **Hardened** `apps/api/src/events/redisEventBus.ts`:
  - Tracks `ready`, `errorCount`, `lastError` (`getStatus()`), exposed in `GET /api/health` under `redis`.
  - Subscribes to `krikbuzz:events` on every `'ready'` event (not just initial `.connect().then(...)`).
  - Falls back to local `this.emitter.emit('event', event)` when `pubReady` is false or `pub.publish()` fails.
- **Added 1s DB polling fallback** in `apps/api/src/ws/hub.ts` for non-leader instances when Redis is unavailable/not ready (live-only baseline guard initializes `lastBroadcastSeq` to the latest persisted `seq`).
- **Fixed** `scripts/load.mjs`: added `ws.on('error')` on reconnected sockets, separated `replay` vs `live`, added cross-client payload fingerprint equality check per `seq`, and parameterized client count / duration / matchId.
- **Dual-instance re-test (no Redis, DB poll fallback)**: **PASS** — `{"port3001LiveSeqs":[3182,3183,3184,3185],"port3002LiveSeqs":[3183,3184,3185]}` (zero gaps, zero duplicates).
- **Build & tests**: `npm run build --workspace=apps/api` **PASS**; `npm test` **20/20 PASS**.
- **Still NOT RUN**: Redis Pub/Sub live test with a real Redis server (Docker/Redis not installed on host, `REDIS_URL` unset).
