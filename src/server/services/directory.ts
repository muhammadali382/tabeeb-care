import "server-only";
import { getDb } from "../db/client";
import { checkoutConfigured } from "./checkout";
import { ServiceError } from "./errors";
import type {
  Actor,
  BookingOptions,
  Directory,
  Doctor,
  Slot,
  Visit,
  Workspace,
} from "@/types/care";

export async function directory(actor?: Actor): Promise<Directory> {
  const db = await getDb();
  const scope =
    actor?.role === "admin"
      ? "TRUE"
      : actor?.role === "doctor"
        ? "d.user_id=$1"
        : "d.state='approved' AND u.active";
  const params = actor?.role === "doctor" ? [actor.sub] : [];
  const { rows: doctors } = await db.query<Doctor>(
    `SELECT u.name,d.user_id AS id,d.registration,d.specialty,
  d.qualification,d.experience,d.city,d.clinic,d.bio,d.fee,d.state,
  round(avg(r.rating),1) AS rating,count(r.rating)::int AS reviews
  FROM doctors d JOIN users u ON u.id=d.user_id
  LEFT JOIN slots s ON s.doctor_id=d.user_id
  LEFT JOIN appointments a ON a.slot_id=s.id
  LEFT JOIN reviews r ON r.appointment_id=a.id AND r.published
  WHERE ${scope} GROUP BY d.user_id,u.name ORDER BY u.name`,
    params,
  );
  const { rows: slots } = await db.query<Slot>(
    `SELECT s.id,s.doctor_id,s.starts_at,s.mode
  FROM slots s JOIN doctors d ON d.user_id=s.doctor_id JOIN users u ON u.id=d.user_id
  WHERE ${scope} AND NOT s.withdrawn AND s.starts_at>now() AND NOT EXISTS(
  SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status<>'cancelled')
  ORDER BY s.starts_at`,
    params,
  );
  return { doctors, slots };
}

export async function bookingOptions(actor: Actor): Promise<BookingOptions> {
  if (actor.role !== "patient") throw new ServiceError("Access denied.", 403);
  const db = await getDb();
  const { rows: dependents } = await db.query<BookingOptions["dependents"][number]>(
    "SELECT id,name FROM dependents WHERE owner_id=$1 ORDER BY name,id",
    [actor.sub],
  );
  const { rows: documents } = await db.query<BookingOptions["documents"][number]>(
    "SELECT id,title FROM documents WHERE owner_id=$1 ORDER BY id DESC",
    [actor.sub],
  );
  return { dependents, documents };
}

export async function workspace(actor: Actor): Promise<Workspace> {
  const db = await getDb();
  const result: Workspace = {
    ...(await directory(actor)),
    visits: [],
    dependents: [],
    reminders: [],
    documents: [],
    notifications: [],
    accounts: [],
    audits: [],
    feedback: [],
  };
  const select = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<T>(sql, args)).rows;
  result.notifications = await select(
    "SELECT id,body,seen,created_at FROM notifications WHERE user_id=$1 ORDER BY id DESC LIMIT 50",
    [actor.sub],
  );
  if (actor.role === "admin") {
    result.accounts = await select("SELECT id,name,email,role,active FROM users ORDER BY id DESC");
    result.audits = await select(
      "SELECT e.id,u.name,e.action,e.target,e.created_at FROM audit_events e JOIN users u ON u.id=e.actor_id ORDER BY e.id DESC LIMIT 100",
    );
    result.feedback = await select("SELECT * FROM reviews ORDER BY appointment_id DESC");
    return result;
  }
  if (actor.role === "patient") {
    result.dependents = await select(
      "SELECT id,name,relationship,birth_date::text FROM dependents WHERE owner_id=$1 ORDER BY name",
      [actor.sub],
    );
    result.reminders = await select(
      "SELECT id,label,at_time::text,taken_on::text FROM reminders WHERE patient_id=$1 ORDER BY at_time",
      [actor.sub],
    );
    result.documents = await select(
      "SELECT id,title,created_at FROM documents WHERE owner_id=$1 ORDER BY id DESC",
      [actor.sub],
    );
  }
  const owner =
    actor.role === "patient" ? "a.patient_id=$1" : "s.doctor_id=$1 AND d.state='approved'";
  const records = await select<Visit & { room_id: string }>(
    `SELECT a.room_id,a.draft_consent,a.id,a.status,a.slot_id,a.fee,s.doctor_id,s.mode,s.starts_at,d.clinic,
  COALESCE(f.name,p.name) AS patient,doc.name AS doctor,
  CASE WHEN a.status<>'cancelled' THEN a.reason ELSE '' END AS reason,
  CASE WHEN a.status<>'cancelled' THEN a.shared_profile END AS shared_profile,
  c.summary,c.follow_up::text,pay.method,r.rating,
  COALESCE((SELECT json_agg(rx ORDER BY rx.id) FROM prescriptions rx WHERE rx.appointment_id=a.id),'[]') AS prescriptions,
  COALESCE((SELECT json_agg(json_build_object('id',m.id,'body',m.body,'sent_at',m.sent_at,'name',u.name) ORDER BY m.id)
    FROM messages m JOIN users u ON u.id=m.author_id WHERE m.appointment_id=a.id AND a.status<>'cancelled'),'[]') AS messages,
  COALESCE((SELECT json_agg(json_build_object('id',x.id,'title',x.title,'created_at',x.created_at))
    FROM attachments t JOIN documents x ON x.id=t.document_id WHERE t.appointment_id=a.id AND a.status='booked'),'[]') AS documents
 FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.user_id=s.doctor_id
 JOIN users p ON p.id=a.patient_id JOIN users doc ON doc.id=s.doctor_id
 LEFT JOIN dependents f ON f.id=a.dependent_id LEFT JOIN consultations c ON c.appointment_id=a.id
 LEFT JOIN payments pay ON pay.appointment_id=a.id LEFT JOIN reviews r ON r.appointment_id=a.id
 WHERE ${owner} ORDER BY (a.status='booked') DESC,s.starts_at`,
    [actor.sub],
  );

  result.visits = records.map(({ room_id, ...v }) => {
    const base = process.env.VIDEO_ROOM_BASE;
    if (base?.startsWith("https://") && v.status === "booked" && v.mode === "online") {
      v.video = new URL(room_id, base.replace(/\/?$/, "/")).href;
    }
    v.checkout =
      actor.role === "patient" &&
      checkoutConfigured() &&
      v.status === "completed" &&
      !v.method &&
      v.fee > 0;
    return v;
  });
  return result;
}
