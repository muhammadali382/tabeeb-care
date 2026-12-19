"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import type { Workspace } from "@/types/care";

export function dateTime(value: string) {
  return (
    new Date(value).toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Karachi",
    }) + " PKT"
  );
}
export function today() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Karachi" });
}
export function values(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>;
}
export type Send = (input: Record<string, unknown> | FormData) => Promise<boolean>;

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...options });
  if (res.status === 401) location.replace("/login");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export function useWorkspace() {
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const version = useRef(0);
  const reload = useCallback(async () => {
    const n = ++version.current;
    try {
      const result = await request<Workspace>("/api/care");
      if (n === version.current) {
        setData(result);
        setError("");
      }
    } catch {
      if (n === version.current) setError("Unable to load your information. Please refresh.");
    }
  }, []);
  useEffect(() => {
    void reload();
    if (location.pathname !== "/dashboard/visits") return;
    const timer = setInterval(() => {
      if (!document.hidden && !saving.current) void reload();
    }, 15000);
    return () => clearInterval(timer);
  }, [reload]);
  const send: Send = async (input) => {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      if (input instanceof FormData)
        await request("/api/documents", { method: "POST", body: input });
      else
        await request("/api/care", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
      await reload();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please retry.");
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return { data, error, busy, reload, send };
}
