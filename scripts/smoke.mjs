import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = "http://localhost:3000";
const call = (path, init = {}) => fetch(base + path, { redirect: "manual", ...init });
for (const path of ["/", "/doctors", "/login", "/signup", "/privacy", "/terms", "/api/doctors"]) {
  assert.equal((await call(path)).status, 200, path);
}
assert.equal((await call("/api/care")).status, 401);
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
const cookie = registration.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie);
const headers = { cookie };
for (const path of [
  "/dashboard",
  "/dashboard/visits",
  "/api/care",
  "/api/profile",
  "/api/meds",
  "/api/triage",
]) {
  assert.equal((await call(path, { headers })).status, 200, path);
}
assert.equal((await call("/api/auth/logout", { method: "POST", headers })).status, 200);
assert.equal((await call("/api/care", { headers })).status, 401);
console.info("HTTP smoke checks passed");
