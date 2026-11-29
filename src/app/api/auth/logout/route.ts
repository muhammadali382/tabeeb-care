import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/server/security/auth";
import { NO_STORE_HEADERS } from "@/server/services/errors";

export async function POST() {
  const response = NextResponse.json(
    { success: true },
    { headers: NO_STORE_HEADERS }
  );
  clearSessionCookie(response);
  return response;
}
