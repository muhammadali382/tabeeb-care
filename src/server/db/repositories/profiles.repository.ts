import "server-only";
import { getDb, type Sql } from "../client";
import type { HealthProfile } from "@/types";

export async function upsertHealthProfile(userId: number, profile: HealthProfile, tx?: Sql) {
  const sql = tx ?? (await getDb());
  await sql.query(
    `INSERT INTO health_profiles (user_id,age,gender,conditions,allergies,current_medications)
    VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT(user_id) DO UPDATE SET age=excluded.age,gender=excluded.gender,
    conditions=excluded.conditions,allergies=excluded.allergies,current_medications=excluded.current_medications,
    updated_at=now()`,
    [
      userId,
      profile.age,
      profile.gender,
      JSON.stringify(profile.conditions),
      JSON.stringify(profile.allergies),
      JSON.stringify(profile.current_medications),
    ],
  );
}
