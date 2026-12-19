import "server-only";
import { getDb } from "../client";
import type { TriageSessionRecord } from "@/types";

export async function listTriageSessionsByUserId(userId: number) {
  return (
    await (
      await getDb()
    ).query<TriageSessionRecord>(
      "SELECT id,messages,triage_level,summary,report,created_at FROM triage_sessions WHERE user_id=$1 ORDER BY created_at DESC,id DESC",
      [userId],
    )
  ).rows;
}
export async function createTriageSession(input: {
  userId: number;
  messages: unknown;
  triageLevel: string | null;
  summary: string;
  thread?: string;
  report?: unknown;
}) {
  await (
    await getDb()
  ).query(
    `INSERT INTO triage_sessions(user_id,messages,triage_level,summary,thread,report)
    VALUES($1,$2,$3,$4,COALESCE($5::uuid,gen_random_uuid()),$6)
    ON CONFLICT(user_id,thread) DO UPDATE SET messages=excluded.messages,
    triage_level=CASE WHEN triage_sessions.triage_level='emergency' THEN 'emergency' ELSE excluded.triage_level END,
    summary=excluded.summary,created_at=now()
    WHERE jsonb_array_length(excluded.messages)>=jsonb_array_length(triage_sessions.messages)`,
    [
      input.userId,
      JSON.stringify(input.messages),
      input.triageLevel,
      input.summary,
      input.thread ?? null,
      input.report ? JSON.stringify(input.report) : null,
    ],
  );
}
