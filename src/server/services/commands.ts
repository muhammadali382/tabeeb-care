import "server-only";
import { parseCommand, type Command } from "./care/command";
import { getDb, type Sql } from "../db/client";
import { requireState } from "./care/effects";
import { updatePractice } from "./care/practice";
import { book } from "./care/booking";
import { updateVisit } from "./care/visits";
import type { Actor } from "@/types/care";

async function execute(tx: Sql, me: number, c: Command) {
  switch (c.action) {
    case "apply":
    case "verify":
    case "slot":
    case "withdraw":
      return updatePractice(tx, me, c);
    case "active":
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
      requireState(
        (
          await tx.query(
            "UPDATE reviews SET published=$2 WHERE appointment_id=$1 RETURNING appointment_id",
            [c.appointment, c.publish],
          )
        ).rows.length,
      );
      return;
    case "family":
      requireState(new Date(c.birth) <= new Date(), "Invalid birth date.", 400);
      await tx.query(
        "INSERT INTO dependents(owner_id,name,relationship,birth_date) VALUES($1,$2,$3,$4)",
        [me, c.name, c.relationship, c.birth],
      );
      return;
    case "remind":
      await tx.query("INSERT INTO reminders(patient_id,label,at_time) VALUES($1,$2,$3)", [
        me,
        c.label,
        c.time,
      ]);
      return;
    case "taken":
      await tx.query(
        "UPDATE reminders SET taken_on=(now() AT TIME ZONE 'Asia/Karachi')::date WHERE id=$1 AND patient_id=$2",
        [c.id, me],
      );
      return;
    case "removeReminder":
      await tx.query("DELETE FROM reminders WHERE id=$1 AND patient_id=$2", [c.id, me]);
      return;
    case "seen":
      await tx.query("UPDATE notifications SET seen=true WHERE user_id=$1", [me]);
      return;
    case "book":
      return book(tx, me, c);
    default:
      return updateVisit(tx, me, c);
  }
}

export async function applyCommand(actor: Actor, input: unknown) {
  const c = parseCommand(actor.role, input);
  const db = await getDb();
  await db.transaction(async (tx) => {
    const createdId = await execute(tx, actor.sub, c);
    await tx.query("INSERT INTO audit_events(actor_id,action,target) VALUES($1,$2,$3)", [
      actor.sub,
      c.action,
      "appointment" in c ? c.appointment : "id" in c ? c.id : (createdId ?? null),
    ]);
  });
}
