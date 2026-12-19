"use client";
import Link from "next/link";
import { HeartPulse, LogOut } from "lucide-react";
import { useUser } from "@/features/auth/UserContext";
import { useLanguage } from "./Language";

export function Navbar() {
  const { user, isLoading, logout } = useUser();
  const { language, change, t } = useLanguage();
  return (
    <header className="bg-white border-b border-slate-200">
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <nav
        aria-label="Main"
        className="max-w-7xl mx-auto flex items-center flex-wrap gap-x-5 gap-y-3 px-4 sm:px-8 py-4 text-sm font-semibold"
      >
        <Link
          href="/"
          className="flex gap-2 items-center text-xl tracking-tight text-teal-700 me-auto"
        >
          <span className="bg-teal-600 text-white rounded-xl p-2">
            <HeartPulse size={24} />
          </span>
          TabeebCare
        </Link>
        <div className="flex gap-5 order-last sm:order-none items-center w-full sm:w-auto overflow-auto whitespace-nowrap">
          <Link href="/doctors">{t("Find doctors", "ڈاکٹر تلاش کریں", "Doctor dhoondein")}</Link>
          {user ? (
            <Link href="/dashboard">{t("My dashboard", "میرا ڈیش بورڈ", "Mera dashboard")}</Link>
          ) : (
            <Link href="/signup?role=doctor">
              {t("For doctors", "ڈاکٹروں کے لیے", "Doctors ke liye")}
            </Link>
          )}
          {user?.role === "patient" && (
            <Link href="/dashboard/visits">{t("Appointments", "ملاقاتیں", "Mulaqatein")}</Link>
          )}
          {!isLoading && !user && <Link href="/login">{t("Sign in", "سائن ان", "Sign in")}</Link>}
        </div>
        <select
          aria-label="Language"
          className="bg-white text-teal-700 py-2"
          value={language}
          onChange={(e) => change(e.target.value as typeof language)}
        >
          <option value="en">EN</option>
          <option value="ur">اردو</option>
          <option value="roman">Roman Urdu</option>
        </select>
        {!isLoading &&
          (user ? (
            <button className="secondary" onClick={logout} aria-label="Sign out" title="Sign out">
              <LogOut size={17} />
            </button>
          ) : (
            <Link href="/signup" className="primary">
              {t("Join free", "اکاؤنٹ بنائیں", "Join karein")}
            </Link>
          ))}
      </nav>
    </header>
  );
}
