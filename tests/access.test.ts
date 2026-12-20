import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import { GET as profile, PUT as update } from "../src/app/api/profile/route";
import { POST as meds, GET as history } from "../src/app/api/meds/route";
import { POST as triage, GET as chats } from "../src/app/api/triage/route";
import { POST as report } from "../src/app/api/report/route";
import { POST as lab } from "../src/app/api/report-analyze/route";
import { POST as ocr } from "../src/app/api/ocr/route";
import { POST as voice } from "../src/app/api/transcribe/route";
import { POST as draft } from "../src/app/api/visit-draft/route";
import { GET as care } from "../src/app/api/care/route";
import { closeDb } from "../src/server/db/client";
import { migrate } from "../src/server/db/migrate";
import { setSessionCookie, revokeSession } from "../src/server/security/auth";
import { signupUser } from "../src/server/services/auth.service";

before(async () => {
  Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: "", GROQ_API_KEY: "" });
  await migrate();
});
after(closeDb);

async function signedIn(role: "doctor" | "patient") {
  const { user } = await signupUser({
    name: "Synthetic user",
    email: crypto.randomUUID() + "@example.invalid",
    password: crypto.randomUUID(),
    role,
  });
  const response = NextResponse.json({});
  await setSessionCookie(response, user);
  return { cookie: response.headers.get("set-cookie")!.split(";")[0] };
}

test("patient routes authenticate and check roles before reading the body", async () => {
  const doctor = await signedIn("doctor");
  for (const handler of [profile, update, meds, history, triage, chats, report, lab, ocr, voice]) {
    for (const [headers, status] of [
      [{}, 401],
      [doctor, 403],
    ] as const) {
      const result = await handler(new NextRequest("http://localhost/", { headers }));
      assert.equal(result.status, status);
      assert.equal(result.headers.get("cache-control"), "no-store");
    }
  }
});

test("doctor tools, logout and rate limits apply at the route boundary", async () => {
  const headers = await signedIn("patient");
  const request = () =>
    new NextRequest("http://localhost/", { headers, method: "POST", body: "{" });
  assert.equal((await draft(request())).status, 403);
  for (let n = 0; n < 15; n++) {
    const result = await meds(request());
    assert.equal(result.status, 400);
    assert.equal(result.headers.get("cache-control"), "no-store");
  }
  const limited = await meds(request());
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal((await profile(request())).status, 200);
  await revokeSession(request());
  assert.equal((await care(request())).status, 401);
  assert.equal((await profile(request())).status, 401);
});
