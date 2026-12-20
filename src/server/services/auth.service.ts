import "server-only";
import { normalizeProfile, type ProfileInput } from "../profile";
import { getDb } from "../db/client";
import {
  findUserAuthByEmail,
  findUserWithProfileById,
} from "@/server/db/repositories/users.repository";
import { upsertHealthProfile } from "@/server/db/repositories/profiles.repository";
import { hashPassword, isValidEmail, verifyPassword } from "@/server/security/auth";
import { ServiceError } from "./errors";
import type { HealthProfile, User } from "@/types";

export async function loginUser(
  emailRaw: unknown,
  passwordRaw: unknown,
): Promise<{ user: User; profile: HealthProfile }> {
  const cleanEmail = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : "";
  const rawPassword = typeof passwordRaw === "string" ? passwordRaw : "";

  if (!cleanEmail || !rawPassword) {
    throw new ServiceError("Email and password are required.", 400);
  }

  if (!isValidEmail(cleanEmail) || rawPassword.length > 128) {
    throw new ServiceError("Please enter a valid email address and password.", 400);
  }

  const found = await findUserAuthByEmail(cleanEmail);
  if (!found) {
    throw new ServiceError("Invalid email or password.", 401);
  }

  const { valid } = verifyPassword(rawPassword, found.password);
  if (!valid) {
    throw new ServiceError("Invalid email or password.", 401);
  }

  return {
    user: { id: found.id, name: found.name, email: found.email, role: found.role },
    profile: found.profile,
  };
}

export async function signupUser(
  input: ProfileInput & {
    role?: unknown;
    name?: unknown;
    email?: unknown;
    password?: unknown;
  },
): Promise<{ user: User; profile: HealthProfile }> {
  const cleanName = typeof input.name === "string" ? input.name.trim() : "";
  const cleanEmail = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const rawPassword = typeof input.password === "string" ? input.password : "";

  if (!cleanName || cleanName.length < 2 || cleanName.length > 100) {
    throw new ServiceError("Please enter your full name (2 to 100 characters).", 400);
  }

  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    throw new ServiceError("Please enter a valid email address.", 400);
  }

  if (rawPassword.length < 10 || rawPassword.length > 128) {
    throw new ServiceError("Password must be between 10 and 128 characters long.", 400);
  }

  const profile = normalizeProfile(input);
  const passwordHash = hashPassword(rawPassword);

  const user = await (
    await getDb()
  ).transaction(async (tx) => {
    const {
      rows: [created],
    } = await tx.query<User>(
      "INSERT INTO users(name,email,password,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id,name,email,role",
      [cleanName, cleanEmail, passwordHash, input.role === "doctor" ? "doctor" : "patient"],
    );
    if (!created) throw new ServiceError("This email is already registered.", 409);
    if (created.role === "patient") await upsertHealthProfile(created.id, profile, tx);
    return created;
  });

  return { user, profile };
}

export async function getAuthenticatedUser(
  userId: number,
): Promise<{ user: User; profile: HealthProfile } | null> {
  return findUserWithProfileById(userId);
}
