export type TriageLevel = "emergency" | "urgent" | "routine" | "home";

export interface TriageMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface TriageSessionRecord {
  report?: StructuredDoctorReport | null;
  id: number;
  messages: Array<{ role: string; content: string }>;
  triage_level: string | null;
  summary: string;
  created_at: string | null;
}

export interface RetrievalMeta {
  protocols: { id: string; title: string }[];
  matchedKeywords: string[];
  severity: string;
  profileUsed: {
    conditions: string[];
    allergies: string[];
  };
}

export interface IntakeAnswerItem {
  question: string;
  answer: string;
}

export interface StructuredDoctorReport {
  triage_level?: string;
  chief_complaint_en?: string;
  chief_complaint_ur?: string;
  situation_en?: string;
  situation_ur?: string;
  background_en?: string;
  background_ur?: string;
  assessment_en?: string;
  assessment_ur?: string;
  lab_findings_summary_en?: string | null;
  recommendations_en?: string;
  recommendation_ur?: string;
  timeline_en?: string[];
  timeline_ur?: string[];
  red_flags?: string[];
  questions_for_doctor_en?: string[];
  questions_for_doctor_ur?: string[];
}

export interface LabMarker {
  test_name: string;
  value: string;
  unit?: string;
  reference_range?: string;
  status: "high" | "low" | "normal" | "borderline" | "unknown";
  meaning_en: string;
}

export interface LabReportAnalysis {
  report_title?: string;
  overall_urgency?: string;
  summary_en?: string;
  markers?: LabMarker[];
  profile_correlations?: string[];
  recommended_next_steps?: string[];
  questions_for_doctor?: string[];
}
