import { type NextRequest, NextResponse } from "next/server";
import { simulateResponse } from "@/lib/simulator-state";

export async function GET() {
  const { httpStatus, body } = simulateResponse();
  return new NextResponse(body, {
    status: httpStatus,
    headers: { "content-type": "application/json" },
  });
}

export async function POST(request: NextRequest) {
  const { httpStatus, body } = simulateResponse();
  const headers = new Headers({ "content-type": "application/json" });

  if (request.headers.get("x-hookpulse-signature")) {
    headers.set("x-hookpulse-verified", "true");
  }

  return new NextResponse(body, { status: httpStatus, headers });
}
