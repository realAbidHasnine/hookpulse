import { NextResponse } from "next/server";
import { resetEndpoint } from "@/lib/hookpulse-store";
import { getServerUser } from "@/lib/server-auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const endpoint = await resetEndpoint(id, user.id);
    if (!endpoint) {
      return NextResponse.json({ error: "endpoint not found" }, { status: 404 });
    }
    return NextResponse.json({ endpoint });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "reset failed" },
      { status: 500 },
    );
  }
}
