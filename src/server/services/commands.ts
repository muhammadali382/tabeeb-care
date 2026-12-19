import "server-only";
import { z } from "zod";
import { getDb, type Sql } from "../db/client";
import { ServiceError } from "./errors";
import type { Actor } from "@/types/care";
import type { Role } from "@/types";

const text = (max = 200) => z.string().trim().min(1).max(max);
const id = z.number().int().positive();
const visit = { appointment: id };
const rx = z.object({ medicine: text(), instructions: text(500), duration: text(100) });
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("apply"),
    registration: text(60),
    specialty: text(100),
    qualification: text(),
    city: text(100),
    clinic: text(),
    experience: z.number().int().min(0).max(80),
    fee: z.number().int().min(0).max(1000000),
    bio: text(1200),
  }),
  z.object({ action: z.literal("verify"), id, approve: z.boolean() }),
  z.object({ action: z.literal("active"), id, active: z.boolean() }),
  z.object({ action: z.literal("publish"), ...visit, publish: z.boolean() }),
  z.object({
    action: z.literal("slot"),
    start: z.iso.datetime(),
    mode: z.enum(["online", "clinic"]),
  }),
  z.object({ action: z.literal("withdraw"), id }),
  z.object({
    action: z.literal("book"),
    slot: id,
    reason: text(3000),
    dependent: id.optional(),
    share: z.boolean(),
    draftConsent: z.boolean().optional(),
    document: id.optional(),
  }),
  z.object({ action: z.literal("reschedule"), ...visit, slot: id }),
  z.object({ action: z.literal("cancel"), ...visit }),
  z.object({ action: z.literal("message"), ...visit, body: text(2000) }),
  z.object({
    action: z.literal("finish"),
    ...visit,
    summary: text(5000),
    followUp: z.iso.date().optional(),
    prescriptions: z.array(rx).max(20),
    confirm: z.literal(true),
  }),
  z.object({ action: z.literal("receipt"), ...visit, method: z.enum(["cash", "transfer"]) }),
  z.object({
    action: z.literal("review"),
    ...visit,
    rating: z.number().int().min(1).max(5),
    comment: text(500),
  }),
  z.object({
    action: z.literal("family"),
    name: text(100),
    relationship: text(50),
    birth: z.iso.date(),
    consent: z.literal(true),
  }),
  z.object({ action: z.literal("remind"), label: text(), time: z.iso.time({ precision: -1 }) }),
  z.object({ action: z.literal("taken"), id }),
  z.object({ action: z.literal("removeReminder"), id }),
  z.object({ action: z.literal("seen") }),
]);
type Command = z.infer<typeof command>;
function requireState(
  ok: unknown,
  message = "This action is not available.",
  status = 409,
): asserts ok {
  if (!ok) throw new ServiceError(message, status);
}
async function notify(tx: Sql, user: number, body: string) {
  await tx.query("INSERT INTO notifications(user_id,body) VALUES($1,$2)", [user, body]);
}
async function reserve(
  tx: Sql,
  slot: number,
  patient: number,
  dependent: number | null,
  exclude = 0,
) {
  // Lock both ends before checking time conflicts. The partial unique index also protects the slot.
  await tx.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [patient]);
  const {
    rows: [choice],
  } = await tx.query<{ doctor_id: number; fee: number }>(
    `SELECT s.doctor_id,d.fee
 FROM slots s JOIN doctors d ON d.user_id=s.doctor_id JOIN users u ON u.id=d.user_id
 WHERE s.id=$1 AND NOT s.withdrawn AND s.starts_at>now() AND d.state='approved' AND u.active FOR UPDATE OF s`,
    [slot],
  );
  requireState(choice, "Choose an available future appointment.");
  const conflict = await tx.query(
    `SELECT a.id FROM appointments a JOIN slots s ON s.id=a.slot_id
 WHERE a.status<>'cancelled' AND a.id<>$4 AND s.starts_at=(SELECT starts_at FROM slots WHERE id=$1)
 AND (s.id=$1 OR (a.patient_id=$2 AND a.dependent_id IS NOT DISTINCT FROM $3::int))`,
    [slot, patient, dependent, exclude],
  );
  requireState(!conflict.rows.length, "This time is already booked.");
  return choice;
}

async function execute(tx: Sql, actor: Actor, c: Command) {
  const me = actor.sub;
  const only = (role: Role) => requireState(actor.role === role, "Access denied.", 403);
  switch (c.action) {
    case "apply": {
      only("doctor");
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
      only("admin");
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
    case "active":
      only("admin");
      requireState(
        (
          await tx.query("UPDATE users SET active=$2 WHERE id=$1 AND role<>'admin' RETURNING id", [
            c.id,
            c.active,
          ])
        ).rows.length,
      );
      if (!c.active) await tx.query("DELETE FROM sessions WHERE user_id=$1", [c.id]);
      return;
    case "publish":
      only("admin");
      requireState(
        (
          await tx.query(
            "UPDATE reviews SET published=$2 WHERE appointment_id=$1 RETURNING appointment_id",
            [c.appointment, c.publish],
          )
        ).rows.length,
      );
      return;
    case "slot": {
      only("doctor");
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
      only("doctor");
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
    case "family":
      only("patient");
      requireState(new Date(c.birth) <= new Date(), "Invalid birth date.", 400);
      await tx.query(
        "INSERT INTO dependents(owner_id,name,relationship,birth_date) VALUES($1,$2,$3,$4)",
        [me, c.name, c.relationship, c.birth],
      );
      return;
    case "remind":
      only("patient");
      await tx.query("INSERT INTO reminders(patient_id,label,at_time) VALUES($1,$2,$3)", [
        me,
        c.label,
        c.time,
      ]);
      return;
    case "taken":
      only("patient");
      await tx.query(
        "UPDATE reminders SET taken_on=(now() AT TIME ZONE 'Asia/Karachi')::date WHERE id=$1 AND patient_id=$2",
        [c.id, me],
      );
      return;
    case "removeReminder":
      only("patient");
      await tx.query("DELETE FROM reminders WHERE id=$1 AND patient_id=$2", [c.id, me]);
      return;
    case "seen":
      await tx.query("UPDATE notifications SET seen=true WHERE user_id=$1", [me]);
      return;
    case "book": {
      only("patient");
      if (c.dependent)
        requireState(
          (
            await tx.query("SELECT 1 FROM dependents WHERE owner_id=$1 AND id=$2", [
              me,
              c.dependent,
            ])
          ).rows.length,
          "Unknown family member.",
          403,
        );
      const slot = await reserve(tx, c.slot, me, c.dependent ?? null);
      const {
        rows: [record],
      } = await tx.query<{ id: number }>(
        `INSERT INTO appointments(patient_id,slot_id,fee,reason,dependent_id,shared_profile,draft_consent)
   VALUES($1,$2,$3,$4,$5,CASE WHEN $6 THEN (SELECT to_jsonb(h)-'user_id' FROM health_profiles h WHERE user_id=$1) END,$7) RETURNING id`,
        [
          me,
          c.slot,
          slot.fee,
          c.reason,
          c.dependent ?? null,
          c.share && !c.dependent,
          c.draftConsent === true,
        ],
      );
      if (c.document)
        requireState(
          (
            await tx.query(
              "INSERT INTO attachments SELECT $1,id FROM documents WHERE id=$2 AND owner_id=$3 RETURNING document_id",
              [record.id, c.document, me],
            )
          ).rows.length,
          "Document unavailable.",
          403,
        );
      await notify(tx, slot.doctor_id, "New appointment #" + record.id);
      return notify(tx, me, "Appointment #" + record.id + " confirmed.");
    }
  }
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
    only("doctor");
    requireState(v.status === "completed");
    await tx.query(
      "INSERT INTO payments(appointment_id,amount,method,recorded_by) VALUES($1,$2,$3,$4)",
      [c.appointment, v.fee, c.method, me],
    );
    return notify(tx, other, ref + " payment recorded.");
  }
  if (c.action === "review") {
    only("patient");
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
      only("patient");
      requireState(!v.started);
      const slot = await reserve(tx, c.slot, me, v.dependent_id, c.appointment);
      requireState(slot.doctor_id === v.doctor_id);
      await tx.query("UPDATE appointments SET slot_id=$2 WHERE id=$1", [c.appointment, c.slot]);
      return notify(tx, other, ref + " rescheduled.");
    }
    case "finish":
      only("doctor");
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
export async function applyCommand(actor: Actor, input: unknown) {
  const parsed = command.safeParse(input);
  if (!parsed.success) throw new ServiceError("Check the required fields and try again.", 400);
  const c = parsed.data;
  await (
    await getDb()
  ).transaction(async (tx) => {
    await execute(tx, actor, c);
    await tx.query("INSERT INTO audit_events(actor_id,action,target) VALUES($1,$2,$3)", [
      actor.sub,
      c.action,
      "appointment" in c ? c.appointment : "id" in c ? c.id : null,
    ]);
  });
}
