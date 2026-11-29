import "server-only";
import { getDb } from "@/server/db/client";
import { parseJsonArray } from "@/server/security/auth";
import type { HealthProfile, User } from "@/types";

export interface UserAuthRow {
  id: number;
  name: string;
  email: string;
  password: string;
  profile: HealthProfile;
}

function mapProfileRow(row: Record<string, unknown>): HealthProfile {
  return {
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    gender: row.gender ? String(row.gender) : null,
    conditions: parseJsonArray(row.conditions),
    allergies: parseJsonArray(row.allergies),
    current_medications: parseJsonArray(row.current_medications),
    updated_at: row.updated_at ? String(row.updated_at) : null,
  };
}

export async function findUserAuthByEmail(email: string): Promise<UserAuthRow | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `
      SELECT u.id, u.name, u.email, u.password,
             p.age, p.gender, p.conditions, p.allergies, p.current_medications, p.updated_at
      FROM users u
      LEFT JOIN health_profiles p ON u.id = p.user_id
      WHERE u.email = ?
      LIMIT 1
    `,
    args: [email],
  });

  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;

  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    password: String(row.password || ""),
    profile: mapProfileRow(row),
  };
}

export async function findUserWithProfileById(
  userId: number
): Promise<{ user: User; profile: HealthProfile } | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `
      SELECT u.id, u.name, u.email,
             p.age, p.gender, p.conditions, p.allergies, p.current_medications, p.updated_at
      FROM users u
      LEFT JOIN health_profiles p ON u.id = p.user_id
      WHERE u.id = ?
      LIMIT 1
    `,
    args: [userId],
  });

  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;

  return {
    user: {
      id: Number(row.id),
      name: String(row.name),
      email: String(row.email),
    },
    profile: mapProfileRow(row),
  };
}

export async function userExistsByEmail(email: string): Promise<boolean> {
  const db = await getDb();
  const existing = await db.execute({
    sql: "SELECT id FROM users WHERE email = ? LIMIT 1",
    args: [email],
  });
  return existing.rows.length > 0;
}

export async function createUser(
  name: string,
  email: string,
  passwordHash: string
): Promise<User> {
  const db = await getDb();
  const userResult = await db.execute({
    sql: "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
    args: [name, email, passwordHash],
  });

  return {
    id: Number(userResult.lastInsertRowid),
    name,
    email,
  };
}

export async function updateUserPasswordHash(
  userId: number,
  passwordHash: string
): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "UPDATE users SET password = ? WHERE id = ?",
    args: [passwordHash, userId],
  });
}
