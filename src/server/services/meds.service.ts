import "server-only";
import groq, { GROQ_MODEL } from "@/server/ai/groq";
import { MEDS_SYSTEM_PROMPT } from "@/server/ai/prompts/meds.prompt";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import {
  createMedCheck,
  listMedChecksByUserId,
} from "@/server/db/repositories/meds.repository";
import { ServiceError } from "./errors";
import type { MedCheckRecord, MedsAnalysisResult } from "@/types";

export async function getMedsHistory(userId: number): Promise<MedCheckRecord[]> {
  return listMedChecksByUserId(userId, 20);
}

export async function analyzeMedications(
  userId: number,
  medicationsRaw: unknown
): Promise<MedsAnalysisResult> {
  if (!medicationsRaw || typeof medicationsRaw !== "string" || !medicationsRaw.trim()) {
    throw new ServiceError("Please provide one or more medication names", 400);
  }

  const cleanMeds = medicationsRaw.trim();
  if (cleanMeds.length > 2000) {
    throw new ServiceError("Medication input is too long (maximum 2000 characters).", 400);
  }

  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  let userContextString = "No specific patient profile provided.";
  const userWithProfile = await findUserWithProfileById(userId);

  if (userWithProfile) {
    const { user, profile } = userWithProfile;
    userContextString = `Patient: ${user.name || "Patient"}.
Age: ${profile.age || "Unknown"}.
Gender: ${profile.gender || "Unknown"}.
Known Chronic Conditions: ${profile.conditions.join(", ") || "None"}.
Recorded Allergies: ${profile.allergies.join(", ") || "None"}.
Current Medications: ${profile.current_medications.join(", ") || "None"}.`;
  }

  const userPrompt = `Patient Profile Information:
${userContextString}

Prescription / Medication Names to Analyze:
"${cleanMeds}"

Analyze these medications, create a daily morning/afternoon/evening/night dosage schedule, explain their purpose in plain English, detail critical food/drink precautions, and flag any conflicts with the patient's recorded allergies or existing conditions.`;

  const completion = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: MEDS_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.5,
    max_tokens: 1200,
  });

  const rawResponse = completion.choices[0]?.message?.content || "{}";
  let parsedResult: MedsAnalysisResult;
  try {
    parsedResult = JSON.parse(rawResponse) as MedsAnalysisResult;
  } catch {
    throw new ServiceError("Failed to parse structured medication data", 500);
  }

  try {
    await createMedCheck({
      userId,
      medicationsInput: cleanMeds,
      rawScheduleJson: rawResponse,
    });
  } catch (err) {
    console.error(
      "Failed to save medication_check history:",
      err instanceof Error ? err.message : "unknown error"
    );
  }

  return parsedResult;
}
