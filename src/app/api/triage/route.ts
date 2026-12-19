import { z } from "zod";
import { ServiceError } from "@/server/services/errors";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/server/security/auth";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  getTriageHistory,
  sanitizeTriageMessages,
  streamTriageConsultation,
} from "@/server/services/triage.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || session.role !== "patient") {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const sessions = await getTriageHistory(session.sub);
    return NextResponse.json({ success: true, sessions }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Triage GET error");
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || session.role !== "patient") {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const body = await req.json();
    const sanitizedMessages = sanitizeTriageMessages(body?.messages);
    if (!z.uuid().safeParse(body.thread).success)
      throw new ServiceError("Invalid conversation.", 400);
    const ip = getClientIp(req);
    const rate = checkRateLimit(`triage:${session.sub ?? ip}`, 20, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many triage requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      );
    }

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
