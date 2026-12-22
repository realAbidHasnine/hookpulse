# HookPulse

**Resilient Outbound Webhook Gateway, Circuit-Breaker Dispatcher & Live Replay Studio**

Built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, and **AWS Amplify Gen 3** (Managed Postgres + Built-in Auth + PostgREST Data API).

---

## What This App Does

SaaS teams integrating payment, commerce, or developer webhooks lose events and spend hours debugging when downstream receivers suffer transient `5xx` outages, flaky responses, or signature mismatches.

**HookPulse** provides an authenticated webhook studio to sign, dispatch, inspect, protect, and replay outbound webhook deliveries:

### 1. Authentication & Per-User Workspaces
- **Email & Password Auth (Amplify Gen 3):** Users sign up and sign in via `@aws-amplifygen3/backend-client-js` against the Amplify Gen 3 auth service configured in `amplify.jsonc`.
- **Server-Verified API Routes:** Dashboard API routes verify the incoming session cookie via `createServerAuth` (`@aws-amplifygen3/auth-js/server`) and reject unauthenticated calls with `401`.
- **Per-User Isolation:** Endpoints and webhook deliveries are scoped to `owner_id` in Postgres with Row Level Security (`(select auth.uid()) = owner_id`). Each newly registered account is automatically seeded with three starter endpoints (`Payments`, `CRM`, and `Ledger`).

### 2. Live Delivery Inspector (`/`)
- **Send Test Events:** Dispatch signed webhook events (`payment.captured`, `payment.failed`, `order.created`, `invoice.finalized`) to any of your configured endpoints.
- **HMAC-SHA256 Signing:** Every outbound delivery is signed using the endpoint's signing secret (`x-hookpulse-signature: t=<timestamp>,v1=<hex>`).
- **Status Tracking & Filtering:** View live counts and filter deliveries across `All`, `Queued`, `Retrying`, `Dead letter`, and `Delivered`.
- **Delivery Details & Replay:** Inspect the delivery UUID, attempt counter (`attempt / 5`), HTTP status, HMAC signature, JSON payload, last response body, and full attempt timeline. Replay any `retrying` or `dead` delivery in one click.

### 3. Endpoints & Circuit Breaker (`/endpoints`)
- **Per-Endpoint Circuit Protection:** Each destination tracks consecutive failures in a failure window (`3` consecutive failures trip the circuit to `open`).
- **Cooldown & Half-Open Recovery:** An `open` circuit holds new deliveries for `10s` instead of hammering a failing target, then admits a `half-open` probe. A successful probe closes the circuit and resets failures; a failed probe re-opens it.
- **Manual Reset:** Operators can manually close an open circuit or reset accumulated failures from the Endpoints board.

### 4. Built-in Target Simulator (`/simulator`)
- **Configurable Mock Receiver:** Switch `/api/v1/simulator/target` between three live modes:
  - **Healthy (`200`)** — accepts every delivery (`{"ok":true}`).
  - **Flaky (`503` / `200`)** — alternates between `503` and `200` using an atomic Postgres counter (`public.bump_simulator()`).
  - **Down (`500`)** — rejects every attempt (`{"error":"downstream"}`) so you can test circuit tripping and dead-lettering (`5` failed attempts).
- **Live Probing:** Fire direct probes at the simulator target, inspect the latest HTTP status and body, and review recent probe logs.

---

## Architecture

```text
[Next.js 16 App Router + Tailwind CSS v4]
 ├── Auth Gate & Shell (Amplify Gen 3 Auth — cookie/token session)
 │    ├── /            Live Inspector & Replay Studio
 │    ├── /endpoints   Endpoint Circuit-Breaker Board
 │    └── /simulator   Flaky/Down Target Simulator
 ├── Server Route Handlers (Session-verified via createServerAuth)
 │    ├── GET  /api/v1/endpoints
 │    ├── POST /api/v1/endpoints/[id]/reset
 │    ├── GET  /api/v1/events
 │    ├── POST /api/v1/webhooks/ingest
 │    ├── POST /api/v1/webhooks/replay
 │    ├── GET  /api/v1/simulator
 │    ├── POST /api/v1/simulator
 │    └── GET/POST /api/v1/simulator/target  (mock webhook receiver)
 ├── Webhook Delivery Engine (src/lib/webhook-engine.ts)
 │    └── Outbound fetch + HMAC-SHA256 signing + circuit breaker
 └── AWS Amplify Gen 3 Backend (amplify.jsonc + migrations/)
      ├── Managed Postgres (public.endpoint, public.webhook_event, public.simulator_config)
      └── Built-in Email/Password Auth
```

---

## Local Development

### Prerequisites
- **Node.js 22.12+** (tested on Node 24)
- **AWS CLI v2** with `aws amplifygen3`
- **Docker** (for the local Amplify Gen 3 Postgres + Auth stack)

### Run Locally

```bash
npm install
aws amplifygen3 local run
```

This starts the local Amplify Gen 3 backend container, applies `migrations/*.sql`, injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, and launches the Next.js dev server:

| Service | Local URL |
|---|---|
| HookPulse Web App | `http://localhost:3000` |
| Amplify Gen 3 Backend | `http://localhost:3001` |
| Local Postgres GUI | `http://localhost:54423` |
| Mailpit (Auth Emails) | `http://localhost:8025` |

Stop the local stack (preserving local database data):

```bash
aws amplifygen3 local stop
```

### Lint & Build Checks

```bash
npm run lint
npm run build
```

---

## Deployment (AWS Amplify Gen 3)

1. Create the Amplify Gen 3 app in a supported region (for example `us-east-1`):
   ```bash
   aws amplifygen3 create --region us-east-1 --git .
   ```
2. Deploy to the `preview` environment (provisions Postgres + Auth, runs migrations, and builds via `@aws-amplifygen3/adapter-nextjs`):
   ```bash
   aws amplifygen3 deploy --region us-east-1
   ```
3. After verifying the `preview` URL, deploy to `production`:
   ```bash
   aws amplifygen3 deploy --region us-east-1 -e production
   ```

---

## License

This project is licensed under the [MIT License](LICENSE).
