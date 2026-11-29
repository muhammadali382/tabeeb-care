import "server-only";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import { upsertHealthProfile } from "@/server/db/repositories/profiles.repository";
import { parseJsonArray } from "@/server/security/auth";
import { ServiceError } from "./errors";
import type { HealthProfile, User } from "@/types";

export async function getUserProfile(
  userId: number
): Promise<{ user: User; profile: HealthProfile }> {
  const result = await findUserWithProfileById(userId);
  if (!result) {
    throw new ServiceError("User not found", 404);
  }
  return result;
}

export async function updateUserProfile(
  userId: number,
  input: {
    age?: unknown;
    gender?: unknown;
    conditions?: unknown;
    allergies?: unknown;
    current_medications?: unknown;
  }
): Promise<HealthProfile> {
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

  const updatedProfile: HealthProfile = {
    age: parsedAge,
    gender: cleanGender,
    conditions: parseJsonArray(input.conditions),
    allergies: parseJsonArray(input.allergies),
    current_medications: parseJsonArray(input.current_medications),
  };

  await upsertHealthProfile(userId, updatedProfile);
  return updatedProfile;
}
