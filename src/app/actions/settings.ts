"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  connections,
  interests,
  mediaObjects,
  notifications,
  profilePhotos,
  profilePreferences,
  profiles,
  sessions,
  users,
} from "@/db/schema";
import { destroySession, getSessionUser } from "@/lib/auth";
import { getViewer } from "@/lib/data/access";
import { deleteObject } from "@/lib/media-storage";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

export async function updateNotificationPrefsAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");

  const prefs = {
    inApp: formData.get("inApp") === "on",
    email: formData.get("email") === "on",
    push: formData.get("push") === "on",
    hideLockScreenDetails: formData.get("hideLockScreenDetails") === "on",
  };

  const db = await getDb();
  await db.update(users).set({ notificationPrefs: prefs }).where(eq(users.id, user.id));
  revalidatePath("/settings");
  return actionSuccess("prefs_saved");
}

/**
 * Soft-deletes and anonymises the account: identifying profile fields, photos
 * and sessions are erased while safety reports keep a non-identifying target id.
 */
export async function deleteAccountAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");
  if (formData.get("confirm") !== "yes") return actionError("confirmation_required");

  const db = await getDb();
  const profileId = viewer.profile.id;
  const userId = viewer.user.id;
  const now = new Date();
  const objectKeys: string[] = [];

  await db.transaction(async (tx) => {
    await tx
      .update(connections)
      .set({ status: "ended", endedAt: now, endedByProfileId: profileId })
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

    const photos = await tx
      .select({ mediaId: profilePhotos.mediaId })
      .from(profilePhotos)
      .where(eq(profilePhotos.profileId, profileId));
    if (photos.length > 0) {
      const mediaRows = await tx
        .select({ objectKey: mediaObjects.objectKey })
        .from(mediaObjects)
        .where(inArray(mediaObjects.id, photos.map((photo) => photo.mediaId)));
      for (const media of mediaRows) {
        if (media.objectKey) objectKeys.push(media.objectKey);
      }
    }
    await tx.delete(profilePhotos).where(eq(profilePhotos.profileId, profileId));
    for (const photo of photos) {
      await tx.delete(mediaObjects).where(eq(mediaObjects.id, photo.mediaId));
    }

    await tx.delete(profilePreferences).where(eq(profilePreferences.profileId, profileId));

    await tx
      .update(profiles)
      .set({
        displayName: "Deleted member",
        fullName: "Deleted",
        dateOfBirth: "1990-01-01",
        heightCm: null,
        maritalStatus: "never_married",
        community: null,
        about: "",
        livesInKolkata: false,
        currentLocalityId: null,
        currentCity: "",
        willingToSettleInKolkata: false,
        settlementTimeline: "exploring",
        settlementAreaIds: [],
        workLocation: null,
        qualification: null,
        institution: null,
        occupation: null,
        employer: null,
        employmentType: null,
        incomeRange: null,
        familyType: null,
        familyIntro: "",
        fatherOccupation: null,
        motherOccupation: null,
        siblings: null,
        familyLocation: null,
        diet: null,
        smoking: null,
        drinking: "prefer_not_to_say",
        interests: [],
        lifestyle: "",
        religiousPractices: "",
        photoVisibility: "hidden",
        visibility: "hidden",
        status: "suspended",
        completeness: 0,
        approvedAt: null,
        rejectionReason: null,
        updatedAt: now,
      })
      .where(eq(profiles.id, profileId));

    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(notifications).where(eq(notifications.userId, userId));

    await tx
      .update(users)
      .set({
        phone: `deleted-${userId}`,
        phoneVerifiedAt: null,
        email: null,
        emailVerifiedAt: null,
        googleId: null,
        avatarUrl: null,
        status: "deleted",
        deletedAt: now,
      })
      .where(eq(users.id, userId));
  });

  if (objectKeys.length > 0) {
    await Promise.all(objectKeys.map((key) => deleteObject(key)));
  }

  await destroySession();
  revalidatePath("/", "layout");
  redirect("/?deleted=1");
}
