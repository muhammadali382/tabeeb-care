export type Role = "patient" | "doctor" | "admin";
export interface User {
  role: Role;
  id: number;
  name: string;
  email: string;
}

export interface HealthProfile {
  age: number | null;
  gender: string | null;
  conditions: string[];
  allergies: string[];
  current_medications: string[];
  updated_at?: string | null;
}

export interface UserWithProfile {
  user: User;
  profile: HealthProfile;
}
