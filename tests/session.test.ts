import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import { POST as signup } from "../src/app/api/auth/signup/route";
import { POST as login } from "../src/app/api/auth/login/route";
import { POST as logout } from "../src/app/api/auth/logout/route";
import { GET as me } from "../src/app/api/auth/me/route";
import { GET as doctors } from "../src/app/api/doctors/route";
import { GET as care, POST as command } from "../src/app/api/care/route";
import { GET as profile, PUT as update } from "../src/app/api/profile/route";
import { closeDb } from "../src/server/db/client";
import { migrate } from "../src/server/db/migrate";

before(async () => {
  Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: "" });
  await migrate();
});
after(closeDb);

function request(path: string, cookie = "", body?: unknown, method = body ? "POST" : "GET") {
  return new NextRequest("http://localhost/api/" + path, {
    method,
    headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("registration, profile edits, workspace and sign out use the same session", async () => {
  const account = {
    name: "Demo patient",
    email: "test@example.invalid",
    password: crypto.randomUUID(),
  };
  const directory = await doctors();
  assert.deepEqual(await directory.json(), { doctors: [], slots: [] });
  const created = await signup(request("auth/signup", "", account));
  assert.equal(created.status, 200);
  const setCookie = created.headers.get("set-cookie")!;
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=lax/i);
  const cookie = setCookie.split(";")[0];
  assert.equal((await me(request("auth/me", cookie))).status, 200);
  const saved = await update(
    request("profile", cookie, { age: 35, allergies: ["Synthetic"] }, "PUT"),
  );
  assert.equal(saved.status, 200);
  const updated = await profile(request("profile", cookie));
  assert.deepEqual((await updated.json()).profile.allergies, ["Synthetic"]);
  const reminder = { action: "remind", label: "Demo", time: "08:30" };
  assert.equal((await command(request("care", cookie, reminder))).status, 200);
  const dashboard = await care(request("care", cookie));
  assert.equal((await dashboard.json()).reminders[0].label, "Demo");
  assert.equal((await logout(request("auth/logout", cookie, {}))).status, 200);
  assert.equal((await care(request("care", cookie))).status, 401);
  const again = await login(request("auth/login", "", account));
  assert.equal(again.status, 200);
  assert.notEqual(again.headers.get("set-cookie")!.split(";")[0], cookie);
  assert.equal((await me(request("auth/me", cookie))).status, 401);
});
