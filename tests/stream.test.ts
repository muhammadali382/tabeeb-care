import { test } from "node:test";
import assert from "node:assert/strict";
import { readTriageStream } from "../src/features/triage/read-stream";
import type { RetrievalMeta } from "../src/types";

function bytes(text: string) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of new TextEncoder().encode(text)) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
}

test("split metadata stays out of multilingual text and history", async () => {
  const meta = {
    type: "meta",
    protocols: [],
    severity: "routine",
    matchedKeywords: [],
    profileUsed: { conditions: ["Test condition"], allergies: [] },
  };
  const reply = "TRIAGE_LEVEL: routine\n\nٹیسٹ";
  const headers: RetrievalMeta[] = [];
  const updates: string[] = [];
  const result = await readTriageStream(
    bytes("data: " + JSON.stringify(meta) + "\n\n" + reply),
    (value) => headers.push(value),
    (value) => updates.push(value),
  );
  assert.deepEqual(headers, [meta]);
  assert.equal(result, reply);
  assert.equal(updates.at(-1), reply);
  assert.ok(updates.every((text) => reply.startsWith(text)));
});

test("a plain emergency response streams without a header", async () => {
  const reply = "TRIAGE_LEVEL: emergency";
  assert.equal(
    await readTriageStream(
      bytes(reply),
      () => assert.fail(),
      () => {},
    ),
    reply,
  );
});

test("a truncated header never appears as an assistant response", async () => {
  await assert.rejects(
    readTriageStream(
      bytes('data: {"type":"meta"'),
      () => assert.fail(),
      () => assert.fail(),
    ),
    /Incomplete response/,
  );
});
