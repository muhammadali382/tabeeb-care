import "server-only";
import type { Sql } from "../../db/client";
import type { Command } from "./command";
import { notify, requireState } from "./effects";

type PracticeCommand = Extract<Command, { action: "apply" | "verify" | "slot" | "withdraw" }>;

export async function updatePractice(tx: Sql, me: number, c: PracticeCommand) {
  switch (c.action) {
    case "apply": {
      const updated = await tx.query(
        `INSERT INTO doctors(user_id,registration,specialty,qualification,city,clinic,experience,fee,bio)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
    ON CONFLICT(user_id) DO UPDATE SET registration=excluded.registration,specialty=excluded.specialty,
    qualification=excluded.qualification,city=excluded.city,clinic=excluded.clinic,experience=excluded.experience,
    fee=excluded.fee,bio=excluded.bio,state='pending',reviewed_at=NULL,reviewed_by=NULL
    WHERE doctors.state='rejected' RETURNING user_id`,
        [
          me,
          c.registration.toUpperCase(),
          c.specialty,
          c.qualification,
          c.city,
          c.clinic,
          c.experience,
          c.fee,
          c.bio,
        ],
      );
      requireState(updated.rows.length);
      return;
    }
    case "verify": {
      const updated = await tx.query(
        "UPDATE doctors SET state=$2,reviewed_at=now(),reviewed_by=$3 WHERE user_id=$1 AND state='pending' RETURNING user_id",
        [c.id, c.approve ? "approved" : "rejected", me],
      );
      requireState(updated.rows.length);
      return notify(
        tx,
        c.id,
        c.approve
          ? "Your profile was approved. Add your available times."
          : "Please review your registration and apply again.",
      );
    }
    case "slot": {
      const start = new Date(c.start);
      requireState(
        start.getTime() > Date.now() && start.getTime() % 1800000 === 0,
        "Select a future half-hour slot.",
        400,
      );
      requireState(
        (
          await tx.query(
            "INSERT INTO slots(doctor_id,starts_at,mode) SELECT user_id,$2,$3 FROM doctors WHERE user_id=$1 AND state='approved' ON CONFLICT(doctor_id,starts_at) DO UPDATE SET withdrawn=false,mode=excluded.mode WHERE slots.withdrawn RETURNING id",
            [me, c.start, c.mode],
          )
        ).rows.length,
        "Approval required.",
        403,
      );
      return;
    }
    case "withdraw":
      await tx.query("SELECT id FROM slots WHERE doctor_id=$1 AND id=$2 FOR UPDATE", [me, c.id]);
      requireState(
        (
          await tx.query(
            "UPDATE slots SET withdrawn=true WHERE doctor_id=$1 AND id=$2 AND NOT EXISTS(SELECT 1 FROM appointments WHERE slot_id=$2 AND status<>'cancelled') RETURNING id",
            [me, c.id],
          )
        ).rows.length,
      );
      return;
  }
}
