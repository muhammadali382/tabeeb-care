import { NextRequest, NextResponse } from "next/server";
import { revokeSession, clearSessionCookie } from "@/server/security/auth";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";
export async function POST(req: NextRequest) {
  try {
    await revokeSession(req);
    const response = NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return handleApiError(error, "Logout");
  }
}
