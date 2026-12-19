import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/server/security/auth";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { signupUser } from "@/server/services/auth.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`signup:${ip}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many signup attempts. Please try again later." },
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
    const { user, profile } = await signupUser(body ?? {});

    const response = NextResponse.json(
      { success: true, user, profile },
      { headers: NO_STORE_HEADERS },
    );
    await setSessionCookie(response, user);
    return response;
  } catch (error: unknown) {
    return handleApiError(error, "Signup API error");
  }
}
