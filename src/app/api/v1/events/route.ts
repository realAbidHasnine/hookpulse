import { NextResponse } from "next/server";
import { listEvents } from "@/lib/hookpulse-store";

export async function GET() {
  try {
    const events = await listEvents();
    return NextResponse.json({ events });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "events failed" },
      { status: 500 },
    );
  }
}
