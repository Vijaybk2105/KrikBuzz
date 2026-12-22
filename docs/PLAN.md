# KrikBuzz Live — Implementation Plan (`docs/PLAN.md`)

## Architecture Overview
- **Monorepo** (`npm` workspaces):
  - `packages/shared`: TypeScript strict, Zod schemas, shared types, pure I/O-free cricket scoring reducer (`applyDelivery`), probability model, and constants.
  - `apps/api`: Node.js LTS (22/24), Express, `ws` on the same HTTP server, Prisma 7 + PostgreSQL (Neon), Pino logger, JWT + bcrypt, `AiService` (Google Gemini).
  - `apps/web`: React, Vite, Tailwind CSS, React Router, TanStack Query, Recharts, Lucide.
- **Core Data Flow**:
  `Simulator (single leader via simulator_lease)` → `applyDelivery(state, delivery)` → `DB Transaction (delivery + state + seq + over_window)` → `commit` → `EventBus (in-memory)` → `WS Hub (replay-to-live)` & `Async Workers (AI commentary, Win Prob Monte Carlo, Pulse, Turning Points)`.

## Phase Breakdown & Gates

### Phase 1 (Day 1): Workspace, Schema, Auth, Health & Skeleton Deploy
- Initialize npm workspaces (`packages/shared`, `apps/api`, `apps/web`) with strict TypeScript and PowerShell-compatible scripts.
- Configure Prisma 7 (`prisma.config.ts`, Neon driver adapter, pooled `DATABASE_URL` + `DIRECT_URL`), full schema (`users`, `teams`, `players`, `matches`, `games`, `innings`, `deliveries`, `over_windows`, `predictions`, `chat_messages`, `insights`, `simulator_lease`).
- Seed fictional squads (2x11 players with ratings), `demo` match, and 1 admin (`ADMIN_EMAIL`, `ADMIN_PASSWORD`).
- Implement `GET /api/health`, `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, central error handler, Helmet, CORS, rate limiting, Pino.
- Deploy skeleton to Render (API) and Vercel (Web).
- **Gate 1**: Signup and login work on the live URL.

### Phase 2 (Day 2): Scoring Reducer, Simulator, Persistence, REST Balls & WS Replay
- Implement pure `applyDelivery(state, delivery)` in `packages/shared` covering all legal/extra/dismissal/free-hit/strike/innings-end/CRR/RRR/maiden rules.
- Unit tests for every scoring rule + property test over 1,000 seeded games asserting all invariants.
- Implement deterministic seeded PRNG, probability model, and descriptor generator.
- Implement `simulator_lease` leader election, drift-corrected `setTimeout` loop (`TICK_MS`), restart recovery via replay, and `POST /api/matches/:id/simulate`.
- Implement `GET /api/matches`, `GET /api/matches/:id/balls`, `WS /ws` with `REPLAYING` → `LIVE` handoff, `resync`, ping/pong, and `bufferedAmount` guard.
- Build plain live page in `apps/web` with `useMatchStream` hook.
- **Gate 2**: Property test (1,000 games) passes; local and live 50-client `npm run load` tests pass with 0 gaps and 0 duplicates.

### Phase 3 (Day 3): Predictions, Leaderboard, Chat, Moderation, Ask & Commentary
- Implement `POST /api/matches/:id/predictions` (`SELECT ... FOR SHARE`, `OPEN`/`LOCKED`/`SCORED`/`VOID`), `GET /api/matches/:id/leaderboard`, `GET /api/matches/:id/predictions/me`.
- Implement `POST /api/matches/:id/chat`, `GET /api/matches/:id/chat`, local abuse filter (EN + HI transliterated) + Gemini moderation fallback + rate limit (429).
- Implement `AiService` (4s timeout, 1 retry on 5xx, 429 circuit breaker, RPM/RPD budgets).
- Implement deterministic template commentary engine + async AI commentary enrichment (`commentary_update`).
- Implement `POST /api/matches/:id/ask` with deterministic intent router + grounded Gemini fallback + refusal verification.
- **Gate 3**: All 11 mandatory contract routes pass contract & AI tests live.

### Phase 4 (Day 4): Broadcast UI, Themes, Analytics, Win Prob, Pulse & Turning Points
- Implement Dark/Light theme tokens (`#0B1220` / `#F5F7FA`, etc.), inline `<head>` theme script, Barlow Condensed + IBM Plex Sans, tabular numerals.
- Implement analytics engine: run flow, batter/bowler stats, projected score, 2,000-run Monte Carlo win probability (worker thread if >20ms), Match Pulse (EWA), Boundary Tracker, Over Spotlight, Turning Points.
- Build all routes (`/`, `/login`, `/signup`, `/match/:id`, `/scorecard`, `/commentary`, `/players`, `/analytics`, `/run-flow`, `/predictor`, `/arena`, `/leaderboard`, `/chat`, `/ask`, `/admin`) with loading/empty/error/offline/reconnecting states and 360px mobile responsiveness.
- **Gate 4**: Playwright desktop + 360px mobile + both themes pass; scorecard matches balls.

### Phase 5 (Day 5): Hardening, Full Tests, Docs & Final Live Verification
- Feature freeze.
- Run full test suite: unit, property, contract, DB concurrency, WS rapid-tick, AI grounded/refusal, Playwright, `npm run smoke -- <url>`, `npm run load`.
- Write `README.md` (setup, env, architecture diagrams, 100,000-fan scaling, decisions, limits) and demo script.
- Record all live test results in `docs/EVIDENCE.md` and `docs/CHECKLIST.md`.
- **Gate 5**: Smoke and load tests pass on live URL; checklist 100% evidenced.
