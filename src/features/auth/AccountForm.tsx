"use client";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/components/layout/Language";
export function AccountForm({
  signup = false,
  doctor = false,
  next = "",
}: {
  signup?: boolean;
  doctor?: boolean;
  next?: string;
}) {
  const { t } = useLanguage();
  const [role, setRole] = useState(doctor ? "doctor" : "patient");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const target = /^\/(doctors|meds|triage|dashboard\/records)(\?[^#\\]*)?$/.test(next)
    ? next
    : "/dashboard";
  const title = signup
    ? t("Create your account", "اکاؤنٹ بنائیں", "Account banayein")
    : t("Welcome back", "خوش آمدید", "Khush aamdeed");
  return (
    <div className="panel mx-auto max-w-md my-8">
      <h1 className="headline">{title}</h1>
      <p className="muted mt-2">
        {signup
          ? "Use one account for your visits and records."
          : "Sign in to access your workspace."}
      </p>
      <form
        className="fields mt-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const payload = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const response = await fetch("/api/auth/" + (signup ? "signup" : "login"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payload, role }),
            });
            const data = await response.json();
            if (!response.ok) throw Error(data.error);
            location.assign(data.user.role === "patient" ? target : "/dashboard");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Please try again.");
            setBusy(false);
          }
        }}
      >
        {signup && (
          <>
            <fieldset>
              <legend className="mb-2">I am joining as</legend>
              <div className="grid grid-cols-2 gap-2">
                {["patient", "doctor"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={r === role}
                    className={r === role ? "primary" : "secondary"}
                    onClick={() => setRole(r)}
                  >
                    {r === "doctor" ? "Doctor" : "Patient"}
                  </button>
                ))}
              </div>
            </fieldset>
            <label>
              Full name
              <input autoComplete="name" name="name" required minLength={2} maxLength={100} />
            </label>
          </>
        )}
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            required
            minLength={signup ? 10 : 1}
            maxLength={128}
          />
        </label>
        {signup && (
          <>
            <p className="muted">Use at least 10 characters.</p>
            <label>
              <input type="checkbox" required /> I agree to the{" "}
              <Link className="underline" href="/terms">
                terms
              </Link>{" "}
              and{" "}
              <Link className="underline" href="/privacy">
                privacy policy
              </Link>
              .
            </label>
          </>
        )}
        {!signup && (
          <Link className="text-teal-700" href="/account">
            Forgot password?
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
        <Link
          className="text-teal-700 text-center"
          href={(signup ? "/login" : "/signup") + "?next=" + encodeURIComponent(target)}
        >
          {signup ? "Already registered? Sign in" : "New to TabeebCare? Create an account"}
        </Link>
      </form>
    </div>
  );
}
