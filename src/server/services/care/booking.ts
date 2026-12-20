import "server-only";
import type { Sql } from "../../db/client";
import type { Command } from "./command";
import { notify, requireState } from "./effects";

export async function reserve(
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

export async function book(tx: Sql, me: number, c: Extract<Command, { action: "book" }>) {
  if (c.dependent)
    requireState(
      (await tx.query("SELECT 1 FROM dependents WHERE owner_id=$1 AND id=$2", [me, c.dependent]))
        .rows.length,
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
  await notify(tx, me, "Appointment #" + record.id + " confirmed.");
  return record.id;
}
