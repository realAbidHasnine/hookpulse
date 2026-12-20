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
  signature: string;
  payload: Record<string, string | number>;
  timeline: TimelineEntry[];
};

export type Endpoint = {
  id: string;
  name: string;
  url: string;
  circuit: CircuitState;
  failures: number;
  threshold: number;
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

export const endpointsSeed: Endpoint[] = [
  {
    id: "payments",
    name: "Payments",
    url: "https://payments.acme.test/hooks/hookpulse",
    circuit: "open",
    failures: 8,
    threshold: 5,
  },
  {
    id: "crm",
    name: "CRM",
    url: "https://crm.northwind.test/webhooks/inbound",
    circuit: "closed",
    failures: 0,
    threshold: 5,
  },
  {
    id: "ledger",
    name: "Ledger",
    url: "https://ledger.internal.test/v1/events",
    circuit: "half-open",
    failures: 3,
    threshold: 5,
  },
];

export const deliveriesSeed: Delivery[] = [
  {
    id: "evt_4c91a2",
    eventType: "payment.captured",
    endpointId: "payments",
    attempt: 5,
    maxAttempts: 5,
    status: "dead",
    httpStatus: 500,
    latencyMs: 1204,
    signature: "t=1735689600,v1=9f2c1ae41b07",
    payload: { amount: 4800, currency: "USD", charge: "ch_19kx" },
    timeline: [
      { label: "Signed and queued", httpStatus: null },
      { label: "Attempt 1 rejected", httpStatus: 503 },
      { label: "Attempt 5 rejected — dead letter", httpStatus: 500 },
    ],
  },
  {
    id: "evt_b71e08",
    eventType: "order.created",
    endpointId: "crm",
    attempt: 1,
    maxAttempts: 5,
    status: "delivered",
    httpStatus: 200,
    latencyMs: 42,
    signature: "t=1735689660,v1=11ab80c44d2e",
    payload: { order: "ord_2201", total: 8600, currency: "USD" },
    timeline: [
      { label: "Signed and queued", httpStatus: null },
      { label: "Delivered", httpStatus: 200 },
    ],
  },
  {
    id: "evt_90dd14",
    eventType: "invoice.finalized",
    endpointId: "ledger",
    attempt: 2,
    maxAttempts: 5,
    status: "retrying",
    httpStatus: 503,
    latencyMs: 880,
    signature: "t=1735689720,v1=c0e91aa77831",
    payload: { invoice: "in_8841", total: 12000, currency: "USD" },
    timeline: [
      { label: "Signed and queued", httpStatus: null },
      { label: "Attempt 1 rejected", httpStatus: 503 },
      { label: "Backoff 2s — waiting", httpStatus: null },
    ],
  },
  {
    id: "evt_22af77",
    eventType: "payment.failed",
    endpointId: "payments",
    attempt: 3,
    maxAttempts: 5,
    status: "retrying",
    httpStatus: 500,
    latencyMs: 640,
    signature: "t=1735689780,v1=77d10bc39aa4",
    payload: { amount: 1500, currency: "USD", charge: "ch_19ky" },
    timeline: [
      { label: "Signed and queued", httpStatus: null },
      { label: "Circuit open — held", httpStatus: null },
      { label: "Attempt 3 rejected", httpStatus: 500 },
    ],
  },
  {
    id: "evt_e10c33",
    eventType: "order.created",
    endpointId: "ledger",
    attempt: 1,
    maxAttempts: 5,
    status: "delivered",
    httpStatus: 200,
    latencyMs: 71,
    signature: "t=1735689840,v1=ab4410de902c",
    payload: { order: "ord_2208", total: 2400, currency: "USD" },
    timeline: [
      { label: "Signed and queued", httpStatus: null },
      { label: "Delivered on half-open probe", httpStatus: 200 },
    ],
  },
  {
    id: "evt_55b019",
    eventType: "payment.captured",
    endpointId: "crm",
    attempt: 1,
    maxAttempts: 5,
    status: "queued",
    httpStatus: null,
    latencyMs: null,
    signature: "t=1735689900,v1=d81aa0921c70",
    payload: { amount: 9900, currency: "USD", charge: "ch_19kz" },
    timeline: [{ label: "Signed and queued", httpStatus: null }],
  },
];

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
