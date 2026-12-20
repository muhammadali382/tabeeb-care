import { requirePatientTool } from "@/server/security/access";
import { NextRequest, NextResponse } from "next/server";
import { extractTextFromUpload } from "@/server/services/ocr.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    await requirePatientTool(req, "ocr");
    const formData = await req.formData();
    const result = await extractTextFromUpload(formData.get("file"), formData.get("samplePath"));

    return NextResponse.json({ success: true, ...result }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Server OCR API error");
  }
}
