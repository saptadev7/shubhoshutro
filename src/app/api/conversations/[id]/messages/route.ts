import { NextResponse } from "next/server";
import { and, asc, count, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { conversations, messages } from "@/db/schema";
import { getCompletedViewer } from "@/lib/data/access";
import { getConversationAccess, type ChatMessageDto } from "@/lib/data/chat";
import { notify } from "@/lib/data/notify";
import { MESSAGE_MAX } from "@/lib/domain/constants";
import { isIdentityVerified } from "@/lib/domain/verification";
import { scanMessageSafety } from "@/lib/domain/safety";
import { isValidIndianMobile, normalizedPhone } from "@/lib/format";

type RouteContext = { params: Promise<{ id: string }> };

function toDto(row: typeof messages.$inferSelect): ChatMessageDto {
  return {
    id: row.id,
    senderProfileId: row.senderProfileId,
    body: row.body,
    kind: row.kind,
    flagReason: row.flagReason,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const viewer = await getCompletedViewer();
  if (!viewer) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const access = await getConversationAccess(id, viewer.profile.id);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!access.active) {
    return NextResponse.json({ error: "conversation_ended" }, { status: 409 });
  }

  const db = await getDb();
  const now = new Date();
  await db
    .update(messages)
    .set({ readAt: now })
    .where(
      and(
        eq(messages.conversationId, id),
        eq(messages.senderProfileId, access.otherProfile.id),
        isNull(messages.readAt),
      ),
    );

  const after = new URL(request.url).searchParams.get("after");
  const afterDate = after ? new Date(after) : null;
  const validAfter = afterDate && !Number.isNaN(afterDate.getTime()) ? afterDate : null;

  const rows = await db
    .select()
    .from(messages)
    .where(
      validAfter
        ? and(eq(messages.conversationId, id), gt(messages.createdAt, validAfter))
        : eq(messages.conversationId, id),
    )
    .orderBy(asc(messages.createdAt))
    .limit(validAfter ? 100 : 200);

  const canViewContacts = isIdentityVerified(viewer.user);
  const dtoRows = rows.map((row) => {
    const dto = toDto(row);
    if (dto.kind === "contact" && !canViewContacts) {
      return { ...dto, body: "LOCKED_AADHAAR_REQUIRED" };
    }
    return dto;
  });

  return NextResponse.json(
    { messages: dtoRows, connected: true, serverTime: now.toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const viewer = await getCompletedViewer();
  if (!viewer) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const access = await getConversationAccess(id, viewer.profile.id);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!access.active) {
    return NextResponse.json({ error: "conversation_ended" }, { status: 409 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const kind = (payload as { kind?: unknown })?.kind === "contact" ? "contact" : "text";
  const db = await getDb();
  const now = new Date();

  const recentWindow = new Date(now.getTime() - 60_000);
  const recentSent = await db
    .select({ value: count() })
    .from(messages)
    .where(and(eq(messages.senderProfileId, viewer.profile.id), gt(messages.createdAt, recentWindow)));
  if ((recentSent[0]?.value ?? 0) >= 30) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: string;
  let flagReason: string | null = null;

  if (kind === "contact") {
    if (!isIdentityVerified(viewer.user)) {
      return NextResponse.json({ error: "aadhaar_required" }, { status: 403 });
    }
    const existing = await db
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, id),
          eq(messages.senderProfileId, viewer.profile.id),
          eq(messages.kind, "contact"),
        ),
      )
      .limit(1);
    if (existing[0]) {
      return NextResponse.json({ error: "contact_already_shared" }, { status: 409 });
    }
    if (!viewer.user.phone || !isValidIndianMobile(viewer.user.phone)) {
      return NextResponse.json({ error: "phone_required" }, { status: 400 });
    }
    const phone = normalizedPhone(viewer.user.phone);
    body = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
  } else {
    const raw = (payload as { body?: unknown })?.body;
    if (typeof raw !== "string") return NextResponse.json({ error: "empty" }, { status: 400 });
    body = raw.replace(/\r\n/g, "\n").trim();
    if (body.length === 0) return NextResponse.json({ error: "empty" }, { status: 400 });
    if (body.length > MESSAGE_MAX) return NextResponse.json({ error: "too_long" }, { status: 400 });
    flagReason = scanMessageSafety(body);
  }

  const [created] = await db
    .insert(messages)
    .values({
      conversationId: id,
      senderProfileId: viewer.profile.id,
      body,
      kind,
      flagReason,
      createdAt: now,
    })
    .returning();

  await db
    .update(conversations)
    .set({
      lastMessageAt: now,
      ...(access.selfIsA ? { deletedForAAt: null } : { deletedForBAt: null }),
    })
    .where(eq(conversations.id, id));

  const otherMuted = access.selfIsA
    ? access.conversation.mutedByB
    : access.conversation.mutedByA;

  if (kind === "text" && !otherMuted) {
    const preview = body.length > 90 ? `${body.slice(0, 89)}…` : body;
    await notify({
      userId: access.otherUserId,
      type: "new_message",
      titleBn: "নতুন বার্তা",
      titleEn: "New message",
      bodyBn: `${viewer.profile.displayName} আপনাকে একটি বার্তা পাঠিয়েছেন: ${preview}`,
      bodyEn: `${viewer.profile.displayName} sent you a message: ${preview}`,
      link: `/messages/${id}`,
    });
  }

  return NextResponse.json({ message: toDto(created) }, { status: 201 });
}
