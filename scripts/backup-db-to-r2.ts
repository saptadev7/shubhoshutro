/**
 * Independent PostgreSQL backup: dumps the Neon database with pg_dump
 * (custom format) and uploads the archive to Cloudflare R2, then prunes
 * backups older than BACKUP_RETENTION_DAYS.
 *
 * Environment:
 *   DATABASE_URL (use the direct/non-pooled Neon connection string)
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
 *   Optional: BACKUP_R2_PREFIX (default "backups/postgres")
 *             BACKUP_RETENTION_DAYS (default 14)
 *   Requires `pg_dump` 18+ (newer than the Neon server major version) on PATH.
 *
 * Usage: pnpm backup:db
 */
import { spawn } from "node:child_process";
import { deleteObject, isR2Configured, listObjectKeys, putObject } from "../src/lib/media-storage";

function dumpDatabase(databaseUrl: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "pg_dump",
      ["--format=custom", "--no-owner", "--no-acl", "--dbname", databaseUrl],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => reject(error));
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(chunks));
      else reject(new Error(`pg_dump exited with code ${code}: ${stderr.trim().slice(-500)}`));
    });
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!isR2Configured()) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET_NAME first.",
    );
  }

  const prefix = (process.env.BACKUP_R2_PREFIX?.trim() || "backups/postgres")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  const retentionDays = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS ?? "14") || 14);

  const dumpedAt = new Date();
  const stamp = dumpedAt.toISOString().replace(/[:.]/g, "-");
  const key = `${prefix}/shubhoshutro-${stamp}.dump`;

  console.log("Creating PostgreSQL dump with pg_dump...");
  const archive = await dumpDatabase(databaseUrl);
  if (archive.byteLength === 0) throw new Error("pg_dump produced an empty archive.");

  const uploaded = await putObject(key, new Uint8Array(archive), "application/octet-stream");
  if (!uploaded) throw new Error("Failed to upload the backup archive to R2.");
  console.log(`Uploaded backup (${archive.byteLength} bytes) -> ${key}`);

  const cutoff = dumpedAt.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  const existing = await listObjectKeys(`${prefix}/`);
  let removed = 0;
  for (const object of existing) {
    if (!object.lastModified) continue;
    if (object.lastModified.getTime() >= cutoff) continue;
    if (object.key === key) continue;
    if (await deleteObject(object.key)) {
      removed += 1;
      console.log(`Pruned old backup: ${object.key}`);
    }
  }
  console.log(`Done. Retention: ${retentionDays} day(s), pruned ${removed} old backup(s).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
