import { NextResponse } from "next/server";
import { listEndpoints } from "@/lib/hookpulse-store";
import { getServerUser } from "@/lib/server-auth";

export async function GET() {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const endpoints = await listEndpoints(user.id);
    return NextResponse.json({ endpoints });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "endpoints failed" },
      { status: 500 },
    );
  }
}
