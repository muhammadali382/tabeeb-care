import { NextRequest, NextResponse } from "next/server";
import { requirePatientTool } from "@/server/security/access";
import { analyzeLabReport } from "@/server/services/report.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const session = await requirePatientTool(req, "report-analyze");
    const body = await req.json();
    const analysis = await analyzeLabReport(session.sub, body?.reportText);
    return NextResponse.json({ success: true, analysis }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Lab Report Analyze API error");
  }
}
