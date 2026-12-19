import { AudioReadoutButton } from "@/components/ui/AudioReadoutButton";
import type { MedicineData } from "@/types";
export function MedicineCard({ med }: { med: MedicineData }) {
  return (
    <section className="panel stack">
      <div className="row">
        <div>
          <p className="eyebrow">AI explanation</p>
          <h2 className="headline">{med.name}</h2>
          {med.generic}
        </div>
        <AudioReadoutButton
          text={[med.name, med.purpose, med.food_instruction, med.allergy_message].join(". ")}
        />
      </div>
      {med.allergy_conflict && (
        <p role="alert" className="bg-red-50 text-red-700 p-4 rounded-xl">
          {med.allergy_message || "Possible allergy. Check with your pharmacist."}
        </p>
      )}
      <p>{med.purpose}</p>
      <p>{med.food_instruction}</p>
      {med.warnings?.map((warning, i) => (
        <p key={i} className="text-amber-800">
          {warning}
        </p>
      ))}
    </section>
  );
}
