# KrikBuzz Live — Production Deployment Guide (Vercel + Render + Neon)

## 1. Architecture Summary
- **Web (`apps/web`)**: React + Vite SPA deployed to **Vercel** (static CDN).
- **API (`apps/api`)**: Node.js 22 + Express + `ws` deployed to **Render** via [render.yaml](../render.yaml).
- **Database**: Existing **Neon** PostgreSQL (`DATABASE_URL` pooled for runtime, `DIRECT_URL` direct only when migrations are approved).
- **Pub/Sub (optional multi-instance)**: Managed **Redis** (`REDIS_URL`). When unset, single-instance uses `InMemoryEventBus`.
- **AI (`GEMINI_API_KEY`)**: Optional server-side Google Gemini integration; deterministic fallback runs automatically when unset or rate-limited.
- **Push (`VAPID_*`)**: Optional Web Push notifications.

## 2. Database Rules (Neon)
- Reuse the **existing Neon database**.
- Use the **pooled** connection string for `DATABASE_URL` and the **direct** connection string for `DIRECT_URL`.
- Do **not** delete, reset, recreate, seed, or run `prisma db push` / `prisma migrate deploy` without explicit approval.
- Neon free-tier compute auto-suspends on inactivity (`connectionTimeoutMillis: 15000` handles cold starts).

## 3. API Deployment (Render)
1. Connect the repository to Render using [render.yaml](../render.yaml) (or configure a Web Service manually with Node `22`).
2. Node.js version: `22.x` (pinned via root `package.json` `engines.node`, `.node-version`, and `NODE_VERSION=22` in `render.yaml`).
3. Build command (must include devDependencies because `NODE_ENV=production` skips `@types/*`, `prisma`, and `typescript`):
   ```
   npm ci --include=dev && npm run build --workspace=packages/shared && npm run prisma:generate --workspace=apps/api && npm run build --workspace=apps/api
   ```
4. Start command: `node apps/api/dist/index.js`
5. Health check path: `/api/health/live` (instant liveness check, does not fail on transient DB hiccups).
6. Set required environment variables in the Render dashboard (never commit `.env`):
   - `NODE_VERSION=22`
   - `NODE_ENV=production`
   - `DATABASE_URL` (Neon pooled)
   - `JWT_SECRET` (min 16 chars)
   - `WEB_ORIGINS` (exact Vercel origin, e.g. `https://your-app.vercel.app`, no trailing slash)
   - Optional: `DIRECT_URL`, `TICK_MS=2500`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `AI_RPM=10`, `AI_RPD=200`, `REDIS_URL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
7. **Free-tier caveat**: Render free services sleep after 15 minutes without inbound traffic, pausing the simulator until the next request wakes the service.

## 4. Web Deployment (Vercel)
1. Root directory: repository root (`.`).
2. Install command: `npm ci`
3. Build command: `npm run build --workspace=packages/shared && npm run build --workspace=apps/web`
4. Output directory: `apps/web/dist`
5. [apps/web/vercel.json](../apps/web/vercel.json) handles SPA rewrites to `/index.html`.
6. Set **public-only** env vars (never put secrets in `VITE_*`):
   - `VITE_API_URL`: `https://<your-render-api-domain>`
   - `VITE_WS_URL`: `wss://<your-render-api-domain>`

## 5. Multi-Instance Local Run (Docker + Redis)
When Docker Desktop is installed:
```powershell
docker compose up --build
```

## 6. Post-Deploy Verification
```powershell
npm run smoke -- https://<your-render-api-domain>
npm run load -- wss://<your-render-api-domain> 50 60 demo
```
Verify in an incognito browser:
- `GET /api/health/live` returns `200 { status: "ok" }`.
- `GET /api/health` returns `200` with `db: "up"`, `simulator.running: true`, `simulator.degraded: false`.
- `GET /api/matches` returns `demo` and `demo-2`.
- Signup, login, scorecard, squads, timeline, comparison, chat, Ask the Match, predictions, and admin `403`/`200` all behave as documented.
