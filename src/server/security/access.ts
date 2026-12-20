import "server-only";
import type { NextRequest } from "next/server";
import type { Role } from "@/types";
import { getSessionFromRequest } from "./auth";
import { checkRateLimit, getClientIp } from "./rate-limit";
import { RateLimitError, ServiceError } from "../services/errors";

export async function requireSession(req: NextRequest, role?: Role) {
  const session = await getSessionFromRequest(req);
  if (!session) throw new ServiceError("Please sign in again.", 401);
  if (role && session.role !== role) throw new ServiceError("Access denied.", 403);
  return session;
}

// Uploads each use an IP budget. Other patient tools have independent per-account budgets.
const tools = {
  meds: 15,
  triage: 20,
  report: 15,
  "report-analyze": 15,
  ocr: 15,
  transcribe: 20,
} as const;

export async function requirePatientTool(req: NextRequest, tool: keyof typeof tools) {
  const session = await requireSession(req, "patient");
  const key = tool === "ocr" || tool === "transcribe" ? getClientIp(req) : session.sub;
  const rate = checkRateLimit(`${tool}:${key}`, tools[tool], 5 * 60_000);
  if (!rate.allowed) throw new RateLimitError(rate.retryAfterSeconds);
  return session;
}
