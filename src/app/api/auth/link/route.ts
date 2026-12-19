import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { handleApiError, NO_STORE_HEADERS, ServiceError } from "@/server/services/errors";
import { issueLink, redeemLink } from "@/server/services/account-links";

export async function POST(req: NextRequest) {
  try {
    const parsed = z
      .object({
        purpose: z.enum(["reset", "verify"]),
        email: z.email().optional(),
        token: z.string().length(64).optional(),
        password: z.string().optional(),
      })
      .safeParse(await req.json());
    if (!parsed.success) throw new ServiceError("Check your details.");
    const { purpose, email, token, password } = parsed.data;
    if (!checkRateLimit("mail:" + getClientIp(req), 10, 900000).allowed)
      throw new ServiceError("Try again later.", 429);
    if (token) await redeemLink(token, purpose, password);
    else if (email) {
      if (!checkRateLimit("address:" + email.toLowerCase(), 3, 900000).allowed)
        throw new ServiceError("Try again later.", 429);
      await issueLink(email.toLowerCase(), purpose);
    } else throw new ServiceError("Email required.");
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return handleApiError(err, "Account link");
  }
}
