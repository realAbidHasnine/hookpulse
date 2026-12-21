import { type NextRequest, NextResponse } from "next/server";
import { dispatch } from "@/lib/webhook-engine";
import {
  getEndpoint,
  getEvent,
  saveEndpointState,
  toDispatchEndpoint,
  updateEvent,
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
    const id = (body as { id?: string }).id;
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const current = await getEvent(id, user.id);
    if (!current) {
      return NextResponse.json({ error: "event not found" }, { status: 404 });
    }
    if (current.status !== "dead" && current.status !== "retrying") {
      return NextResponse.json(
        { error: "only dead or retrying events can be replayed" },
        { status: 409 },
      );
    }

    const row = await getEndpoint(current.endpointId, user.id);
    if (!row) {
      return NextResponse.json({ error: "endpoint not found" }, { status: 404 });
    }

    const endpoint = toDispatchEndpoint(row);
    const target = new URL(endpoint.target_url, request.url);
    const result = await dispatch({
      endpoint,
      eventType: current.eventType,
      payload: current.payload,
      attempt: current.attempt + 1,
      target,
      signal: controller.signal,
    });

    const timeline = [
      ...current.timeline,
      { label: "Replay queued", httpStatus: null as number | null },
      ...result.timeline,
    ];
    const savedEndpoint = await saveEndpointState(row.id, user.id, result.endpoint);
    const event = await updateEvent(current.id, user.id, {
      signature: result.signature,
      status: result.status,
      attempt: result.attempt,
      httpStatus: result.httpStatus,
      responseBody: result.responseBody,
      latencyMs: result.latencyMs,
      timeline,
    });

    return NextResponse.json({
      event: event ?? { ...current, ...result, timeline },
      endpoint: savedEndpoint ?? result.endpoint,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "replay failed" },
      { status: 500 },
    );
  } finally {
    clearTimeout(timer);
  }
}
