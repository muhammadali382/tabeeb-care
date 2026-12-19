"use client";
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import type { User, HealthProfile } from "@/types";
export type { User, HealthProfile };
type Account = { user: User; profile: HealthProfile };
interface State {
  user: User | null;
  profile: HealthProfile | null;
  isLoading: boolean;
  login: (user: User, profile: HealthProfile) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (fields: Partial<HealthProfile>) => Promise<boolean>;
}
const Context = createContext<State | null>(null);
export function UserProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok && res.status !== 401) throw Error();
      setAccount(res.ok ? await res.json() : null);
      setError("");
    } catch {
      setAccount(null);
      setError("Unable to confirm your session. Please reload to retry.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    try {
      for (const key of ["tabibcare_user", "tabibcare_profile"]) localStorage.removeItem(key);
    } catch {}
    void refreshProfile();
  }, [refreshProfile]);
  async function logout() {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw Error();
      setAccount(null);
      location.replace("/");
    } catch {
      setError("Sign out failed. Please retry before leaving this device.");
    }
  }
  async function updateProfile(fields: Partial<HealthProfile>) {
    if (!account) return false;
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...account.profile, ...fields }),
      });
      if (!res.ok) return false;
      setAccount({ ...account, profile: (await res.json()).profile });
      return true;
    } catch {
      return false;
    }
  }
  return (
    <Context.Provider
      value={{
        user: account?.user ?? null,
        profile: account?.profile ?? null,
        isLoading,
        login: (user, profile) => setAccount({ user, profile }),
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {error && (
        <p role="alert" className="p-3 text-center bg-amber-50 text-amber-800">
          {error}
        </p>
      )}
      {children}
    </Context.Provider>
  );
}
export function useUser() {
  const state = useContext(Context);
  if (!state) throw Error("UserProvider missing");
  return state;
}
