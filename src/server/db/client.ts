import "server-only";
import { Pool } from "pg";
import { mkdir } from "node:fs/promises";

export class DatabaseConfigError extends Error {}
export interface Sql {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Database extends Sql {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

async function connect(): Promise<Database> {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString) {
    const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 });
    return {
      query: pool.query.bind(pool),
      async transaction(work) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await work(client);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    throw new DatabaseConfigError("Configure DATABASE_URL before deployment.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const memory = process.env.NODE_ENV === "test";
  if (!memory) await mkdir(".data", { recursive: true, mode: 0o700 });
  const local = new PGlite(memory ? "memory://" : ".data/postgres");
  await local.waitReady;
  return {
    query: local.query.bind(local),
    transaction: (work) => local.transaction(work),
    close: () => local.close(),
  };
}

const state = globalThis as typeof globalThis & { careDatabase?: Promise<Database> };
export function getDb() {
  state.careDatabase ??= connect().catch((error) => {
    delete state.careDatabase;
    throw error;
  });
  return state.careDatabase;
}
export async function closeDb() {
  const db = await state.careDatabase;
  delete state.careDatabase;
  await db?.close();
}
