# KrikBuzz Live — System Architecture (`ARCHITECTURE.md`)

## 1. System Architecture Diagram

![KrikBuzz Live — System & Deployment Architecture](docs/images/krikbuzz-system-architecture.jpg)

![KrikBuzz Live — Real-Time Delivery & Replay Pipeline](docs/images/krikbuzz-realtime-pipeline.jpg)

```mermaid
flowchart LR
  subgraph Client["Frontend (Vercel — React + Vite)"]
    UI["Match Centre / Scorecard / Timeline / Admin"]
    WSClient["useMatchStream (WS + REST gap fill)"]
  end

  subgraph Backend["Backend (Render — Node.js 22 + Express + ws)"]
    API["REST Controllers (/api/*)"]
    WSHub["WebSocket Hub (/ws)"]
    Sim["SimulatorManager (demo, demo-2)"]
    Reducer["Pure applyDelivery() (@krikbuzz/shared)"]
    Bus["EventBus (InMemory / optional Redis)"]
    AI["AiService (Gemini optional + fallback)"]
  end

  subgraph Data["Database (Neon PostgreSQL)"]
    PG["PostgreSQL + Prisma 7 (@prisma/adapter-pg)"]
  end

  UI -->|HTTPS REST| API
  WSClient <-->|WSS /ws?matchId=...&since=...| WSHub
  Sim --> Reducer --> PG
  Sim -->|after commit| Bus --> WSHub
  Sim -.->|async, non-blocking| AI
  API --> PG
  WSHub -->|replay cache / since=| PG
```

## 2. Monorepo Structure
- **`packages/shared`**: Pure, I/O-free TypeScript domain logic (`applyDelivery`, `formatOvers`, `getBallInOver`, `getDeliveryDisplayLabel`, `isLegalDelivery`, `isAllowedDismissal`, DLS approximations, win probability, match pulse) and Zod schemas shared by API and Web.
- **`apps/api`**: Express 5 HTTP server, native `ws` hub mounted on the same HTTP server, Prisma 7 client with `@prisma/adapter-pg`, leader-leased `SimulatorManager`, `EventBus`, `AiService`, RBAC auth (`JWT` + `bcryptjs`), and admin ops console API (`/api/admin/*`).
- **`apps/web`**: React 19 + Vite 6 + Tailwind CSS 4 SPA with TanStack Query, React Router 7, Recharts, responsive mobile drawer/bottom nav, and light/dark theme tokens.

## 3. Data Model Overview (PostgreSQL via Prisma 7)
- **Identity & Access**: `User` (`FAN | ADMIN`), `UserSubscription`, `PaymentTransaction`, `PaymentWebhookEvent` (live payments disabled).
- **Teams & Squads**: `Team`, `Player` (`@@unique([teamId, jerseyNumber])`), `CoachingStaff`.
- **Match & Ball History**: `Match` (`demo`, `demo-2`, `lastSeq`), `Game` (`cycle`, `seed`), `Innings` (`runs`, `wickets`, `legalBalls`, `target`), `Delivery` (`@@unique([matchId, seq])`, `@@unique([inningsId, over, deliveryIndex])`, `isLegal`, `extraType`, `stateAfter`).
- **Real-Time & Fan Features**: `OverWindow`, `Prediction`, `ChatMessage`, `Insight`, `MatchInterruption`, `PostMatchPresentation`, `PushSubscription`, `SimulatorLease`.
- **Operations & Audit**: `AdminAuditLog`, `SystemSetting`.

## 4. Key Engineering Choices & Trade-offs
| Choice | Reason | Trade-off |
|---|---|---|
| Pure `applyDelivery` in `@krikbuzz/shared` | Same reducer powers simulator, restart recovery, analytics, and 1,000-game property tests | Requires keeping reducer free of I/O |
| PostgreSQL as source of truth + `seq` replay | Guarantees zero lost/duplicated deliveries across reconnects and crashes | Replay queries hit Postgres unless cached (mitigated by 200-ball in-memory cache in `hub.ts`) |
| `@prisma/adapter-pg` with `PoolConfig` | Stable TCP pooling on long-running servers (resolved prior `@prisma/adapter-neon` WebSocket TLS crash) | Cold-start connection latency (handled via `connectionTimeoutMillis: 15000`) |
| Optional `InMemoryEventBus` vs `RedisEventBus` | Zero extra cost for single-instance Render showcase; clean interface for multi-instance Redis Pub/Sub later | Single-instance memory bus does not fan out across multiple API replicas without Redis |
| Leader lease (`simulator_lease`) + idempotency key | Prevents duplicate ticks across restarts or multiple instances | Adds lightweight lease/idempotency queries per tick |
| Optional Gemini AI with deterministic fallback | Commentary, summaries, and Ask never block ball delivery or fail when `GEMINI_API_KEY` is unset | Template commentary is less varied than LLM output when AI is disabled |

## 5. Deployment Architecture
- **Vercel**: Hosts static `apps/web/dist` behind global CDN; `apps/web/vercel.json` rewrites SPA routes to `/index.html`.
- **Render**: Runs single Node.js 22 web service (`render.yaml`) serving both REST (`/api/*`) and WebSocket (`/ws`) on `PORT`, with liveness check at `/api/health/live`.
- **Neon**: Existing managed PostgreSQL database (`DATABASE_URL` pooled for runtime).

## 6. Known Free-Tier Limitations
- **Render free-tier sleeping**: Idle free web services sleep after 15 minutes without inbound requests, pausing the simulator until woken by the next request.
- **Neon free-tier compute**: Auto-suspends on inactivity; continuous 24/7 simulation consumes free-tier compute hours.
- **Optional features**: Redis Pub/Sub, Gemini AI enrichment, and Web Push gracefully degrade when their env vars are unset.
