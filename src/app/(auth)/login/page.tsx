import { AccountForm } from "@/features/auth/AccountForm";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; next?: string }>;
}) {
  const query = await searchParams;
  return <AccountForm signup={false} doctor={query.role === "doctor"} next={query.next} />;
}
