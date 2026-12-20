import "server-only";
import { TRIAGE_BASE_SYSTEM_PROMPT } from "./prompts/triage.prompt";
import type { HealthProfile } from "@/types";

export function buildSystemPrompt(profile: HealthProfile | null, contextText: string): string {
  const parts = [TRIAGE_BASE_SYSTEM_PROMPT];

  if (profile) {
    const parseList = (items: string[]) => items.join(", ") || "None recorded";
    const profileText = `[PATIENT PROFILE - LONG-TERM HEALTH MEMORY]
Name: Patient
Age: ${profile.age ? `${profile.age} years old` : "Not specified"}
Gender: ${profile.gender || "Not specified"}
Chronic Medical Conditions: ${parseList(profile.conditions)}
Known Drug / Food Allergies: ${parseList(profile.allergies)}
Current Active Prescriptions: ${parseList(profile.current_medications)}
Instruction: Incorporate this patient profile into your reasoning. Check for dangerous interactions with existing conditions (e.g. hypertension, diabetes) and flag any known allergies immediately.`;

    parts.push(profileText);
  }

  if (contextText) {
    parts.push(`[CLINICAL PROTOCOL CONTEXT - EVIDENCE-BASED RAG GUIDELINES]
Use the following clinical triaging protocol to guide your urgency evaluation:
${contextText}`);
  }

  parts.push(`[SAFETY RULES - NON-NEGOTIABLE]
- Never override emergency safety: If symptoms match emergency red flags, ALWAYS designate TRIAGE_LEVEL: emergency and instruct immediate 1122 contact.
- Do not make unsupported diagnostic claims. Present recommendations as educational triage.
- Maintain a calm, empathetic, and supportive tone at all times.`);

  return parts.join("\n\n");
}
