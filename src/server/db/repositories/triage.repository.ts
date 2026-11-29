import "server-only";
import { getDb } from "@/server/db/client";
import type { TriageSessionRecord } from "@/types";

export async function listTriageSessionsByUserId(
  userId: number,
  limit = 20
): Promise<TriageSessionRecord[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `
      SELECT id, messages, triage_level, summary, created_at
      FROM triage_sessions
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `,
    args: [userId, limit],
  });

  return result.rows.map((row) => {
    let parsedMessages: Array<{ role: string; content: string }> = [];
    try {
      const parsed = JSON.parse(String(row.messages || "[]"));
      if (Array.isArray(parsed)) parsedMessages = parsed;
    } catch {
      parsedMessages = [];
    }

    return {
      id: Number(row.id),
      messages: parsedMessages,
      triage_level: row.triage_level ? String(row.triage_level) : null,
      summary: row.summary ? String(row.summary) : "",
      created_at: row.created_at ? String(row.created_at) : null,
    };
  });
}

export async function createTriageSession(params: {
  userId: number;
  messages: unknown;
  triageLevel: string | null;
  summary: string;
}): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: `
      INSERT INTO triage_sessions (user_id, messages, triage_level, summary)
      VALUES (?, ?, ?, ?)
    `,
    args: [
      params.userId,
      JSON.stringify(params.messages),
      params.triageLevel,
      params.summary,
    ],
  });
}
