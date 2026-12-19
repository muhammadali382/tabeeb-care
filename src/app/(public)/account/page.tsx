"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
export default function Page() {
  const [purpose, setPurpose] = useState("reset"),
    [token, setToken] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const hash = new URLSearchParams(location.hash.slice(1));
    const mode = hash.has("verify") || location.search === "?verify" ? "verify" : "reset";
    setPurpose(mode);
    setToken(hash.get(mode) || "");
    if (location.hash) history.replaceState(null, "", "/account");
  }, []);
  return (
    <form
      className="fields panel mx-auto max-w-md mt-8"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const form = e.currentTarget;
        const payload = Object.fromEntries(new FormData(form));
        try {
          const res = await fetch("/api/auth/link", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, token: token || undefined, purpose }),
          });
          const data = await res.json();
          if (!res.ok) throw Error(data.error);
          form.reset();
          setStatus(
            token
              ? "Done. You can return to your account."
              : "If an account exists, check your inbox for a link valid for 20 minutes.",
          );
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Please retry.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="headline">{purpose === "reset" ? "Reset password" : "Verify email"}</h1>
      {!token ? (
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" />
        </label>
      ) : purpose === "reset" ? (
        <label>
          New password
          <input
            type="password"
            name="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
          />
        </label>
      ) : (
        <p>Confirm ownership of this email address.</p>
      )}
      <button className="primary" disabled={busy}>
        {token ? "Confirm" : "Email me a link"}
      </button>
      <p role="status">{status}</p>
      <Link href="/login" className="text-teal-700">
        Sign in
      </Link>
    </form>
  );
}
