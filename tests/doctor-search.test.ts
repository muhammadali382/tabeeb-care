import assert from "node:assert/strict";
import { test } from "node:test";
import { searchDoctors } from "../src/features/care/doctor-search";
import type { Directory, Doctor } from "../src/types/care";

const doctor: Doctor = {
  id: 1,
  name: "Dr Example",
  registration: "TEST-1",
  specialty: "Family medicine",
  qualification: "MBBS",
  experience: 5,
  fee: 800,
  city: "Lahore",
  clinic: "Garden Clinic",
  bio: "",
  state: "approved",
  rating: null,
  reviews: 0,
};
const directory: Directory = {
  doctors: [doctor, { ...doctor, id: 2, city: "Karachi" }, { ...doctor, id: 3, city: "Quetta" }],
  slots: [
    { id: 10, doctor_id: 1, mode: "online", starts_at: "2030-01-01T08:00:00Z" },
    { id: 11, doctor_id: 2, mode: "clinic", starts_at: "2030-01-01T08:30:00Z" },
    { id: 12, doctor_id: 1, mode: "online", starts_at: "2030-01-01T09:00:00Z" },
    { id: 13, doctor_id: 1, mode: "clinic", starts_at: "2030-01-01T09:30:00Z" },
  ],
};
const results = (q = "", city = "", mode = "") =>
  searchDoctors(directory, { q, city, mode }).map(({ doctor, slots }) => ({
    doctor: doctor.id,
    times: slots.map((s) => s.id),
  }));

test("unfiltered directory preserves doctor and time order including doctors without times", () => {
  assert.deepEqual(results(), [
    { doctor: 1, times: [10, 12, 13] },
    { doctor: 2, times: [11] },
    { doctor: 3, times: [] },
  ]);
});

test("visit type filters both doctors and their individual times", () => {
  assert.deepEqual(results("", "", "online"), [{ doctor: 1, times: [10, 12] }]);
  assert.deepEqual(results("", "", "clinic"), [
    { doctor: 1, times: [13] },
    { doctor: 2, times: [11] },
  ]);
});

test("name, clinic or specialty can be combined with city and visit type", () => {
  for (const term of ["EXAMPLE", " garden ", "Family MED"]) {
    assert.deepEqual(results(term, " KAR ", "clinic"), [{ doctor: 2, times: [11] }]);
    assert.deepEqual(results(term, "Karachi", "online"), []);
  }
  assert.deepEqual(results("missing"), []);
});
