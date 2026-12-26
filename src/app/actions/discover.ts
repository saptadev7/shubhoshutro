"use server";

import { revalidatePath } from "next/cache";
import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { savedSearches } from "@/db/schema";
import { getViewer } from "@/lib/data/access";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

export async function saveSearchAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");

  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (name.length < 2) return actionError("name_required");

  const rawParams = String(formData.get("params") ?? "");
  let params: Record<string, string> = {};
  try {
    const parsed = JSON.parse(rawParams);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string" && key.length <= 20 && value.length <= 120) {
          params[key] = value;
        }
      }
    }
  } catch {
    params = {};
  }

  const db = await getDb();
  const existing = await db
    .select({ value: count() })
    .from(savedSearches)
    .where(eq(savedSearches.profileId, viewer.profile.id));
  if ((existing[0]?.value ?? 0) >= 12) return actionError("saved_limit");

  await db.insert(savedSearches).values({
    profileId: viewer.profile.id,
    name,
    params,
  });

  revalidatePath("/discover");
  return actionSuccess("search_saved");
}
