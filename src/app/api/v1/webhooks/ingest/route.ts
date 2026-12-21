import { type NextRequest, NextResponse } from "next/server";
import { dispatch } from "@/lib/webhook-engine";
import type { Endpoint } from "@/lib/studio-data";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { endpoint, eventType, payload } = body as {
      endpoint?: Endpoint;
      eventType?: string;
      payload?: Record<string, string | number>;
    };

    if (!endpoint || !eventType) {
      return NextResponse.json(
        { error: "endpoint and eventType are required" },
        { status: 400 },
      );
    }

    const result = await dispatch({
      endpoint,
      eventType,
      payload: payload ?? {},
      attempt: 1,
      origin: request.nextUrl.origin,
    });

    return NextResponse.json({
      event: {
        eventType,
        endpointId: endpoint.id,
        payload: payload ?? {},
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
      { error: error instanceof Error ? error.message : "ingest failed" },
      { status: 500 },
    );
  }
}
