import { NextResponse } from "next/server";
import { listEndpoints } from "@/lib/hookpulse-store";

export async function GET() {
  try {
    const endpoints = await listEndpoints();
    return NextResponse.json({ endpoints });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "endpoints failed" },
      { status: 500 },
    );
  }
}
