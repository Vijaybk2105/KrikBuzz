# KrikBuzz Live — Audit Report (`AUDIT_REPORT.md`)

## 1. Unique Jersey Numbers
- **Schema**: Added `@@unique([teamId, jerseyNumber])` on `players` in `apps/api/prisma/schema.prisma`, enforced in PostgreSQL (Neon).
- **Seed**: All 4 fictional teams (`Aurelia Strikers`, `Zephyr Titans`, `Solstice Royals`, `Vortex Knights`) have 11 players each with unique jersey numbers (`7, 18, 45, 10, 33, 99, 12, 24, 55, 77, 93`). Different teams reuse numbers independently.

## 2. Actual Team Names & Multi-Match Centre (Max 2 Demo Matches)
- **Database**: `Match` stores `team1Id`, `team2Id`, `venue`, `seriesName`, and `isDemo`.
- **Matches**:
  1. `demo`: **Aurelia Strikers** vs **Zephyr Titans** (Aurelia National Stadium)
  2. `demo-2`: **Solstice Royals** vs **Vortex Knights** (Solstice Oval)
- **API**:
  - `GET /api/matches` returns at most 2 demo matches (`where: { isDemo: true }, take: 2`).
  - `GET /api/matches/:id/squads` returns only the 2 teams participating in `:id`.
  - `SimulatorManager` runs `MatchSimulator('demo')` and `MatchSimulator('demo-2')` independently, each with its own `simulator_lease` row, `lastSeq`, `InningsState`, and `MatchInterruption` check.
- **UI**: `MatchCentrePage` at `/` displays up to 2 match cards with actual team names, scores, overs, status, venue, and series; all match routes use dynamic `:id` from `useParams()`.

## 3. Verification Results
- `npm run build`: Passed (`packages/shared`, `apps/api`, `apps/web`).
- `npm test` (Vitest): **14/14 tests passed** across 4 test files:
  - `packages/shared/tests/dls.test.ts` (3/3)
  - `packages/shared/tests/scoring.test.ts` (4/4, including 1,000 seeded games)
  - `apps/api/tests/auth.test.ts` (5/5)
  - `apps/api/tests/phase3.test.ts` (2/2)

## 4. UI Fixes, Match Navigation & Live Animations
- **Match Sub-Navigation**: Added `MatchSubNav` in `apps/web/src/App.tsx` for `/match/:id` (`Overview`, `Scorecard`, `Squads`, `Coaching Staff`, `Post-Match`) with dynamic `:id` routing.
- **Win Probability & Scoreboard Team Names**: `GET /api/matches/:id/analytics` now returns `battingTeamName` and `bowlingTeamName` from PostgreSQL; `ScoreStrip` and `AnalyticsPanel` display actual team names instead of generic `Batting` / `Bowling`.
- **Live FOUR, SIX & WICKET Animations**: `useMatchStream` tracks `celebration` only for fresh live deliveries (never on replay/refresh), triggering `animate-celebration` CSS keyframe overlays in `ScoreStrip` (with `prefers-reduced-motion` support).
- **Build & Tests**: `npm run build` passed; `npm test` passed (**14/14** tests).

## 5. Phase 10: Interactive Match Timeline & Player Statistics Comparison
- **Backend** (`apps/api/src/routes/timeline.ts`):
  - `GET /api/matches/:id/timeline?innings=&eventType=`: Chronological timeline derived from persisted `Delivery` and `MatchInterruption` records.
  - `GET /api/matches/:id/overs`: Over-by-over breakdown and turning points.
  - `GET /api/matches/:id/players` & `GET /api/matches/:id/players/compare?player1=&player2=`: Match-isolated player selection and side-by-side batting/bowling stats (`N/A` when not applicable) + AI/deterministic comparison summary.
- **Frontend**:
  - `apps/web/src/features/runflow/TimelinePage.tsx`: Innings & event-type filters, turning points, over-by-over cards, and color-coded chronological events.
  - `apps/web/src/features/players/PlayerComparisonPage.tsx`: Two-player selector, side-by-side stats table, Recharts bar chart, and comparison summary.
  - Wired into `MatchSubNav` and routes (`/match/:id/timeline`, `/match/:id/compare`) in `apps/web/src/App.tsx`.
- **Build & Tests**: `npm run build` passed; `npm test` passed (**14/14** tests).
