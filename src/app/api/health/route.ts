import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    { status: "ok", service: "kvl-auto-studio", mode: "application-process" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
