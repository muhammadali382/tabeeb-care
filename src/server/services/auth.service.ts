import "server-only";
import { getDb } from "../db/client";
import {
  findUserAuthByEmail,
  findUserWithProfileById,
  updateUserPasswordHash,
} from "@/server/db/repositories/users.repository";
import { upsertHealthProfile } from "@/server/db/repositories/profiles.repository";
import { hashPassword, isValidEmail, parseJsonArray, verifyPassword } from "@/server/security/auth";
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

  const { valid, needsRehash } = verifyPassword(rawPassword, found.password);
  if (!valid) {
    throw new ServiceError("Invalid email or password.", 401);
  }

  if (needsRehash) {
    try {
      await updateUserPasswordHash(found.id, hashPassword(rawPassword));
    } catch {
      // Non-fatal
    }
  }

  return {
    user: { id: found.id, name: found.name, email: found.email, role: found.role },
    profile: found.profile,
  };
}

export async function signupUser(input: {
  role?: unknown;
  name?: unknown;
  email?: unknown;
  password?: unknown;
  age?: unknown;
  gender?: unknown;
  conditions?: unknown;
  allergies?: unknown;
  current_medications?: unknown;
}): Promise<{ user: User; profile: HealthProfile }> {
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

  let parsedAge: number | null = null;
  if (input.age !== undefined && input.age !== null && String(input.age).trim() !== "") {
    const numAge = Number(input.age);
    if (!Number.isInteger(numAge) || numAge < 1 || numAge > 120) {
      throw new ServiceError("Age must be a whole number between 1 and 120.", 400);
    }
    parsedAge = numAge;
  }

  const cleanGender =
    typeof input.gender === "string" && ["Male", "Female", "Other"].includes(input.gender)
      ? input.gender
      : null;

  const conditionsList = parseJsonArray(input.conditions);
  const allergiesList = parseJsonArray(input.allergies);
  const medicationsList = parseJsonArray(input.current_medications);

  const passwordHash = hashPassword(rawPassword);
  const profile: HealthProfile = {
    age: parsedAge,
    gender: cleanGender,
    conditions: conditionsList,
    allergies: allergiesList,
    current_medications: medicationsList,
  };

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
