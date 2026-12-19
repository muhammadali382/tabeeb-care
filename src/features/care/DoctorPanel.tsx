import type { Workspace } from "@/types/care";
import { dateTime, values, type Send, today } from "./client";
export function DoctorPanel({ data, send }: { data: Workspace; send: Send }) {
  const d = data.doctors[0];
  if (!d || d.state === "rejected")
    return (
      <form
        className="panel fields"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = values(e.currentTarget);
          await send({
            ...v,
            action: "apply",
            fee: Number(v.fee),
            experience: Number(v.experience),
          });
        }}
      >
        <h2 className="headline">{d ? "Update your application" : "Apply for review"}</h2>
        <p className="muted">
          An administrator reviews your registration before you appear in search. Approved profile
          details are public.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {(
            [
              "registration",
              "specialty",
              "qualification",
              "city",
              "clinic",
              "experience",
              "fee",
            ] as const
          ).map((key, i) => (
            <label key={key}>
              {
                [
                  "PM&DC registration number",
                  "Specialty",
                  "Qualifications",
                  "City",
                  "Practice name and address",
                  "Years in practice",
                  "Consultation fee (PKR)",
                ][i]
              }
              <input
                required
                defaultValue={d?.[key]}
                name={key}
                type={i >= 5 ? "number" : "text"}
                min={0}
                max={key === "experience" ? 80 : 1000000}
              />
            </label>
          ))}
        </div>
        <label>
          About your practice
          <textarea name="bio" defaultValue={d?.bio} required maxLength={1200} />
        </label>
        <button className="primary">Submit for review</button>
      </form>
    );
  return (
    <div className="stack">
      <section className="panel">
        <div className="row">
          <h2 className="headline">{d.specialty}</h2>
          <span className="tag">{d.state}</span>
        </div>
        <p>
          {d.clinic}, {d.city} · PKR {d.fee}
        </p>
        {d.state === "pending" && (
          <p className="mt-4">Your application is under review. Check notifications for updates.</p>
        )}
      </section>
      {d.state === "approved" && (
        <>
          <form
            className="fields panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const v = values(form);
              const start = new Date(v.date + "T" + v.time + ":00+05:00").toISOString();
              if (await send({ action: "slot", start, mode: v.mode })) form.reset();
            }}
          >
            <h2 className="headline">Add an available time</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <label>
                Date
                <input type="date" min={today()} name="date" required />
              </label>
              <label>
                Start time (PKT)
                <select name="time" defaultValue="09:00">
                  {Array.from({ length: 48 }, (_, i) => {
                    const time =
                      String(Math.floor(i / 2)).padStart(2, "0") + ":" + (i % 2 ? "30" : "00");
                    return <option key={time}>{time}</option>;
                  })}
                </select>
              </label>
              <label>
                Visit type
                <select name="mode">
                  <option value="clinic">In clinic</option>
                  <option value="online">Online chat</option>
                </select>
              </label>
            </div>
            <button className="primary">Publish 30-minute slot</button>
          </form>
          <section className="panel stack">
            <h2 className="headline">Unbooked times</h2>
            {!data.slots.length && <p>No open slots.</p>}
            {data.slots.map((s) => (
              <div key={s.id} className="row">
                <span>
                  {dateTime(s.starts_at)} · {s.mode}
                </span>
                <button
                  className="secondary"
                  onClick={() => send({ action: "withdraw", id: s.id })}
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
