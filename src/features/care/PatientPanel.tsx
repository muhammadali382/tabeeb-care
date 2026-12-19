import Link from "next/link";
import type { Workspace } from "@/types/care";
import { dateTime, values, today, type Send } from "./client";
export function PatientPanel({
  section,
  data,
  send,
}: {
  section: string;
  data: Workspace;
  send: Send;
}) {
  if (section === "family")
    return (
      <div className="stack">
        <form
          className="panel fields"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              v = values(form);
            if (await send({ ...v, action: "family", consent: !!v.consent })) form.reset();
          }}
        >
          <h2 className="headline">Add a family member</h2>
          <label>
            Full name
            <input name="name" required />
          </label>
          <label>
            Relationship
            <input name="relationship" required />
          </label>
          <label>
            Date of birth
            <input type="date" name="birth" required max={today()} />
          </label>
          <label>
            <input type="checkbox" name="consent" required /> I have permission to manage
            appointments for this person.
          </label>
          <button className="primary">Save family member</button>
        </form>
        {data.dependents.map((f) => (
          <div className="panel row" key={f.id}>
            <b>{f.name}</b>
            <span>
              {f.relationship} · {f.birth_date}
            </span>
            <Link className="secondary" href="/doctors">
              Book a visit
            </Link>
          </div>
        ))}
      </div>
    );
  if (section === "medicines")
    return (
      <div className="stack">
        <form
          className="panel fields"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await send({ ...values(form), action: "remind" })) form.reset();
          }}
        >
          <div className="row">
            <h2 className="headline">Daily checklist</h2>
            <Link className="secondary" href="/meds">
              Understand a medicine
            </Link>
          </div>
          <p className="muted">
            Copy the instructions on your prescription. Reminders appear here and on your dashboard.
          </p>
          <label>
            Medicine and instructions
            <input required name="label" maxLength={200} />
          </label>
          <label>
            Daily time (PKT)
            <input required type="time" name="time" />
          </label>
          <button className="primary">Add reminder</button>
        </form>
        {data.reminders.map((r) => (
          <div className="panel row" key={r.id}>
            <b>
              {r.at_time.slice(0, 5)} · {r.label}
            </b>
            <div className="flex gap-2">
              <button
                className="secondary"
                disabled={r.taken_on === today()}
                onClick={() => send({ action: "taken", id: r.id })}
              >
                {r.taken_on === today() ? "Taken today" : "Mark taken"}
              </button>
              <button
                className="danger"
                onClick={() => send({ action: "removeReminder", id: r.id })}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {data.visits
          .filter((v) => v.prescriptions.length)
          .map((v) => (
            <section className="panel stack" key={v.id}>
              <b>
                {v.patient} · {v.doctor} · {dateTime(v.starts_at)}
              </b>
              {v.prescriptions.map((rx, i) => (
                <p key={i}>
                  {rx.medicine} · {rx.instructions} · {rx.duration}
                </p>
              ))}
            </section>
          ))}
      </div>
    );
  return (
    <div className="stack">
      <form
        className="fields panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (await send(new FormData(form))) form.reset();
        }}
      >
        <div className="row">
          <h2 className="headline">My documents</h2>
          <Link href="/history" className="secondary">
            AI history
          </Link>
        </div>
        <p className="muted">
          Documents stay private until you attach one to a visit. Limit 3 MB per file.
        </p>
        <label>
          Title
          <input required name="title" maxLength={100} />
        </label>
        <label>
          PDF, JPG or PNG
          <input required type="file" name="file" accept="application/pdf,image/jpeg,image/png" />
        </label>
        <button className="primary">Save document</button>
      </form>
      {data.documents.map((d) => (
        <div key={d.id} className="panel row">
          <div>
            <b>{d.title}</b>
            <p className="muted">{dateTime(d.created_at)}</p>
          </div>
          <a className="secondary" href={"/api/documents?id=" + d.id}>
            Download
          </a>
        </div>
      ))}
      <Link href="/dashboard/visits" className="secondary">
        View visit summaries and follow-ups
      </Link>
    </div>
  );
}
