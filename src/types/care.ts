import type { Role, HealthProfile } from "./auth";
export interface Actor {
  sub: number;
  role: Role;
}
export interface Doctor {
  id: number;
  name: string;
  registration: string;
  specialty: string;
  qualification: string;
  experience: number;
  fee: number;
  city: string;
  clinic: string;
  bio: string;
  state: "pending" | "approved" | "rejected";
  rating: string | null;
  reviews: number;
}
export interface Slot {
  id: number;
  doctor_id: number;
  mode: "clinic" | "online";
  starts_at: string;
}
export interface Prescription {
  medicine: string;
  instructions: string;
  duration: string;
}
export interface DocumentInfo {
  id: number;
  title: string;
  created_at: string;
}
export interface Visit extends Omit<Slot, "id"> {
  id: number;
  slot_id: number;
  video?: string;
  draft_consent: boolean;
  checkout?: boolean;
  patient: string;
  doctor: string;
  clinic: string;
  fee: number;
  status: "booked" | "completed" | "cancelled";
  reason: string;
  shared_profile: HealthProfile | null;
  summary: string | null;
  follow_up: string | null;
  method: string | null;
  rating: number | null;
  messages: { id: number; name: string; body: string; sent_at: string }[];
  documents: DocumentInfo[];
  prescriptions: Prescription[];
}
export interface Directory {
  doctors: Doctor[];
  slots: Slot[];
}
export interface BookingOptions {
  dependents: { id: number; name: string }[];
  documents: Pick<DocumentInfo, "id" | "title">[];
}
export interface Workspace extends Directory {
  visits: Visit[];
  notifications: { id: number; body: string; created_at: string; seen: boolean }[];
  dependents: { id: number; name: string; relationship: string; birth_date: string }[];
  documents: DocumentInfo[];
  reminders: { id: number; label: string; at_time: string; taken_on: string | null }[];
  accounts: { id: number; name: string; email: string; role: Role; active: boolean }[];
  audits: { id: number; name: string; action: string; target: number | null; created_at: string }[];
  feedback: { appointment_id: number; comment: string; rating: number; published: boolean }[];
}
