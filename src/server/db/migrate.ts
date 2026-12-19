import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { getDb } from "./client";

export async function migrate() {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.query(
      "CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz DEFAULT now())",
    );
    await tx.query("LOCK TABLE migrations IN EXCLUSIVE MODE");
    const files = (await readdir("migrations")).filter((f) => /^\d+_\w+\.sql$/.test(f)).sort();
    for (const file of files) {
      const source = await readFile("migrations/" + file, "utf8");
      const checksum = createHash("sha256").update(source).digest("hex");
      const { rows } = await tx.query("SELECT checksum FROM migrations WHERE name=$1", [file]);
      if (rows.length) {
        if (rows[0].checksum !== checksum) throw new Error("Applied migration changed: " + file);
        continue;
      }
      // Each statement ends on its own line. Keep function bodies in dedicated migrations.
      for (const statement of source.split(/;[ \t]*(?:\r?\n|$)/)) {
        if (statement.trim()) await tx.query(statement);
      }
      await tx.query("INSERT INTO migrations(name,checksum) VALUES ($1,$2)", [file, checksum]);
    }
  });
}
