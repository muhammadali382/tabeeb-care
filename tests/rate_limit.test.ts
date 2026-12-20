import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit } from "../src/server/security/rate-limit";

describe("In-Memory Sliding Window Rate Limiter", () => {
  it("allows requests within the configured window and blocks excess calls", () => {
    const key = `test-limit-${Date.now()}`;
    const r1 = checkRateLimit(key, 2, 60_000);
    const r2 = checkRateLimit(key, 2, 60_000);
    const r3 = checkRateLimit(key, 2, 60_000);

    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds > 0);
  });

  it("isolates limits across distinct keys", () => {
    const keyA = `test-iso-a-${Date.now()}`;
    const keyB = `test-iso-b-${Date.now()}`;

    assert.equal(checkRateLimit(keyA, 1, 60_000).allowed, true);
    assert.equal(checkRateLimit(keyA, 1, 60_000).allowed, false);
    assert.equal(checkRateLimit(keyB, 1, 60_000).allowed, true);
  });

  it("preserves longer windows when expiring short-lived entries under load", (t) => {
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    const hour = 3_600_000;
    const minute = 60_000;
    checkRateLimit("upload:patient", 1, hour);
    for (let i = 0; i < 2_001; i++) checkRateLimit("care:" + i, 1, minute);

    now += minute;
    assert.equal(checkRateLimit("care:0", 1, minute).allowed, true);
    assert.deepEqual(checkRateLimit("upload:patient", 1, hour), {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 3540,
    });
    now += hour - minute;
    assert.equal(checkRateLimit("upload:patient", 1, hour).allowed, true);
  });
});
