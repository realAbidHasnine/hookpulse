import {
  FAILURE_THRESHOLD,
  MAX_ATTEMPTS,
  type Delivery,
  type Endpoint,
} from "@/lib/studio-data";
import type { DispatchEndpoint } from "@/lib/webhook-engine";
import { adminClient } from "@/lib/backend-admin";

export const ENDPOINT_PUBLIC_COLUMNS =
  "id,name,target_url,circuit_state,failure_count,last_failure_at,is_active";

const ENDPOINT_SECRET_COLUMNS = `${ENDPOINT_PUBLIC_COLUMNS},signing_secret`;

const EVENT_COLUMNS =
  "id,endpoint_id,event_type,payload,signature,status,attempt_count,http_status,response_body,latency_ms,timeline";

type QueryError = { message: string } | null;

export type EndpointRow = {
  id: string;
  name: string;
  target_url: string;
  circuit_state: Endpoint["circuit"];
  failure_count: number;
  last_failure_at: string | null;
  is_active: boolean;
  signing_secret?: string;
};

type EventRow = {
  id: string;
  endpoint_id: string;
  event_type: string;
  payload: Record<string, string | number> | null;
  signature: string | null;
  status: Delivery["status"];
  attempt_count: number;
  http_status: number | null;
  response_body: string | null;
  latency_ms: number | null;
  timeline: Delivery["timeline"] | null;
};

async function rows<T>(
  query: PromiseLike<{ data: T[] | null; error: QueryError }>,
): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function toEndpoint(row: EndpointRow): Endpoint {
  return {
    id: row.id,
    name: row.name,
    url: row.target_url,
    circuit: row.circuit_state,
    failures: row.failure_count,
    threshold: FAILURE_THRESHOLD,
    lastFailureAt: row.last_failure_at,
    isActive: row.is_active,
  };
}

export function toDispatchEndpoint(row: EndpointRow): DispatchEndpoint {
  if (!row.signing_secret) {
    throw new Error("endpoint is missing signing_secret");
  }
  return {
    ...toEndpoint(row),
    signingSecret: row.signing_secret,
    target_url: row.target_url,
  };
}

export function toDelivery(row: EventRow): Delivery {
  return {
    id: row.id,
    eventType: row.event_type,
    endpointId: row.endpoint_id,
    attempt: row.attempt_count,
    maxAttempts: MAX_ATTEMPTS,
    status: row.status,
    httpStatus: row.http_status,
    latencyMs: row.latency_ms,
    responseBody: row.response_body,
    signature: row.signature ?? "",
    payload: row.payload ?? {},
    timeline: row.timeline ?? [],
  };
}

const STARTER_ENDPOINTS = [
  {
    name: "Payments",
    target_url: "/api/v1/simulator/target",
    signing_secret: "hookpulse-payments-secret",
  },
  {
    name: "CRM",
    target_url: "/api/v1/simulator/target",
    signing_secret: "hookpulse-crm-secret",
  },
  {
    name: "Ledger",
    target_url: "/api/v1/simulator/target",
    signing_secret: "hookpulse-ledger-secret",
  },
];

export async function listEndpoints(ownerId: string): Promise<Endpoint[]> {
  const existing = await rows<EndpointRow>(
    adminClient()
      .from("endpoint")
      .select(ENDPOINT_PUBLIC_COLUMNS)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: true }),
  );
  if (existing.length > 0) {
    return existing.map(toEndpoint);
  }

  const seeded = await rows<EndpointRow>(
    adminClient()
      .from("endpoint")
      .insert(
        STARTER_ENDPOINTS.map((item) => ({
          owner_id: ownerId,
          ...item,
        })),
      )
      .select(ENDPOINT_PUBLIC_COLUMNS),
  );
  return seeded.map(toEndpoint);
}

export async function getEndpoint(
  id: string,
  ownerId: string,
): Promise<EndpointRow | null> {
  const data = await rows<EndpointRow>(
    adminClient()
      .from("endpoint")
      .select(ENDPOINT_SECRET_COLUMNS)
      .eq("id", id)
      .eq("owner_id", ownerId)
      .limit(1),
  );
  return data[0] ?? null;
}

export async function saveEndpointState(
  id: string,
  ownerId: string,
  state: Pick<Endpoint, "circuit" | "failures" | "lastFailureAt">,
): Promise<Endpoint | null> {
  const data = await rows<EndpointRow>(
    adminClient()
      .from("endpoint")
      .update({
        circuit_state: state.circuit,
        failure_count: state.failures,
        last_failure_at: state.lastFailureAt,
      })
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select(ENDPOINT_PUBLIC_COLUMNS),
  );
  return data[0] ? toEndpoint(data[0]) : null;
}

export async function resetEndpoint(
  id: string,
  ownerId: string,
): Promise<Endpoint | null> {
  return saveEndpointState(id, ownerId, {
    circuit: "closed",
    failures: 0,
    lastFailureAt: null,
  });
}

export async function listEvents(ownerId: string): Promise<Delivery[]> {
  const data = await rows<EventRow>(
    adminClient()
      .from("webhook_event")
      .select(EVENT_COLUMNS)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false }),
  );
  return data.map(toDelivery);
}

export async function getEvent(
  id: string,
  ownerId: string,
): Promise<Delivery | null> {
  const data = await rows<EventRow>(
    adminClient()
      .from("webhook_event")
      .select(EVENT_COLUMNS)
      .eq("id", id)
      .eq("owner_id", ownerId)
      .limit(1),
  );
  return data[0] ? toDelivery(data[0]) : null;
}

export async function insertEvent(input: {
  ownerId: string;
  endpointId: string;
  eventType: string;
  payload: Record<string, string | number>;
  signature: string;
  status: Delivery["status"];
  attempt: number;
  httpStatus: number | null;
  responseBody: string | null;
  latencyMs: number | null;
  timeline: Delivery["timeline"];
}): Promise<Delivery> {
  const data = await rows<EventRow>(
    adminClient()
      .from("webhook_event")
      .insert({
        owner_id: input.ownerId,
        endpoint_id: input.endpointId,
        event_type: input.eventType,
        payload: input.payload,
        signature: input.signature,
        status: input.status,
        attempt_count: input.attempt,
        http_status: input.httpStatus,
        response_body: input.responseBody,
        latency_ms: input.latencyMs,
        timeline: input.timeline,
      })
      .select(EVENT_COLUMNS),
  );
  const row = data[0];
  if (!row) throw new Error("event insert returned no row");
  return toDelivery(row);
}

export async function updateEvent(
  id: string,
  ownerId: string,
  input: {
    signature: string;
    status: Delivery["status"];
    attempt: number;
    httpStatus: number | null;
    responseBody: string | null;
    latencyMs: number | null;
    timeline: Delivery["timeline"];
  },
): Promise<Delivery | null> {
  const data = await rows<EventRow>(
    adminClient()
      .from("webhook_event")
      .update({
        signature: input.signature,
        status: input.status,
        attempt_count: input.attempt,
        http_status: input.httpStatus,
        response_body: input.responseBody,
        latency_ms: input.latencyMs,
        timeline: input.timeline,
      })
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select(EVENT_COLUMNS),
  );
  return data[0] ? toDelivery(data[0]) : null;
}
