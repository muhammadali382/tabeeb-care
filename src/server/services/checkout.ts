import "server-only";
import { z } from "zod";
import { getDb } from "../db/client";
import { ServiceError } from "./errors";

export function checkoutConfigured() {
  return Boolean(
    process.env.CHECKOUT_URL?.startsWith("https://") &&
    process.env.CHECKOUT_SECRET &&
    process.env.PAYMENT_CALLBACK_SECRET &&
    process.env.CHECKOUT_ORIGIN?.startsWith("https://"),
  );
}
export async function startCheckout(patient: number, appointment: number) {
  if (!checkoutConfigured()) throw new ServiceError("Online checkout is unavailable.", 503);
  const {
    rows: [visit],
  } = await (
    await getDb()
  ).query<{ fee: number }>(
    `SELECT fee FROM appointments a
 WHERE id=$1 AND patient_id=$2 AND status='completed' AND fee>0 AND NOT EXISTS
 (SELECT 1 FROM payments p WHERE p.appointment_id=a.id)`,
    [appointment, patient],
  );
  if (!visit) throw new ServiceError("No outstanding payment.", 409);
  const response = await fetch(process.env.CHECKOUT_URL!, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + process.env.CHECKOUT_SECRET,
      "Idempotency-Key": "visit-" + appointment,
    },
    body: JSON.stringify({ appointment, amount: visit.fee, currency: "PKR" }),
  });
  if (!response.ok) throw new ServiceError("Checkout failed.", 502);
  const url = new URL((await response.json()).url);
  if (
    url.origin !== process.env.CHECKOUT_ORIGIN ||
    url.protocol !== "https:" ||
    url.username ||
    url.password
  )
    throw new ServiceError("Invalid payment destination.", 502);
  return url.href;
}
export async function confirmPayment(body: unknown) {
  const result = z
    .object({
      appointment: z.number().int().positive(),
      amount: z.number().int().positive(),
      currency: z.literal("PKR"),
      status: z.literal("paid"),
      reference: z.string().min(1).max(160),
    })
    .safeParse(body);
  if (!result.success) throw new ServiceError("Invalid payment record.");
  const { appointment, amount, reference } = result.data;
  await (
    await getDb()
  ).transaction(async (tx) => {
    const {
      rows: [visit],
    } = await tx.query<{ patient_id: number }>(
      "SELECT patient_id FROM appointments WHERE id=$1 AND status='completed' AND fee=$2 FOR UPDATE",
      [appointment, amount],
    );
    if (!visit) throw new ServiceError("Payment mismatch.", 409);
    const {
      rows: [existing],
    } = await tx.query("SELECT external_ref FROM payments WHERE appointment_id=$1", [appointment]);
    if (existing) {
      if (existing.external_ref === reference) return;
      throw new ServiceError("Payment already recorded. Reconcile with the practice.", 409);
    }
    await tx.query(
      "INSERT INTO payments(appointment_id,amount,method,external_ref) VALUES($1,$2,'online',$3)",
      [appointment, amount, reference],
    );
    await tx.query("INSERT INTO notifications(user_id,body) VALUES($1,$2)", [
      visit.patient_id,
      "Payment received for visit #" + appointment,
    ]);
  });
}
