# KrikBuzz Live — API & Domain Contract (`docs/CONTRACT.md`)

> **Note:** `docs/PROBLEM_STATEMENT.md` was not present in the workspace when this contract was initialized. All `[PROVISIONAL]` items from the master prompt are adopted as the baseline contract below. If `docs/PROBLEM_STATEMENT.md` is provided later, any differences will be reconciled here before further implementation.

## 1. Error Envelope
All HTTP error responses return JSON:
```json
{
  "error": {
    "code": "STRING_CODE",
    "message": "Human-readable message"
  }
}
```
Standard status codes: `400` (invalid input / Zod validation), `401` (missing or invalid token / bad login), `403` (wrong role), `404` (unknown match or route), `409` (duplicate / locked resource), `422` (abusive chat), `429` (rate limited, with `Retry-After`), `503` (DB down on health check).

## 2. Core Contract Endpoints (11 Routes)
1. `GET /api/health` (Auth: none)
   - `200`: `{ "status": "ok", "db": "up", "simulator": { "running": boolean, "lastSeq": number, "lastBallAt": string | null } }`
   - `503`: DB down
2. `POST /api/auth/signup` (Auth: none)
   - Body: `{ name, email, password }` (`password` ≥ 8 chars, ≤ 72 bytes)
   - `201`: `{ token, user: { id, name, email, role } }`
   - `409`: Email already used
3. `POST /api/auth/login` (Auth: none)
   - Body: `{ email, password }`
   - `200`: `{ token, user: { id, name, email, role } }`
   - `401`: Same generic message for unknown email or wrong password
4. `GET /api/matches` (Auth: none)
   - `200`: `{ matches: [{ id, title, status, teams, score, lastSeq }] }`
5. `GET /api/matches/:id/balls?since=N` (Auth: none)
   - Query: `since` integer ≥ 0 (default `0`)
   - `200`: `{ matchId, balls: [Ball], lastSeq, hasMore }` (`seq > N`, ascending, max 1000)
   - `400` / `404`
6. `WS /ws?matchId=&since=N` (Auth: none, read-only)
   - Ball frames `{ type: "ball", ...Ball }` (replay then live). Close `1008` on bad params.
   - Omitted `since` = live only; `since=0` = everything retained. `[PROVISIONAL]`
   - `&channels=all` adds `commentary_update`, `analytics`, `chat`, `leaderboard`, `over_locked` frames (no `seq`).
7. `POST /api/matches/:id/predictions` (Auth: `FAN`)
   - Body: `{ bucket }` for the next open over
   - `201`: `{ prediction: { id, innings, over, bucket } }`
   - `409`: Duplicate or locked
8. `GET /api/matches/:id/leaderboard` (Auth: none)
   - `200`: `{ leaderboard: [{ rank, userId, name, points, exact, adjacent }] }`
9. `POST /api/matches/:id/chat` (Auth: `FAN`)
   - Body: `{ message }` (1–280 chars)
   - `201`: `{ message: { id, userName, body, createdAt } }`
   - `422`: Abusive; `429`: Rate limited (5 messages / 10s / user `[PROVISIONAL]`)
10. `POST /api/matches/:id/ask` (Auth: none, rate limited)
    - Body: `{ question }` (1–300 chars)
    - `200`: `{ answer, grounded, facts }`
    - `429`: Rate limited
11. `POST /api/matches/:id/simulate` (Auth: `ADMIN`)
    - Body: `{ action: "start" | "stop" | "reset" }`
    - `200`: `{ status, lastSeq }`
    - `401` / `403`

## 3. Additive UI Endpoints
- `GET /api/auth/me` (Auth: Bearer)
- `GET /api/matches/:id` (Snapshot + scorecard)
- `GET /api/matches/:id/analytics` (Run flow, batters/bowlers, win prob, pulse, turning points)
- `GET /api/matches/:id/chat` (Recent chat messages)
- `GET /api/matches/:id/predictions/me` (Current user's predictions)

## 4. `Ball` Payload `[PROVISIONAL]`
```json
{
  "seq": 1042,
  "matchId": "demo",
  "cycle": 3,
  "innings": 2,
  "over": 14,
  "ball": 3,
  "striker": { "id": "..", "name": ".." },
  "nonStriker": { "id": "..", "name": ".." },
  "bowler": { "id": "..", "name": ".." },
  "batterRuns": 4,
  "extraRuns": 0,
  "extraType": null,
  "totalRuns": 4,
  "isLegal": true,
  "isFreeHit": false,
  "wicket": null,
  "commentary": "..",
  "score": { "runs": 121, "wickets": 4, "overs": "14.3", "target": 168 },
  "timestamp": "ISO-8601"
}
```
- `wicket` when present: `{ type, playerOut, fielder }`.
- `over` is zero-based in storage and in output (until reconciled with `PROBLEM_STATEMENT.md` if different).

## 5. Predictions `[PROVISIONAL]`
- Buckets: `0-3`, `4-6`, `7-9`, `10-12`, `13+`
- Points: exact `10`, adjacent `5`, else `0`
- Over cut short by innings end is scored on runs made; over that never starts is `VOID`.
