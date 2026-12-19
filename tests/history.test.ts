import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeTranscript } from "../src/lib/transcript";
import { formatTriageSessionExport } from "../src/lib/format";
import { getDb, closeDb } from "../src/server/db/client";
import { migrate } from "../src/server/db/migrate";
import {
  saveTriageSession,
  streamTriageConsultation,
  getTriageHistory,
} from "../src/server/services/triage.service";

test("guided questions, answers and saved reports export together", () => {
  const messages = normalizeTranscript([{ question: "When?", answer: "Today" }, null]);
  const text = formatTriageSessionExport({
    id: 1,
    summary: "",
    messages,
    report: { situation_en: "Test report" },
    triage_level: null,
    created_at: null,
  });
  assert.match(text, /When\?\nToday/);
  assert.match(text, /Test report/);
});
test("replies update one thread and emergency detection works without AI", async () => {
  Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: "", GROQ_API_KEY: "" });
  try {
    await migrate();
    const db = await getDb();
    await db.query(
      "INSERT INTO users(name,email,password) VALUES('Test','test@example.invalid','unused')",
    );
    const thread = crypto.randomUUID();
    const messages = [{ role: "user" as const, content: "chest pain and shortness of breath" }];
    const stream = await streamTriageConsultation(1, messages, thread);
    assert.match(await new Response(stream).text(), /TRIAGE_LEVEL: emergency/);
    await saveTriageSession(1, [...messages, ...messages, ...messages], "routine", thread);
    const history = await getTriageHistory(1);
    assert.equal(history.length, 1);
    assert.equal(history[0].triage_level, "emergency");
    assert.equal(history[0].messages.length, 3);
  } finally {
    await closeDb();
  }
});
