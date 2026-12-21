import { createHmac } from "node:crypto";
import {
  COOLDOWN_MS,
  FAILURE_THRESHOLD,
  MAX_ATTEMPTS,
  type CircuitState,
  type DeliveryStatus,
  type Endpoint,
  type TimelineEntry,
} from "@/lib/studio-data";

export type DispatchEndpoint = Endpoint & {
  signingSecret: string;
  target_url: string;
};

export type DispatchInput = {
  endpoint: DispatchEndpoint;
  eventType: string;
  payload: Record<string, string | number>;
  attempt: number;
  target: URL;
  signal: AbortSignal;
};

export type DispatchResult = {
  signature: string;
  status: DeliveryStatus;
  attempt: number;
  httpStatus: number | null;
  latencyMs: number | null;
  responseBody: string | null;
  timeline: TimelineEntry[];
  endpoint: Endpoint;
};

function sign(secret: string, body: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function withoutSecret(
  endpoint: DispatchEndpoint,
  patch: Pick<Endpoint, "circuit" | "failures" | "lastFailureAt">,
): Endpoint {
  return {
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    circuit: patch.circuit,
    failures: patch.failures,
    threshold: endpoint.threshold,
    lastFailureAt: patch.lastFailureAt,
    isActive: endpoint.isActive,
  };
}

export async function dispatch(input: DispatchInput): Promise<DispatchResult> {
  const { endpoint, eventType, payload, attempt, target, signal } = input;
  const body = JSON.stringify({ eventType, payload });
  const signature = sign(endpoint.signingSecret, body);

  let circuit: CircuitState = endpoint.circuit;

  // Circuit breaker gate: an open circuit holds deliveries until its cooldown
  // has elapsed, then admits a single half-open probe.
  if (circuit === "open") {
    const lastFailure = endpoint.lastFailureAt
      ? Date.parse(endpoint.lastFailureAt)
      : 0;
    if (Date.now() - lastFailure < COOLDOWN_MS) {
      return {
        signature,
        status: "retrying",
        attempt,
        httpStatus: null,
        latencyMs: null,
        responseBody: null,
        timeline: [{ label: "Circuit open — delivery held", httpStatus: null }],
        endpoint: withoutSecret(endpoint, {
          circuit,
          failures: endpoint.failures,
          lastFailureAt: endpoint.lastFailureAt,
        }),
      };
    }
    circuit = "half-open";
  }

  const recoveringFromOpen = circuit === "half-open" && endpoint.circuit === "open";

  const startedAt = Date.now();
  let httpStatus: number | null = null;
  let responseBody: string | null = null;
  let latencyMs: number | null = null;
  let succeeded = false;

  try {
    const response = await fetch(target, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "hookpulse/1.0",
        "x-hookpulse-signature": signature,
        "x-hookpulse-event": eventType,
      },
      body,
      signal,
    });
    latencyMs = Date.now() - startedAt;
    httpStatus = response.status;
    responseBody = await response.text();
    succeeded = response.ok;
  } catch {
    latencyMs = Date.now() - startedAt;
    httpStatus = null;
    responseBody = null;
    succeeded = false;
  }

  // Circuit state transitions.
  let failures = endpoint.failures;
  let lastFailureAt = endpoint.lastFailureAt;

  if (succeeded) {
    circuit = "closed";
    failures = 0;
    lastFailureAt = null;
  } else {
    failures += 1;
    if (failures >= FAILURE_THRESHOLD) {
      circuit = "open";
      lastFailureAt = new Date().toISOString();
    } else if (circuit === "half-open") {
      circuit = "open";
      lastFailureAt = new Date().toISOString();
    }
  }

  const updatedEndpoint = withoutSecret(endpoint, {
    circuit,
    failures,
    lastFailureAt,
  });

  const status: DeliveryStatus = succeeded
    ? "delivered"
    : attempt >= MAX_ATTEMPTS
      ? "dead"
      : "retrying";

  const label = succeeded
    ? recoveringFromOpen
      ? "Delivered on half-open probe"
      : "Delivered"
    : attempt >= MAX_ATTEMPTS
      ? `Attempt ${attempt} rejected — dead letter`
      : `Attempt ${attempt} rejected`;

  return {
    signature,
    status,
    attempt,
    httpStatus,
    latencyMs,
    responseBody,
    timeline: [{ label, httpStatus }],
    endpoint: updatedEndpoint,
  };
}
