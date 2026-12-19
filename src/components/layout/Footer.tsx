import Link from "next/link";
import { MedicalDisclaimerFooter } from "./MedicalDisclaimer";
export function Footer() {
  return (
    <footer className="mt-10 bg-white">
      <nav
        aria-label="Resources"
        className="flex flex-wrap justify-center gap-x-6 gap-y-3 py-5 text-sm font-medium text-teal-700 border-t"
      >
        <Link href="/doctors">Find a doctor</Link>
        <Link href="/protocols">Health information</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms of use</Link>
        <a href="tel:1122" className="text-red-700">
          Emergency · 1122
        </a>
      </nav>
      <MedicalDisclaimerFooter />
    </footer>
  );
}
