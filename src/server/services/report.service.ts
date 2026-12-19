import { normalizeTranscript } from "@/lib/transcript";
import { z } from "zod";
import { checkSafetyGuardrails } from "@/lib/guardrails";
import "server-only";
import groq, { GROQ_MODEL } from "@/server/ai/groq";
import { DOCTOR_REPORT_SYSTEM_PROMPT } from "@/server/ai/prompts/report.prompt";
import { LAB_REPORT_SYSTEM_PROMPT } from "@/server/ai/prompts/lab-report.prompt";
import { retrieveDetailedContext } from "@/lib/rag/retriever";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import { createTriageSession } from "@/server/db/repositories/triage.repository";
import { ServiceError } from "./errors";

export interface IntakeQA {
  question: string;
  answer: string;
}

export interface ChatMsg {
  role: string;
  content: string;
}

const MIN_REQUIRED_QUESTIONS = 3;

function cleanStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter(
      (item): item is string =>
        typeof item === "string" &&
        item.trim().length > 3 &&
        !/^[\]\[\{\}:,]+$/.test(item.trim()) &&
        !item.includes("questions_for_doctor"),
    )
    .map((s) => s.trim())
    .slice(0, 6);
}

export async function generateDoctorReport(
  userId: number,
  input: {
    intakeAnswers?: IntakeQA[];
    messages?: ChatMsg[];
    labReportSummary?: string | null;
  },
) {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  let formattedIntake = "";
  let combinedUserText = "";
  let answeredCount = 0;

  if (Array.isArray(input.intakeAnswers) && input.intakeAnswers.length > 0) {
    const validAnswers = input.intakeAnswers.filter(
      (qa) => qa && typeof qa.answer === "string" && qa.answer.trim().length > 0,
    );
    answeredCount = validAnswers.length;
    formattedIntake = validAnswers
      .map((qa, i) => `Q${i + 1}: ${qa.question}\nPatient Answer: ${qa.answer.trim()}`)
      .join("\n\n");
    combinedUserText = validAnswers.map((qa) => qa.answer.trim()).join(" ");
  } else if (Array.isArray(input.messages) && input.messages.length > 0) {
    const userTurns = input.messages.filter(
      (m) => m && m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0,
    );
    answeredCount = userTurns.length;
    formattedIntake = input.messages
      .filter((m) => m && typeof m.content === "string" && m.content.trim().length > 0)
      .map((m) => `${m.role === "user" ? "Patient" : "TabeebCare AI"}: ${m.content.trim()}`)
      .join("\n\n");
    combinedUserText = userTurns.map((m) => m.content.trim()).join(" ");
  }

  if (answeredCount < MIN_REQUIRED_QUESTIONS) {
    throw new ServiceError(
      `Please answer at least ${MIN_REQUIRED_QUESTIONS} clinical intake questions before generating a comprehensive doctor report (currently ${answeredCount}/${MIN_REQUIRED_QUESTIONS}).`,
      400,
      { answeredCount, requiredCount: MIN_REQUIRED_QUESTIONS },
    );
  }

  let profileText = "No recorded health profile.";

  try {
    const found = await findUserWithProfileById(userId);
    if (found) {
      const { profile } = found;
      profileText = `
Age: ${profile.age || "Not specified"} | Gender: ${profile.gender || "Not specified"}
Chronic Conditions: ${profile.conditions.join(", ") || "None"}
Known Allergies: ${profile.allergies.join(", ") || "None"}
Current Medications: ${profile.current_medications.join(", ") || "None"}`;
    }
  } catch (dbErr) {
    console.warn("Doctor Report profile lookup skipped:", dbErr);
  }

  const ragResult = retrieveDetailedContext(combinedUserText);

  const userPrompt = `[PATIENT HEALTH PROFILE]
${profileText}

[MULTI-QUESTION CLINICAL INTAKE (${answeredCount} RESPONSES)]
${formattedIntake}

${input.labReportSummary ? `[ATTACHED MEDICAL / LAB REPORT FINDINGS]\n${input.labReportSummary}\n` : ""}
${ragResult.contextText ? `[MATCHED CLINICAL PROTOCOLS]\n${ragResult.contextText}\n` : ""}
Synthesize ALL patient answers above into a concise, accurate SBAR Doctor Handover Report in strict JSON format (1-2 crisp sentences per field in plain English).`;

  const completion = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: DOCTOR_REPORT_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
    max_tokens: 4096,
    ...({ reasoning_effort: "low" } as Record<string, unknown>),
  });

  const rawContent = completion.choices[0]?.message?.content || "{}";
  let parsedReport: Record<string, unknown>;
  try {
    parsedReport = JSON.parse(rawContent);
  } catch {
    throw new ServiceError("Failed to parse structured doctor report JSON", 500);
  }

  if (parsedReport.timeline_en)
    parsedReport.timeline_en = cleanStringArray(parsedReport.timeline_en);
  if (parsedReport.timeline_ur)
    parsedReport.timeline_ur = cleanStringArray(parsedReport.timeline_ur);
  if (parsedReport.questions_for_doctor_en) {
    parsedReport.questions_for_doctor_en = cleanStringArray(
      parsedReport.questions_for_doctor_en,
    ).slice(0, 3);
  }
  if (parsedReport.questions_for_doctor_ur) {
    parsedReport.questions_for_doctor_ur = cleanStringArray(
      parsedReport.questions_for_doctor_ur,
    ).slice(0, 3);
  }

  const risk = checkSafetyGuardrails(combinedUserText);
  if (risk.isAcuteMedicalEmergency || risk.isSelfHarmOrCrisis)
    parsedReport.triage_level = "emergency";
  const validated = z
    .object({
      triage_level: z.enum(["emergency", "urgent", "routine", "home"]),
      chief_complaint_en: z.string(),
      situation_en: z.string(),
      assessment_en: z.string(),
      timeline_en: z.array(z.string()),
      recommendations_en: z.string(),
      questions_for_doctor_en: z.array(z.string()),
      lab_findings_summary_en: z.string().nullish(),
    })
    .safeParse(parsedReport);
  if (!validated.success) throw new ServiceError("Unable to verify this report. Try again.", 502);
  await createTriageSession({
    userId,
    messages: normalizeTranscript(input.intakeAnswers ?? input.messages),
    triageLevel: validated.data.triage_level,
    summary: validated.data.chief_complaint_en,
    report: validated.data,
  });

  return {
    answeredCount,
    matchedProtocols: ragResult.matchedProtocols.map((p) => ({
      id: p.id,
      title: p.title,
    })),
    report: validated.data,
  };
}

export async function analyzeLabReport(userId: number, reportTextRaw: unknown) {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  if (!reportTextRaw || typeof reportTextRaw !== "string" || reportTextRaw.trim().length < 5) {
    throw new ServiceError(
      "Please upload an image or provide extracted medical report text to analyze",
      400,
    );
  }

  if (reportTextRaw.length > 4000)
    throw new ServiceError("Review one section at a time, up to 4000 characters.");
  let profileContext = "No recorded patient profile.";
  try {
    const found = await findUserWithProfileById(userId);
    if (found) {
      const { profile } = found;
      profileContext = `Age: ${profile.age || "N/A"}, Gender: ${profile.gender || "N/A"}).
Known Chronic Conditions: ${profile.conditions.join(", ") || "None"}.
Recorded Allergies: ${profile.allergies.join(", ") || "None"}.
Current Medications: ${profile.current_medications.join(", ") || "None"}.`;
    }
  } catch (dbErr) {
    console.warn("Report Analyze profile lookup skipped:", dbErr);
  }

  const userPrompt = `[PATIENT HEALTH PROFILE]
${profileContext}

[OCR-EXTRACTED MEDICAL / LAB REPORT TEXT]
"""
${reportTextRaw.trim().slice(0, 4000)}
"""

Analyze all lab values and findings above, classify each marker as high, low, or normal against standard ranges, explain them clearly in simple English, and note any important connections to the patient's chronic conditions or medications.`;

  const completion = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: LAB_REPORT_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
    max_tokens: 4096,
    ...({ reasoning_effort: "low" } as Record<string, unknown>),
  });

  const rawContent = completion.choices[0]?.message?.content || "{}";
  try {
    return z
      .object({
        report_title: z.string(),
        overall_status: z.enum(["urgent", "attention_needed", "normal"]),
        summary_en: z.string(),
        markers: z.array(
          z.object({
            name: z.string(),
            value: z.string(),
            reference_range: z.string(),
            status: z.enum(["high", "low", "normal"]),
            explanation_en: z.string(),
          }),
        ),
        profile_alerts: z.array(z.string()).optional(),
        next_steps_en: z.string(),
      })
      .parse(JSON.parse(rawContent));
  } catch {
    throw new ServiceError("Failed to parse structured lab report analysis", 500);
  }
}
