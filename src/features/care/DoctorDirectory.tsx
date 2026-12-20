"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, MapPin, CalendarDays } from "lucide-react";
import type { Directory, Slot, Doctor } from "@/types/care";
import { DoctorSearch } from "./Search";
import { dateTime, request, useBookingOptions, values } from "./client";
import { useUser } from "@/features/auth/UserContext";
import { useLanguage } from "@/components/layout/Language";

function Booking({ slot, doctor }: { slot: Slot; doctor: Doctor }) {
  const router = useRouter();
  const { data, error, send, busy, reload } = useBookingOptions();
  const [family, setFamily] = useState("");
  const { t } = useLanguage();
  return (
    <form
      className="fields p-5 rounded-xl bg-teal-50"
      onSubmit={async (e) => {
        e.preventDefault();
        const v = values(e.currentTarget);
        if (
          await send({
            action: "book",
            slot: slot.id,
            reason: v.reason,
            dependent: Number(v.family) || undefined,
            share: !!v.share,
            draftConsent: !!v.draft,
            document: Number(v.document) || undefined,
          })
        )
          router.push("/dashboard/visits");
      }}
    >
      <h3 className="font-bold">
        {dateTime(slot.starts_at)} · {slot.mode === "online" ? "Online chat" : doctor.clinic} · PKR{" "}
        {doctor.fee}
      </h3>
      <label>
        {t("Who is this visit for?", "مریض کون ہے؟", "Mareez kaun hai?")}
        <select name="family" value={family} onChange={(e) => setFamily(e.target.value)}>
          <option value="">Myself</option>
          {data?.dependents.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Reason for the visit
        <textarea
          required
          name="reason"
          maxLength={3000}
          placeholder="What would you like to discuss?"
        />
      </label>
      {!family && (
        <label>
          <input type="checkbox" name="share" /> Share a copy of my current health profile with this
          doctor for this visit.
        </label>
      )}
      <label>
        Share a document during this appointment (optional)
        <select name="document">
          <option value="">No attachment</option>
          {data?.documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" name="draft" /> Allow my doctor to send the reason for this visit to
        Groq for an AI summary. Optional.
      </label>
      <p>
        Pay the practice directly. Your reason and any selected records will be shared with this
        doctor.
      </p>
      {error && <p role="alert">{error}</p>}
      {!data &&
        (error ? (
          <button className="secondary" type="button" onClick={reload}>
            Retry loading booking options
          </button>
        ) : (
          <p role="status">Loading booking options…</p>
        ))}
      <button disabled={!data || busy} className="primary">
        {t("Confirm appointment", "ملاقات کی تصدیق کریں", "Booking confirm karein")}
      </button>
    </form>
  );
}

export function DoctorDirectory({
  q,
  city,
  mode,
  selected,
}: {
  q: string;
  city: string;
  mode: string;
  selected: number;
}) {
  const { user, isLoading } = useUser();
  const [data, setData] = useState<Directory | null>(null);
  const [picked, pick] = useState(selected);
  const [error, setError] = useState(false);
  const { t } = useLanguage();
  useEffect(() => {
    request<Directory>("/api/doctors")
      .then(setData)
      .catch(() => setError(true));
  }, []);
  const match = (s: string, term: string) => s.toLowerCase().includes(term.toLowerCase().trim());
  const doctors = data?.doctors.filter(
    (d) =>
      match([d.name, d.clinic, d.specialty].join(" "), q) &&
      match(d.city, city) &&
      (!mode || data.slots.some((s) => s.doctor_id === d.id && s.mode === mode)),
  );
  return (
    <div className="stack max-w-5xl mx-auto">
      <h1 className="headline">{t("Find a doctor", "ڈاکٹر تلاش کریں", "Doctor dhoondein")}</h1>
      <DoctorSearch q={q} city={city} mode={mode} />
      {error ? (
        <p role="alert">Could not load the directory. Please refresh.</p>
      ) : !data ? (
        <p>Loading available appointments…</p>
      ) : !doctors?.length ? (
        <section className="panel stack">
          <h2 className="text-lg font-semibold">
            {data.doctors.length ? "No matching doctors" : "No approved doctors are listed yet"}
          </h2>
          {data.doctors.length ? (
            <Link href="/doctors" className="text-teal-700">
              Clear filters
            </Link>
          ) : (
            <p>
              Doctors appear here after their registration has been reviewed.{" "}
              <Link href="/signup?role=doctor" className="text-teal-700 underline">
                Apply as a doctor
              </Link>
            </p>
          )}
        </section>
      ) : (
        doctors.map((d) => {
          const slots = data.slots.filter(
            (s) => s.doctor_id === d.id && (!mode || s.mode === mode),
          );
          const slot = slots.find((s) => s.id === picked);
          return (
            <article key={d.id} className="panel stack">
              <div className="row">
                <div>
                  <h2 className="text-xl font-bold flex gap-2 items-center">
                    {d.name}
                    <BadgeCheck className="text-teal-600" aria-label="Approved" />
                  </h2>
                  <p className="text-teal-700 font-medium">
                    {d.specialty} · {d.qualification}
                  </p>
                </div>
                <b className="tag">PKR {d.fee} / visit</b>
              </div>
              <p>{d.bio}</p>
              <div className="row muted">
                <span className="flex items-center gap-2">
                  <MapPin size={16} />
                  {d.clinic}, {d.city}
                </span>
                <span>
                  {d.experience} years of experience · Registration {d.registration}
                </span>
                {d.reviews > 0 && (
                  <span>
                    {d.rating} / 5 ({d.reviews} reviews)
                  </span>
                )}
              </div>
              <h3 className="font-semibold flex gap-2">
                <CalendarDays size={20} />
                {slots.length ? "Available times · 30 minutes" : "No upcoming times"}
              </h3>
              <div className="flex gap-2 flex-wrap">
                {slots.map((s) => (
                  <button
                    key={s.id}
                    aria-pressed={picked === s.id}
                    className={picked === s.id ? "primary" : "secondary"}
                    onClick={() => pick(s.id)}
                  >
                    {dateTime(s.starts_at)} · {s.mode === "online" ? "Online chat" : "In clinic"}
                  </button>
                ))}
              </div>
              {slot &&
                !isLoading &&
                (!user ? (
                  <Link
                    className="primary"
                    href={"/login?next=" + encodeURIComponent("/doctors?slot=" + slot.id)}
                  >
                    Sign in to book
                  </Link>
                ) : user.role === "patient" ? (
                  <Booking key={slot.id} slot={slot} doctor={d} />
                ) : (
                  <p>Only patient accounts can book visits.</p>
                ))}
            </article>
          );
        })
      )}
    </div>
  );
}
