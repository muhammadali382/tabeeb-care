import "server-only";
import { NextResponse } from "next/server";
import { DatabaseConfigError } from "@/server/db/client";
import { SessionConfigError } from "@/server/security/auth";

export const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export class ServiceError extends Error {
  statusCode: number;
  details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class RateLimitError extends ServiceError {
  constructor(readonly retryAfterSeconds: number) {
    super("Too many requests. Please wait and try again.", 429);
  }
}

export function handleApiError(error: unknown, logLabel: string): NextResponse {
  if (error instanceof SyntaxError)
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  if (error instanceof Error && "code" in error && error.code === "23505")
    return NextResponse.json(
      { error: "Already registered or booked. Refresh and try again." },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message },
      {
        status: 429,
        headers: { ...NO_STORE_HEADERS, "Retry-After": String(error.retryAfterSeconds) },
      },
    );
  }
  if (error instanceof ServiceError) {
    return NextResponse.json(
      { error: error.message, ...(error.details ?? {}) },
      { status: error.statusCode, headers: NO_STORE_HEADERS },
    );
  }
  if (error instanceof DatabaseConfigError || error instanceof SessionConfigError) {
    return NextResponse.json({ error: error.message }, { status: 503, headers: NO_STORE_HEADERS });
  }
  console.error(logLabel, error instanceof Error ? error.name : "unknown error");
  return NextResponse.json(
    { error: "Internal server error. Please try again." },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}
