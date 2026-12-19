import { getSessionFromRequest } from "@/server/security/auth";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { transcribeAudioUpload } from "@/server/services/transcribe.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || session.role !== "patient")
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const ip = getClientIp(req);
    const rate = checkRateLimit(`transcribe:${ip}`, 20, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many voice transcription requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      );
    }

    const formData = await req.formData();
    const result = await transcribeAudioUpload(formData.get("file"), formData.get("lang"));

    return NextResponse.json({ success: true, ...result }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Transcribe API error");
  }
}
