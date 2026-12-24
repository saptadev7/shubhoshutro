import "server-only";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import type { NotificationType } from "@/lib/domain/constants";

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
  const db = await getDb();
  await db.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    titleBn: input.titleBn,
    titleEn: input.titleEn,
    bodyBn: input.bodyBn,
    bodyEn: input.bodyEn,
    link: input.link ?? null,
  });
}

export async function notifyMany(inputs: NotifyInput[]): Promise<void> {
  if (inputs.length === 0) return;
  const db = await getDb();
  await db.insert(notifications).values(
    inputs.map((input) => ({
      userId: input.userId,
      type: input.type,
      titleBn: input.titleBn,
      titleEn: input.titleEn,
      bodyBn: input.bodyBn,
      bodyEn: input.bodyEn,
      link: input.link ?? null,
    })),
  );
}
