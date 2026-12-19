"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, RefreshCw, CalendarDays, ArrowRight } from "lucide-react";
import { useUser } from "@/features/auth/UserContext";
import { useLanguage } from "@/components/layout/Language";
import { useWorkspace, dateTime, today } from "./client";
import { Visits } from "./Visits";
import { DoctorPanel } from "./DoctorPanel";
import { PatientPanel } from "./PatientPanel";
import { AdminPanel } from "./AdminPanel";
import type { Workspace } from "@/types/care";
import type { Role } from "@/types";

function Overview({ data, role }: { data: Workspace; role: Role }) {
  const { t } = useLanguage();
  const upcoming = data.visits.filter((v) => v.status === "booked"),
    next = upcoming[0];
  const completed = data.visits.filter((v) => v.status === "completed");
  const income = completed.reduce((sum, v) => sum + (v.method ? v.fee : 0), 0);
  const doctor = role === "doctor";
  const metrics =
    role === "admin"
      ? [
          ["Accounts", data.accounts.length],
          ["Pending doctors", data.doctors.filter((d) => d.state === "pending").length],
          ["Approved doctors", data.doctors.filter((d) => d.state === "approved").length],
        ]
      : [
          [t("Booked", "طے شدہ", "Book ho gayi"), upcoming.length],
          [t("Completed", "مکمل", "Mukammal"), completed.length],
          [doctor ? "Payments received" : "Paid to practices", "PKR " + income.toLocaleString()],
        ];
  const reminders = data.reminders.filter((r) => r.taken_on !== today());
  return (
    <div className="stack">
      <div className="grid sm:grid-cols-3 gap-3">
        {metrics.map(([label, value]) => (
          <section key={label} className="panel">
            <p className="muted">{label}</p>
            <p className="text-2xl font-bold mt-2">{value}</p>
          </section>
        ))}
      </div>
      {role === "admin" ? (
        <Link className="primary" href="/dashboard/verification">
          Review doctor applications <ArrowRight size={18} />
        </Link>
      ) : (
        <section className="bg-teal-50 p-6 rounded-2xl border border-teal-100 stack">
          <span className="eyebrow flex gap-2 items-center">
            <CalendarDays size={18} />
            {t("Next appointment", "اگلی ملاقات", "Agli mulaqat")}
          </span>
          {next ? (
            <>
              <h2 className="headline">{doctor ? next.patient : next.doctor}</h2>
              <p>
                {dateTime(next.starts_at)} · {next.mode === "online" ? "Online chat" : next.clinic}
              </p>
            </>
          ) : (
            <p>
              {doctor
                ? "Review your practice profile and publish appointment times."
                : t(
                    "No appointments yet. Choose a doctor when you're ready.",
                    "آپ کی کوئی ملاقات طے نہیں ہے۔",
                    "Abhi koi mulaqat tay nahin hai.",
                  )}
            </p>
          )}
          <Link
            className="primary self-start"
            href={next ? "/dashboard/visits" : doctor ? "/dashboard/practice" : "/doctors"}
          >
            {next
              ? "Open visits"
              : doctor
                ? "Manage practice"
                : t("Find a doctor", "ڈاکٹر تلاش کریں", "Doctor dhoondein")}{" "}
            <ArrowRight size={16} />
          </Link>
        </section>
      )}
      {role === "patient" && (
        <>
          <section className="panel stack">
            <div className="row">
              <b>Today’s medicines</b>
              <Link className="text-teal-700" href="/dashboard/medicines">
                Manage
              </Link>
            </div>
            {!reminders.length && <p className="muted">No outstanding reminders.</p>}
            {reminders.map((r) => (
              <p key={r.id}>
                {r.at_time.slice(0, 5)} · {r.label}
              </p>
            ))}
          </section>
          {completed
            .filter((v) => v.follow_up && v.follow_up >= today())
            .map((v) => (
              <p className="panel" key={v.id}>
                Follow up with {v.doctor} on {v.follow_up} ·{" "}
                <Link className="text-teal-700" href="/doctors">
                  Book a visit
                </Link>
              </p>
            ))}
        </>
      )}
    </div>
  );
}

export function Dashboard() {
  const { user } = useUser();
  const section = usePathname().split("/")[2] || "";
  const { data, error, send, reload, busy } = useWorkspace();
  const { t } = useLanguage();
  if (!user) return null;
  const admin = user.role === "admin",
    doctor = user.role === "doctor";
  const nav: Record<string, string> = {
    "": t("Overview", "جائزہ", "Jaiza"),
    ...(admin
      ? {
          verification: "Doctor approval",
          accounts: "Accounts",
          reviews: "Reviews",
          audit: "Activity log",
        }
      : {
          visits: t("Appointments", "ملاقاتیں", "Mulaqatein"),
          ...(doctor
            ? { practice: "My practice" }
            : {
                records: t("Records", "ریکارڈ", "Records"),
                medicines: t("Medicines", "ادویات", "Dawayein"),
                family: t("Family", "خاندان", "Khandan"),
              }),
        }),
    settings: "Account settings",
    inbox: t("Notifications", "اطلاعات", "Itlaat"),
  };
  const unread = data?.notifications.filter((n) => !n.seen).length || 0;
  return (
    <div className="grid lg:grid-cols-[225px_1fr] gap-6 items-start">
      <aside className="panel !p-3 lg:sticky lg:top-4">
        <p className="eyebrow m-3">{user.role} · TabeebCare</p>
        <nav
          className="flex lg:flex-col overflow-auto whitespace-nowrap text-sm font-medium"
          aria-label="Workspace"
        >
          {Object.entries(nav).map(([key, label]) => (
            <Link
              key={key}
              aria-current={key === section ? "page" : undefined}
              href={key ? "/dashboard/" + key : "/dashboard"}
              className={
                "p-3 rounded-lg " +
                (key === section ? "bg-teal-50 text-teal-700 font-bold" : "hover:bg-slate-50")
              }
            >
              {label}
              {key === "inbox" && unread > 0 ? " (" + unread + ")" : ""}
            </Link>
          ))}
          {user.role === "patient" &&
            [
              ["/profile", "Health profile"],
              ["/triage", "Check symptoms"],
              ["/meds", "Explain medicines"],
              ["/history", "AI history"],
            ].map(([href, label]) => (
              <Link className="p-3 text-teal-700" href={href} key={href}>
                {label}
              </Link>
            ))}
        </nav>
      </aside>
      <div className="stack">
        <div className="row">
          <h1 className="headline break-words">
            {section
              ? nav[section] || "Page unavailable"
              : t("Welcome, ", "خوش آمدید، ", "Khush aamdeed, ") + user.name}
          </h1>
          <div className="flex gap-2">
            <Link
              href="/dashboard/inbox"
              className="secondary"
              aria-label={"Notifications " + unread}
            >
              <Bell size={16} />
              {unread}
            </Link>
            <button className="secondary" aria-label="Refresh" onClick={reload}>
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
        {error && (
          <div className="sticky top-3 z-10 rounded-xl bg-red-50 p-3 text-red-700" role="alert">
            {error}
          </div>
        )}
        {busy && (
          <p role="status" className="text-teal-700">
            Saving…
          </p>
        )}
        {!data ? (
          !error && <p role="status">Loading…</p>
        ) : !Object.hasOwn(nav, section) ? (
          <Link href="/dashboard">Return to dashboard</Link>
        ) : !section ? (
          <Overview role={user.role} data={data} />
        ) : section === "settings" ? (
          <section className="panel stack">
            <b>{user.name}</b>
            <p>{user.email}</p>
            <Link className="secondary" href="/account?verify">
              Verify email address
            </Link>
            <Link className="secondary" href="/account">
              Reset password
            </Link>
          </section>
        ) : section === "inbox" ? (
          <div className="panel stack">
            <button
              className="secondary self-start"
              disabled={!unread}
              onClick={() => send({ action: "seen" })}
            >
              Mark all as read
            </button>
            {!data.notifications.length && "No messages yet."}
            {data.notifications.map((n) => (
              <div key={n.id} className={n.seen ? "" : "font-semibold"}>
                {n.body}
                <p className="muted">{dateTime(n.created_at)}</p>
              </div>
            ))}
          </div>
        ) : admin ? (
          <AdminPanel {...{ data, send, section }} />
        ) : section === "visits" ? (
          <Visits {...{ data, send, doctor }} />
        ) : doctor ? (
          <DoctorPanel {...{ data, send }} />
        ) : (
          <PatientPanel {...{ data, send, section }} />
        )}
      </div>
    </div>
  );
}
