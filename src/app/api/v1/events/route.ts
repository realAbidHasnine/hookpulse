import { NextResponse } from "next/server";
import { listEvents } from "@/lib/hookpulse-store";
import { getServerUser } from "@/lib/server-auth";

export async function GET() {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const events = await listEvents(user.id);
    return NextResponse.json({ events });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "events failed" },
      { status: 500 },
    );
  }
}
