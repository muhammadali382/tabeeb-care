import "server-only";
import groq from "@/server/ai/groq";
import { ServiceError } from "./errors";

const WHISPER_MODEL = "whisper-large-v3-turbo";
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

function getExtensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4") || lower.includes("m4a")) return "m4a";
  if (lower.includes("wav")) return "wav";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  return "webm";
}

export async function transcribeAudioUpload(
  audioInput: FormDataEntryValue | null,
  langRaw: FormDataEntryValue | null,
): Promise<{ text: string; model: string }> {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new ServiceError(
      "AI transcription service is not configured (missing GROQ_API_KEY).",
      503,
    );
  }

  if (!audioInput || !(audioInput instanceof Blob)) {
    throw new ServiceError("Audio file is required", 400);
  }

  if (audioInput.size === 0) {
    throw new ServiceError("Recorded audio is empty", 400);
  }

  if (audioInput.size > MAX_AUDIO_BYTES) {
    throw new ServiceError("Recorded audio exceeds the 10 MB size limit.", 413);
  }

  const mimeType = audioInput.type || "audio/webm";
  const ext = getExtensionForMime(mimeType);
  const arrayBuffer = await audioInput.arrayBuffer();
  const file = new File([arrayBuffer], `recording.${ext}`, { type: mimeType });

  let language: string | undefined;
  if (typeof langRaw === "string" && langRaw.trim()) {
    const normalized = langRaw.trim().toLowerCase();
    if (normalized.startsWith("ur")) {
      language = "ur";
    } else if (normalized.startsWith("en")) {
      language = "en";
    }
  }

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: WHISPER_MODEL,
    ...(language ? { language } : {}),
    prompt:
      "Medical symptoms, common medicine names like Panadol, Augmentin, Metformin, Glucophage, and clinical health consultation in English.",
    response_format: "json",
    temperature: 0,
  });

  return {
    text: (transcription.text || "").trim(),
    model: WHISPER_MODEL,
  };
}
