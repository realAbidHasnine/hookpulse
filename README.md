# HookPulse

**Resilient Outbound Webhook Gateway, Circuit-Breaker Dispatcher & Live Replay Studio**  
Built as a **Next.js** app on **AWS Amplify Gen 2**. There is no Java service. Ingestion, delivery, retries, and the dashboard all live in this TypeScript project.

---

## Problem & Solution
SaaS teams integrating payment, commerce, or developer webhooks lose events and waste hours debugging when downstream endpoints experience transient `5xx` outages, rate-limit spikes, or HMAC signature mismatches.

**HookPulse** provides:
- **Serverless Ingestion:** Next.js route handlers sign payloads (`HMAC-SHA256`), persist events, and queue deliveries.
- **Fault-Tolerant Delivery & Replay:** Exponential backoff retries, circuit-breaker protection, and 1-click dead-letter replay.
- **Live Inspector & Flaky Target Simulator:** A Next.js dashboard with Amplify Cognito auth and a built-in mock endpoint (`Healthy`, `Flaky 503`, `Down 500`) to test retries in real time.

## Architecture

```text
[Next.js App Router]
   ├── UI (Amplify Gen 2 + Cognito)
   ├── Route handlers
   │     ├── POST /api/v1/webhooks/ingest
   │     ├── POST /api/v1/webhooks/replay
   │     └── GET  /api/v1/events
   └── Delivery worker (TypeScript)
         └── Outbound HTTPS + HMAC-SHA256 + circuit breaker