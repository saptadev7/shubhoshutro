/**
 * Production-safe database bootstrap:
 *   1. Upserts the Greater Kolkata locality directory (LOCATION_SEED) without
 *      overwriting existing rows or touching member data.
 *   2. Optionally creates or promotes the initial admin from ADMIN_PHONE / ADMIN_EMAIL.
 *
 * Never inserts synthetic profiles, photos, or demo chats.
 *
 * Usage:
 *   pnpm db:bootstrap
 */
import { and, eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import { locations, users } from "../src/db/schema";
import { LOCATION_SEED } from "../src/lib/domain/locations-data";
import { isValidIndianMobile, normalizedPhone } from "../src/lib/format";

async function main() {
  const db = await getDb();

  // 1. Seed / upsert Greater Kolkata localities idempotently.
  const existingLocations = await db.select().from(locations);
  const existingKeys = new Set(
    existingLocations.map((loc) => `${loc.name.toLowerCase()}::${loc.zone}`),
  );

  let insertedLocations = 0;
  for (const item of LOCATION_SEED) {
    const key = `${item.name.toLowerCase()}::${item.zone}`;
    if (existingKeys.has(key)) continue;
    await db.insert(locations).values({
      name: item.name,
      nameBn: item.nameBn,
      zone: item.zone,
      district: item.district,
      sortOrder: item.sortOrder,
      isActive: true,
    });
    insertedLocations += 1;
  }
  console.log(
    `Localities ready: ${existingLocations.length + insertedLocations} total (${insertedLocations} added).`,
  );

  // 2. Promote or create initial admin if ADMIN_PHONE or ADMIN_EMAIL is set.
  const rawPhone = process.env.ADMIN_PHONE?.trim() ?? "";
  const rawEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";

  if (rawPhone) {
    const phone = normalizedPhone(rawPhone);
    if (!isValidIndianMobile(phone)) {
      throw new Error(`Invalid ADMIN_PHONE: ${rawPhone}`);
    }
    const found = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    if (found[0]) {
      await db
        .update(users)
        .set({ role: "admin", status: "active" })
        .where(eq(users.id, found[0].id));
      console.log(`Promoted existing user (${phone}) to admin.`);
    } else {
      await db.insert(users).values({
        phone,
        phoneVerifiedAt: new Date(),
        email: rawEmail || null,
        role: "admin",
        status: "active",
        locale: "bn",
      });
      console.log(`Created initial admin user for phone ${phone}.`);
    }
  } else if (rawEmail) {
    const found = await db
      .select()
      .from(users)
      .where(and(eq(users.email, rawEmail)))
      .limit(1);
    if (found[0]) {
      await db
        .update(users)
        .set({ role: "admin", status: "active" })
        .where(eq(users.id, found[0].id));
      console.log(`Promoted existing user (${rawEmail}) to admin.`);
    } else {
      await db.insert(users).values({
        email: rawEmail,
        emailVerifiedAt: new Date(),
        role: "admin",
        status: "active",
        locale: "bn",
      });
      console.log(`Created initial admin user for email ${rawEmail}.`);
    }
  } else {
    console.log("No ADMIN_PHONE or ADMIN_EMAIL set — skipped admin creation.");
  }

  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
