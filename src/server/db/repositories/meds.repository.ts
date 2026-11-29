import "server-only";
import { getDb } from "@/server/db/client";
import type { MedCheckRecord, MedsAnalysisResult } from "@/types";

export async function listMedChecksByUserId(
  userId: number,
  limit = 20
): Promise<MedCheckRecord[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `
      SELECT id, medications_input, schedule_result, created_at
      FROM medication_checks
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `,
    args: [userId, limit],
  });

  return result.rows.map((row) => {
    let parsedSchedule: MedsAnalysisResult | null = null;
    try {
      parsedSchedule = JSON.parse(String(row.schedule_result || "{}")) as MedsAnalysisResult;
    } catch {
      parsedSchedule = null;
    }

    return {
      id: Number(row.id),
      medications_input: String(row.medications_input || ""),
      schedule_result: parsedSchedule,
      created_at: row.created_at ? String(row.created_at) : null,
    };
  });
}

export async function createMedCheck(params: {
  userId: number;
  medicationsInput: string;
  rawScheduleJson: string;
}): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: `
      INSERT INTO medication_checks (user_id, medications_input, schedule_result)
      VALUES (?, ?, ?)
    `,
    args: [params.userId, params.medicationsInput, params.rawScheduleJson],
  });
}
