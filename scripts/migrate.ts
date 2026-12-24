import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "../src/db/schema";

async function main() {
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const client = postgres(databaseUrl, { max: 1 });
    await migratePostgres(drizzlePostgres(client, { schema }), { migrationsFolder });
    await client.end();
    console.log("Migrations applied to PostgreSQL.");
    return;
  }

  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);
  await migrate(drizzle(client, { schema }), { migrationsFolder });
  await client.close();
  console.log(`Migrations applied to local PGlite at ${dataDir}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
