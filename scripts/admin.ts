import { getDb, closeDb } from "../src/server/db/client";
import { hashPassword, isValidEmail } from "../src/server/security/auth";

async function bootstrap() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !isValidEmail(email) || !password || password.length < 14 || password.length > 128)
    throw Error("Supply ADMIN_EMAIL and ADMIN_PASSWORD (14–128 characters).");
  const db = await getDb();
  const { rows } = await db.query(
    "INSERT INTO users(name,email,password,role,verified_at) VALUES('Administrator',$1,$2,'admin',now()) ON CONFLICT DO NOTHING RETURNING id",
    [email, hashPassword(password)],
  );
  if (!rows.length) throw Error("Choose a new, dedicated admin email.");
  console.info("Administrator created");
}
bootstrap().finally(closeDb);
