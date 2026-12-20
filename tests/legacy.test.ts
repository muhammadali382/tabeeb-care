import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { importLegacy } from "../scripts/lib/import-legacy";
import { closeDb, getDb } from "../src/server/db/client";
import { loginUser } from "../src/server/services/auth.service";
import { getMedsHistory } from "../src/server/services/meds.service";
import { getTriageHistory } from "../src/server/services/triage.service";

test("legacy import is atomic, read-only at source, and refuses an occupied destination", async (t) => {
  Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: "" });
  const folder = await mkdtemp(join(tmpdir(), "tabeeb-legacy-"));
  t.after(async () => {
    await closeDb();
    await rm(folder, { recursive: true, force: true });
  });
  const backup = join(folder, "fixture.db");
  const fixture = new DatabaseSync(backup);
  fixture.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT, password TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE health_profiles (id INTEGER PRIMARY KEY, user_id INTEGER, allergies TEXT);
    CREATE TABLE triage_sessions (user_id INTEGER, messages TEXT, triage_level TEXT, summary TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE medication_checks (user_id INTEGER, medications_input TEXT, schedule_result TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    INSERT INTO users(id,name,email,password) VALUES
      (42,'Demo','Demo@example.invalid','synthetic-test'),
      (43,'Invalid','invalid@example.invalid',NULL);
    INSERT INTO health_profiles VALUES (1,42,'["Example"]');
    INSERT INTO triage_sessions(user_id,messages) VALUES (42,'[{"question":"When?","answer":"Today"}]');
    INSERT INTO medication_checks(user_id,medications_input,schedule_result) VALUES
      (42,'Example','{"medications":[{"name":"Example","generic":"Example","purpose":"Test","food_instruction":"Demo","schedule":{"morning":true}}]}');
  `);
  fixture.close();
  await assert.rejects(importLegacy(backup), /Missing credential/);
  const db = await getDb();
  assert.equal((await db.query("SELECT id FROM users")).rows.length, 0);
  const repair = new DatabaseSync(backup);
  repair.exec("DELETE FROM users WHERE id=43");
  repair.close();
  const before = await readFile(backup);
  await importLegacy(backup);
  assert.deepEqual(await readFile(backup), before);
  const { user, profile } = await loginUser("demo@example.invalid", "synthetic-test");
  assert.deepEqual(profile.allergies, ["Example"]);
  const [chat] = await getTriageHistory(user.id);
  assert.equal(chat.messages[0].content, "When?\nToday");
  const [check] = await getMedsHistory(user.id);
  assert.ok(check.schedule_result?.medications?.[0]);
  assert.equal("schedule" in check.schedule_result.medications[0], false);
  await assert.rejects(importLegacy(backup), /empty target/);
});
