import "server-only";
import { z } from "zod";
import type { Role } from "@/types";
import { ServiceError } from "../errors";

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
export type Command = z.infer<typeof command>;

// Every new action must declare its roles. Resource ownership is checked in the transaction.
const allowedRoles: Record<Command["action"], readonly Role[]> = {
  apply: ["doctor"],
  verify: ["admin"],
  active: ["admin"],
  publish: ["admin"],
  slot: ["doctor"],
  withdraw: ["doctor"],
  book: ["patient"],
  reschedule: ["patient"],
  cancel: ["patient", "doctor"],
  message: ["patient", "doctor"],
  finish: ["doctor"],
  receipt: ["doctor"],
  review: ["patient"],
  family: ["patient"],
  remind: ["patient"],
  taken: ["patient"],
  removeReminder: ["patient"],
  seen: ["patient", "doctor", "admin"],
};

export function parseCommand(role: Role, input: unknown): Command {
  const parsed = command.safeParse(input);
  if (!parsed.success) throw new ServiceError("Check the required fields and try again.", 400);
  if (!allowedRoles[parsed.data.action].includes(role)) {
    throw new ServiceError("Access denied.", 403);
  }
  return parsed.data;
}
