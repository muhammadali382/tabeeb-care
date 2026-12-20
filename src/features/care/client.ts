"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { BookingOptions, Workspace } from "@/types/care";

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
type CareViews = { workspace: Workspace; booking: BookingOptions };

function useCareData<V extends keyof CareViews>(view: V) {
  const pathname = usePathname();
  const poll = view === "workspace" && pathname === "/dashboard/visits";
  const url = view === "booking" ? "/api/care?view=booking" : "/api/care";
  const [data, setData] = useState<CareViews[V] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const pending = useRef<AbortController | null>(null);
  const reload = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    try {
      const result = await request<CareViews[V]>(url, { signal });
      if (!signal.aborted) {
        setData(result);
        setError("");
      }
    } catch {
      if (!signal.aborted) setError("Unable to load your information. Please refresh.");
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [url]);
  useEffect(() => {
    void reload();
    const timer = poll
      ? setInterval(() => {
          if (!document.hidden && !saving.current && !pending.current) void reload();
        }, 15000)
      : undefined;
    return () => {
      clearInterval(timer);
      pending.current?.abort();
    };
  }, [reload, poll]);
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
      if (view === "workspace") await reload();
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

export function useWorkspace() {
  return useCareData("workspace");
}

export function useBookingOptions() {
  return useCareData("booking");
}
