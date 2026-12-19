"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { request, dateTime } from "@/features/care/client";
import { formatMedCheckExport, formatTriageSessionExport, downloadTextFile } from "@/lib/format";
import type { TriageSessionRecord, MedCheckRecord } from "@/types";
export default function History() {
  const [records, setRecords] = useState<
    { id: string; kind: string; level: string; title: string; date: string; content: string }[]
  >([]);
  const [status, setStatus] = useState("Loading history…"),
    [q, search] = useState(""),
    [type, select] = useState(""),
    [level, filter] = useState("");
  useEffect(() => {
    Promise.all([
      request<{ sessions: TriageSessionRecord[] }>("/api/triage"),
      request<{ checks: MedCheckRecord[] }>("/api/meds"),
    ])
      .then(([a, b]) => {
        setRecords(
          [
            ...a.sessions.map((s) => ({
              id: "chat-" + s.id,
              kind: s.report ? "Report" : "Symptoms",
              level: s.triage_level || "",
              title: s.summary,
              date: s.created_at || "",
              content: formatTriageSessionExport(s),
            })),
            ...b.checks.map((m) => ({
              id: "meds-" + m.id,
              kind: "Medicines",
              level: "",
              title: m.medications_input,
              date: m.created_at || "",
              content: formatMedCheckExport(m),
            })),
          ].sort((a, b) => b.date.localeCompare(a.date)),
        );
        setStatus("");
      })
      .catch(() => setStatus("Could not load history. Please refresh."));
  }, []);
  const shown = records.filter(
    (r) =>
      (!type || r.kind === type) &&
      (!level || r.level === level) &&
      r.content.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="stack max-w-4xl mx-auto">
      <div className="row">
        <h1 className="headline">AI history</h1>
        <Link className="secondary" href="/dashboard/visits">
          Doctor visits
        </Link>
      </div>
      <p>
        These are educational AI outputs. Your doctor’s prescriptions and notes are in completed
        visits.
      </p>
      <div className="panel fields sm:!flex-row">
        <label className="grow">
          Search history
          <input type="search" value={q} onChange={(e) => search(e.target.value)} />
        </label>
        <label>
          Category
          <select
            value={type}
            onChange={(e) => {
              select(e.target.value);
              filter("");
            }}
          >
            <option value="">All</option>
            <option>Symptoms</option>
            <option>Report</option>
            <option>Medicines</option>
          </select>
        </label>
        {type !== "Medicines" && (
          <label>
            Urgency
            <select value={level} onChange={(e) => filter(e.target.value)}>
              <option value="">Any</option>
              {["emergency", "urgent", "routine", "home"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p role="status">{status || shown.length + " records"}</p>
      {shown.map((r) => (
        <details className="panel" key={r.id}>
          <summary>
            {r.kind} · {r.level} {dateTime(r.date)}
            <span className="block text-slate-700 font-normal mt-2">{r.title}</span>
          </summary>
          <div className="stack">
            <p className="whitespace-pre-wrap">{r.content}</p>
            <button
              className="secondary"
              onClick={() => downloadTextFile(r.id + ".txt", r.content)}
            >
              Export text
            </button>
          </div>
        </details>
      ))}
    </div>
  );
}
