import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/server/security/auth";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { analyzeLabReport } from "@/server/services/report.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || session.role !== "patient") {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(`report-analyze:${session.sub ?? ip}`, 15, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many lab analysis requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      );
    }

    const body = await req.json();
    const analysis = await analyzeLabReport(session.sub, body?.reportText);
    return NextResponse.json({ success: true, analysis }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Lab Report Analyze API error");
  }
}
