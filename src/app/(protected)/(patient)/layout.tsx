import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { resolveSession, SESSION_COOKIE_NAME } from "@/server/security/auth";
export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const actor = await resolveSession((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (actor?.role !== "patient") redirect(actor ? "/dashboard" : "/login");
  return children;
}
