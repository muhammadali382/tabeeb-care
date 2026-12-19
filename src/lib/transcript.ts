import type { TriageMessage } from "@/types";
export function normalizeTranscript(input: unknown): TriageMessage[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((entry): TriageMessage[] => {
    if (typeof entry?.answer === "string" && typeof entry.question === "string")
      return [{ role: "user", content: entry.question + "\n" + entry.answer }];
    if (
      (entry?.role === "assistant" || entry?.role === "user") &&
      typeof entry.content === "string"
    )
      return [{ role: entry.role, content: entry.content }];
    return [];
  });
}
