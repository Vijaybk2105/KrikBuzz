# KrikBuzz Live — Deployment & Showcase Checklist (`docs/CHECKLIST.md`)

## Pre-Deploy Build Fixes
- [x] Root `package.json` pins `"engines": { "node": "22.x" }`
- [x] `.node-version` pins `22`
- [x] `render.yaml` uses `npm ci --include=dev` and `NODE_VERSION: 22`
- [x] `packages/shared/tsconfig.json` removes `composite: true`
- [x] `.gitignore` ignores `*.tsbuildinfo`
- [x] `packages/shared/tsconfig.tsbuildinfo` deletion is staged for removal from Git
- [x] Clean build (`packages/shared` → `prisma:generate` → `apps/api`) and `npm test` pass locally

## Core Functional Requirements
- [ ] Two independent demo matches (`demo` and `demo-2`) with IPL 2025 squads & unique jersey numbers (pending live deployed verification)
- [x] Pure scoring reducer (`applyDelivery`) with legal/illegal delivery numbering (`WD`/`NB` badges) — unit & property tests passed
- [x] Commentary direction corrected (`Bowler to Batter`) — unit test passed
- [x] Score prediction (`POST /api/matches/:id/predictions`) and chat allow both `FAN` and `ADMIN`; guests get `401` — RBAC unit tests passed
- [x] Admin Operations Centre (`/admin`, `/api/admin/*`) protected by `requireAuth` + `requireRole('ADMIN')` — RBAC unit tests passed
- [ ] Mobile navigation drawer, compact header, responsive scorecards & admin KPIs (pending manual viewport verification)
- [ ] Light and dark themes preserved (pending manual browser verification)

## Production Verification (Pending Deploy)
- [ ] Render API live URL responds `200` on `GET /api/health/live`
- [ ] `GET /api/health` returns `db: "up"`, `simulator.running: true`, `simulator.degraded: false`
- [ ] Vercel frontend live URL loads with `VITE_API_URL` and `VITE_WS_URL` set (no secrets)
- [ ] `WEB_ORIGINS` on Render matches exact Vercel origin (CORS + WS upgrade pass)
- [ ] Signup and login work in incognito browser
- [ ] Both `demo` and `demo-2` advance independently over WebSocket
- [ ] Replay-to-live handoff has zero gaps or duplicates (`50` concurrent clients)
- [ ] Commentary & timeline display `WD`/`NB` without `over.ball` numbers
- [ ] Predictions & leaderboard work for both `FAN` and `ADMIN`
- [ ] Chat moderation (`422`) and rate limit (`429`) verified
- [ ] Ask the Match answers from persisted match data
- [ ] Admin routes return `401`/`403` to non-admins
- [ ] Mobile responsiveness & light/dark themes verified on deployed site
