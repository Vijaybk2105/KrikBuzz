# KrikBuzz Live — Production Deployment Guide

## 1. Architecture Summary
- **Web (`apps/web`)**: React + Vite SPA deployed to **Vercel** (static CDN).
- **API (`apps/api`)**: Node.js + Express + `ws` deployed to **Render** (Docker or Node runtime).
- **Database**: **Neon** PostgreSQL (`DATABASE_URL` pooled for runtime, `DIRECT_URL` direct for migrations).
- **Pub/Sub (optional multi-instance)**: Managed **Redis** (`REDIS_URL`). When unset, single-instance uses `InMemoryEventBus` and non-leader instances fall back to 1s DB polling.
- **AI**: Google **Gemini** API (`GEMINI_API_KEY`, server-side only).
- **Push Notifications**: Web Push with VAPID keys (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).

## 2. Database Setup (Neon)
1. Use the **pooled** connection string for `DATABASE_URL` and the **direct** connection string for `DIRECT_URL`.
2. Apply schema changes safely from a machine with access to `DIRECT_URL`:
   ```powershell
   npx prisma db push --config apps/api/prisma.config.ts
   ```
   (Use `prisma migrate deploy` once baseline SQL migrations are committed.)
3. Seed initial fictional squads, demo matches (`demo`, `demo-2`), and admin user only on an empty database:
   ```powershell
   npm run prisma:seed --workspace=apps/api
   ```
4. **Operational caveats**: Neon free-tier compute auto-suspends on inactivity (`connectionTimeoutMillis: 15000` handles cold starts). Continuous 24/7 simulation keeps Neon awake and consumes free-tier CU-hours; monitor Neon usage regularly.

## 3. API Deployment (Render)
1. Connect the repository to Render using [render.yaml](../render.yaml) (or manually configure a Web Service).
2. Health check path: `/api/health/live` (instant liveness, never sleeps/restarts on a transient DB hiccup). Monitor `/api/health` externally for `db`, `redis`, and `simulator` readiness.
3. Set all `sync: false` environment variables in the Render dashboard. Never commit `.env`.
4. **Free-tier caveat**: Render free services sleep after 15 min without inbound traffic, pausing the simulator. Configure an external uptime ping against `/api/health` every 5–10 min, or use a paid always-on instance for live demos/judging.

## 4. Web Deployment (Vercel)
1. Root directory: `apps/web` (or monorepo root with build `npm run build --workspace=packages/shared && npm run build --workspace=apps/web` and output `apps/web/dist`).
2. `apps/web/vercel.json` handles SPA rewrites to `/index.html`.
3. Set **public-only** env vars (never put secrets in `VITE_*`):
   - `VITE_API_URL`: `https://<your-render-api-domain>`
   - `VITE_WS_URL`: `wss://<your-render-api-domain>`
4. Add your Vercel origin to `WEB_ORIGINS` on Render (comma-separated if multiple).

## 5. Multi-Instance Local Run (Docker + Redis)
When Docker Desktop is installed:
```powershell
docker compose up --build
```
This starts Redis (`6379`) plus `api-1` (`3001`) and `api-2` (`3002`) connected via `REDIS_URL=redis://redis:6379`.

## 6. Post-Deploy Verification
```powershell
npm run smoke -- https://<your-render-api-domain>
npm run load -- wss://<your-render-api-domain> 50 60 demo
```
Check:
- `GET /api/health` returns `200` with `db: "up"`, `simulator.running: true`, `simulator.degraded: false`.
- `GET /api/matches` returns `demo` and `demo-2`.
- Signup, login, scorecard, squads, timeline, comparison, chat, Ask the Match, and admin `403`/`200` all behave as documented.

## 7. Rollback Procedure
- **Render**: Redeploy the previous healthy deploy from the Render dashboard.
- **Vercel**: Promote the previous production deployment in Vercel Deployments.
- **Database**: Keep migrations strictly additive/backward-compatible so code rollbacks do not require destructive DB rollbacks.
