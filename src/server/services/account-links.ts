import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { getDb } from "../db/client";
import { hashPassword } from "../security/auth";
import { ServiceError } from "./errors";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export async function issueLink(email: string, purpose: "reset" | "verify") {
  const { MAIL_WEBHOOK_URL, MAIL_WEBHOOK_SECRET, APP_ORIGIN } = process.env;
  if (
    !MAIL_WEBHOOK_URL?.startsWith("https://") ||
    !MAIL_WEBHOOK_SECRET ||
    !APP_ORIGIN?.startsWith("https://")
  )
    throw new ServiceError("Email delivery has not been configured.", 503);
  const token = randomBytes(32).toString("hex");
  const db = await getDb();
  const result = await db.query(
    `INSERT INTO account_links(token_hash,user_id,purpose,expires_at)
 SELECT $1,id,$3,now()+interval '20 minutes' FROM users WHERE email=$2 AND active
 ON CONFLICT(user_id,purpose) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at RETURNING user_id`,
    [digest(token), email, purpose],
  );
  if (!result.rows.length) return;
  const url = new URL("/account", APP_ORIGIN);
  url.hash = purpose + "=" + token;
  try {
    const response = await fetch(MAIL_WEBHOOK_URL, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + MAIL_WEBHOOK_SECRET,
      },
      body: JSON.stringify({ to: email, purpose, url: url.href }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error();
  } catch {
    await db.query("DELETE FROM account_links WHERE token_hash=$1", [digest(token)]);
    console.error("Account email delivery failed");
  }
}

export async function redeemLink(token: string, purpose: "reset" | "verify", password?: string) {
  if (purpose === "reset" && (!password || password.length < 10 || password.length > 128))
    throw new ServiceError("Use 10–128 characters.");
  await (
    await getDb()
  ).transaction(async (tx) => {
    const {
      rows: [link],
    } = await tx.query<{ user_id: number }>(
      "DELETE FROM account_links WHERE token_hash=$1 AND purpose=$2 AND expires_at>now() RETURNING user_id",
      [digest(token), purpose],
    );
    if (!link) throw new ServiceError("Invalid or expired link. Request a new one.");
    if (purpose === "reset" && password) {
      await tx.query("UPDATE users SET password=$1,verified_at=now() WHERE id=$2", [
        hashPassword(password),
        link.user_id,
      ]);
      await tx.query("DELETE FROM sessions WHERE user_id=$1", [link.user_id]);
    } else await tx.query("UPDATE users SET verified_at=now() WHERE id=$1", [link.user_id]);
  });
}
