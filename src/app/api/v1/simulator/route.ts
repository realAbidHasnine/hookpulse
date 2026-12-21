import { type NextRequest, NextResponse } from "next/server";
import { getSimulatorMode, setSimulatorMode } from "@/lib/simulator-state";
import type { SimulatorMode } from "@/lib/studio-data";

export async function GET() {
  return NextResponse.json({ mode: getSimulatorMode() });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const mode = body?.mode as SimulatorMode | undefined;

  if (mode !== "healthy" && mode !== "flaky" && mode !== "down") {
    return NextResponse.json(
      { error: "mode must be one of: healthy, flaky, down" },
      { status: 400 },
    );
  }

  return NextResponse.json({ mode: setSimulatorMode(mode) });
}
