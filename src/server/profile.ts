import "server-only";
import type { HealthProfile } from "@/types";
import { ServiceError } from "./services/errors";

export type ProfileInput = Partial<Record<Exclude<keyof HealthProfile, "updated_at">, unknown>>;

export function parseJsonArray(val: unknown, maxItems = 50, maxItemLength = 100): string[] {
  let rawItems: string[] = [];

  if (Array.isArray(val)) {
    rawItems = val.map((item) => String(item).trim()).filter(Boolean);
  } else if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          rawItems = parsed.map((item) => String(item).trim()).filter(Boolean);
        } else {
          rawItems = [trimmed];
        }
      } catch {
        rawItems = trimmed
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }
  }

  return rawItems.slice(0, maxItems).map((item) => item.slice(0, maxItemLength));
}

export function normalizeProfile(input: ProfileInput): HealthProfile {
  const rawAge = typeof input.age === "string" ? input.age.trim() : input.age;
  const age =
    rawAge == null || rawAge === ""
      ? null
      : typeof rawAge === "string" && /^\d+$/.test(rawAge)
        ? Number(rawAge)
        : rawAge;
  if (age !== null && (typeof age !== "number" || !Number.isInteger(age) || age < 1 || age > 120)) {
    throw new ServiceError("Age must be a whole number between 1 and 120.", 400);
  }
  return {
    age,
    gender:
      typeof input.gender === "string" && ["Male", "Female", "Other"].includes(input.gender)
        ? input.gender
        : null,
    conditions: parseJsonArray(input.conditions),
    allergies: parseJsonArray(input.allergies),
    current_medications: parseJsonArray(input.current_medications),
  };
}
