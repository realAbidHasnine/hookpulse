"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { client } from "@/lib/amplify";
import {
  CIRCUIT_STATE_FROM_MODEL,
  CIRCUIT_STATE_TO_MODEL,
  DELIVERY_STATUS_FROM_MODEL,
  DELIVERY_STATUS_TO_MODEL,
  FAILURE_THRESHOLD,
  MAX_ATTEMPTS,
  endpointById,
  type Delivery,
  type DeliveryStatus,
  type Endpoint,
  type Probe,
  type SimulatorMode,
  type TimelineEntry,
} from "@/lib/studio-data";

type StudioContextValue = {
  deliveries: Delivery[];
  endpoints: Endpoint[];
  mode: SimulatorMode;
  probes: Probe[];
  setMode: (mode: SimulatorMode) => void;
  replay: (id: string) => Promise<void>;
  sendTest: (input: { eventType: string; endpointId: string }) => Promise<string>;
  fireProbe: () => Promise<void>;
  resetCircuit: (id: string) => Promise<void>;
};

const StudioContext = createContext<StudioContextValue | null>(null);

const SEED_ENDPOINTS = [
  {
    name: "Payments",
    targetUrl: "/api/v1/simulator/target",
    signingSecret: "hookpulse-payments-secret",
  },
  {
    name: "CRM",
    targetUrl: "/api/v1/simulator/target",
    signingSecret: "hookpulse-crm-secret",
  },
  {
    name: "Ledger",
    targetUrl: "/api/v1/simulator/target",
    signingSecret: "hookpulse-ledger-secret",
  },
];

function asPayload(value: unknown): Record<string, string | number> {
  return (typeof value === "object" && value !== null
    ? value
    : {}) as Record<string, string | number>;
}

function asTimeline(value: unknown): TimelineEntry[] {
  return Array.isArray(value) ? (value as TimelineEntry[]) : [];
}

function endpointFromModel(model: Record<string, unknown>): Endpoint {
  return {
    id: String(model.id ?? ""),
    name: String(model.name ?? ""),
    url: String(model.targetUrl ?? ""),
    signingSecret: String(model.signingSecret ?? ""),
    circuit:
      CIRCUIT_STATE_FROM_MODEL[String(model.circuitState ?? "CLOSED")] ?? "closed",
    failures: Number(model.failureCount ?? 0),
    threshold: FAILURE_THRESHOLD,
    lastFailureAt: (model.lastFailureAt as string | null) ?? null,
    isActive: (model.isActive as boolean) ?? true,
  };
}

function deliveryFromModel(model: Record<string, unknown>): Delivery {
  return {
    id: String(model.id ?? ""),
    eventType: String(model.eventType ?? ""),
    endpointId: String(model.endpointId ?? ""),
    attempt: Number(model.attemptCount ?? 1),
    maxAttempts: MAX_ATTEMPTS,
    status:
      DELIVERY_STATUS_FROM_MODEL[String(model.status ?? "QUEUED")] ?? "queued",
    httpStatus: (model.httpStatus as number | null) ?? null,
    latencyMs: (model.latencyMs as number | null) ?? null,
    responseBody: (model.responseBody as string | null) ?? null,
    signature: String(model.signature ?? ""),
    payload: asPayload(model.payload),
    timeline: asTimeline(model.timeline),
  };
}

function endpointUpdateInput(endpoint: Endpoint) {
  return {
    name: endpoint.name,
    targetUrl: endpoint.url,
    signingSecret: endpoint.signingSecret,
    circuitState: CIRCUIT_STATE_TO_MODEL[endpoint.circuit],
    failureCount: endpoint.failures,
    lastFailureAt: endpoint.lastFailureAt,
    isActive: endpoint.isActive,
  };
}

function probeId() {
  return `prb_${Math.random().toString(36).slice(2, 8)}`;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [mode, setModeState] = useState<SimulatorMode>("healthy");
  const [probes, setProbes] = useState<Probe[]>([]);
  const [ready, setReady] = useState(false);

  const modeRef = useRef(mode);
  const endpointsRef = useRef(endpoints);
  const deliveriesRef = useRef(deliveries);

  useEffect(() => {
    modeRef.current = mode;
    endpointsRef.current = endpoints;
    deliveriesRef.current = deliveries;
  }, [mode, endpoints, deliveries]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [{ data: endpointItems }, { data: eventItems }] = await Promise.all([
        client.models.Endpoint.list(),
        client.models.WebhookEvent.list(),
      ]);

      if (cancelled) return;

      let nextEndpoints = endpointItems.map((item) =>
        endpointFromModel(item as Record<string, unknown>),
      );

      if (nextEndpoints.length === 0) {
        for (const seed of SEED_ENDPOINTS) {
          await client.models.Endpoint.create({
            name: seed.name,
            targetUrl: seed.targetUrl,
            signingSecret: seed.signingSecret,
            circuitState: "CLOSED",
            failureCount: 0,
            lastFailureAt: null,
            isActive: true,
          });
        }
        const { data: seeded } = await client.models.Endpoint.list();
        nextEndpoints = seeded.map((item) =>
          endpointFromModel(item as Record<string, unknown>),
        );
      }

      setEndpoints(nextEndpoints);
      setDeliveries(
        eventItems
          .map((item) => deliveryFromModel(item as Record<string, unknown>))
          .reverse(),
      );
      setReady(true);
    }

    load().catch((error) => {
      console.error("Failed to load studio data", error);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  async function persistEndpoint(endpoint: Endpoint) {
    await client.models.Endpoint.update({
      id: endpoint.id,
      ...endpointUpdateInput(endpoint),
    });
  }

  async function sendTest({
    eventType,
    endpointId,
  }: {
    eventType: string;
    endpointId: string;
  }): Promise<string> {
    const endpoint = endpointById(endpointsRef.current, endpointId);
    if (!endpoint) return "";

    const payload: Record<string, string | number> = {
      source: "studio",
      event: eventType,
    };

    const response = await fetch("/api/v1/webhooks/ingest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint, eventType, payload }),
    });
    if (!response.ok) {
      throw new Error(`ingest failed: ${response.status}`);
    }
    const data = await response.json();

    const timeline: TimelineEntry[] = [
      { label: "Signed and queued", httpStatus: null },
      ...asTimeline(data.event.timeline),
    ];

    const { data: created } = await client.models.WebhookEvent.create({
      endpointId,
      eventType,
      payload,
      signature: data.event.signature,
      status: DELIVERY_STATUS_TO_MODEL[data.event.status as DeliveryStatus],
      attemptCount: data.event.attempt,
      httpStatus: data.event.httpStatus,
      responseBody: data.event.responseBody,
      latencyMs: data.event.latencyMs,
      timeline,
    });

    const delivery: Delivery = {
      id: created?.id ?? `evt_${Date.now().toString(36)}`,
      eventType,
      endpointId,
      attempt: data.event.attempt,
      maxAttempts: MAX_ATTEMPTS,
      status: data.event.status,
      httpStatus: data.event.httpStatus,
      latencyMs: data.event.latencyMs,
      responseBody: data.event.responseBody,
      signature: data.event.signature,
      payload,
      timeline,
    };

    const updatedEndpoint = data.endpoint as Endpoint;
    await persistEndpoint(updatedEndpoint).catch(() => {});

    setDeliveries((prev) => [delivery, ...prev]);
    setEndpoints((prev) =>
      prev.map((item) => (item.id === endpoint.id ? updatedEndpoint : item)),
    );

    return delivery.id;
  }

  async function replay(id: string): Promise<void> {
    const current = deliveriesRef.current.find((item) => item.id === id);
    const endpoint = current
      ? endpointById(endpointsRef.current, current.endpointId)
      : undefined;
    if (!current || !endpoint) return;

    const response = await fetch("/api/v1/webhooks/replay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event: {
          id: current.id,
          eventType: current.eventType,
          payload: current.payload,
          attempt: current.attempt,
        },
        endpoint,
      }),
    });
    if (!response.ok) {
      throw new Error(`replay failed: ${response.status}`);
    }
    const data = await response.json();

    const timeline: TimelineEntry[] = [
      ...current.timeline,
      { label: "Replay queued", httpStatus: null },
      ...asTimeline(data.event.timeline),
    ];

    const updated: Delivery = {
      ...current,
      attempt: data.event.attempt,
      status: data.event.status,
      httpStatus: data.event.httpStatus,
      latencyMs: data.event.latencyMs,
      responseBody: data.event.responseBody,
      signature: data.event.signature,
      timeline,
    };

    await client.models.WebhookEvent.update({
      id: current.id,
      endpointId: current.endpointId,
      eventType: current.eventType,
      payload: current.payload,
      signature: updated.signature,
      status: DELIVERY_STATUS_TO_MODEL[updated.status],
      attemptCount: updated.attempt,
      httpStatus: updated.httpStatus,
      responseBody: updated.responseBody,
      latencyMs: updated.latencyMs,
      timeline: updated.timeline,
    }).catch(() => {});

    const updatedEndpoint = data.endpoint as Endpoint;
    await persistEndpoint(updatedEndpoint).catch(() => {});

    setDeliveries((prev) => prev.map((item) => (item.id === id ? updated : item)));
    setEndpoints((prev) =>
      prev.map((item) => (item.id === endpoint.id ? updatedEndpoint : item)),
    );
  }

  function setMode(next: SimulatorMode) {
    setModeState(next);
    void fetch("/api/v1/simulator", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: next }),
    });
  }

  async function fireProbe() {
    const response = await fetch("/api/v1/simulator/target");
    const body = await response.text();
    const probe: Probe = {
      id: probeId(),
      mode: modeRef.current,
      httpStatus: response.status,
      body,
    };
    setProbes((prev) => [probe, ...prev].slice(0, 6));
  }

  async function resetCircuit(id: string) {
    const endpoint = endpointById(endpointsRef.current, id);
    if (!endpoint) return;
    const updated: Endpoint = {
      ...endpoint,
      circuit: "closed",
      failures: 0,
      lastFailureAt: null,
    };
    await persistEndpoint(updated).catch(() => {});
    setEndpoints((prev) => prev.map((item) => (item.id === id ? updated : item)));
  }

  const value: StudioContextValue = {
    deliveries,
    endpoints,
    mode,
    probes,
    setMode,
    replay,
    sendTest,
    fireProbe,
    resetCircuit,
  };

  return (
    <StudioContext.Provider value={value}>
      {ready ? children : <div className="min-h-full" />}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const value = useContext(StudioContext);
  if (!value) {
    throw new Error("useStudio must be used inside StudioProvider");
  }
  return value;
}
