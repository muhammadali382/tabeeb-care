import { checkSafetyGuardrails } from "@/lib/guardrails";
import { replyLanguage } from "../ai/language";
import "server-only";
import groq, { GROQ_MODEL } from "@/server/ai/groq";
import { buildSystemPrompt, PatientProfileContext } from "@/server/ai/context-builder";
import { retrieveDetailedContext } from "@/lib/rag/retriever";
import { parseJsonArray } from "@/server/security/auth";
import { findUserWithProfileById } from "@/server/db/repositories/users.repository";
import {
  createTriageSession,
  listTriageSessionsByUserId,
} from "@/server/db/repositories/triage.repository";
import { ServiceError } from "./errors";
import type { TriageSessionRecord } from "@/types";

const ALLOWED_ROLES = new Set(["user", "assistant"]);

export interface SanitizedChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function sanitizeTriageMessages(messages: unknown): SanitizedChatMessage[] {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ServiceError("Conversation messages array is required", 400);
  }
  if (messages.length > 50) {
    throw new ServiceError("Conversation exceeds maximum message limit (50).", 400);
  }

  const sanitized = messages
    .filter(
      (m: { role?: unknown; content?: unknown }) =>
        m &&
        typeof m.role === "string" &&
        ALLOWED_ROLES.has(m.role) &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content.trim().slice(0, 4000),
    }));

  if (sanitized.length === 0) {
    throw new ServiceError("At least one valid non-empty message is required.", 400);
  }

  return sanitized;
}

export async function getTriageHistory(userId: number): Promise<TriageSessionRecord[]> {
  return listTriageSessionsByUserId(userId);
}

export async function saveTriageSession(
  userId: number,
  messages: SanitizedChatMessage[],
  triageLevel: unknown,
  thread: string,
): Promise<void> {
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const summary = lastAssistant?.content?.slice(0, 150) || "Triage consultation";
  const safeLevel =
    typeof triageLevel === "string" &&
    ["emergency", "urgent", "routine", "home"].includes(triageLevel.toLowerCase())
      ? triageLevel.toLowerCase()
      : null;

  await createTriageSession({
    userId,
    messages,
    triageLevel: safeLevel,
    thread,
    summary,
  });
}

export async function streamTriageConsultation(
  userId: number,
  sanitizedMessages: SanitizedChatMessage[],
  thread: string,
  language?: unknown,
): Promise<ReadableStream<Uint8Array>> {
  const risk = sanitizedMessages
    .filter((m) => m.role === "user")
    .map((m) => checkSafetyGuardrails(m.content));
  if (risk.some((r) => r.isAcuteMedicalEmergency || r.isSelfHarmOrCrisis)) {
    const content =
      "TRIAGE_LEVEL: emergency\n\nThis may be a medical emergency. Call 1122 immediately.";
    await saveTriageSession(
      userId,
      [...sanitizedMessages, { role: "assistant", content }],
      "emergency",
      thread,
    );
    return new Response(content).body!;
  }
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError("AI service is not configured (missing GROQ_API_KEY).", 503);
  }

  const lastUserMsg =
    [...sanitizedMessages].reverse().find((m) => m.role === "user")?.content || "";

  let profile: PatientProfileContext | null = null;
  const userWithProfile = await findUserWithProfileById(userId);
  if (userWithProfile) {
    profile = {
      age: userWithProfile.profile.age,
      gender: userWithProfile.profile.gender,
      conditions: userWithProfile.profile.conditions,
      allergies: userWithProfile.profile.allergies,
      current_medications: userWithProfile.profile.current_medications,
    };
  }

  const ragResult = retrieveDetailedContext(lastUserMsg);
  const normalizedUserMsg = lastUserMsg.toLowerCase();

  const matchedKeywords: string[] = [];
  for (const protocol of ragResult.matchedProtocols) {
    for (const keyword of protocol.keywords) {
      if (normalizedUserMsg.includes(keyword.toLowerCase()) && !matchedKeywords.includes(keyword)) {
        matchedKeywords.push(keyword);
      }
    }
  }

  const retrievalMetadata = {
    type: "meta",
    protocols: ragResult.matchedProtocols.map((p) => ({
      id: p.id,
      title: p.title,
    })),
    matchedKeywords,
    severity: ragResult.highestSeverity || "routine",
    profileUsed: {
      conditions: profile ? parseJsonArray(profile.conditions) : [],
      allergies: profile ? parseJsonArray(profile.allergies) : [],
    },
  };

  const { systemPrompt } = buildSystemPrompt(profile, lastUserMsg);

  const groqStream = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: systemPrompt + "\n" + replyLanguage(language) },
      ...sanitizedMessages,
    ],
    stream: true,
    max_tokens: 800,
    temperature: 0.3,
  });

  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(retrievalMetadata)}\n\n`));

        let reply = "";
        for await (const chunk of groqStream) {
          const text = chunk.choices[0]?.delta?.content || "";
          if (text) {
            reply += text;
            controller.enqueue(encoder.encode(text));
          }
        }
        if (reply.trim()) {
          const level = reply.match(/^TRIAGE_LEVEL:\s*(emergency|urgent|routine|home)\b/i)?.[1];
          await saveTriageSession(
            userId,
            [...sanitizedMessages, { role: "assistant", content: reply }],
            level,
            thread,
          );
        }
        controller.close();
      } catch (err) {
        console.error(
          "Groq stream iteration error:",
          err instanceof Error ? err.message : "unknown error",
        );
        controller.error(err);
      }
    },
  });
}
