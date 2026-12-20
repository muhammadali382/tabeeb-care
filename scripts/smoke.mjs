import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const port = Number(process.env.SMOKE_PORT ?? "3000");
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const base = "http://127.0.0.1:" + port;
const call = (path, init = {}) =>
  fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(15000), ...init });
for (const path of ["/", "/doctors", "/login", "/signup", "/privacy", "/terms", "/api/doctors"]) {
  assert.equal((await call(path)).status, 200, path);
}
assert.equal((await call("/api/care")).status, 401);
assert.equal((await call("/api/care?view=booking")).status, 401);
assert.equal((await call("/dashboard")).status, 307);
const registration = await call("/api/auth/signup", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "CI Patient",
    email: randomUUID() + "@example.invalid",
    password: randomUUID(),
  }),
});
assert.equal(registration.status, 200);
const setCookie = registration.headers.get("set-cookie") ?? "";
assert.match(setCookie, /HttpOnly/i);
assert.match(setCookie, /Secure/i);
const cookie = setCookie.split(";")[0];
assert.ok(cookie);
const headers = { cookie };
for (const path of [
  "/dashboard",
  "/dashboard/visits",
  "/api/care",
  "/api/care?view=booking",
  "/api/profile",
  "/api/meds",
  "/api/triage",
]) {
  const result = await call(path, { headers });
  assert.equal(result.status, 200, path);
  if (path.startsWith("/api/")) assert.match(result.headers.get("cache-control") ?? "", /no-store/);
  if (path === "/api/care?view=booking")
    assert.deepEqual(await result.json(), { dependents: [], documents: [] });
}
assert.equal((await call("/api/auth/logout", { method: "POST", headers })).status, 200);
assert.equal((await call("/api/care", { headers })).status, 401);
console.info("HTTP smoke checks passed");
