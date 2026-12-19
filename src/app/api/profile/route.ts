import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/server/security/auth";
import { getUserProfile, updateUserProfile } from "@/server/services/profile.service";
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

    const { user, profile } = await getUserProfile(session.sub);
    return NextResponse.json({ success: true, user, profile }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Profile GET error");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || session.role !== "patient") {
      return NextResponse.json(
        { error: "Authentication required. Please sign in again." },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const body = await req.json();
    const profile = await updateUserProfile(session.sub, body ?? {});
    return NextResponse.json({ success: true, profile }, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleApiError(error, "Profile PUT error");
  }
}
