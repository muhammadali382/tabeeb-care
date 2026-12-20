import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeProfile, parseJsonArray } from "../src/server/profile";

describe("Health profiles", () => {
  it("parses JSON arrays, comma-separated strings, and handles empty values", () => {
    assert.deepEqual(parseJsonArray(["Diabetes", "Hypertension"]), ["Diabetes", "Hypertension"]);
    assert.deepEqual(parseJsonArray('["Penicillin", "Sulfa"]'), ["Penicillin", "Sulfa"]);
    assert.deepEqual(parseJsonArray("Asthma, Migraine"), ["Asthma", "Migraine"]);
    assert.deepEqual(parseJsonArray(null), []);
  });

  it("normalizes the same optional fields for sign-up and updates", () => {
    assert.deepEqual(normalizeProfile({ age: " 34 ", conditions: [" Test "], allergies: "A, B" }), {
      age: 34,
      gender: null,
      conditions: ["Test"],
      allergies: ["A", "B"],
      current_medications: [],
    });
    assert.equal(normalizeProfile({ age: " " }).age, null);
    for (const age of [0, 121, 4.5, true, [12], "1e2"]) {
      assert.throws(() => normalizeProfile({ age }), { statusCode: 400 });
    }
  });
});
