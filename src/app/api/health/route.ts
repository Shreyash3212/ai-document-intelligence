import { NextResponse } from "next/server";
import { env } from "@/config/env";

export function GET() {
  return NextResponse.json({
    status: "ok",
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}