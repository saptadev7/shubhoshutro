import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/**
 * Private Cloudflare R2 object storage for profile photos.
 *
 * Environment:
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
 *   Optional: R2_ENDPOINT (defaults to https://<account>.r2.cloudflarestorage.com)
 *             R2_KEY_PREFIX (defaults to "profile-photos")
 *
 * When R2 is not configured (local development), photos continue to be stored
 * in Postgres (media_objects.data) so the app works without cloud credentials.
 */

export type R2Config = {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

export type StoredObject = {
  bytes: Uint8Array;
  contentType: string | null;
};

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

let cachedClient: { signature: string; client: S3Client; config: R2Config } | null = null;

function readConfig(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const rawEndpoint =
    process.env.R2_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const endpoint = rawEndpoint.replace(/\/+$/, "");
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { endpoint, bucket, accessKeyId, secretAccessKey };
}

export function isR2Configured(): boolean {
  return readConfig() !== null;
}

function getClient(): { client: S3Client; config: R2Config } {
  const config = readConfig();
  if (!config) {
    throw new Error(
      "Cloudflare R2 is not configured (set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME).",
    );
  }
  const signature = createHash("sha256")
    .update(
      `${config.endpoint}|${config.bucket}|${config.accessKeyId}|${config.secretAccessKey}`,
    )
    .digest("hex");
  if (!cachedClient || cachedClient.signature !== signature) {
    cachedClient = {
      signature,
      config,
      client: new S3Client({
        region: "auto",
        endpoint: config.endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      }),
    };
  }
  return cachedClient;
}

/** Builds a private, unguessable object key for a profile photo. */
export function buildObjectKey(ownerUserId: string, mimeType: string): string {
  const prefix = (process.env.R2_KEY_PREFIX?.trim() || "profile-photos")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  const safeOwner = ownerUserId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "unknown";
  const extension = MIME_EXTENSIONS[mimeType] ?? "bin";
  return `${prefix}/${safeOwner}/${randomUUID()}.${extension}`;
}

export async function putObject(
  key: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<boolean> {
  try {
    const { client, config } = getClient();
    await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
    );
    return true;
  } catch (error) {
    console.error("R2 putObject failed", { key, error: error instanceof Error ? error.message : error });
    return false;
  }
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    candidate.$metadata?.httpStatusCode === 404 ||
    candidate.name === "NoSuchKey" ||
    candidate.name === "NotFound" ||
    candidate.Code === "NoSuchKey"
  );
}

/** Returns the object bytes, or null when the key does not exist. Throws for other R2 errors. */
export async function getObjectBytes(key: string): Promise<StoredObject | null> {
  try {
    const { client, config } = getClient();
    const response = await client.send(
      new GetObjectCommand({ Bucket: config.bucket, Key: key }),
    );
    if (!response.Body) return null;
    const bytes = await response.Body.transformToByteArray();
    return { bytes, contentType: response.ContentType ?? null };
  } catch (error) {
    if (isNotFoundError(error)) return null;
    console.error("R2 getObject failed", { key, error: error instanceof Error ? error.message : error });
    throw error;
  }
}

/** Lists every object under a prefix (paginates through all results). */
export async function listObjectKeys(
  prefix: string,
): Promise<Array<{ key: string; lastModified: Date | null }>> {
  const { client, config } = getClient();
  const results: Array<{ key: string; lastModified: Date | null }> = [];
  let continuationToken: string | undefined;

  do {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );
    for (const item of response.Contents ?? []) {
      if (item.Key) {
        results.push({ key: item.Key, lastModified: item.LastModified ?? null });
      }
    }
    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
  } while (continuationToken);

  return results;
}

/** Best-effort delete; missing objects are treated as success. */
export async function deleteObject(key: string): Promise<boolean> {
  try {
    const { client, config } = getClient();
    await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
    return true;
  } catch (error) {
    if (isNotFoundError(error)) return true;
    console.error("R2 deleteObject failed", { key, error: error instanceof Error ? error.message : error });
    return false;
  }
}
