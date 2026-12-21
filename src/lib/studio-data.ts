export type DeliveryStatus = "queued" | "delivered" | "retrying" | "dead";
export type CircuitState = "closed" | "half-open" | "open";
export type SimulatorMode = "healthy" | "flaky" | "down";

export type TimelineEntry = {
  label: string;
  httpStatus: number | null;
};

export type Delivery = {
  id: string;
  eventType: string;
  endpointId: string;
  attempt: number;
  maxAttempts: number;
  status: DeliveryStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  responseBody: string | null;
  signature: string;
  payload: Record<string, string | number>;
  timeline: TimelineEntry[];
};

export type Endpoint = {
  id: string;
  name: string;
  url: string;
  signingSecret: string;
  circuit: CircuitState;
  failures: number;
  threshold: number;
  lastFailureAt: string | null;
  isActive: boolean;
};

export type Probe = {
  id: string;
  mode: SimulatorMode;
  httpStatus: number;
  body: string;
};

export const EVENT_TYPES = [
  "payment.captured",
  "payment.failed",
  "order.created",
  "invoice.finalized",
] as const;

export const SIMULATOR_MODES: {
  id: SimulatorMode;
  code: number;
  title: string;
  detail: string;
}[] = [
  {
    id: "healthy",
    code: 200,
    title: "Healthy",
    detail: "Accepts the delivery and returns a short body.",
  },
  {
    id: "flaky",
    code: 503,
    title: "Flaky",
    detail: "Fails about half the attempts so retries stay in flight.",
  },
  {
    id: "down",
    code: 500,
    title: "Down",
    detail: "Rejects every attempt until the event lands in the dead letter.",
  },
];

/** Circuit opens after this many consecutive failures. */
export const FAILURE_THRESHOLD = 3;

/** An event is dead-lettered after this many total attempts. */
export const MAX_ATTEMPTS = 5;

/** How long an open circuit stays open before allowing a half-open probe (ms). */
export const COOLDOWN_MS = 10_000;

// Amplify stores enum values as UPPERCASE; the UI uses lowercase. These maps
// bridge the two without leaking the storage representation into components.
export const CIRCUIT_STATE_TO_MODEL = {
  closed: "CLOSED",
  "half-open": "HALF_OPEN",
  open: "OPEN",
} as const;

export const CIRCUIT_STATE_FROM_MODEL: Record<string, CircuitState> = {
  CLOSED: "closed",
  HALF_OPEN: "half-open",
  OPEN: "open",
};

export const DELIVERY_STATUS_TO_MODEL = {
  queued: "QUEUED",
  retrying: "RETRYING",
  dead: "DEAD",
  delivered: "DELIVERED",
} as const;

export const DELIVERY_STATUS_FROM_MODEL: Record<string, DeliveryStatus> = {
  QUEUED: "queued",
  RETRYING: "retrying",
  DEAD: "dead",
  DELIVERED: "delivered",
};

export function endpointById(endpoints: Endpoint[], id: string) {
  return endpoints.find((endpoint) => endpoint.id === id);
}

export function modeResponse(mode: SimulatorMode) {
  if (mode === "healthy") {
    return { httpStatus: 200, body: '{"ok":true}' };
  }
  if (mode === "flaky") {
    return { httpStatus: 503, body: '{"error":"unavailable"}' };
  }
  return { httpStatus: 500, body: '{"error":"downstream"}' };
}
