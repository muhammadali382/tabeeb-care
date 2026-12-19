"use client";
import { useState } from "react";
import type { Visit, Workspace } from "@/types/care";
import { request, dateTime, values, type Send, today } from "./client";
import { useLanguage } from "@/components/layout/Language";

function SignOff({ visit, send }: { visit: Visit; send: Send }) {
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <details className="panel">
      <summary>Complete consultation</summary>
      <form
        className="fields"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = values(e.currentTarget);
          const prescriptions = Array.from({ length: count }, (_, i) => ({
            medicine: v["medicine" + i],
            instructions: v["instructions" + i],
            duration: v["duration" + i],
          }));
          await send({
            action: "finish",
            appointment: visit.id,
            summary: v.summary,
            followUp: v.follow || undefined,
            prescriptions,
            confirm: !!v.confirm,
          });
        }}
      >
        {visit.draft_consent && (
          <div className="stack">
            <button
              type="button"
              className="secondary"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  const res = await request<{ draft: string }>("/api/visit-draft", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ appointment: visit.id }),
                  });
                  setDraft(res.draft);
                } catch {
                  setDraft("Unable to generate a draft. Enter your own notes below.");
                } finally {
                  setLoading(false);
                }
              }}
            >
              Summarize patient’s concern with AI
            </button>
            {draft && (
              <p className="bg-amber-50 p-3 rounded-lg">
                <b>Private draft for review</b>
                <br />
                {draft}
              </p>
            )}
          </div>
        )}
        <label>
          Visit summary and next steps
          <textarea name="summary" required maxLength={5000} />
        </label>
        <label>
          Follow-up date (optional)
          <input name="follow" type="date" min={today()} />
        </label>
        {Array.from({ length: count }, (_, i) => (
          <fieldset key={i} className="fields p-4 bg-slate-50 rounded-xl">
            <legend>Medicine {i + 1}</legend>
            <label>
              Medicine and strength
              <input required name={"medicine" + i} />
            </label>
            <label>
              Dose, route and timing
              <input required name={"instructions" + i} />
            </label>
            <label>
              Duration
              <input required name={"duration" + i} />
            </label>
          </fieldset>
        ))}
        <div className="row">
          <button
            className="secondary"
            type="button"
            disabled={count >= 20}
            onClick={() => setCount(count + 1)}
          >
            Add medicine
          </button>
          {count > 0 && (
            <button type="button" onClick={() => setCount(count - 1)}>
              Remove last
            </button>
          )}
        </div>
        <label>
          <input type="checkbox" name="confirm" required /> I have reviewed these instructions and
          authorize sharing them with the patient. This closes the visit.
        </label>
        <button className="primary">Sign and share</button>
      </form>
    </details>
  );
}
function VisitCard({
  visit: v,
  data,
  doctor,
  send,
}: {
  visit: Visit;
  data: Workspace;
  doctor: boolean;
  send: Send;
}) {
  const appointment = v.id;
  const [paymentError, setPaymentError] = useState("");
  const [paying, setPaying] = useState(false);
  const options = data.slots.filter((s) => s.doctor_id === v.doctor_id);
  const profile = v.shared_profile;
  const { t } = useLanguage();
  return (
    <article className="panel stack">
      <div className="row">
        <div>
          <p className="eyebrow">
            #{v.id} · {v.mode === "online" ? "Online chat" : v.clinic}
          </p>
          <h3 className="font-bold text-xl mt-1">{doctor ? v.patient : v.doctor}</h3>
          <p className="muted">
            {dateTime(v.starts_at)} · {doctor ? "Doctor " + v.doctor : "Patient " + v.patient}
          </p>
        </div>
        <span className="tag capitalize">{v.status}</span>
      </div>
      {v.video && (
        <a className="primary" href={v.video} target="_blank" rel="noreferrer">
          Join video visit · opens external service
        </a>
      )}
      {v.checkout && (
        <button
          className="primary"
          disabled={paying}
          onClick={async () => {
            setPaying(true);
            try {
              const { url } = await request<{ url: string }>("/api/payments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ appointment }),
              });
              location.assign(url);
            } catch {
              setPaymentError(
                "Unable to start payment. Refresh and check your receipt before retrying.",
              );
              setPaying(false);
            }
          }}
        >
          Pay PKR {v.fee} online
        </button>
      )}
      {paymentError && <p role="alert">{paymentError}</p>}
      {v.reason && (
        <p className="whitespace-pre-wrap">
          <b>Reason for visit</b>
          <br />
          {v.reason}
        </p>
      )}
      {profile && (
        <details>
          <summary>Shared health profile</summary>
          <div className="muted">
            Age {profile.age ?? "unspecified"} · {profile.gender ?? "unspecified"}
            <br />
            Conditions · {profile.conditions.join(", ") || "Not recorded"}
            <br />
            Allergies · {profile.allergies.join(", ") || "Not recorded"}
            <br />
            Medications · {profile.current_medications.join(", ") || "Not recorded"}
          </div>
        </details>
      )}
      {v.documents.map((doc) => (
        <a className="secondary" key={doc.id} href={"/api/documents?id=" + doc.id}>
          Download {doc.title}
        </a>
      ))}
      {v.status !== "cancelled" && (
        <details open={v.status === "booked"}>
          <summary>
            {t("Visit messages", "پیغامات", "Paighamat")} ({v.messages.length})
          </summary>
          <div className="stack">
            <p className="muted">For non-urgent questions. Replies refresh every 15 seconds.</p>
            {v.messages.map((m) => (
              <div key={m.id} className="bg-slate-50 rounded-xl p-3">
                <p className="muted">
                  {m.name} · {dateTime(m.sent_at)}
                </p>
                <p>{m.body}</p>
              </div>
            ))}
            {v.status === "booked" && (
              <form
                className="fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (await send({ action: "message", appointment, body: values(form).body }))
                    form.reset();
                }}
              >
                <label>
                  Message
                  <input name="body" maxLength={2000} required />
                </label>
                <button className="secondary">Send message</button>
              </form>
            )}
          </div>
        </details>
      )}
      {v.status === "booked" && (
        <>
          {doctor && <SignOff visit={v} send={send} />}
          {!doctor && options.length > 0 && new Date(v.starts_at) > new Date() && (
            <details>
              <summary>Change time</summary>
              <form
                className="fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await send({
                    action: "reschedule",
                    appointment,
                    slot: Number(values(e.currentTarget).slot),
                  });
                }}
              >
                <label>
                  New time
                  <select name="slot" required>
                    <option value="">Select a time</option>
                    {options.map((s) => (
                      <option value={s.id} key={s.id}>
                        {dateTime(s.starts_at)} · {s.mode}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="secondary">Reschedule</button>
              </form>
            </details>
          )}
          <button
            className="danger self-start"
            onClick={() => {
              if (confirm("Cancel this visit and close the conversation?"))
                void send({ action: "cancel", appointment });
            }}
          >
            Cancel appointment
          </button>
        </>
      )}
      {v.status === "completed" && (
        <>
          <div className="p-4 bg-teal-50 rounded-xl space-y-3">
            <h3 className="font-bold">Visit summary</h3>
            <p className="whitespace-pre-wrap">{v.summary}</p>
            {v.prescriptions.length > 0 && (
              <h4 className="font-bold">Prescription from {v.doctor}</h4>
            )}
            {v.prescriptions.map((rx, i) => (
              <p key={i}>
                <b>{rx.medicine}</b>
                <br />
                {rx.instructions} · {rx.duration}
              </p>
            ))}
            {v.follow_up && <p>Follow up on {v.follow_up}</p>}
          </div>
          {!doctor && !v.rating && (
            <details>
              <summary>Review your doctor</summary>
              <form
                className="fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await send({
                    action: "review",
                    appointment,
                    rating: Number(f.rating),
                    comment: f.comment,
                  });
                }}
              >
                <label>
                  Rating out of 5<input name="rating" required type="number" min={1} max={5} />
                </label>
                <label>
                  Feedback for moderation, without private details
                  <textarea required name="comment" maxLength={500} />
                </label>
                <button className="secondary">Submit review</button>
              </form>
            </details>
          )}
          {doctor && !v.method && (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const method = values(e.currentTarget).method;
                if (confirm("Confirm this payment was received outside the app?"))
                  await send({ action: "receipt", appointment, method });
              }}
            >
              <label>
                Record payment received
                <select name="method">
                  <option value="cash">Cash</option>
                  <option value="transfer">Bank transfer</option>
                </select>
              </label>
              <button className="secondary">Issue receipt</button>
            </form>
          )}
        </>
      )}
      {v.status !== "cancelled" && (
        <p className="muted border-t pt-3">
          PKR {v.fee} ·{" "}
          {v.method
            ? "Receipt #" + appointment + " paid by " + v.method
            : "Pay the practice directly"}
        </p>
      )}
    </article>
  );
}
export function Visits({ data, send, doctor }: { data: Workspace; send: Send; doctor: boolean }) {
  const [filter, setFilter] = useState("booked");
  const visits = data.visits.filter((v) => v.status === filter);
  return (
    <div className="stack">
      <div className="flex gap-2 flex-wrap">
        {["booked", "completed", "cancelled"].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            className={(filter === f ? "primary" : "secondary") + " capitalize"}
            onClick={() => setFilter(f)}
          >
            {f} ({data.visits.filter((v) => v.status === f).length})
          </button>
        ))}
      </div>
      {visits.length === 0 && <p className="panel">No {filter} visits.</p>}
      {visits.map((v) => (
        <VisitCard key={v.id} visit={v} doctor={doctor} data={data} send={send} />
      ))}
    </div>
  );
}
