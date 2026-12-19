import type { MedCheckRecord, TriageSessionRecord } from "@/types";

export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "Recent";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatTriageSessionExport(session: TriageSessionRecord): string {
  const lines = [
    "TABEEBCARE — SYMPTOM TRIAGE TRANSCRIPT",
    `Session ID: #${session.id}`,
    `Date: ${formatDisplayDate(session.created_at)}`,
    `Triage Level: ${(session.triage_level || "unspecified").toUpperCase()}`,
    "",
    ...(session.report
      ? [
          "--- VISIT PREPARATION ---",
          session.report.situation_en,
          ...(session.report.timeline_en ?? []),
          session.report.assessment_en,
          session.report.lab_findings_summary_en,
          session.report.recommendations_en,
          ...(session.report.questions_for_doctor_en ?? []),
        ].filter(Boolean)
      : []),
    "--- CONVERSATION ---",
    ...session.messages.map((m) => `[${m.role.toUpperCase()}]\n${m.content}\n`),
    "---",
    "Disclaimer: Educational health literacy & triage guidance only. Not a medical diagnosis.",
  ];
  return lines.join("\n");
}

export function formatMedCheckExport(check: MedCheckRecord): string {
  const meds = check.schedule_result?.medications || [];
  const lines = [
    "TABEEBCARE — AI MEDICINE EXPLANATION",
    `Check ID: #${check.id}`,
    `Date: ${formatDisplayDate(check.created_at)}`,
    `Input: ${check.medications_input}`,
    "",
    "--- MEDICATIONS ---",
    ...meds.map((m) =>
      [
        `• ${m.name} (${m.purpose || "General"})`,
        `  Food considerations: ${m.food_instruction || "None specified"}`,
        m.allergy_conflict && m.allergy_message ? `  ALLERGY WARNING: ${m.allergy_message}` : "",
        m.warnings && m.warnings.length > 0 ? `  Warnings: ${m.warnings.join("; ")}` : "",
        "",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    check.schedule_result?.general_advice
      ? `General Advice: ${check.schedule_result.general_advice}`
      : "",
  ];
  return lines.join("\n");
}
