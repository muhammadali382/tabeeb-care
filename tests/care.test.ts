import { confirmPayment, startCheckout } from "../src/server/services/checkout";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import { getDb, closeDb } from "../src/server/db/client";
import { migrate } from "../src/server/db/migrate";
import { signupUser } from "../src/server/services/auth.service";
import {
  setSessionCookie,
  resolveSession,
  revokeSession,
  SESSION_COOKIE_NAME,
} from "../src/server/security/auth";
import { directory, workspace } from "../src/server/services/directory";
import { applyCommand } from "../src/server/services/commands";
import { GET, POST } from "../src/app/api/documents/route";
import { GET as getCare } from "../src/app/api/care/route";
import type { Actor } from "../src/types/care";
import type { User } from "../src/types";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
Object.assign(process.env, { NODE_ENV: "test" });
after(closeDb);
const actor = (user: User): Actor => ({ sub: user.id, role: user.role });
async function session(user: User) {
  const response = NextResponse.json({});
  await setSessionCookie(response, user);
  const token = response.cookies.get(SESSION_COOKIE_NAME)!.value;
  return { token, headers: { cookie: SESSION_COOKIE_NAME + "=" + token } };
}
test("patient, doctor and admin share only authorized visit data", async (t) => {
  Object.assign(process.env, {
    VIDEO_ROOM_BASE: "https://video.example.invalid/room/",
    CHECKOUT_URL: "https://example.invalid/start",
    CHECKOUT_ORIGIN: "https://pay.example.invalid",
    CHECKOUT_SECRET: "test",
    PAYMENT_CALLBACK_SECRET: "callback",
  });
  await migrate();
  await migrate();
  const db = await getDb();
  async function register(role: string) {
    const { user } = await signupUser({
      name: "Test " + role,
      email: crypto.randomUUID() + "@example.invalid",
      password: crypto.randomUUID(),
      role,
      age: 35,
    });
    return user;
  }
  const patient = await register("patient"),
    doctor = await register("doctor"),
    stranger = await register("admin");
  assert.equal(stranger.role, "patient");
  const {
    rows: [admin],
  } = await db.query<Actor>(
    "INSERT INTO users(name,email,role,password) VALUES('Admin',$1,'admin','disabled') RETURNING id AS sub,role",
    [crypto.randomUUID() + "@example.invalid"],
  );
  const p = actor(patient),
    d = actor(doctor),
    other = actor(stranger);
  const schedule = {
    action: "slot",
    mode: "online",
    start: new Date(Math.ceil(Date.now() / 1800000) * 1800000 + 3600000).toISOString(),
  };
  await applyCommand(d, {
    action: "apply",
    registration: crypto.randomUUID(),
    specialty: "Demo",
    qualification: "Demo",
    city: "Lahore",
    clinic: "Clinic",
    experience: 4,
    fee: 800,
    bio: "Synthetic doctor",
  });
  await assert.rejects(applyCommand(d, schedule));
  const approve = { action: "verify", id: d.sub, approve: true };
  await assert.rejects(applyCommand(p, approve));
  await applyCommand(admin, approve);
  await applyCommand(d, schedule);
  const slot = (await directory()).slots.find((s) => s.doctor_id === d.sub)!.id;
  const { headers, token } = await session(patient);
  const doc = new FormData();
  doc.set("title", "Sample");
  doc.set("file", new File(["%PDF-1.4"], "sample.pdf"));
  const upload = await POST(
    new NextRequest("http://localhost/api/documents", { method: "POST", headers, body: doc }),
  );
  assert.equal(upload.status, 201);
  const document = (await workspace(p)).documents[0].id;
  const download = async (user: User) =>
    GET(
      new NextRequest("http://localhost/api/documents?id=" + document, {
        headers: (await session(user)).headers,
      }),
    );
  assert.equal((await download(doctor)).status, 404);
  const book = { action: "book", slot, reason: "Sample visit", share: true, document };
  await assert.rejects(applyCommand(other, book));
  const attempts = await Promise.allSettled([applyCommand(p, book), applyCommand(p, book)]);
  assert.equal(attempts.filter((t) => t.status === "fulfilled").length, 1);
  const visit = (await workspace(d)).visits[0];
  assert.ok(visit.video?.startsWith("https://video.example.invalid/room/"));
  assert.equal(visit.shared_profile?.age, 35);
  assert.equal((await download(doctor)).status, 200);
  assert.equal((await workspace(other)).visits.length, 0);
  assert.equal((await workspace(admin)).visits.length, 0);
  const appointment = visit.id;
  const bookingEvents = await db.query(
    "SELECT target FROM audit_events WHERE actor_id=$1 AND action='book'",
    [p.sub],
  );
  assert.deepEqual(bookingEvents.rows, [{ target: appointment }]);
  const message = { action: "message", appointment, body: "Question" };
  await assert.rejects(applyCommand(other, message));
  await applyCommand(p, message);
  assert.equal((await workspace(d)).visits[0].messages.length, 1);
  const finish = {
    action: "finish",
    appointment,
    summary: "Reviewed",
    confirm: true,
    prescriptions: [{ medicine: "Example", instructions: "Example only", duration: "Demo" }],
  };
  await assert.rejects(applyCommand(d, finish));
  await db.query("UPDATE slots SET starts_at=starts_at-interval '2 days' WHERE id=$1", [slot]);
  await assert.rejects(applyCommand(p, finish));
  await applyCommand(d, finish);
  assert.equal((await download(doctor)).status, 404);
  const receipt = { action: "receipt", appointment, method: "cash" };
  await applyCommand(d, receipt);
  await assert.rejects(applyCommand(d, receipt));
  const completed = (await workspace(p)).visits[0];
  assert.equal(completed.prescriptions[0].medicine, "Example");
  assert.equal(completed.method, "cash");
  await applyCommand(p, { action: "review", appointment, rating: 5, comment: "Good" });
  await applyCommand(admin, { action: "publish", appointment, publish: true });
  assert.equal((await directory()).doctors.find((x) => x.id === d.sub)?.reviews, 1);
  await applyCommand(p, {
    action: "family",
    relationship: "Child",
    name: "Demo",
    birth: "2019-01-01",
    consent: true,
  });
  const dependent = (await workspace(p)).dependents[0].id;
  await t.test("booking choices only expose the patient's own labels and IDs", async () => {
    const choices = async (user?: User, query = "view=booking") =>
      getCare(
        new NextRequest("http://localhost/api/care?" + query, {
          headers: user && (await session(user)).headers,
        }),
      );
    const response = await choices(patient);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      dependents: [{ id: dependent, name: "Demo" }],
      documents: [{ id: document, title: "Sample" }],
    });
    assert.deepEqual(await (await choices(stranger)).json(), { dependents: [], documents: [] });
    assert.equal((await choices(doctor)).status, 403);
    assert.equal((await choices()).status, 401);
    assert.equal((await choices(patient, "view=unknown")).status, 400);
    assert.equal((await choices(patient, "view=booking&view=unknown")).status, 400);
  });
  await applyCommand(p, { action: "remind", label: "Demo", time: "09:30" });
  assert.equal((await workspace(p)).reminders.length, 1);
  await applyCommand(d, schedule);
  await applyCommand(d, {
    ...schedule,
    start: new Date(Date.parse(schedule.start) + 1800000).toISOString(),
  });
  const [a, b] = (await workspace(d)).slots;
  await applyCommand(p, { ...book, slot: a.id, dependent });
  const familyVisit = (await workspace(p)).visits[0];
  assert.equal(familyVisit.shared_profile, null);
  await applyCommand(p, { action: "reschedule", slot: b.id, appointment: familyVisit.id });
  await applyCommand(p, { action: "cancel", appointment: familyVisit.id });
  await applyCommand(p, { ...book, slot: b.id });
  const online = (await workspace(p)).visits[0].id;
  await db.query("UPDATE slots SET starts_at=starts_at-interval '1 day' WHERE id=$1", [b.id]);
  await applyCommand(d, { ...finish, appointment: online });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ url: "https://pay.example.invalid/session" }),
  );
  await assert.rejects(startCheckout(other.sub, online));
  assert.equal(await startCheckout(p.sub, online), "https://pay.example.invalid/session");
  const paid = {
    appointment: online,
    amount: 800,
    reference: crypto.randomUUID(),
    status: "paid",
    currency: "PKR",
  };
  await assert.rejects(confirmPayment({ ...paid, amount: 100 }));
  await confirmPayment(paid);
  await confirmPayment(paid);
  assert.equal((await workspace(p)).visits.find((v) => v.id === online)?.method, "online");
  assert.equal((await resolveSession(token))?.role, "patient");
  await revokeSession(new NextRequest("http://localhost", { headers }));
  assert.equal(await resolveSession(token), null);
});
