import { type NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/backend-admin";
import { getServerUser } from "@/lib/server-auth";
import type { SimulatorMode } from "@/lib/studio-data";

const MODES = new Set<SimulatorMode>(["healthy", "flaky", "down"]);

async function readMode(): Promise<SimulatorMode> {
  const { data, error } = await adminClient()
    .from("simulator_config")
    .select("mode")
    .eq("id", 1)
    .limit(1);
  if (error) throw new Error(error.message);
  const mode = data?.[0]?.mode;
  if (mode === "healthy" || mode === "flaky" || mode === "down") return mode;
  return "healthy";
}

export async function GET() {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ mode: await readMode() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "simulator failed" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const mode = body?.mode as SimulatorMode | undefined;
    if (!mode || !MODES.has(mode)) {
      return NextResponse.json(
        { error: "mode must be one of: healthy, flaky, down" },
        { status: 400 },
      );
    }

    const { error } = await adminClient()
      .from("simulator_config")
      .update({ mode })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return NextResponse.json({ mode });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "simulator failed" },
      { status: 500 },
    );
  }
}
