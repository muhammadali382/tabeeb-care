"use client";
import { Search, MapPin, Stethoscope } from "lucide-react";
import { useLanguage } from "@/components/layout/Language";
export function DoctorSearch({
  q = "",
  city = "",
  mode = "",
}: {
  q?: string;
  city?: string;
  mode?: string;
}) {
  const { t } = useLanguage();
  return (
    <form
      action="/doctors"
      className="flex flex-col md:flex-row md:items-center bg-white p-2 rounded-2xl border border-slate-200 gap-1 shadow-sm"
    >
      <label className="flex flex-1 gap-3 items-center p-3">
        <Stethoscope className="text-teal-600 shrink-0" size={20} />
        <input
          name="q"
          aria-label="Doctor or specialty"
          defaultValue={q}
          placeholder={t(
            "Doctor, specialty or clinic",
            "ڈاکٹر، شعبہ یا کلینک",
            "Doctor, specialty ya clinic",
          )}
          className="bg-transparent min-w-0 w-full"
        />
      </label>
      <label className="flex gap-2 items-center p-3 md:border-s">
        <MapPin size={19} className="text-teal-600" />
        <input
          aria-label="City"
          name="city"
          defaultValue={city}
          placeholder={t("City", "شہر", "Shehar")}
          className="w-32"
        />
      </label>
      <select
        name="mode"
        defaultValue={mode}
        aria-label="Visit type"
        className="bg-white p-3 text-sm md:border-s"
      >
        <option value="">All visits</option>
        <option value="clinic">In clinic</option>
        <option value="online">Online chat</option>
      </select>
      <button className="primary min-h-12">
        <Search size={18} />
        {t("Search", "تلاش کریں", "Talash karein")}
      </button>
    </form>
  );
}
