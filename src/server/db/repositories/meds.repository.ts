import "server-only";
import { getDb } from "../client";
import type { MedCheckRecord } from "@/types";
export async function listMedChecksByUserId(userId: number) {
  return (
    await (
      await getDb()
    ).query<MedCheckRecord>(
      "SELECT id,medications_input,schedule_result,created_at FROM medication_checks WHERE user_id=$1 ORDER BY created_at DESC,id DESC",
      [userId],
    )
  ).rows;
}
export async function createMedCheck(input: {
  userId: number;
  medicationsInput: string;
  rawScheduleJson: string;
}) {
  await (
    await getDb()
  ).query(
    "INSERT INTO medication_checks(user_id,medications_input,schedule_result) VALUES($1,$2,$3)",
    [input.userId, input.medicationsInput, input.rawScheduleJson],
  );
}
