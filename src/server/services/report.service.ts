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
        !item.includes("questions_for_doctor")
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
  }
) {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  let formattedIntake = "";
  let combinedUserText = "";
  let answeredCount = 0;

  if (Array.isArray(input.intakeAnswers) && input.intakeAnswers.length > 0) {
    const validAnswers = input.intakeAnswers.filter(
      (qa) => qa && typeof qa.answer === "string" && qa.answer.trim().length > 0
    );
    answeredCount = validAnswers.length;
    formattedIntake = validAnswers
      .map((qa, i) => `Q${i + 1}: ${qa.question}\nPatient Answer: ${qa.answer.trim()}`)
      .join("\n\n");
    combinedUserText = validAnswers.map((qa) => qa.answer.trim()).join(" ");
  } else if (Array.isArray(input.messages) && input.messages.length > 0) {
    const userTurns = input.messages.filter(
      (m) => m && m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0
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
      { answeredCount, requiredCount: MIN_REQUIRED_QUESTIONS }
    );
  }

  let profileText = "No recorded health profile.";
  let hasProfile = false;
  try {
    const found = await findUserWithProfileById(userId);
    if (found) {
      hasProfile = true;
      const { user, profile } = found;
      profileText = `Name: ${user.name || "Patient"}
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

  if (parsedReport.timeline_en) parsedReport.timeline_en = cleanStringArray(parsedReport.timeline_en);
  if (parsedReport.timeline_ur) parsedReport.timeline_ur = cleanStringArray(parsedReport.timeline_ur);
  if (parsedReport.questions_for_doctor_en) {
    parsedReport.questions_for_doctor_en = cleanStringArray(parsedReport.questions_for_doctor_en).slice(0, 3);
  }
  if (parsedReport.questions_for_doctor_ur) {
    parsedReport.questions_for_doctor_ur = cleanStringArray(parsedReport.questions_for_doctor_ur).slice(0, 3);
  }

  if (hasProfile) {
    try {
      const level =
        typeof parsedReport.triage_level === "string"
          ? parsedReport.triage_level
          : ragResult.highestSeverity || "routine";
      const summary =
        typeof parsedReport.chief_complaint_en === "string"
          ? parsedReport.chief_complaint_en
          : "Multi-question Doctor SBAR Report";

      await createTriageSession({
        userId,
        messages: input.intakeAnswers || input.messages || [],
        triageLevel: level,
        summary,
      });
    } catch (dbErr) {
      console.error("Failed to persist doctor report session:", dbErr);
    }
  }

  return {
    answeredCount,
    matchedProtocols: ragResult.matchedProtocols.map((p) => ({
      id: p.id,
      title: p.title,
    })),
    report: parsedReport,
  };
}

export async function analyzeLabReport(userId: number, reportTextRaw: unknown) {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  if (!reportTextRaw || typeof reportTextRaw !== "string" || reportTextRaw.trim().length < 5) {
    throw new ServiceError(
      "Please upload an image or provide extracted medical report text to analyze",
      400
    );
  }

  let profileContext = "No recorded patient profile.";
  try {
    const found = await findUserWithProfileById(userId);
    if (found) {
      const { user, profile } = found;
      profileContext = `Patient: ${user.name || "Patient"} (Age: ${profile.age || "N/A"}, Gender: ${profile.gender || "N/A"}).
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
    return JSON.parse(rawContent) as Record<string, unknown>;
  } catch {
    throw new ServiceError("Failed to parse structured lab report analysis", 500);
  }
}
