# KrikBuzz Live

**Every Ball. Every Fan. Every Moment.**

A real-time, AI-assisted live cricket match centre built as an npm-workspaces TypeScript monorepo (`packages/shared`, `apps/api`, `apps/web`) with React, Vite, Express, native WebSockets (`ws`), Prisma 7, PostgreSQL (Neon), and optional Google Gemini / Redis.

> **Simulation Notice:** Live demo matches (`demo`: Royal Challengers Bengaluru vs Chennai Super Kings; `demo-2`: Mumbai Indians vs Kolkata Knight Riders) are simulated deterministically using a pure scoring reducer and are clearly labelled as IPL 2025 Simulation Series data. No real-world live scores are fabricated.

## Deployment Architecture
- **Frontend (`apps/web`)**: Vercel (React + Vite static SPA with [apps/web/vercel.json](apps/web/vercel.json) rewrite)
- **Backend (`apps/api`)**: Render (Node.js 22 + Express + WebSockets `/ws` using [render.yaml](render.yaml))
- **Database**: Neon PostgreSQL (existing database — Prisma 7 + `@prisma/adapter-pg`)
- **Optional**: `REDIS_URL` (multi-instance Pub/Sub), `GEMINI_API_KEY` (AI enrichment), `VAPID_*` (Web Push)

See [ARCHITECTURE.md](ARCHITECTURE.md) for system diagrams, data model, and trade-offs, and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Render + Vercel setup.

## Local Setup (Windows PowerShell)

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct), `JWT_SECRET` (min 16 chars), and optionally `GEMINI_API_KEY`. Never commit `.env`.
2. Install & build:
   ```powershell
   npm ci
   npm run build
   ```
3. Run API & Web:
   ```powershell
   npm run dev:api
   npm run dev:web
   ```
4. **Database caution**: Only run `prisma migrate deploy` / `db push` or `seed` on a fresh database or with explicit approval.

## Key Endpoints & Contracts
- Liveness health: `GET /api/health/live`
- Readiness health: `GET /api/health`
- WebSocket stream: `WS /ws?matchId=<id>&since=<seq>&channels=all`
- Matches & replay: `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`
- Scorecards, squads, timeline, analytics, predictions, chat, Ask the Match, admin ops (`/api/admin/*`)

## Testing

- Unit & 1,000-game property tests: `npm test`
- Production build: `npm run build`
- 50-client WebSocket load test: `npm run load -- ws://localhost:3001`
- End-to-end smoke test: `npm run smoke -- http://localhost:3001`

## Free-Tier Limitations
- Render free web services sleep after 15 minutes without inbound requests, pausing the simulator until the next request wakes the container.
- Neon free-tier compute auto-suspends on inactivity (`connectionTimeoutMillis: 15000` handles cold starts). Continuous 24/7 simulation consumes free-tier compute hours.
- Pause simulators from **Admin → Match Operations → Stop All Simulators** when not showcasing.
