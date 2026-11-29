export interface MedicineSchedule {
  morning: boolean;
  afternoon: boolean;
  evening: boolean;
  night: boolean;
}

export interface MedicineData {
  name: string;
  generic: string;
  purpose: string;
  purpose_urdu?: string;
  schedule: MedicineSchedule;
  food_instruction: string;
  food_instruction_urdu?: string;
  warnings?: string[];
  allergy_conflict?: boolean;
  allergy_message?: string | null;
}

export interface MedsAnalysisResult {
  medications?: MedicineData[];
  general_advice?: string;
}

export interface MedCheckRecord {
  id: number;
  medications_input: string;
  schedule_result: MedsAnalysisResult | null;
  created_at: string | null;
}
