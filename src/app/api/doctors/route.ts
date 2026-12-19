import { NextResponse } from "next/server";
import { directory } from "@/server/services/directory";
import { handleApiError, NO_STORE_HEADERS } from "@/server/services/errors";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await directory(), { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, "Directory");
  }
}
