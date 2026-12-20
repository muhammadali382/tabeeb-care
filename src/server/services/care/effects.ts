import "server-only";
import type { Sql } from "../../db/client";
import { ServiceError } from "../errors";

export function requireState(
  ok: unknown,
  message = "This action is not available.",
  status = 409,
): asserts ok {
  if (!ok) throw new ServiceError(message, status);
}

export async function notify(tx: Sql, user: number, body: string) {
  await tx.query("INSERT INTO notifications(user_id,body) VALUES($1,$2)", [user, body]);
}
