"use client";
import { useState } from "react";
import Link from "next/link";
import { PrescriptionImageUploader } from "@/features/meds/PrescriptionImageUploader";
import { MedicineCard } from "@/features/meds/MedicineCard";
import { MedicalDisclaimerModal } from "@/components/layout/MedicalDisclaimer";
import { VoiceButton } from "@/components/ui/VoiceButton";
import { useLanguage } from "@/components/layout/Language";
import { request } from "@/features/care/client";
import type { MedsAnalysisResult } from "@/types";
export default function Medicines() {
  const [text, setText] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MedsAnalysisResult | null>(null);
  const { t, language } = useLanguage();
  function edit(value: string) {
    setText(value);
    setResult(null);
  }
  return (
    <div className="stack max-w-4xl mx-auto">
      <MedicalDisclaimerModal featureKey="meds" />
      <div className="row">
        <h1 className="headline">
          {t("Understand my medicines", "ادویات سمجھیں", "Dawa samjhein")}
        </h1>
        <Link className="secondary" href="/dashboard/medicines">
          My prescriptions
        </Link>
      </div>
      <form
        className="panel fields"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setResult(null);
          try {
            const response = await request<{ data: MedsAnalysisResult }>("/api/meds", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ medications: text, language }),
            });
            setResult(response.data);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to explain medicines.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="fields">
          <PrescriptionImageUploader onExtractedText={edit} />
          <div className="row">
            <label htmlFor="names">Type, dictate or correct the scanned text</label>
            <VoiceButton onTranscript={(s) => edit(text + " " + s)} />
          </div>
          <textarea
            id="names"
            value={text}
            required
            maxLength={2000}
            onChange={(e) => edit(e.target.value)}
          />
          <p className="muted">
            Check every name before submitting. The AI can miss allergies or misread text. Confirm
            instructions with your doctor or pharmacist.
          </p>
          <button className="primary">{busy ? "Working…" : "Explain medicines"}</button>
          {error && <p role="alert">{error}</p>}
        </fieldset>
      </form>
      {result?.medications?.map((med, i) => (
        <MedicineCard med={med} key={i} />
      ))}
      {result?.general_advice && <p className="panel">{result.general_advice}</p>}
      <Link href="/history" className="text-teal-700">
        View previous explanations
      </Link>
    </div>
  );
}
