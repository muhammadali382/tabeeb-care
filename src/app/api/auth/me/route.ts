import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getSessionFromRequest } from "@/server/security/auth";
import { getAuthenticatedUser } from "@/server/services/auth.service";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { authenticated: false, user: null, profile: null },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const found = await getAuthenticatedUser(session.sub);
    if (!found) {
      const response = NextResponse.json(
        { authenticated: false, user: null, profile: null },
        { status: 401, headers: NO_STORE_HEADERS },
      );
      clearSessionCookie(response);
      return response;
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: found.user,
        profile: found.profile,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error: unknown) {
    return handleApiError(error, "Auth session check error");
  }
}
