# KrikBuzz Live — Phase 0 Audit Report & Upgrade Plan

## 1. Baseline Build & Test Verification
- `npm run build` (`packages/shared`, `apps/api`, `apps/web`): **PASS**
- `npm test` (Vitest — all tests use mocked Prisma or pure in-memory reducers; no live/dev DB or Redis touched): **19/19 PASS** across 6 test files:
  - `packages/shared/tests/dls.test.ts` (4/4)
  - `packages/shared/tests/scoring.test.ts` (4/4, including 1,000 seeded games)
  - `apps/api/tests/auth.test.ts` (5/5)
  - `apps/api/tests/phase3.test.ts` (2/2)
  - `apps/api/tests/resilience.test.ts` (2/2)
  - `apps/api/tests/advanced.test.ts` (2/2)

## 2. Earlier Crash Verification (DB Socket Close -> Unhandled Rejection)
- **Status**: **FIXED & TESTED**
- **Evidence**:
  - `apps/api/src/db/prisma.ts` migrated from `@prisma/adapter-neon` (WebSocket/undici) to `@prisma/adapter-pg` + `pg.Pool` with `pool.on('error', ...)` attached.
  - `apps/api/src/services/simulator.ts` enforces single in-flight tick (`inFlight`), single scheduler (`this.timer`), exponential backoff with jitter (`MAX_RETRIES = 5`), degraded probe mode (`15s`), DB state reload on recovery, and `(inningsId, over, deliveryIndex)` idempotency.
  - `apps/api/src/middleware/errorHandler.ts` & `apps/api/src/routes/health.ts` return `503 SERVICE_UNAVAILABLE` during DB outages.

## 3. Feature Status Matrix
| Feature | Status | Evidence |
|---|---|---|
| Multi-match (`demo`, `demo-2`) | **Working** | `SimulatorManager`, `GET /api/matches` (`take: 2`), `MatchCentrePage.tsx` |
| Ball-by-ball scoring & PRNG | **Working** | `packages/shared/src/scoring.ts`, `prng.ts`, `1,000`-game property test |
| WebSocket replay-to-live | **Working** | `apps/api/src/ws/hub.ts` (`REPLAYING` -> `LIVE`), `useMatchStream.ts` |
| AI Commentary & Ask | **Working** | `commentary.ts`, `ask.ts`, `ai.ts` (4s timeout, 429 circuit breaker) |
| Scorecards & Squads/Staff | **Working** | `enhancements.ts`, `ScorecardPage.tsx`, `SquadsPage.tsx`, `@@unique([teamId, jerseyNumber])` |
| Timeline & Player Comparison | **Working** | `timeline.ts`, `TimelinePage.tsx`, `PlayerComparisonPage.tsx` |
| Analytics, Win Prob, Pulse | **Working** | `analytics.ts`, `AnalyticsPanel.tsx` (actual team names) |
| Fan Chat & Predictions | **Working** | `chat.ts` (EN+HI moderation, 422/429), `predictions.ts` (`FOR SHARE`, 409) |
| Rain Delay & Approx DLS | **Working** | `dls.ts`, `enhancements.ts`, `simulator.ts` (`applyDlsOverride`), `RainDelayBanner.tsx` |
| AI Innings Summary (3 highlights) | **Partial** | Backend `inningsSummary.ts` + `ScorecardPage.tsx` implemented; not manually verified live |
| Redis Pub/Sub (2 instances) | **Partial** | `redisEventBus.ts` + `docker-compose.yml` implemented; not manually verified with 2 live instances |
| Wicket Web Push | **Partial** | `push.ts` + `sw.js` + endpoints implemented; no UI subscribe toggle or live VAPID test yet |
| PWA & Offline Scorecard | **Partial** | `manifest.webmanifest`, `sw.js`, `ScorecardPage.tsx` offline cache implemented; not manually verified offline |
| Voice Ask the Match | **Working (code)** | `AskPanel.tsx` (`SpeechRecognition` + `speechSynthesis` + text fallback) |
| Guest Mode | **Missing** | Currently requires `/login` or `/signup` for predictions/chat; no guest session/CTA |

## 4. API Routes & Authorization
- **Public**: `GET /api/health`, `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/matches`, `GET /api/matches/:id`, `GET /api/matches/:id/balls`, `GET /api/matches/:id/analytics`, `GET /api/matches/:id/scorecard`, `GET /api/matches/:id/squads`, `GET /api/matches/:id/presentation`, `GET /api/matches/:id/weather`, `GET /api/matches/:id/innings-summaries`, `GET /api/matches/:id/timeline`, `GET /api/matches/:id/overs`, `GET /api/matches/:id/players`, `GET /api/matches/:id/players/compare`, `GET /api/matches/:id/leaderboard`, `GET /api/matches/:id/chat`, `POST /api/matches/:id/ask`, `GET /api/matches/:id/push/vapid-public-key`, `POST /api/matches/:id/push/subscribe`, `POST /api/matches/:id/push/unsubscribe`, `WS /ws`.
- **Authenticated (`FAN` or `ADMIN`)**: `GET /api/auth/me`, `GET /api/matches/:id/predictions/me`.
- **`FAN` only**: `POST /api/matches/:id/predictions`, `POST /api/matches/:id/chat`.
- **`ADMIN` only**: `POST /api/matches/:id/simulate`, `POST /api/matches/:id/weather`.

## 5. Security, Performance & Mobile Gaps
- **Security**: Secrets are in `.env` (gitignored); `JWT_SECRET` HS256 pinned; Helmet + CORS + rate limits active.
- **Performance**: Web bundle (`index.js`) is ~699 kB (can be code-split with `React.lazy` if needed).
- **Mobile**: Sub-nav (`MatchSubNav`) scrolls horizontally; `360px` layout works with mobile tabs (`commentary`, `analytics`, `fan`).

## 6. Phased Upgrade Plan
- **Phase 1**: Guest Mode (optional guest browsing + clear sign-in prompt for predictions/chat, preserving `CONTRACT.md` auth rules).
- **Phase 2**: UI/UX Polish & Push Subscribe Toggle (add explicit user-triggered Wicket Push toggle in UI, refine mobile-first spacing).
- **Phase 3**: Final Hardening, Documentation & Verification.

## 7. Final Upgrade Verification
- **Guest Access & Auth**:
  - `POST /api/matches/:id/predictions`, `POST /api/matches/:id/chat`, `POST /api/matches/:id/push/subscribe`, and `POST /api/matches/:id/push/unsubscribe` require `requireAuth`.
  - **Contract Conflict Reported**: `POST /api/matches/:id/ask` remains public + rate-limited (`Auth: none, rate limited`) per `docs/CONTRACT.md`, which outranks the guest-auth restriction.
- **Mobile-First & Bundle Optimization**:
  - Added fixed mobile bottom navigation (`md:hidden`) with `safe-area-inset-bottom` in `apps/web/src/App.tsx`.
  - Code-split `ScorecardPage`, `SquadsPage`, `TimelinePage`, `PlayerComparisonPage`, `PostMatchPage`, and `AdminPage` via `React.lazy` + `Suspense`.
- **Manual Verification Still Required**:
  - Browser responsive checks across `320`–`1440px` viewports, 50-client WS load test (`npm run load`), 2-instance Redis Pub/Sub (`docker compose up`), live VAPID push delivery, and offline PWA scorecard toggle.
