# KrikBuzz Live

**Every Ball. Every Fan. Every Moment.**

A real-time, AI-assisted live cricket match centre built with TypeScript, React, Express, WebSockets, Prisma 7, PostgreSQL (Neon), and Google Gemini.

## Architecture

```
Simulator (single leader via simulator_lease)
  └─> pure applyDelivery(state, delivery) reducer
       └─> DB Transaction (delivery + innings + match.lastSeq + over_windows)
            └─> commit
                 └─> EventBus (in-process) ──> WS Hub (REPLAYING -> LIVE) ──> Clients
```

## Setup (Windows PowerShell)

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct), `JWT_SECRET`, and optionally `GEMINI_API_KEY`.
2. Install & build:
   ```powershell
   npm install
   npm run build
   ```
3. Run migrations & seed:
   ```powershell
   npm run prisma:migrate --workspace=apps/api
   npm run prisma:seed --workspace=apps/api
   ```
4. Start API & Web:
   ```powershell
   npm run dev:api
   npm run dev:web
   ```

## Testing

- Unit & 1,000-game property tests: `npm test`
- 50-client WebSocket load test: `npm run load -- ws://localhost:3001`
- End-to-end smoke test: `npm run smoke -- http://localhost:3001`

## Scaling to 100,000 Concurrent Fans

1. **Leader-only simulation**: Only one API instance holds `simulator_lease` and writes deliveries to PostgreSQL.
2. **Swap `InMemoryEventBus` for Redis Pub/Sub**: Implement the `EventBus` interface (`publish`, `subscribe`) backed by Redis so any number of stateless WS edge instances can fan out committed balls.
3. **Edge WS & Read Replicas**: Terminate WebSockets across horizontally scaled Node/WS instances; serve `/balls?since=` replay queries from a Neon read replica or Redis ring buffer of the last 1,000 balls.
