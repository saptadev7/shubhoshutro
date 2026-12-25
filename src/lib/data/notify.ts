import "server-only";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications, users } from "@/db/schema";
import type { NotificationType } from "@/lib/domain/constants";
import { isEmailConfigured, sendTransactionalEmail } from "@/lib/email";

export type NotifyInput = {
  userId: string;
  type: NotificationType;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
  link?: string | null;
};

export async function notify(input: NotifyInput): Promise<void> {
  await notifyMany([input]);
}

export async function notifyMany(inputs: NotifyInput[]): Promise<void> {
  if (inputs.length === 0) return;
  const db = await getDb();
  const userIds = Array.from(new Set(inputs.map((i) => i.userId)));
  const userRows = await db
    .select({
      id: users.id,
      email: users.email,
      locale: users.locale,
      notificationPrefs: users.notificationPrefs,
    })
    .from(users)
    .where(inArray(users.id, userIds));
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const inAppRows: (typeof notifications.$inferInsert)[] = [];
  const emailEnabled = isEmailConfigured();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  for (const input of inputs) {
    const u = userMap.get(input.userId);
    const prefs = u?.notificationPrefs ?? {
      inApp: true,
      email: false,
      push: false,
      hideLockScreenDetails: true,
    };

    if (prefs.inApp) {
      inAppRows.push({
        userId: input.userId,
        type: input.type,
        titleBn: input.titleBn,
        titleEn: input.titleEn,
        bodyBn: input.bodyBn,
        bodyEn: input.bodyEn,
        link: input.link ?? null,
      });
    }

    if (emailEnabled && prefs.email && u?.email) {
      const isBn = u.locale === "bn";
      const subject = isBn ? input.titleBn : input.titleEn;
      const body = prefs.hideLockScreenDetails
        ? isBn
          ? `শুভসূত্র-তে আপনার একটি নতুন আপডেট এসেছে। বিস্তারিত দেখতে লগ ইন করুন: ${appUrl}${input.link ?? "/notifications"}`
          : `You have a new update on Shubhoshutro. Sign in to view details: ${appUrl}${input.link ?? "/notifications"}`
        : `${isBn ? input.bodyBn : input.bodyEn}\n\n${appUrl}${input.link ?? "/notifications"}`;

      void sendTransactionalEmail({ to: u.email, subject, text: body });
    }
  }

  if (inAppRows.length > 0) {
    await db.insert(notifications).values(inAppRows);
  }
}
