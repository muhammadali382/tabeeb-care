import { DatabaseSync } from "node:sqlite";
import { getDb } from "../../src/server/db/client";
import { migrate } from "../../src/server/db/migrate";
import { hashPassword, isValidEmail } from "../../src/server/security/auth";
import { normalizeTranscript } from "../../src/lib/transcript";
import { z } from "zod";

const storedCredential = /^scrypt:[\da-f]{32}:[\da-f]{128}$/;
const profileList = z.array(z.string());

function legacyList(value: unknown) {
  if (value == null) return "[]";
  return JSON.stringify(profileList.parse(JSON.parse(String(value))));
}

const explanation = z.object({
  medications: z.array(
    z.object({
      name: z.string(),
      generic: z.string(),
      purpose: z.string(),
      food_instruction: z.string(),
      warnings: z.array(z.string()).optional(),
      allergy_message: z.string().nullish(),
      allergy_conflict: z.boolean().optional(),
    }),
  ),
  general_advice: z.string().optional(),
});
export async function importLegacy(path: string) {
  if (!path) throw Error("Pass the path to a SQLite backup.");
  const legacy = new DatabaseSync(path, { readOnly: true });
  try {
    await migrate();
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx.query("LOCK TABLE users IN EXCLUSIVE MODE");
      if ((await tx.query("SELECT 1 FROM users LIMIT 1")).rows.length)
        throw Error("Import requires an empty target database.");
      const rows = legacy.prepare("SELECT * FROM users ORDER BY id").all();
      for (const u of rows) {
        const password = u.password;
        if (typeof password !== "string" || !password)
          throw Error("Missing credential. Review legacy data.");
        if (password.startsWith("scrypt:") && !storedCredential.test(password)) {
          throw Error("Malformed credential. Review legacy data.");
        }
        if (typeof u.email !== "string" || !isValidEmail(u.email.trim())) {
          throw Error("Invalid account email. Review legacy data.");
        }
        const hash = storedCredential.test(password) ? password : hashPassword(password);
        const {
          rows: [user],
        } = await tx.query(
          "INSERT INTO users(name,email,password,created_at) VALUES($1,$2,$3,$4) RETURNING id",
          [u.name, u.email.trim().toLowerCase(), hash, u.created_at],
        );
        const profile = legacy
          .prepare("SELECT * FROM health_profiles WHERE user_id=? ORDER BY id DESC LIMIT 1")
          .get(u.id);
        await tx.query(
          "INSERT INTO health_profiles(user_id,age,gender,conditions,allergies,current_medications) VALUES($1,$2,$3,$4,$5,$6)",
          [
            user.id,
            profile?.age ?? null,
            profile?.gender ?? null,
            legacyList(profile?.conditions),
            legacyList(profile?.allergies),
            legacyList(profile?.current_medications),
          ],
        );
        for (const chat of legacy
          .prepare("SELECT * FROM triage_sessions WHERE user_id=?")
          .all(u.id)) {
          const messages = JSON.parse(String(chat.messages));
          const normalized = normalizeTranscript(messages);
          if (!Array.isArray(messages) || messages.length !== normalized.length)
            throw Error("Review invalid legacy transcript.");
          await tx.query(
            "INSERT INTO triage_sessions(user_id,messages,triage_level,summary,created_at) VALUES($1,$2,$3,$4,$5)",
            [
              user.id,
              JSON.stringify(normalized),
              chat.triage_level,
              chat.summary ?? "Legacy chat",
              chat.created_at,
            ],
          );
        }
        for (const med of legacy
          .prepare("SELECT * FROM medication_checks WHERE user_id=?")
          .all(u.id)) {
          const result = explanation.parse(JSON.parse(String(med.schedule_result)));
          await tx.query(
            "INSERT INTO medication_checks(user_id,medications_input,schedule_result,created_at) VALUES($1,$2,$3,$4)",
            [user.id, med.medications_input, JSON.stringify(result), med.created_at],
          );
        }
      }
    });
  } finally {
    legacy.close();
  }
}
