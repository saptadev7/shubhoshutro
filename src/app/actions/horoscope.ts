"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { getViewer } from "@/lib/data/access";
import { MANGLIK_STATUSES, isOneOf, type ManglikStatus } from "@/lib/domain/constants";

export async function saveHoroscopeAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");

  const gotra = String(formData.get("gotra") ?? "").trim().slice(0, 60);
  const rashi = String(formData.get("rashi") ?? "").trim().slice(0, 60);
  const nakshatra = String(formData.get("nakshatra") ?? "").trim().slice(0, 60);
  const manglikRaw = String(formData.get("manglikStatus") ?? "").trim();
  const manglikStatus: ManglikStatus | null = isOneOf(manglikRaw, MANGLIK_STATUSES)
    ? (manglikRaw as ManglikStatus)
    : null;
  const birthTime = String(formData.get("birthTime") ?? "").trim().slice(0, 40);
  const birthPlace = String(formData.get("birthPlace") ?? "").trim().slice(0, 100);
  const horoscopeVisible = formData.get("horoscopeVisible") === "on";

  const db = await getDb();
  await db
    .update(profiles)
    .set({
      gotra: gotra || null,
      rashi: rashi || null,
      nakshatra: nakshatra || null,
      manglikStatus,
      birthTime: birthTime || null,
      birthPlace: birthPlace || null,
      horoscopeVisible,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, viewer.profile.id));

  revalidatePath("/profile/horoscope");
  revalidatePath("/profile");
  revalidatePath(`/profiles/${viewer.profile.id}`);
  return actionSuccess("horoscope_saved");
}
