import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { resolveSession, SESSION_COOKIE_NAME } from "@/server/security/auth";
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  if (!(await resolveSession((await cookies()).get(SESSION_COOKIE_NAME)?.value)))
    redirect("/login");
  return children;
}
