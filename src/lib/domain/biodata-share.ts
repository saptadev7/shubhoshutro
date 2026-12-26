export const BIODATA_SHARE_TTL_DAYS = 7;

export function defaultBiodataExpiry(from = new Date()): Date {
  return new Date(from.getTime() + BIODATA_SHARE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function isBiodataTokenActive(
  record: { expiresAt: Date; revokedAt: Date | null },
  now = new Date(),
): boolean {
  if (record.revokedAt !== null) return false;
  return record.expiresAt.getTime() > now.getTime();
}
