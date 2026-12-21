import { type NextRequest, NextResponse } from "next/server";
import { dispatch } from "@/lib/webhook-engine";
import type { Endpoint } from "@/lib/studio-data";

type ReplayEvent = {
  id: string;
  eventType: string;
  payload: Record<string, string | number>;
  attempt: number;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { event, endpoint } = body as {
      event?: ReplayEvent;
      endpoint?: Endpoint;
    };

    if (!event || !endpoint) {
      return NextResponse.json(
        { error: "event and endpoint are required" },
        { status: 400 },
      );
    }

    const attempt = event.attempt + 1;
    const result = await dispatch({
      endpoint,
      eventType: event.eventType,
      payload: event.payload,
      attempt,
      origin: request.nextUrl.origin,
    });

    return NextResponse.json({
      event: {
        id: event.id,
        eventType: event.eventType,
        endpointId: endpoint.id,
        payload: event.payload,
        signature: result.signature,
        status: result.status,
        attempt: result.attempt,
        httpStatus: result.httpStatus,
        latencyMs: result.latencyMs,
        responseBody: result.responseBody,
        timeline: result.timeline,
      },
      endpoint: result.endpoint,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "replay failed" },
      { status: 500 },
    );
  }
}
