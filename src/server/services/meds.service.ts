import { z } from "zod";
import { replyLanguage } from "../ai/language";
import "server-only";
import groq, { GROQ_MODEL } from "@/server/ai/groq";
import { MEDS_SYSTEM_PROMPT } from "@/server/ai/prompts/meds.prompt";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import { createMedCheck, listMedChecksByUserId } from "@/server/db/repositories/meds.repository";
import { ServiceError } from "./errors";
import type { MedCheckRecord, MedsAnalysisResult } from "@/types";

export async function getMedsHistory(userId: number): Promise<MedCheckRecord[]> {
  return listMedChecksByUserId(userId);
}

export async function analyzeMedications(
  userId: number,
  medicationsRaw: unknown,
  language?: unknown,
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
    const { profile } = userWithProfile;
    userContextString = `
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

Analyze these medications,  explain their purpose in plain English, detail critical food/drink precautions, and flag any conflicts with the patient's recorded allergies or existing conditions.`;

  const completion = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: MEDS_SYSTEM_PROMPT + " " + replyLanguage(language) },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.5,
    max_tokens: 1200,
  });

  const rawResponse = completion.choices[0]?.message?.content || "{}";
  let parsedResult: MedsAnalysisResult;
  try {
    parsedResult = z
      .object({
        medications: z
          .array(
            z.object({
              name: z.string().min(1),
              generic: z.string(),
              purpose: z.string(),
              food_instruction: z.string(),
              warnings: z.array(z.string()).optional(),
              allergy_conflict: z.boolean(),
              allergy_message: z.string().nullable(),
            }),
          )
          .min(1),
        general_advice: z.string().optional(),
      })
      .parse(JSON.parse(rawResponse));
  } catch {
    throw new ServiceError("Unable to verify this explanation. Check with a pharmacist.", 502);
  }
  await createMedCheck({
    userId,
    medicationsInput: cleanMeds,
    rawScheduleJson: JSON.stringify(parsedResult),
  });
  return parsedResult;
}
