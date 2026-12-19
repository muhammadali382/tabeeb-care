"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
type Language = "en" | "ur" | "roman";
const LanguageContext = createContext<{ language: Language; change: (l: Language) => void }>({
  language: "en",
  change: () => {},
});
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  function change(value: Language) {
    setLanguage(value);
    document.documentElement.dir = value === "ur" ? "rtl" : "ltr";
    document.documentElement.lang = value === "roman" ? "ur-Latn" : value;
    try {
      localStorage.setItem("tc_language", value);
    } catch {}
  }
  useEffect(() => {
    try {
      const l = localStorage.getItem("tc_language");
      if (l === "ur" || l === "roman") change(l);
    } catch {}
  }, []);
  return (
    <LanguageContext.Provider value={{ language, change }}>{children}</LanguageContext.Provider>
  );
}
export function useLanguage() {
  const { language, change } = useContext(LanguageContext);
  return {
    language,
    change,
    t: (en: string, ur: string, roman: string) =>
      language === "ur" ? ur : language === "roman" ? roman : en,
  };
}
