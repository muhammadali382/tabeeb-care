import { test } from "node:test";
import assert from "node:assert/strict";
import { migrate } from "../src/server/db/migrate";
import { closeDb } from "../src/server/db/client";
import { signupUser, loginUser } from "../src/server/services/auth.service";
import { issueLink, redeemLink } from "../src/server/services/account-links";

test("account link can be used once and resets the credential", async (t) => {
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: "",
    MAIL_WEBHOOK_URL: "https://example.invalid/send",
    MAIL_WEBHOOK_SECRET: "test",
    APP_ORIGIN: "https://example.invalid",
  });
  let link = "";
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    link = JSON.parse(String(options.body)).url;
    return new Response();
  });
  try {
    await migrate();
    const email = "recovery@example.invalid",
      password = crypto.randomUUID();
    await signupUser({ email, password, name: "Synthetic patient" });
    await issueLink(email, "reset");
    const token = new URL(link).hash.split("=")[1];
    const replacement = crypto.randomUUID();
    await redeemLink(token, "reset", replacement);
    await assert.rejects(redeemLink(token, "reset", replacement));
    await assert.rejects(loginUser(email, password));
    assert.equal((await loginUser(email, replacement)).user.email, email);
  } finally {
    await closeDb();
  }
});
