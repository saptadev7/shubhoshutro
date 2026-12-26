import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "@/db/schema";

export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

type GlobalDb = typeof globalThis & {
  __shubhoshutroDb?: Promise<AppDb>;
  __shubhoshutroDbClose?: () => Promise<void>;
};

const globalForDb = globalThis as GlobalDb;

async function createDb(): Promise<AppDb> {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const isLocal = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const client = postgres(databaseUrl, {
      max: isServerless ? 1 : 10,
      idle_timeout: isServerless ? 5 : 20,
      connect_timeout: 10,
      prepare: false,
      ssl: isLocal ? false : "require",
    });
    return drizzlePostgres(client, { schema }) as unknown as AppDb;
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PGLITE_IN_PROD !== "true") {
    throw new Error("DATABASE_URL must be set in production.");
  }

  const dataDir =
    process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  globalForDb.__shubhoshutroDbClose = async () => {
    await client.close();
  };
  return db as unknown as AppDb;
}

export function getDb(): Promise<AppDb> {
  if (!globalForDb.__shubhoshutroDb) {
    globalForDb.__shubhoshutroDb = createDb();
  }
  return globalForDb.__shubhoshutroDb;
}

/**
 * Releases the embedded PGlite data directory so another process (e.g. the
 * smoke-test server) can open it. Only needed by local tooling scripts.
 */
export async function closeDb(): Promise<void> {
  const pending = globalForDb.__shubhoshutroDb;
  if (!pending) return;
  try {
    await pending;
  } catch {
    // Failed to open — nothing to close.
  }
  const close = globalForDb.__shubhoshutroDbClose;
  globalForDb.__shubhoshutroDb = undefined;
  globalForDb.__shubhoshutroDbClose = undefined;
  if (close) await close();
}
