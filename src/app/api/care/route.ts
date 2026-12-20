import { NextRequest, NextResponse } from "next/server";
import { bookingOptions, workspace } from "@/server/services/directory";
import { applyCommand } from "@/server/services/commands";
import { requireSession } from "@/server/security/access";
import { handleApiError, NO_STORE_HEADERS, ServiceError } from "@/server/services/errors";
import { checkRateLimit } from "@/server/security/rate-limit";

async function handle(req: NextRequest) {
  try {
    const session = await requireSession(req);
    if (req.method === "POST") {
      if (!req.headers.get("content-type")?.includes("application/json"))
        throw new ServiceError("Expected JSON.", 415);
      if (!checkRateLimit("care:" + session.sub, 60, 60000).allowed)
        throw new ServiceError("Please try again shortly.", 429);
      await applyCommand(session, await req.json());
      return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
    }
    const views = req.nextUrl.searchParams.getAll("view");
    if (views.length > 1 || (views.length === 1 && views[0] !== "booking"))
      throw new ServiceError("Unknown care view.");
    const data = views.length ? await bookingOptions(session) : await workspace(session);
    return NextResponse.json(data, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, "Care");
  }
}
export { handle as GET, handle as POST };
