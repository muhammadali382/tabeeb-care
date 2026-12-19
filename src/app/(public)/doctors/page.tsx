import { DoctorDirectory } from "@/features/care/DoctorDirectory";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const params = await searchParams;
  const field = (k: string) => (typeof params[k] === "string" ? params[k] : "");
  return (
    <DoctorDirectory
      q={field("q")}
      city={field("city")}
      mode={field("mode")}
      selected={Number(field("slot"))}
    />
  );
}
