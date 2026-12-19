import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/server/security/auth";
import { confirmPayment, startCheckout, checkoutConfigured } from "@/server/services/checkout";
import { handleApiError, NO_STORE_HEADERS, ServiceError } from "@/server/services/errors";
export async function POST(req: NextRequest) {
  try {
    if (req.headers.has("authorization")) {
      const sent = Buffer.from(req.headers.get("authorization")!);
      const expected = Buffer.from("Bearer " + process.env.PAYMENT_CALLBACK_SECRET);
      if (
        !checkoutConfigured() ||
        sent.length !== expected.length ||
        !timingSafeEqual(sent, expected)
      )
        throw new ServiceError("Unauthorized.", 401);
      await confirmPayment(await req.json());
      return NextResponse.json({ received: true });
    }
    const actor = await getSessionFromRequest(req);
    if (actor?.role !== "patient") throw new ServiceError("Access denied.", 403);
    const { appointment } = await req.json();
    if (!Number.isSafeInteger(appointment)) throw new ServiceError("Choose a visit.");
    const url = await startCheckout(actor.sub, appointment);
    return NextResponse.json({ url }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, "Payment");
  }
}
