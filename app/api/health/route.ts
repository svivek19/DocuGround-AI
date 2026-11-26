import { NextResponse } from "next/server";
import { metrics } from "@/lib/observability/metrics";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "docuground-api",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
    metrics: metrics.getSnapshot(),
  });
}

