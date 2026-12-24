"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { safeRedirectPath } from "@/lib/utils";

export async function markAllNotificationsReadAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  void _prevState;
  void _formData;
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");
  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/notifications");
  return actionSuccess("all_read");
}

export async function openNotificationAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const id = formData.get("notificationId");
  if (typeof id !== "string") redirect("/notifications");

  const db = await getDb();
  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
    .limit(1);
  const notification = rows[0];
  if (!notification) redirect("/notifications");

  if (!notification.readAt) {
    await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, id));
  }
  revalidatePath("/notifications");
  redirect(safeRedirectPath(notification.link, "/notifications"));
}
