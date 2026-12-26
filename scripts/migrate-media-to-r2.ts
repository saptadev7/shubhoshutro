/**
 * Moves profile photos stored in Postgres (media_objects.data) to Cloudflare R2
 * and clears the database copy. Safe to re-run: rows already copied have
 * `data = NULL` and are skipped.
 *
 * Usage: pnpm media:to-r2
 */
import { asc, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { mediaObjects } from "../src/db/schema";
import { buildObjectKey, isR2Configured, putObject } from "../src/lib/media-storage";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!isR2Configured()) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET_NAME first.",
    );
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client);
  let migrated = 0;
  let failed = 0;

  try {
    const rows = await db
      .select({
        id: mediaObjects.id,
        ownerUserId: mediaObjects.ownerUserId,
        mimeType: mediaObjects.mimeType,
        data: mediaObjects.data,
      })
      .from(mediaObjects)
      .where(isNotNull(mediaObjects.data))
      .orderBy(asc(mediaObjects.createdAt));

    console.log(`Found ${rows.length} media object(s) stored in Postgres.`);

    for (const row of rows) {
      if (!row.data) continue;
      const bytes = row.data instanceof Uint8Array ? row.data : new Uint8Array(row.data);
      const key = buildObjectKey(row.ownerUserId, row.mimeType);
      const uploaded = await putObject(key, bytes, row.mimeType);
      if (!uploaded) {
        failed += 1;
        console.error(`Failed to upload media ${row.id}; leaving it in Postgres for retry.`);
        continue;
      }
      try {
        await db
          .update(mediaObjects)
          .set({ data: null, objectKey: key })
          .where(eq(mediaObjects.id, row.id));
        migrated += 1;
        console.log(`Migrated ${row.id} (${bytes.byteLength} bytes) -> ${key}`);
      } catch (error) {
        failed += 1;
        console.error(`Uploaded ${row.id} but failed to update the database:`, error);
      }
    }
  } finally {
    await client.end();
  }

  console.log(`Done. Migrated: ${migrated}, failed: ${failed}.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
