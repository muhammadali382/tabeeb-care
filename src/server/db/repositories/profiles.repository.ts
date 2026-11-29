import "server-only";
import { getDb } from "@/server/db/client";
import type { HealthProfile } from "@/types";

export async function upsertHealthProfile(
  userId: number,
  profile: Omit<HealthProfile, "updated_at">
): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: `
      INSERT INTO health_profiles (user_id, age, gender, conditions, allergies, current_medications, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        age = excluded.age,
        gender = excluded.gender,
        conditions = excluded.conditions,
        allergies = excluded.allergies,
        current_medications = excluded.current_medications,
        updated_at = CURRENT_TIMESTAMP
    `,
    args: [
      userId,
      profile.age,
      profile.gender,
      JSON.stringify(profile.conditions),
      JSON.stringify(profile.allergies),
      JSON.stringify(profile.current_medications),
    ],
  });
}
