import type { Workspace } from "@/types/care";
import { dateTime, type Send } from "./client";
export function AdminPanel({
  data,
  send,
  section,
}: {
  data: Workspace;
  send: Send;
  section: string;
}) {
  if (section === "accounts")
    return (
      <div className="panel stack">
        {data.accounts.map((u) => (
          <div className="row" key={u.id}>
            <div>
              <b>{u.name}</b> · {u.role}
              <p className="muted">{u.email}</p>
            </div>
            {u.role !== "admin" && (
              <button
                className={u.active ? "danger" : "secondary"}
                onClick={() => {
                  if (confirm("Change access for " + u.email + "?"))
                    void send({ action: "active", id: u.id, active: !u.active });
                }}
              >
                {u.active ? "Suspend" : "Reactivate"}
              </button>
            )}
          </div>
        ))}
      </div>
    );
  if (section === "audit")
    return (
      <div className="panel stack">
        {!data.audits.length && "No activity yet."}
        {data.audits.map((a) => (
          <div className="row" key={a.id}>
            <span>
              {a.name} · {a.action} {a.target ? "#" + a.target : ""}
            </span>
            <span className="muted">{dateTime(a.created_at)}</span>
          </div>
        ))}
      </div>
    );
  if (section === "reviews")
    return (
      <div className="panel stack">
        {!data.feedback.length && "No reviews yet."}
        {data.feedback.map((r) => (
          <div key={r.appointment_id} className="row">
            <p>
              {r.rating}/5 · {r.comment}
            </p>
            <button
              className="secondary"
              onClick={() =>
                send({ action: "publish", appointment: r.appointment_id, publish: !r.published })
              }
            >
              {r.published ? "Hide rating" : "Publish rating"}
            </button>
          </div>
        ))}
      </div>
    );
  const pending = data.doctors.filter((d) => d.state === "pending");
  return (
    <div className="stack">
      {!pending.length && <p className="panel">No applications awaiting review.</p>}
      {pending.map((d) => (
        <section key={d.id} className="panel stack">
          <div>
            <h2 className="headline">{d.name}</h2>
            <p>
              {d.registration} · {d.qualification} · {d.specialty}
            </p>
          </div>
          <p>
            {d.experience} years · {d.clinic}, {d.city} · PKR {d.fee}
          </p>
          <p>{d.bio}</p>
          <p className="muted">
            Manually confirm identity, current registration and qualifications before publishing.
          </p>
          <div className="row">
            {[true, false].map((approve) => (
              <button
                key={String(approve)}
                className={approve ? "primary" : "danger"}
                onClick={() => {
                  if (
                    confirm(
                      approve
                        ? "I verified these credentials and approve publication."
                        : "Return application for correction?",
                    )
                  )
                    void send({ action: "verify", id: d.id, approve });
                }}
              >
                {approve ? "Approve profile" : "Return for correction"}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
