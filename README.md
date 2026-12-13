# HookPulse

**Resilient Outbound Webhook Gateway, Circuit-Breaker Dispatcher & Live Replay Studio**  
Built with **AWS Amplify Gen 2** and **Quarkus Native (GraalVM on AWS Lambda + SQS + DynamoDB)**.

---

## Problem & Solution
SaaS teams integrating payment, commerce, or developer webhooks lose events and waste hours debugging when downstream endpoints experience transient `5xx` outages, rate-limit spikes, or HMAC signature mismatches.

**HookPulse** provides:
- **Sub-50ms Serverless Ingestion:** A GraalVM Native Quarkus API on AWS Lambda (`arm64`) that signs payloads (`HMAC-SHA256`), persists events to DynamoDB, and queues deliveries via Amazon SQS.
- **Fault-Tolerant Delivery & Replay:** Exponential backoff retries, `@CircuitBreaker` protection, and 1-click Dead-Letter Queue (DLQ) replay.
- **Live Inspector & Flaky Target Simulator:** An AWS Amplify Gen 2 web dashboard with Cognito auth and a built-in mock endpoint (`Healthy`, `Flaky 503`, `Down 500`) to test retries in real time.

## Architecture

```text
[Next.js + AWS Amplify Gen 2 UI] ──(Cognito Auth)──▶ [Amazon Cognito]
              │
              ▼
   [Lambda Function URL / API GW]
              │
              ▼
[Quarkus Native Engine (GraalVM arm64)]
   ├── POST /api/v1/webhooks/ingest  ──▶ [Amazon DynamoDB] + [Amazon SQS]
   ├── SQS Event Trigger             ──▶ Outbound HTTPS + HMAC-SHA256 + @CircuitBreaker
   └── POST /replay & GET /events    ──▶ Live Status & DLQ Redrive