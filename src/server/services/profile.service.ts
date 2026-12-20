import "server-only";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import { upsertHealthProfile } from "@/server/db/repositories/profiles.repository";
import { normalizeProfile, type ProfileInput } from "../profile";
import { ServiceError } from "./errors";
import type { HealthProfile, User } from "@/types";

export async function getUserProfile(
  userId: number,
): Promise<{ user: User; profile: HealthProfile }> {
  const result = await findUserWithProfileById(userId);
  if (!result) {
    throw new ServiceError("User not found", 404);
  }
  return result;
}

export async function updateUserProfile(
  userId: number,
  input: ProfileInput,
): Promise<HealthProfile> {
  const updatedProfile = normalizeProfile(input);
  await upsertHealthProfile(userId, updatedProfile);
  return updatedProfile;
}
