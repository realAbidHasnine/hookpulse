import { type NextRequest, NextResponse } from "next/server";
import { dispatch } from "@/lib/webhook-engine";
import {
  getEndpoint,
  insertEvent,
  saveEndpointState,
  toDispatchEndpoint,
} from "@/lib/hookpulse-store";
import { getServerUser } from "@/lib/server-auth";

const DELIVERY_TIMEOUT_MS = 5_000;

export async function POST(request: NextRequest) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { endpointId, eventType, payload } = body as {
      endpointId?: string;
      eventType?: string;
      payload?: Record<string, string | number>;
    };

    if (!endpointId || !eventType) {
      return NextResponse.json(
        { error: "endpointId and eventType are required" },
        { status: 400 },
      );
    }

    const row = await getEndpoint(endpointId, user.id);
    if (!row) {
      return NextResponse.json({ error: "endpoint not found" }, { status: 404 });
    }

    const endpoint = toDispatchEndpoint(row);
    const target = new URL(endpoint.target_url, request.url);
    const eventPayload = payload ?? {};
    const result = await dispatch({
      endpoint,
      eventType,
      payload: eventPayload,
      attempt: 1,
      target,
      signal: controller.signal,
    });

    const savedEndpoint = await saveEndpointState(row.id, user.id, result.endpoint);
    const event = await insertEvent({
      ownerId: user.id,
      endpointId: row.id,
      eventType,
      payload: eventPayload,
      signature: result.signature,
      status: result.status,
      attempt: result.attempt,
      httpStatus: result.httpStatus,
      responseBody: result.responseBody,
      latencyMs: result.latencyMs,
      timeline: [
        { label: "Signed and queued", httpStatus: null },
        ...result.timeline,
      ],
    });

    return NextResponse.json({
      event,
      endpoint: savedEndpoint ?? result.endpoint,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ingest failed" },
      { status: 500 },
    );
  } finally {
    clearTimeout(timer);
  }
}
