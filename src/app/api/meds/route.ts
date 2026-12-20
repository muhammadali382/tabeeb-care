import { NextRequest, NextResponse } from "next/server";
import { requireSession, requirePatientTool } from "@/server/security/access";
import { analyzeMedications, getMedsHistory } from "@/server/services/meds.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(req, "patient");
    const checks = await getMedsHistory(session.sub);
    return NextResponse.json({ success: true, checks }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Meds GET error");
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePatientTool(req, "meds");
    const body = await req.json();
    const data = await analyzeMedications(session.sub, body?.medications, body?.language);
    return NextResponse.json({ success: true, data }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Meds API error");
  }
}
