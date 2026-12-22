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
