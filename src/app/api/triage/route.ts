import { z } from "zod";
import { ServiceError } from "@/server/services/errors";
import { NextRequest, NextResponse } from "next/server";
import { requireSession, requirePatientTool } from "@/server/security/access";
import {
  getTriageHistory,
  sanitizeTriageMessages,
  streamTriageConsultation,
} from "@/server/services/triage.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(req, "patient");
    const sessions = await getTriageHistory(session.sub);
    return NextResponse.json({ success: true, sessions }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Triage GET error");
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePatientTool(req, "triage");
    const body = await req.json();
    const sanitizedMessages = sanitizeTriageMessages(body?.messages);
    if (!z.uuid().safeParse(body.thread).success)
      throw new ServiceError("Invalid conversation.", 400);
    const readableStream = await streamTriageConsultation(
      session.sub,
      sanitizedMessages,
      body.thread,
      body.language,
    );

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        ...NO_STORE_HEADERS,
      },
    });
  } catch (error: unknown) {
    return handleApiError(error, "Triage API error");
  }
}
