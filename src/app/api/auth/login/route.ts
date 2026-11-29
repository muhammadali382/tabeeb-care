import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/server/security/auth";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { loginUser } from "@/server/services/auth.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanEmail =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    const ip = getClientIp(req);
    const rate = checkRateLimit(
      `login:${ip}:${cleanEmail || "empty"}`,
      10,
      15 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait before trying again." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const { user, profile } = await loginUser(body?.email, body?.password);
    const response = NextResponse.json(
      { success: true, user, profile },
      { headers: NO_STORE_HEADERS }
    );
    setSessionCookie(response, user);
    return response;
  } catch (error: unknown) {
    return handleApiError(error, "Login API error");
  }
}
