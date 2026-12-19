import { NextRequest, NextResponse } from "next/server";
import { workspace } from "@/server/services/directory";
import { applyCommand } from "@/server/services/commands";
import { getSessionFromRequest } from "@/server/security/auth";
import { handleApiError, NO_STORE_HEADERS, ServiceError } from "@/server/services/errors";
import { checkRateLimit } from "@/server/security/rate-limit";

async function handle(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) throw new ServiceError("Sign in again.", 401);
    if (req.method === "POST") {
      if (!req.headers.get("content-type")?.includes("application/json"))
        throw new ServiceError("Expected JSON.", 415);
      if (!checkRateLimit("care:" + session.sub, 60, 60000).allowed)
        throw new ServiceError("Please try again shortly.", 429);
      await applyCommand(session, await req.json());
      return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(await workspace(session), { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, "Care");
  }
}
export { handle as GET, handle as POST };
