import { type NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/backend-admin";
import type { SimulatorMode } from "@/lib/studio-data";

type BumpRow = { mode: SimulatorMode; request_count: number };

function responseFor(mode: SimulatorMode, requestCount: number) {
  if (mode === "healthy") {
    return { httpStatus: 200, body: '{"ok":true}' };
  }
  if (mode === "flaky") {
    return requestCount % 2 === 1
      ? { httpStatus: 503, body: '{"error":"unavailable"}' }
      : { httpStatus: 200, body: '{"ok":true}' };
  }
  return { httpStatus: 500, body: '{"error":"downstream"}' };
}

async function bumpedResponse() {
  const { data, error } = await adminClient().rpc("bump_simulator");
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as BumpRow | undefined;
  const mode = row?.mode ?? "healthy";
  const requestCount = Number(row?.request_count ?? 1);
  return responseFor(mode, requestCount);
}

export async function GET() {
  try {
    const { httpStatus, body } = await bumpedResponse();
    return new NextResponse(body, {
      status: httpStatus,
      headers: { "content-type": "application/json" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "target failed" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { httpStatus, body } = await bumpedResponse();
    const headers = new Headers({ "content-type": "application/json" });
    if (request.headers.get("x-hookpulse-signature")) {
      headers.set("x-hookpulse-verified", "true");
    }
    return new NextResponse(body, { status: httpStatus, headers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "target failed" },
      { status: 500 },
    );
  }
}
