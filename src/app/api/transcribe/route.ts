import { requirePatientTool } from "@/server/security/access";
import { NextRequest, NextResponse } from "next/server";
import { transcribeAudioUpload } from "@/server/services/transcribe.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    await requirePatientTool(req, "transcribe");
    const formData = await req.formData();
    const result = await transcribeAudioUpload(formData.get("file"), formData.get("lang"));

    return NextResponse.json({ success: true, ...result }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Transcribe API error");
  }
}
