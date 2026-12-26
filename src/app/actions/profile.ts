"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  consentRecords,
  familyActivityLogs,
  mediaObjects,
  profilePhotos,
  profilePreferences,
  profiles,
  verifications,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getAllLocations, getCompletedViewer, getProfileAccess, type ProfileRow } from "@/lib/data/access";
import {
  actionError,
  actionSuccess,
  type ActionState,
} from "@/lib/action-state";
import { computeCompleteness } from "@/lib/domain/matching";
import { deleteObject } from "@/lib/media-storage";
import { matchLocalityByText } from "@/lib/domain/geo";
import {
  AVAILABILITY_STATUSES,
  isOneOf,
  PHOTO_VISIBILITIES,
  VERIFICATION_TYPES,
  type AvailabilityStatus,
  type PhotoVisibility,
  type ProfileVisibility,
  type VerificationType,
} from "@/lib/domain/constants";
import {
  isValidDateOfBirth,
  parsePreferencesFromForm,
  profilePayloadSchema,
  validateProfileForReview,
  type ProfilePayload,
} from "@/lib/validation";

const CONSENT_VERSION = "2026-12-v1";

function revalidateProfileSurfaces(profileId?: string) {
  for (const path of [
    "/home",
    "/discover",
    "/profile",
    "/profile/edit",
    "/profile/preferences",
    "/settings/privacy",
    "/admin/profiles",
    "/admin/photos",
    "/interests",
    "/shortlist",
  ]) {
    revalidatePath(path);
  }
  if (profileId) revalidatePath(`/profiles/${profileId}`);
}

export type SaveProfileOptions = {
  submit?: boolean;
  profileId?: string;
};

export async function saveProfileAction(
  input: ProfilePayload,
  options: SaveProfileOptions = {},
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");

  const parsed = profilePayloadSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".") ?? "form";
    return actionError("invalid", field);
  }
  const data = parsed.data;

  const db = await getDb();
  let existing: ProfileRow | null = null;
  let isOwner = true;

  if (options.profileId) {
    const access = await getProfileAccess(user.id, options.profileId);
    if (!access || !access.permissions.includes("edit_profile")) {
      return actionError("forbidden");
    }
    existing = access.profile;
    isOwner = access.isOwner;
  } else {
    const rows = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
    existing = rows[0] ?? null;
  }

  if (existing && existing.status === "suspended" && !isOwner) {
    return actionError("forbidden");
  }

  if (existing?.status === "suspended") {
    return actionError("suspended");
  }

  const wantsSubmit = Boolean(options.submit && isOwner);
  if (wantsSubmit) {
    if (!isValidDateOfBirth(data.dateOfBirth)) {
      return actionError("incomplete", "dateOfBirth");
    }
    const validation = validateProfileForReview(data);
    if (!validation.valid) {
      return actionError("incomplete", validation.fields.join(","));
    }
  }

  // Only accept locality IDs that exist in the admin-managed list.
  const allLocations = await getAllLocations();
  const validLocationIds = new Set(allLocations.map((location) => location.id));
  const settlementAreaIds = data.settlementAreaIds.filter((id) => validLocationIds.has(id));
  const explicitLocalityId =
    data.currentLocalityId && validLocationIds.has(data.currentLocalityId)
      ? data.currentLocalityId
      : null;
  const matchedByCity = !explicitLocalityId
    ? matchLocalityByText(data.currentCity, allLocations)?.id ?? null
    : null;
  const currentLocalityId = explicitLocalityId ?? matchedByCity;

  const GREATER_KOLKATA_CITIES = new Set([
    "kolkata",
    "calcutta",
    "howrah",
    "salt lake",
    "bidhannagar",
    "new town",
    "rajarhat",
    "dum dum",
    "barrackpore",
    "barasat",
    "serampore",
    "uttarpara",
    "chandannagar",
    "chinsurah",
    "kalyani",
    "sonarpur",
    "baruipur",
    "budge budge",
    "panihati",
    "kamarhati",
    "khardah",
    "titagarh",
    "bhatpara",
    "naihati",
    "halisahar",
    "kanchrapara",
    "garulia",
    "bansberia",
    "bhadreswar",
    "champdani",
    "konnagar",
    "rishra",
    "uluberia",
    "maheshtala",
    "pujali",
    "rajpur",
    "madhyamgram",
  ]);
  const normalizedCity = (data.currentCity ?? "").trim().toLowerCase();
  const normalizedCountry = (data.currentCountry || "India").trim().toLowerCase();
  const isIndia = normalizedCountry === "india" || normalizedCountry === "in";
  const inferredLivesInKolkata = Boolean(
    currentLocalityId || (isIndia && GREATER_KOLKATA_CITIES.has(normalizedCity)),
  );

  const preferences = {
    ...data.preferences,
    preferredAreaIds: data.preferences.preferredAreaIds.filter((id) => validLocationIds.has(id)),
  };

  const now = new Date();
  const settlementChanged =
    !existing ||
    existing.livesInKolkata !== inferredLivesInKolkata ||
    existing.willingToSettleInKolkata !== data.willingToSettleInKolkata ||
    existing.settlementTimeline !== data.settlementTimeline ||
    existing.currentLocalityId !== currentLocalityId ||
    existing.settlementAreaIds.join(",") !== settlementAreaIds.join(",");

  let status = existing?.status ?? "draft";
  let rejectionReason = existing?.rejectionReason ?? null;
  let approvedAt = existing?.approvedAt ?? null;
  // Onboarding is complete only after a successful final submission.
  const onboardingCompletedAt = existing?.onboardingCompletedAt ?? null;

  if (wantsSubmit) {
    status = "pending";
    rejectionReason = null;
    approvedAt = null;
  } else if (existing?.status === "rejected" && isOwner) {
    // Keep "rejected" visible with the moderator note until resubmission.
    status = "rejected";
  }

  const photoRows = existing
    ? await db
        .select({ id: profilePhotos.id })
        .from(profilePhotos)
        .where(and(eq(profilePhotos.profileId, existing.id), ne(profilePhotos.status, "removed")))
    : [];

  const safeDisplayName = data.displayName.trim() || existing?.displayName || "Member";
  const safeDateOfBirth = isValidDateOfBirth(data.dateOfBirth)
    ? data.dateOfBirth
    : existing?.dateOfBirth || "1900-01-01";
  const fullName = data.fullName.trim() || existing?.fullName || safeDisplayName;
  const completeness = computeCompleteness({
    displayName: safeDisplayName,
    dateOfBirth: safeDateOfBirth,
    gender: data.gender,
    heightCm: data.heightCm,
    maritalStatus: data.maritalStatus,
    about: data.about,
    livesInKolkata: inferredLivesInKolkata,
    currentLocalityId,
    willingToSettleInKolkata: data.willingToSettleInKolkata,
    settlementAreaIds,
    qualification: data.qualification,
    institution: data.institution,
    occupation: data.occupation,
    employer: data.employer,
    familyType: data.familyType,
    familyIntro: data.familyIntro,
    diet: data.diet,
    interests: data.interests,
    photoCount: photoRows.length,
  });

  const hasHoroscopeData = Boolean(
    data.gotra ||
      data.rashi ||
      data.nakshatra ||
      data.manglikStatus ||
      data.birthTime ||
      data.birthPlace,
  );

  const coreValues = {
    displayName: safeDisplayName,
    fullName,
    dateOfBirth: safeDateOfBirth,
    gender: data.gender,
    heightCm: data.heightCm,
    maritalStatus: data.maritalStatus,
    community: data.community,
    caste: data.caste,
    about: data.about,
    livesInKolkata: inferredLivesInKolkata,
    currentLocalityId,
    currentCity: data.currentCity ?? (inferredLivesInKolkata ? "Kolkata" : "Not specified"),
    currentState: data.currentState ?? (inferredLivesInKolkata ? "West Bengal" : null),
    currentCountry: data.currentCountry || "India",
    currentDistrict: data.currentDistrict,
    currentNeighbourhood: data.currentNeighbourhood,
    currentPostalCode: data.currentPostalCode,
    locationConfirmed: data.locationConfirmed,
    hometownCity: data.hometownCity,
    hometownState: data.hometownState,
    hometownCountry: data.hometownCountry || "India",
    addressLine: null,
    addressLandmark: null,
    addressPincode: null,
    locationLat: null,
    locationLng: null,
    willingToSettleInKolkata:
      data.settlementIntention === "no_elsewhere"
        ? false
        : data.settlementIntention === "yes_definitely" || data.settlementIntention === "open_to_settling"
          ? true
          : data.willingToSettleInKolkata,
    settlementIntention: data.settlementIntention,
    settlementTimeline: data.settlementTimeline,
    settlementAreaIds,
    workLocation: data.workLocation,
    openToRelocateWithinKolkata: data.openToRelocateWithinKolkata,
    qualification: data.qualification,
    institution: data.institution,
    occupation: data.occupation,
    employer: data.employer,
    employmentType: data.employmentType,
    incomeRange: data.incomeRange,
    familyType: data.familyType,
    familyIntro: data.familyIntro,
    fatherOccupation: data.fatherOccupation,
    motherOccupation: data.motherOccupation,
    siblings: data.siblings,
      familyMembersCount: (data as any).familyMembersCount ?? null,
    familyLocation: data.familyLocation,
    diet: data.diet,
    smoking: data.smoking,
    drinking: data.drinking,
    interests: data.interests,
    lifestyle: data.lifestyle,
    religiousPractices: data.religiousPractices,
    gotra: data.gotra,
    rashi: data.rashi,
    nakshatra: data.nakshatra,
    manglikStatus: data.manglikStatus,
    birthTime: data.birthTime,
    birthPlace: data.birthPlace,
    horoscopeVisible: hasHoroscopeData ? data.horoscopeVisible : false,
    completeness,
    status,
    onboardingCompletedAt: wantsSubmit ? (onboardingCompletedAt ?? now) : onboardingCompletedAt,
    rejectionReason,
    approvedAt,
    updatedAt: now,
    ...(settlementChanged || wantsSubmit ? { lastSettlementConfirmedAt: now } : {}),
  };

  let profileId: string;

  if (existing) {
    profileId = existing.id;
    await db.update(profiles).set(coreValues).where(eq(profiles.id, existing.id));
  } else {
    const inserted = await db
      .insert(profiles)
      .values({
        ...coreValues,
        userId: user.id,
        createdByUserId: user.id,
      })
      .returning({ id: profiles.id });
    profileId = inserted[0].id;
  }

  const prefValues = {
    minAge: preferences.minAge,
    maxAge: preferences.maxAge,
    minHeightCm: preferences.minHeightCm,
    maxHeightCm: preferences.maxHeightCm,
    maritalStatuses: preferences.maritalStatuses,
    educationLevels: preferences.educationLevels,
    occupations: preferences.occupations,
    preferredAreaIds: preferences.preferredAreaIds,
    strictPreferences: preferences.strictPreferences,
    settlementRequired: preferences.settlementRequired,
    dietPreferences: preferences.dietPreferences,
    castePreferences: preferences.castePreferences,
    familyExpectations: preferences.familyExpectations,
    otherExpectations: preferences.otherExpectations,
    updatedAt: now,
  };

  await db
    .insert(profilePreferences)
    .values({ profileId, ...prefValues })
    .onConflictDoUpdate({ target: profilePreferences.profileId, set: prefValues });

  if (wantsSubmit) {
    await db.insert(consentRecords).values([
      { userId: user.id, type: "terms", version: CONSENT_VERSION, metadata: { source: "profile_submission" } },
      { userId: user.id, type: "privacy", version: CONSENT_VERSION, metadata: { source: "profile_submission" } },
    ]);
  }

  if (!isOwner) {
    await db.insert(familyActivityLogs).values({
      profileId,
      actorUserId: user.id,
      action: "edited_profile",
      details: "Updated profile details or partner preferences",
    });
    revalidatePath("/family");
  }

  revalidateProfileSurfaces(profileId);
  revalidatePath("/onboarding");
  return { ok: true, code: status, message: "saved" };
}

export async function savePreferencesAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("no_profile");

  const preferences = parsePreferencesFromForm(formData);
  if (!preferences) {
    return actionError("invalid", "invalid_age_range");
  }

  const allLocations = await getAllLocations();
  const validLocationIds = new Set(allLocations.map((location) => location.id));
  const preferredAreaIds = preferences.preferredAreaIds.filter((id) => validLocationIds.has(id));

  const db = await getDb();
  await db
    .insert(profilePreferences)
    .values({
      profileId: viewer.profile.id,
      ...preferences,
      preferredAreaIds,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: profilePreferences.profileId,
      set: {
        ...preferences,
        preferredAreaIds,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/profile/preferences");
  revalidatePath("/home");
  revalidatePath("/discover");
  return actionSuccess("preferences_saved");
}

function revalidatePrivacy(profileId: string) {
  revalidatePath("/settings/privacy");
  revalidatePath("/profile");
  revalidatePath("/home");
  revalidatePath("/discover");
  revalidatePath(`/profiles/${profileId}`);
}

export async function updateVisibilityAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const visibility = formData.get("visibility");
  if (visibility !== "visible" && visibility !== "restricted") return actionError("invalid");

  const existingPaused = viewer.profile.visibility === "hidden";
  const db = await getDb();
  await db
    .update(profiles)
    .set({
      visibility: visibility as ProfileVisibility,
      // Returning from a paused profile also confirms the settlement plan.
      ...(existingPaused ? { lastSettlementConfirmedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, viewer.profile.id));
  revalidatePrivacy(viewer.profile.id);
  return actionSuccess("privacy_saved");
}

export async function updatePhotoVisibilityAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const value = formData.get("photoVisibility");
  if (!isOneOf(value, PHOTO_VISIBILITIES)) return actionError("invalid");

  const db = await getDb();
  await db
    .update(profiles)
    .set({ photoVisibility: value as PhotoVisibility, updatedAt: new Date() })
    .where(eq(profiles.id, viewer.profile.id));
  revalidatePrivacy(viewer.profile.id);
  return actionSuccess("privacy_saved");
}

export async function togglePauseAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const action = formData.get("action");
  const db = await getDb();

  if (action === "pause") {
    await db
      .update(profiles)
      .set({ visibility: "hidden", availability: "temporarily_unavailable", updatedAt: new Date() })
      .where(eq(profiles.id, viewer.profile.id));
  } else if (action === "resume") {
    await db
      .update(profiles)
      .set({
        visibility: "visible",
        availability: "actively_looking",
        lastSettlementConfirmedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, viewer.profile.id));
  } else {
    return actionError("invalid");
  }
  revalidatePrivacy(viewer.profile.id);
  return actionSuccess("privacy_saved");
}

export async function updateAvailabilityAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const value = formData.get("availability");
  if (!isOneOf(value, AVAILABILITY_STATUSES)) return actionError("invalid");

  const nextAvailability = value as AvailabilityStatus;
  const db = await getDb();
  await db
    .update(profiles)
    .set({
      availability: nextAvailability,
      visibility: nextAvailability === "actively_looking" ? "visible" : "hidden",
      ...(nextAvailability === "actively_looking" ? { lastSettlementConfirmedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, viewer.profile.id));

  revalidatePrivacy(viewer.profile.id);
  return actionSuccess("privacy_saved");
}

export async function confirmSettlementAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  void _prevState;
  void _formData;
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const db = await getDb();
  await db
    .update(profiles)
    .set({ lastSettlementConfirmedAt: new Date(), updatedAt: new Date() })
    .where(eq(profiles.id, viewer.profile.id));
  revalidatePath("/home");
  revalidatePath("/profile");
  return actionSuccess("settlement_confirmed");
}

export async function removePhotoAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const photoId = formData.get("photoId");
  if (typeof photoId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db
    .select()
    .from(profilePhotos)
    .where(and(eq(profilePhotos.id, photoId), eq(profilePhotos.profileId, viewer.profile.id)))
    .limit(1);
  const photo = rows[0];
  if (!photo) return actionError("not_found");

  const mediaRows = await db
    .select({ objectKey: mediaObjects.objectKey })
    .from(mediaObjects)
    .where(eq(mediaObjects.id, photo.mediaId))
    .limit(1);

  await db.delete(profilePhotos).where(eq(profilePhotos.id, photo.id));
  await db.delete(mediaObjects).where(eq(mediaObjects.id, photo.mediaId));

  const objectKey = mediaRows[0]?.objectKey;
  if (objectKey) await deleteObject(objectKey);

  if (photo.isPrimary) {
    const remaining = await db
      .select({ id: profilePhotos.id })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, viewer.profile.id), ne(profilePhotos.status, "removed")))
      .orderBy(profilePhotos.sortOrder, profilePhotos.createdAt)
      .limit(1);
    if (remaining[0]) {
      await db
        .update(profilePhotos)
        .set({ isPrimary: true })
        .where(eq(profilePhotos.id, remaining[0].id));
    }
  }

  revalidatePath("/profile");
  revalidatePath(`/profiles/${viewer.profile.id}`);
  revalidatePath("/home");
  return actionSuccess("photo_removed");
}

export async function makePrimaryPhotoAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const photoId = formData.get("photoId");
  if (typeof photoId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db
    .select({ id: profilePhotos.id })
    .from(profilePhotos)
    .where(
      and(
        eq(profilePhotos.id, photoId),
        eq(profilePhotos.profileId, viewer.profile.id),
        eq(profilePhotos.status, "approved"),
      ),
    )
    .limit(1);
  if (!rows[0]) return actionError("not_found");

  await db.transaction(async (tx) => {
    await tx
      .update(profilePhotos)
      .set({ isPrimary: false })
      .where(eq(profilePhotos.profileId, viewer.profile.id));
    await tx.update(profilePhotos).set({ isPrimary: true }).where(eq(profilePhotos.id, photoId));
  });

  revalidatePath("/profile");
  revalidatePath(`/profiles/${viewer.profile.id}`);
  revalidatePath("/home");
  return actionSuccess("primary_set");
}

export async function submitVerificationAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const type = formData.get("type");
  const method = String(formData.get("method") ?? "").trim().slice(0, 100);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 400);
  if (!isOneOf(type, VERIFICATION_TYPES) || type === "phone") return actionError("invalid");
  if (!method) return actionError("method_required");

  const db = await getDb();
  const existing = await db
    .select({ id: verifications.id, status: verifications.status })
    .from(verifications)
    .where(and(eq(verifications.profileId, viewer.profile.id), eq(verifications.type, type as VerificationType)))
    .limit(1);

  if (existing[0]?.status === "pending") return actionError("already_pending");
  if (existing[0]?.status === "approved") return actionError("already_approved");

  await db.insert(verifications).values({
    profileId: viewer.profile.id,
    type: type as VerificationType,
    status: "pending",
    method,
    notes: notes || null,
  });

  revalidatePath("/profile");
  revalidatePath("/admin/verifications");
  revalidatePath("/admin");
  return actionSuccess("verification_submitted");
}

