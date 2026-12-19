"use client";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  MessagesSquare,
  Pill,
  FolderHeart,
  Stethoscope,
  Plus,
  HeartPulse,
} from "lucide-react";
import { DoctorSearch } from "@/features/care/Search";
import { useUser } from "@/features/auth/UserContext";
import { useLanguage } from "@/components/layout/Language";

export default function Home() {
  const { t } = useLanguage();
  const { user } = useUser();
  const services = [
    [
      CalendarDays,
      t("Book a visit", "وقت لیں", "Waqt lein"),
      "Compare fees and available times for clinic visits or online chat.",
      "/doctors",
    ],
    [
      MessagesSquare,
      t("Check my symptoms", "علامات بتائیں", "Alamat batayein"),
      "Describe how you feel and prepare questions for a doctor.",
      "/triage",
    ],
    [
      Pill,
      t("Understand medicines", "ادویات سمجھیں", "Dawa samjhein"),
      "Read a plain-language explanation of a prescription.",
      "/meds",
    ],
    [
      FolderHeart,
      t("My health records", "میرا طبی ریکارڈ", "Mera record"),
      "Keep reports together and choose what to share at booking.",
      "/dashboard/records",
    ],
  ] as const;
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[2rem] border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-teal-100 px-5 py-10 sm:px-12 sm:py-16">
        <div
          aria-hidden
          className="hidden lg:grid absolute end-10 top-6 rounded-full border border-teal-200/80 w-80 h-80 place-items-center"
        >
          <div className="w-64 h-64 rounded-full bg-teal-100/80 grid place-items-center">
            <Stethoscope size={154} strokeWidth={1.15} className="text-teal-600 -rotate-12" />
          </div>
          <span className="absolute end-4 top-8 bg-white p-3 rounded-2xl text-teal-600 shadow-sm">
            <HeartPulse size={38} />
          </span>
          <Plus
            className="absolute start-0 bottom-16 text-white bg-teal-600 rounded-xl p-1"
            size={40}
            strokeWidth={3}
          />
        </div>
        <div className="relative max-w-2xl">
          <p className="eyebrow">
            {t(
              "Care across Pakistan",
              "پاکستان میں صحت کی سہولت",
              "Pakistan mein sehat ki sahulat",
            )}
          </p>
          <h1 className="text-4xl md:text-6xl font-bold leading-[1.12] tracking-tight mt-4 text-slate-800">
            {t("Find a doctor.", "ڈاکٹر تلاش کریں۔", "Doctor dhoondein.")}
            <br />
            <span className="text-teal-700">
              {t("Choose your time.", "اپنا وقت چنیں۔", "Apna waqt chunein.")}
            </span>
          </h1>
          <p className="mt-5 mb-8 text-base sm:text-lg max-w-lg">
            {t(
              "Book a clinic visit or an online chat. Keep your reports, prescriptions and follow-ups together.",
              "کلینک یا آن لائن مشورہ بک کریں۔ اپنی رپورٹس اور نسخے ایک جگہ رکھیں۔",
              "Clinic ya online mashwara book karein. Reports aur nuskhe ek jagah rakhein.",
            )}
          </p>
        </div>
        <div className="relative max-w-4xl">
          <DoctorSearch />
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="text-slate-500">Explore</span>
            {["General medicine", "Dermatology", "Pediatrics", "Cardiology"].map((s) => (
              <Link
                key={s}
                className="text-teal-700 font-medium underline underline-offset-4"
                href={"/doctors?q=" + encodeURIComponent(s)}
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section>
        <h2 className="headline mb-5">
          {t("How can we help today?", "آج ہم کیسے مدد کریں؟", "Aaj hum kaise madad karein?")}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {services.map(([Icon, title, detail, path]) => (
            <Link
              key={path}
              href={
                user && user.role !== "patient" && path !== "/doctors"
                  ? "/dashboard"
                  : user || path === "/doctors"
                    ? path
                    : "/login?next=" + path
              }
              className="panel group hover:border-teal-500 transition-colors"
            >
              <div className="flex justify-between">
                <Icon className="text-teal-700 bg-teal-50 p-2 rounded-xl" size={44} />
                <ArrowUpRight size={20} className="text-slate-400 group-hover:text-teal-700" />
              </div>
              <h3 className="text-lg font-bold mt-5 mb-2">{title}</h3>
              <p className="muted">{detail}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="grid md:grid-cols-2 gap-5">
        <div className="panel">
          <h2 className="headline">Before your visit</h2>
          {[
            "Choose a doctor and a 30-minute appointment.",
            "Share a report or a brief reason for your visit.",
            "Open My appointments for messages and follow-up notes.",
          ].map((s, i) => (
            <p className="flex gap-3 mt-4" key={s}>
              <b className="text-teal-700">0{i + 1}</b>
              {s}
            </p>
          ))}
        </div>
        <div className="panel">
          <h2 className="headline">Common questions</h2>
          <details className="mt-4">
            <summary>What does an online visit include?</summary>
            <p>
              Use your appointment thread to talk with your doctor by text. Practices with video
              enabled can also provide an external call link.
            </p>
          </details>
          <details className="mt-4">
            <summary>How do I pay?</summary>
            <p>Pay the practice directly or use online checkout when available.</p>
          </details>
          <details className="mt-4">
            <summary>Who can see my reports?</summary>
            <p>Only you and the doctor for an active booking you attach a document to.</p>
          </details>
        </div>
      </section>
      {!user && (
        <section className="rounded-2xl bg-teal-50 p-7 flex gap-4 items-center justify-between flex-wrap">
          <div>
            <h2 className="headline">Are you a doctor?</h2>
            <p>Apply for review, publish appointment times and manage visits.</p>
          </div>
          <Link href="/signup?role=doctor" className="primary">
            Join as a doctor
          </Link>
        </section>
      )}
    </div>
  );
}
