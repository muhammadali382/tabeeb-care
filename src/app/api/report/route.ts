import { NextRequest, NextResponse } from "next/server";
import { requirePatientTool } from "@/server/security/access";
import { generateDoctorReport } from "@/server/services/report.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const session = await requirePatientTool(req, "report");
    const body = await req.json();
    const result = await generateDoctorReport(session.sub, body ?? {});
    return NextResponse.json({ success: true, ...result }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Doctor Report API error");
  }
}
