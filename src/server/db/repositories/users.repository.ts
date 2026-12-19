import "server-only";
import { getDb } from "../client";
import { parseJsonArray } from "@/server/security/auth";
import type { User, HealthProfile } from "@/types";

interface Row extends User, HealthProfile {
  password: string;
}
async function account(field: "email" | "id", value: string | number) {
  const db = await getDb();
  const {
    rows: [row],
  } = await db.query<Row>(
    `SELECT u.id,u.email,u.name,u.role,u.password,
    p.age,p.gender,p.conditions,p.allergies,p.current_medications,p.updated_at
    FROM users u LEFT JOIN health_profiles p ON u.id=p.user_id
    WHERE u.${field}=$1 AND u.active`,
    [value],
  );
  if (!row) return null;
  const { id, name, email, role, password, age, gender, updated_at } = row;
  const profile = {
    age,
    gender,
    updated_at,
    conditions: parseJsonArray(row.conditions),
    allergies: parseJsonArray(row.allergies),
    current_medications: parseJsonArray(row.current_medications),
  };
  return { id, name, email, role, password, profile };
}
export const findUserAuthByEmail = (email: string) => account("email", email);
export async function findUserWithProfileById(userId: number) {
  const found = await account("id", userId);
  if (!found) return null;
  const { id, name, email, role, profile } = found;
  return { user: { id, name, email, role }, profile };
}
export async function updateUserPasswordHash(id: number, hash: string) {
  await (await getDb()).query("UPDATE users SET password=$1 WHERE id=$2", [hash, id]);
}
