# KrikBuzz Live — Engineering Decisions (`docs/DECISIONS.md`)

## Phase 1: Workspace, Schema, Auth, Health & Skeleton

### What Was Built
- **Monorepo** (`npm` workspaces): `packages/shared` (Zod schemas & TypeScript types), `apps/api` (Express 5 + Prisma 7 + Neon adapter + Pino + JWT/bcrypt), `apps/web` (React 19 + Vite + Tailwind v4).
- **Database Schema**: Full PostgreSQL schema in `apps/api/prisma/schema.prisma` with `prisma.config.ts` using `DIRECT_URL` for migrations and `@prisma/adapter-neon` with `DATABASE_URL` (pooled) at runtime.
- **Auth & Health**: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/health`, plus `seed.ts` for the admin user, two fictional 11-player squads, and `demo` match.

### Why & Alternatives Rejected
- **Prisma 7 + `@prisma/adapter-neon`**: Chosen for serverless connection pooling on Neon while keeping `DIRECT_URL` for `prisma migrate deploy`. Rejected raw `pg` without Prisma because Prisma gives type-safe transactions and schema migrations.
- **Bearer JWT (HS256 pinned) over Cookies**: Vercel (web) and Render (API) are cross-site origins; Bearer tokens avoid third-party cookie blocking and CSRF complexity, paired with strict CORS and Helmet.

### Key Files
- `packages/shared/src/index.ts`
- `apps/api/prisma/schema.prisma` & `apps/api/prisma.config.ts`
- `apps/api/src/middleware/auth.ts` & `apps/api/src/routes/auth.ts`
- `apps/api/src/db/seed.ts`

### Likely Interview Questions
1. **Why do we use `DATABASE_URL` (pooled) for the app and `DIRECT_URL` for migrations on Neon?**
   - *Answer*: Neon's transaction pooler (`pgbouncer`) multiplexes short-lived app queries efficiently, but Prisma migrations require session-level DDL locks that fail through a transaction pooler, so `prisma.config.ts` points migrations at `DIRECT_URL`.
2. **Why is `role` checked from the database in `requireAuth` instead of trusting the JWT claim alone?**
   - *Answer*: If a user's role is revoked or changed, or if we need immediate enforcement, reading the current user row from the DB ensures stale tokens cannot retain elevated privileges.
3. **Why does `POST /api/auth/login` return the exact same 401 message for unknown email and wrong password?**
   - *Answer*: To prevent user enumeration attacks where an attacker probes which emails are registered.

## Phase 2: Scoring Reducer, Simulator, REST Balls & WS Replay

### What Was Built
- **Pure Scoring Reducer** (`packages/shared/src/scoring.ts`): `applyDelivery(state, delivery)` implementing all legal/extra/dismissal/free-hit/strike/innings-end/CRR/RRR/maiden rules, verified by unit tests and a 1,000-game property test.
- **Seeded PRNG & Probability Model** (`packages/shared/src/prng.ts`): Deterministic `(gameSeed, innings, deliveryIndex)` PRNG with phase/rating-adjusted weights and consistent delivery descriptors.
- **Simulator & Lease** (`apps/api/src/services/simulator.ts`): Single-leader `simulator_lease` table, drift-corrected `setTimeout` loop, restart recovery, and post-commit `EventBus` publishing.
- **REST & WebSocket** (`apps/api/src/routes/matches.ts`, `apps/api/src/ws/hub.ts`): `GET /api/matches`, `GET /api/matches/:id/balls?since=N`, `POST /api/matches/:id/simulate`, and `WS /ws` with `REPLAYING` → `LIVE` handoff.
- **Web Stream & Load Script**: `useMatchStream` hook (`apps/web/src/hooks/useMatchStream.ts`) and 50-client WS load test (`scripts/load.mjs`).

### Why & Alternatives Rejected
- **`simulator_lease` table over Postgres session advisory locks**: Session advisory locks are unreliable through Neon's transaction pooler (`pgbouncer`). A conditional-update lease row re-checked inside each tick transaction guarantees at most one leader writes.
- **Synchronous `REPLAYING` → `LIVE` handoff**: Buffering live balls during the DB replay query and flushing them synchronously before setting `LIVE` prevents both missed balls and duplicate `seq`s.

### Key Files
- `packages/shared/src/scoring.ts` & `packages/shared/src/prng.ts`
- `apps/api/src/services/simulator.ts` & `apps/api/src/events/eventBus.ts`
- `apps/api/src/ws/hub.ts` & `apps/api/src/routes/matches.ts`
- `apps/web/src/hooks/useMatchStream.ts` & `scripts/load.mjs`

### Likely Interview Questions
1. **How do you guarantee zero gaps and zero duplicates during WebSocket replay-to-live handoff?**
   - *Answer*: Register the socket as `REPLAYING` with an empty buffer *before* querying the DB. Any live ball published during the query is pushed to the buffer. After sending DB rows up to `lastSent`, flush buffered balls with `seq > lastSent` and switch to `LIVE` synchronously with no `await` in between.
2. **Why is `applyDelivery` pure and I/O-free?**
   - *Answer*: So the simulator, restart recovery, analytics, and the 1,000-game property test all execute the exact same state transition logic deterministically.
3. **What happens if a DB write fails mid-tick?**
   - *Answer*: The transaction rolls back, `this.state` and `this.deliveryIndex` are not advanced, and nothing is published to `eventBus`. The next tick retries the same delivery.

## Phase 3: Predictions, Leaderboard, Chat, Moderation & Ask the Match

### What Was Built
- **`AiService`** (`apps/api/src/services/ai.ts`): Centralized Gemini REST client with 4s timeout, 1 retry on 5xx, 429 circuit breaker (60s), RPM/RPD budgets, and priority reservation for moderation and Ask.
- **Predictions & Leaderboard** (`apps/api/src/routes/predictions.ts`, `packages/shared/src/predictions.ts`): `POST /api/matches/:id/predictions` using `SELECT ... FOR SHARE` on `OPEN` `over_windows`, `GET /api/matches/:id/leaderboard`, and `GET /api/matches/:id/predictions/me`.
- **Chat & Moderation** (`apps/api/src/routes/chat.ts`, `apps/api/src/services/moderation.ts`): Local EN + HI transliterated abuse filter with Gemini fallback (2s timeout), 5 msgs / 10s rate limit (`429` + `Retry-After`), and `422` on abusive messages.
- **Ask the Match** (`apps/api/src/routes/ask.ts`): Deterministic intent router for common match queries + grounded Gemini fallback with refusal when unanswerable.

### Why & Alternatives Rejected
- **`SELECT ... FOR SHARE` on `over_windows`**: Prevents a prediction from succeeding after the over's first ball locks the window, while allowing multiple fans to predict concurrently.
- **Deterministic intent router before Gemini in Ask**: Guarantees instant, 100% accurate answers for common stats even when Gemini is rate-limited or disabled.

### Key Files
- `apps/api/src/services/ai.ts` & `apps/api/src/services/moderation.ts`
- `apps/api/src/routes/predictions.ts`, `apps/api/src/routes/chat.ts`, `apps/api/src/routes/ask.ts`
- `packages/shared/src/predictions.ts`

### Likely Interview Questions
1. **How do you prevent race conditions when a fan submits a prediction right as the first ball of the over is bowled?**
   - *Answer*: The prediction transaction acquires `SELECT ... FOR SHARE` on the `OPEN` `over_windows` row, while the simulator's tick transaction updates that row to `LOCKED`. PostgreSQL serializes the lock acquisition so a submit racing the first ball never commits after the ball locks it.
2. **How does `AiService` protect the app if Gemini hits 429 or goes down?**
   - *Answer*: A 60-second circuit breaker opens on 429, RPM/RPD budgets reserve capacity for moderation/Ask, and every feature has a deterministic fallback (template commentary, local moderation filter, intent router/refusal).
3. **Why does chat moderation run a local filter before Gemini?**
   - *Answer*: It blocks obvious abuse in <1ms with zero API quota cost, and provides a reliable fallback when Gemini is unavailable.

## Phase 4: Broadcast UI, Themes, Analytics, Win Prob & Pulse

### What Was Built
- **Analytics Engine** (`packages/shared/src/analytics.ts`, `apps/api/src/routes/analytics.ts`):
  - `computeWinProbability`: Monte Carlo rollouts using the simulator's probability model, splitting ties evenly, with uncertainty band and experimental label.
  - `computeMatchPulse`: Exponentially weighted average of ball impact (`runs - 1.35 - 6*wickets`) over the last 18 balls.
  - `GET /api/matches/:id` and `GET /api/matches/:id/analytics`.
- **Broadcast UI** (`apps/web/src/App.tsx` & `features/*`):
  - Dark (`#0B1220`) and Light (`#F5F7FA`) themes with inline `<head>` script to prevent flash, Barlow Condensed + IBM Plex Sans, tabular numerals.
  - Sticky `ScoreStrip` with `aria-live="polite"`, `CommentaryFeed` with colour+text badges (`FOUR`, `SIX`, `WICKET`, `WD`, `NB`, `B`, `LB`), `PredictorPanel`, `ChatPanel`, `AskPanel`, `AnalyticsPanel` (Recharts), `AdminPage`, and mobile tabs.

### Why & Alternatives Rejected
- **Single `useMatchStream` hook**: Keeps one WebSocket connection per tab, deduplicating `seq <= lastSeq` and fetching REST `/balls?since=` on gaps.

### Key Files
- `packages/shared/src/analytics.ts` & `apps/api/src/routes/analytics.ts`
- `apps/web/src/App.tsx` & `apps/web/src/features/*`

### Likely Interview Questions
1. **Why do you set `data-theme` in an inline `<script>` in `<head>`?**
   - *Answer*: It runs synchronously before first paint, reading `localStorage` or `prefers-color-scheme` so there is no flash of the wrong theme.
2. **Why does Win Probability use the same probability model as the simulator?**
   - *Answer*: So the Monte Carlo rollouts reflect the exact phase, wicket, and skill-adjusted dynamics of the simulated match, and we label it clearly as an experimental model-based estimate.
