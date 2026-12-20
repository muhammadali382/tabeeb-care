import type { Directory, Slot } from "@/types/care";

export interface DoctorFilters {
  q: string;
  city: string;
  mode: string;
}

export function searchDoctors(directory: Directory, filters: DoctorFilters) {
  const query = filters.q.trim().toLowerCase();
  const city = filters.city.trim().toLowerCase();
  const byDoctor = new Map<number, Slot[]>();

  // Preserve the chronological order returned by the directory API.
  for (const slot of directory.slots) {
    if (filters.mode && slot.mode !== filters.mode) continue;
    const group = byDoctor.get(slot.doctor_id);
    if (group) group.push(slot);
    else byDoctor.set(slot.doctor_id, [slot]);
  }

  return directory.doctors.flatMap((doctor) => {
    const text = [doctor.name, doctor.clinic, doctor.specialty].join(" ").toLowerCase();
    if (!text.includes(query) || !doctor.city.toLowerCase().includes(city)) return [];
    const slots = byDoctor.get(doctor.id) ?? [];
    if (filters.mode && !slots.length) return [];
    return [{ doctor, slots }];
  });
}
