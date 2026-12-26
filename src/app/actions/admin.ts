"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { and, count, eq, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminActions,
  connections,
  interests,
  locations,
  profilePhotos,
  profiles,
  reports,
  sessions,
  supportTickets,
  users,
  verifications,
} from "@/db/schema";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { notify } from "@/lib/data/notify";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import {
  KOLKATA_ZONES,
  REPORT_STATUSES,
  TICKET_STATUSES,
  USER_ROLES,
  isOneOf,
  type KolkataZone,
  type ReportStatus,
  type TicketStatus,
  type UserRole,
} from "@/lib/domain/constants";

async function requireStaff(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) return null;
  return user;
}

async function logAction(
  adminUserId: string,
  action: string,
  targetType: string,
  targetId: string,
  notes?: string | null,
) {
  const db = await getDb();
  await db.insert(adminActions).values({
    adminUserId,
    action,
    targetType,
    targetId,
    notes: notes?.slice(0, 1000) ?? null,
  });
}

function revalidateAdmin() {
  for (const path of [
    "/admin",
    "/admin/profiles",
    "/admin/photos",
    "/admin/reports",
    "/admin/locations",
    "/admin/support",
    "/admin/users",
    "/admin/audit",
  ]) {
    revalidatePath(path);
  }
}

async function suspendProfileInternal(
  adminUserId: string,
  profileId: string,
  reason: string,
  actionName: string,
) {
  const db = await getDb();
  const rows = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
  const profile = rows[0];
  if (!profile) return null;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(profiles)
      .set({
        status: "suspended",
        rejectionReason: reason.slice(0, 1000),
        approvedAt: null,
        updatedAt: now,
      })
      .where(eq(profiles.id, profileId));
    await tx
      .update(connections)
      .set({ status: "ended", endedAt: now })
      .where(
        and(
          eq(connections.status, "active"),
          or(eq(connections.profileAId, profileId), eq(connections.profileBId, profileId)),
        ),
      );
    await tx
      .update(interests)
      .set({ status: "withdrawn", respondedAt: now })
      .where(
        and(
          eq(interests.status, "pending"),
          or(eq(interests.senderProfileId, profileId), eq(interests.receiverProfileId, profileId)),
        ),
      );
  });
  await logAction(adminUserId, actionName, "profile", profileId, reason);
  await notify({
    userId: profile.userId,
    type: "system",
    titleBn: "প্রোফাইল স্থগিত করা হয়েছে",
    titleEn: "Profile suspended",
    bodyBn: "আপনার প্রোফাইল এই মুহূর্তে উপলব্ধ নয়। সহায়তা ও নিরাপত্তা পাতা থেকে যোগাযোগ করুন।",
    bodyEn: "Your profile is currently unavailable. Please contact support from Help & safety.",
    link: "/safety",
  });
  return profile;
}

export async function reviewProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const profileId = formData.get("profileId");
  const decision = formData.get("decision");
  const reason = String(formData.get("reason") ?? "").trim();
  if (typeof profileId !== "string" || typeof decision !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
  const profile = rows[0];
  if (!profile) return actionError("not_found");

  if (decision === "approve") {
    if (profile.status !== "pending" && profile.status !== "rejected") {
      return actionError("invalid_state");
    }
    await db
      .update(profiles)
      .set({ status: "approved", approvedAt: new Date(), rejectionReason: null, updatedAt: new Date() })
      .where(eq(profiles.id, profileId));
    await logAction(staff.id, "profile_approve", "profile", profileId);
    await notify({
      userId: profile.userId,
      type: "profile_approved",
      titleBn: "প্রোফাইল অনুমোদিত",
      titleEn: "Profile approved",
      bodyBn: "আপনার প্রোফাইল এখন সদস্যদের জন্য দৃশ্যমান। শুভকামনা!",
      bodyEn: "Your profile is now visible to members. Best wishes!",
      link: "/profile",
    });
    revalidateAdmin();
    revalidatePath("/home");
    revalidatePath("/profile");
    revalidatePath(`/profiles/${profileId}`);
    return actionSuccess("profile_approved");
  }

  if (decision === "reject") {
    if (reason.length < 3) return actionError("reason_required");
    if (profile.status === "suspended") return actionError("invalid_state");
    await db
      .update(profiles)
      .set({
        status: "rejected",
        rejectionReason: reason.slice(0, 1000),
        approvedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profileId));
    await logAction(staff.id, "profile_reject", "profile", profileId, reason);
    await notify({
      userId: profile.userId,
      type: "profile_rejected",
      titleBn: "প্রোফাইলে পরিবর্তন প্রয়োজন",
      titleEn: "Changes requested on your profile",
      bodyBn: `আমাদের টিমের নোট: ${reason}`,
      bodyEn: `Note from our team: ${reason}`,
      link: "/profile/edit",
    });
    revalidateAdmin();
    revalidatePath("/home");
    revalidatePath("/profile");
    revalidatePath(`/profiles/${profileId}`);
    return actionSuccess("profile_rejected");
  }

  if (decision === "suspend") {
    if (reason.length < 3) return actionError("reason_required");
    const result = await suspendProfileInternal(staff.id, profileId, reason, "profile_suspend");
    if (!result) return actionError("not_found");
    revalidateAdmin();
    revalidatePath("/home");
    revalidatePath(`/profiles/${profileId}`);
    return actionSuccess("profile_suspended");
  }

  if (decision === "restore") {
    if (profile.status !== "suspended") return actionError("invalid_state");
    await db
      .update(profiles)
      .set({ status: "approved", approvedAt: new Date(), rejectionReason: null, updatedAt: new Date() })
      .where(eq(profiles.id, profileId));
    await logAction(staff.id, "profile_restore", "profile", profileId);
    await notify({
      userId: profile.userId,
      type: "profile_approved",
      titleBn: "প্রোফাইল পুনর্বহাল হয়েছে",
      titleEn: "Profile restored",
      bodyBn: "আপনার প্রোফাইল আবার সদস্যদের জন্য দৃশ্যমান।",
      bodyEn: "Your profile is visible to members again.",
      link: "/profile",
    });
    revalidateAdmin();
    revalidatePath("/home");
    revalidatePath(`/profiles/${profileId}`);
    return actionSuccess("profile_restored");
  }

  return actionError("invalid");
}

export async function reviewPhotoAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const photoId = formData.get("photoId");
  const decision = formData.get("decision");
  if (typeof photoId !== "string" || (decision !== "approve" && decision !== "reject")) {
    return actionError("invalid");
  }

  const db = await getDb();
  const rows = await db
    .select({ photo: profilePhotos, profile: profiles })
    .from(profilePhotos)
    .innerJoin(profiles, eq(profiles.id, profilePhotos.profileId))
    .where(eq(profilePhotos.id, photoId))
    .limit(1);
  const row = rows[0];
  if (!row || row.photo.status !== "pending") return actionError("invalid_state");

  if (decision === "approve") {
    const approvedPrimary = await db
      .select({ id: profilePhotos.id })
      .from(profilePhotos)
      .where(
        and(
          eq(profilePhotos.profileId, row.profile.id),
          eq(profilePhotos.status, "approved"),
          eq(profilePhotos.isPrimary, true),
        ),
      )
      .limit(1);
    const makePrimary = row.photo.isPrimary || approvedPrimary.length === 0;
    await db.transaction(async (tx) => {
      if (makePrimary) {
        await tx
          .update(profilePhotos)
          .set({ isPrimary: false })
          .where(eq(profilePhotos.profileId, row.profile.id));
      }
      await tx
        .update(profilePhotos)
        .set({
          status: "approved",
          isPrimary: makePrimary,
          reviewedByUserId: staff.id,
          reviewedAt: new Date(),
          moderationNote: null,
        })
        .where(eq(profilePhotos.id, photoId));
    });
    await logAction(staff.id, "photo_approve", "profile_photo", photoId);
    await notify({
      userId: row.profile.userId,
      type: "system",
      titleBn: "ছবি অনুমোদিত",
      titleEn: "Photo approved",
      bodyBn: "আপনার আপলোড করা ছবিটি অনুমোদিত হয়েছে এবং এখন দৃশ্যমান।",
      bodyEn: "Your uploaded photo has been approved and is now visible.",
      link: "/profile",
    });
    revalidateAdmin();
    revalidatePath("/profile");
    revalidatePath(`/profiles/${row.profile.id}`);
  } else {
    const note = String(formData.get("note") ?? "").trim().slice(0, 500);
    await db.transaction(async (tx) => {
      await tx
        .update(profilePhotos)
        .set({
          status: "rejected",
          isPrimary: false,
          reviewedByUserId: staff.id,
          reviewedAt: new Date(),
          moderationNote: note || "Photo did not pass review.",
        })
        .where(eq(profilePhotos.id, photoId));
    });
    await logAction(staff.id, "photo_reject", "profile_photo", photoId, note);
    await notify({
      userId: row.profile.userId,
      type: "system",
      titleBn: "ছবি অনুমোদিত হয়নি",
      titleEn: "Photo not approved",
      bodyBn: "আপনার একটি ছবি পর্যালোচনায় পাস করেনি। স্পষ্ট, সাম্প্রতিক ও ব্যক্তিগত একটি ছবি দিয়ে আবার চেষ্টা করুন।",
      bodyEn: "One of your photos did not pass review. Try again with a clear, recent photo of yourself.",
      link: "/profile",
    });
    revalidateAdmin();
    revalidatePath("/profile");
  }

  revalidatePath("/home");
  revalidatePath("/discover");
  return actionSuccess(decision === "approve" ? "photo_approved" : "photo_rejected");
}

export async function updateReportAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const reportId = formData.get("reportId");
  const status = formData.get("status");
  const note = String(formData.get("resolutionNote") ?? "").trim().slice(0, 1000);
  const suspendReported = formData.get("suspendReported") === "on";
  if (typeof reportId !== "string" || !isOneOf(status, REPORT_STATUSES)) {
    return actionError("invalid");
  }
  if (status === "dismissed" && note.length === 0) {
    // A dismissal without a reason is allowed, but the note is recommended.
  }

  const db = await getDb();
  const rows = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  const report = rows[0];
  if (!report) return actionError("not_found");

  if (suspendReported && report.reportedProfileId) {
    await suspendProfileInternal(
      staff.id,
      report.reportedProfileId,
      note || "Account suspended after a safety report.",
      "report_suspend_profile",
    );
  } else {
    await db
      .update(reports)
      .set({
        status: status as ReportStatus,
        resolutionNote: note || null,
        resolvedByUserId: staff.id,
        resolvedAt: status === "resolved" || status === "dismissed" ? new Date() : null,
      })
      .where(eq(reports.id, reportId));
    await logAction(
      staff.id,
      `report_${status}`,
      "report",
      reportId,
      note || null,
    );
  }

  if (status === "resolved" || status === "dismissed") {
    await notify({
      userId: report.reporterUserId,
      type: "report_update",
      titleBn: "আপনার রিপোর্ট পর্যালোচিত হয়েছে",
      titleEn: "Your report has been reviewed",
      bodyBn: "নিরাপত্তা টিম আপনার রিপোর্ট দেখে পদক্ষেপ নিয়েছে। ধন্যবাদ।",
      bodyEn: "Our safety team has reviewed your report and taken action. Thank you.",
      link: "/safety",
    });
  }

  revalidateAdmin();
  revalidatePath("/home");
  revalidatePath("/discover");
  return actionSuccess("report_updated");
}

export async function addLocationAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const name = String(formData.get("name") ?? "").trim();
  const nameBn = String(formData.get("nameBn") ?? "").trim();
  const zone = String(formData.get("zone") ?? "");
  const district = String(formData.get("district") ?? "").trim();
  const municipality = String(formData.get("municipality") ?? "").trim() || null;
  const aliasesRaw = String(formData.get("aliases") ?? "");
  const aliases = aliasesRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const serviceEligible = formData.get("serviceEligible") !== "false";
  if (name.length < 2 || nameBn.length < 2) return actionError("location_missing");
  if (!isOneOf(zone, KOLKATA_ZONES)) return actionError("invalid");
  if (name.length > 80 || nameBn.length > 100) return actionError("invalid");

  const db = await getDb();
  const existing = await db
    .select({ id: locations.id })
    .from(locations)
    .where(and(eq(locations.name, name), eq(locations.zone, zone)))
    .limit(1);
  if (existing[0]) return actionError("location_exists");

  const [{ maxSort }] = await db
    .select({ maxSort: sql<number>`coalesce(max(${locations.sortOrder}), 0)` })
    .from(locations);

  const inserted = await db
    .insert(locations)
    .values({
      name,
      nameBn,
      aliases,
      zone: zone as KolkataZone,
      municipality,
      district: district || "Kolkata",
      serviceEligible,
      sortOrder: Number(maxSort) + 1,
    })
    .returning({ id: locations.id });

  await logAction(staff.id, "location_add", "location", inserted[0].id, `${name} (${zone})`);
  revalidateTag("locations", "max");
  revalidateAdmin();
  revalidatePath("/onboarding");
  revalidatePath("/profile/edit");
  revalidatePath("/profile/preferences");
  return actionSuccess("location_added");
}

export async function toggleLocationAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const locationId = formData.get("locationId");
  if (typeof locationId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db.select().from(locations).where(eq(locations.id, locationId)).limit(1);
  const location = rows[0];
  if (!location) return actionError("not_found");

  await db
    .update(locations)
    .set({ isActive: !location.isActive })
    .where(eq(locations.id, locationId));
  await logAction(
    staff.id,
    location.isActive ? "location_deactivate" : "location_activate",
    "location",
    locationId,
    location.name,
  );
  revalidateTag("locations", "max");
  revalidateAdmin();
  revalidatePath("/onboarding");
  revalidatePath("/profile/edit");
  revalidatePath("/profile/preferences");
  return actionSuccess("location_updated");
}

export async function editLocationAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const locationId = formData.get("locationId");
  const name = String(formData.get("name") ?? "").trim();
  const nameBn = String(formData.get("nameBn") ?? "").trim();
  const zone = String(formData.get("zone") ?? "");
  const district = String(formData.get("district") ?? "").trim();
  const municipality = String(formData.get("municipality") ?? "").trim() || null;
  const aliasesRaw = String(formData.get("aliases") ?? "");
  const aliases = aliasesRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const serviceEligible = formData.get("serviceEligible") === "true";
  const centerLatRaw = Number.parseFloat(String(formData.get("centerLat") ?? ""));
  const centerLngRaw = Number.parseFloat(String(formData.get("centerLng") ?? ""));
  const boundaryRaw = String(formData.get("boundaryGeoJson") ?? "").trim();
  const sortRaw = Number.parseInt(String(formData.get("sortOrder") ?? "100"), 10);

  if (typeof locationId !== "string") return actionError("invalid");
  if (name.length < 2 || nameBn.length < 2) return actionError("location_missing");
  if (!isOneOf(zone, KOLKATA_ZONES)) return actionError("invalid");
  if (name.length > 80 || nameBn.length > 100 || district.length > 60) return actionError("invalid");

  let boundaryGeoJson: import("@/lib/domain/constants").GeoJsonPolygon | null = null;
  if (boundaryRaw) {
    try {
      const parsed = JSON.parse(boundaryRaw) as { type?: string; coordinates?: unknown };
      if ((parsed.type === "Polygon" || parsed.type === "MultiPolygon") && Array.isArray(parsed.coordinates)) {
        boundaryGeoJson = parsed as import("@/lib/domain/constants").GeoJsonPolygon;
      } else {
        return actionError("invalid");
      }
    } catch {
      return actionError("invalid");
    }
  }

  const db = await getDb();
  const rows = await db.select().from(locations).where(eq(locations.id, locationId)).limit(1);
  const existing = rows[0];
  if (!existing) return actionError("not_found");

  const sortOrder = Number.isFinite(sortRaw) && sortRaw >= 0 && sortRaw <= 9999 ? sortRaw : existing.sortOrder;

  await db
    .update(locations)
    .set({
      name,
      nameBn,
      aliases,
      zone: zone as KolkataZone,
      municipality,
      district: district || "Kolkata",
      centerLat: Number.isFinite(centerLatRaw) ? centerLatRaw : existing.centerLat,
      centerLng: Number.isFinite(centerLngRaw) ? centerLngRaw : existing.centerLng,
      boundaryGeoJson: boundaryRaw ? boundaryGeoJson : existing.boundaryGeoJson,
      serviceEligible,
      sortOrder,
    })
    .where(eq(locations.id, locationId));

  await logAction(staff.id, "location_edit", "location", locationId, `${existing.name} -> ${name} (${zone})`);
  revalidateTag("locations", "max");
  revalidateAdmin();
  revalidatePath("/onboarding");
  revalidatePath("/profile/edit");
  revalidatePath("/profile/preferences");
  revalidatePath("/discover");
  return actionSuccess("location_updated");
}

export async function bulkImportLocationsAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const rawJson = String(formData.get("payload") ?? "").trim();
  if (!rawJson) return actionError("invalid");

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return actionError("invalid_json");
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 200) {
    return actionError("invalid");
  }

  const db = await getDb();
  const existing = await db.select().from(locations);
  const existingKeys = new Set(existing.map((l) => `${l.name.toLowerCase()}::${l.zone}`));
  let nextSort = existing.reduce((max, l) => Math.max(max, l.sortOrder), 0) + 1;

  let addedCount = 0;
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    const nameBn = typeof rec.nameBn === "string" ? rec.nameBn.trim() : "";
    const zone = typeof rec.zone === "string" ? rec.zone.trim() : "";
    const district = typeof rec.district === "string" ? rec.district.trim() : "Kolkata";
    if (name.length < 2 || nameBn.length < 2 || !isOneOf(zone, KOLKATA_ZONES)) continue;
    const key = `${name.toLowerCase()}::${zone}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);

    await db.insert(locations).values({
      name: name.slice(0, 80),
      nameBn: nameBn.slice(0, 100),
      zone: zone as KolkataZone,
      district: (district || "Kolkata").slice(0, 60),
      sortOrder: nextSort++,
    });
    addedCount += 1;
  }

  if (addedCount === 0) return actionError("nothing_added");
  await logAction(staff.id, "location_bulk_import", "location", "bulk", `Imported ${addedCount} localities`);
  revalidateTag("locations", "max");
  revalidateAdmin();
  revalidatePath("/onboarding");
  revalidatePath("/profile/edit");
  revalidatePath("/profile/preferences");
  revalidatePath("/discover");
  return actionSuccess("locations_imported");
}

export async function updateTicketAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const ticketId = formData.get("ticketId");
  const status = formData.get("status");
  const note = String(formData.get("resolutionNote") ?? "").trim().slice(0, 1500);
  if (typeof ticketId !== "string" || !isOneOf(status, TICKET_STATUSES)) {
    return actionError("invalid");
  }

  const db = await getDb();
  const rows = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
  const ticket = rows[0];
  if (!ticket) return actionError("not_found");

  await db
    .update(supportTickets)
    .set({
      status: status as TicketStatus,
      resolutionNote: note || null,
      handledByUserId: staff.id,
      updatedAt: new Date(),
    })
    .where(eq(supportTickets.id, ticketId));
  await logAction(staff.id, `ticket_${status}`, "support_ticket", ticketId, note || null);

  if (ticket.userId) {
    await notify({
      userId: ticket.userId,
      type: "support_update",
      titleBn: "সহায়তার অনুরোধ হালনাগাদ",
      titleEn: "Support request updated",
      bodyBn: note
        ? `আমাদের টিমের নোট: ${note}`
        : `আপনার অনুরোধের অবস্থা এখন: ${status}।`,
      bodyEn: note
        ? `Note from our team: ${note}`
        : `Your request status is now: ${status}.`,
      link: "/safety",
    });
  }

  revalidateAdmin();
  revalidatePath("/safety");
  return actionSuccess("ticket_updated");
}

export async function updateUserRoleAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await getSessionUser();
  if (!staff || staff.role !== "admin") return actionError("forbidden");
  const userId = formData.get("userId");
  const role = formData.get("role");
  if (typeof userId !== "string" || !isOneOf(role, USER_ROLES)) return actionError("invalid");
  if (userId === staff.id && role !== "admin") return actionError("cannot_change_self");

  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const target = rows[0];
  if (!target) return actionError("not_found");

  if (target.role === "admin" && role !== "admin") {
    const adminCount = await db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), ne(users.id, userId)));
    if ((adminCount[0]?.value ?? 0) === 0) return actionError("last_admin");
  }

  await db.update(users).set({ role: role as UserRole }).where(eq(users.id, userId));
  await logAction(staff.id, "user_role_change", "user", userId, `${target.role} -> ${role}`);
  await notify({
    userId,
    type: "system",
    titleBn: "অ্যাকাউন্টের ভূমিকা হালনাগাদ",
    titleEn: "Account role updated",
    bodyBn: "আপনার অ্যাকাউন্টের ভূমিকা পরিবর্তন করা হয়েছে।",
    bodyEn: "Your account role has been updated.",
    link: role === "member" ? "/home" : "/admin",
  });

  revalidateAdmin();
  return actionSuccess("role_updated");
}

export async function updateUserStatusAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const userId = formData.get("userId");
  const decision = formData.get("decision");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  if (
    typeof userId !== "string" ||
    (decision !== "suspend" && decision !== "ban" && decision !== "restore")
  ) {
    return actionError("invalid");
  }
  if (userId === staff.id) return actionError("cannot_change_self");

  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const target = rows[0];
  if (!target || target.status === "deleted") return actionError("not_found");

  // Only full admins can suspend/ban/restore staff accounts.
  if (target.role !== "member" && staff.role !== "admin") return actionError("forbidden");

  if (target.role === "admin" && decision !== "restore") {
    const adminCount = await db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), ne(users.id, userId)));
    if ((adminCount[0]?.value ?? 0) === 0) return actionError("last_admin");
  }

  const nextStatus = decision === "restore" ? "active" : decision === "ban" ? "banned" : "suspended";
  await db.transaction(async (tx) => {
    await tx.update(users).set({ status: nextStatus }).where(eq(users.id, userId));
    if (decision !== "restore") {
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    }
  });

  if (decision !== "restore") {
    const profRows = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
    if (profRows[0]) {
      await suspendProfileInternal(
        staff.id,
        profRows[0].id,
        reason || (decision === "ban" ? "Account banned by moderation." : "Account suspended by moderation."),
        `user_${decision}`,
      );
    } else {
      await logAction(staff.id, `user_${decision}`, "user", userId, reason || null);
    }
  } else {
    await logAction(staff.id, "user_restore", "user", userId, reason || null);
    await notify({
      userId,
      type: "system",
      titleBn: "অ্যাকাউন্ট পুনর্বহাল করা হয়েছে",
      titleEn: "Account restored",
      bodyBn: "আপনার অ্যাকাউন্ট আবার সক্রিয় করা হয়েছে।",
      bodyEn: "Your account has been restored and is active again.",
      link: "/home",
    });
  }

  revalidateAdmin();
  revalidatePath("/admin/verifications");
  return actionSuccess("status_updated");
}

export async function reviewVerificationAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const staff = await requireStaff();
  if (!staff) return actionError("forbidden");
  const verificationId = formData.get("verificationId");
  const decision = formData.get("decision");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);
  if (typeof verificationId !== "string" || (decision !== "approve" && decision !== "reject")) {
    return actionError("invalid");
  }

  const db = await getDb();
  const rows = await db
    .select({ verification: verifications, profile: profiles })
    .from(verifications)
    .innerJoin(profiles, eq(profiles.id, verifications.profileId))
    .where(eq(verifications.id, verificationId))
    .limit(1);
  const row = rows[0];
  if (!row) return actionError("not_found");

  const nextStatus = decision === "approve" ? "approved" : "rejected";
  await db
    .update(verifications)
    .set({
      status: nextStatus,
      notes: notes || row.verification.notes,
      reviewedByUserId: staff.id,
      reviewedAt: new Date(),
    })
    .where(eq(verifications.id, verificationId));

  await logAction(
    staff.id,
    `verification_${decision}`,
    "verification",
    verificationId,
    `${row.verification.type}: ${notes || nextStatus}`,
  );

  await notify({
    userId: row.profile.userId,
    type: "system",
    titleBn: decision === "approve" ? "যাচাই অনুমোদিত হয়েছে" : "যাচাই প্রত্যাখ্যাত হয়েছে",
    titleEn: decision === "approve" ? "Verification approved" : "Verification not approved",
    bodyBn:
      decision === "approve"
        ? `আপনার ${row.verification.type} যাচাই সম্পন্ন হয়েছে।`
        : notes || `আপনার ${row.verification.type} যাচাই অনুমোদিত হয়নি।`,
    bodyEn:
      decision === "approve"
        ? `Your ${row.verification.type} verification has been approved.`
        : notes || `Your ${row.verification.type} verification was not approved.`,
    link: "/profile",
  });

  revalidateAdmin();
  revalidatePath("/admin/verifications");
  revalidatePath(`/profiles/${row.profile.id}`);
  return actionSuccess("verification_updated");
}
