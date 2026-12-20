import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommand } from "../src/server/services/care/command";
import type { Role } from "../src/types";

test("only the intended roles can submit each care command", () => {
  const visit = { appointment: 1 };
  const examples: [Record<string, unknown>, Role[]][] = [
    [
      {
        action: "apply",
        registration: "001",
        specialty: "Demo",
        qualification: "Demo",
        city: "Lahore",
        clinic: "Clinic",
        experience: 1,
        fee: 0,
        bio: "Test",
      },
      ["doctor"],
    ],
    [{ action: "verify", id: 1, approve: true }, ["admin"]],
    [{ action: "active", id: 1, active: false }, ["admin"]],
    [{ action: "publish", ...visit, publish: true }, ["admin"]],
    [{ action: "slot", start: "2030-01-01T09:00:00Z", mode: "online" }, ["doctor"]],
    [{ action: "withdraw", id: 1 }, ["doctor"]],
    [{ action: "book", slot: 1, share: false, reason: "Test" }, ["patient"]],
    [{ action: "reschedule", ...visit, slot: 2 }, ["patient"]],
    [{ action: "message", ...visit, body: "Test" }, ["patient", "doctor"]],
    [{ action: "cancel", ...visit }, ["patient", "doctor"]],
    [{ action: "finish", ...visit, summary: "Test", prescriptions: [], confirm: true }, ["doctor"]],
    [{ action: "receipt", ...visit, method: "cash" }, ["doctor"]],
    [{ action: "review", ...visit, rating: 4, comment: "Test" }, ["patient"]],
    [
      { action: "family", name: "Test", relationship: "Child", birth: "2020-01-01", consent: true },
      ["patient"],
    ],
    [{ action: "remind", label: "Test", time: "11:30" }, ["patient"]],
    [{ action: "taken", id: 1 }, ["patient"]],
    [{ action: "removeReminder", id: 1 }, ["patient"]],
    [{ action: "seen" }, ["patient", "doctor", "admin"]],
  ];
  for (const [input, allowed] of examples) {
    for (const role of ["admin", "patient", "doctor"] as const) {
      if (allowed.includes(role)) assert.equal(parseCommand(role, input).action, input.action);
      else
        assert.throws(
          () => parseCommand(role, input),
          { statusCode: 403 },
          role + " " + input.action,
        );
    }
  }
});

test("booking ignores client-supplied identity and price and requires explicit sharing", () => {
  const book = { action: "book", slot: 1, reason: "Test" };
  assert.throws(() => parseCommand("patient", book), { statusCode: 400 });
  assert.deepEqual(parseCommand("patient", { ...book, share: false, patient: 999, fee: 0 }), {
    ...book,
    share: false,
  });
});
