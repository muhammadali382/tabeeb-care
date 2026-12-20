import "server-only";
import type { Sql } from "../../db/client";
import type { Command } from "./command";
import { notify, requireState } from "./effects";

import { reserve } from "./booking";

type VisitCommand = Extract<
  Command,
  { action: "message" | "cancel" | "reschedule" | "finish" | "receipt" | "review" }
>;

export async function updateVisit(tx: Sql, me: number, c: VisitCommand) {
  const {
    rows: [v],
  } = await tx.query<{
    patient_id: number;
    doctor_id: number;
    dependent_id: number | null;
    status: string;
    fee: number;
    started: boolean;
  }>(
    `SELECT a.patient_id,s.doctor_id,a.dependent_id,a.status,a.fee,s.starts_at<=now() AS started
 FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.user_id=s.doctor_id
 WHERE a.id=$1 AND (a.patient_id=$2 OR (s.doctor_id=$2 AND d.state='approved')) FOR UPDATE OF a`,
    [c.appointment, me],
  );
  requireState(v, "Appointment unavailable.", 403);
  const other = v.patient_id === me ? v.doctor_id : v.patient_id;
  const ref = "Appointment #" + c.appointment;
  if (c.action === "receipt") {
    requireState(v.status === "completed");
    await tx.query(
      "INSERT INTO payments(appointment_id,amount,method,recorded_by) VALUES($1,$2,$3,$4)",
      [c.appointment, v.fee, c.method, me],
    );
    return notify(tx, other, ref + " payment recorded.");
  }
  if (c.action === "review") {
    requireState(v.status === "completed");
    await tx.query("INSERT INTO reviews(appointment_id,rating,comment) VALUES($1,$2,$3)", [
      c.appointment,
      c.rating,
      c.comment,
    ]);
    return;
  }
  requireState(v.status === "booked");
  switch (c.action) {
    case "message":
      await tx.query("INSERT INTO messages(appointment_id,author_id,body) VALUES($1,$2,$3)", [
        c.appointment,
        me,
        c.body,
      ]);
      return notify(tx, other, ref + " has a new message.");
    case "cancel":
      await tx.query("UPDATE appointments SET status='cancelled',shared_profile=NULL WHERE id=$1", [
        c.appointment,
      ]);
      return notify(tx, other, ref + " cancelled.");
    case "reschedule": {
      requireState(!v.started);
      const slot = await reserve(tx, c.slot, me, v.dependent_id, c.appointment);
      requireState(slot.doctor_id === v.doctor_id);
      await tx.query("UPDATE appointments SET slot_id=$2 WHERE id=$1", [c.appointment, c.slot]);
      return notify(tx, other, ref + " rescheduled.");
    }
    case "finish":
      requireState(v.started, "The visit has not started yet.");
      await tx.query(
        "INSERT INTO consultations(appointment_id,summary,follow_up) VALUES($1,$2,$3)",
        [c.appointment, c.summary, c.followUp ?? null],
      );
      for (const item of c.prescriptions)
        await tx.query(
          "INSERT INTO prescriptions(appointment_id,medicine,instructions,duration) VALUES($1,$2,$3,$4)",
          [c.appointment, item.medicine, item.instructions, item.duration],
        );
      await tx.query("UPDATE appointments SET status='completed' WHERE id=$1", [c.appointment]);
      return notify(tx, other, ref + " summary is ready.");
  }
}
