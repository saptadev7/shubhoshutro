"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Info,
  Loader2,
  Lock,
  MoreVertical,
  Phone,
  Send,
  ShieldAlert,
  TriangleAlert,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { toggleMuteAction, unmatchAction } from "@/app/actions/chat";
import { blockProfileAction } from "@/app/actions/interests";
import { ReportDialog } from "@/components/app/report-dialog";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Avatar } from "@/components/app/profile-bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogPopup } from "@/components/ui/dialog";
import { MESSAGE_MAX } from "@/lib/domain/constants";
import { formatDate, formatTime } from "@/lib/format";
import type { ChatMessageDto } from "@/lib/data/chat";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type PendingMessage = ChatMessageDto & { pending?: boolean };

const POLL_MS = 4000;

function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

type MessageRow = { message: PendingMessage; showDay: boolean; compact: boolean };

/** Groups messages into day blocks and flags compact follow-ups from the same sender. */
function annotateMessages(messages: PendingMessage[]): MessageRow[] {
  let previousDay = "";
  let previousSender = "";
  return messages.map((message) => {
    const day = dayKey(message.createdAt);
    const showDay = day !== previousDay;
    const compact = !showDay && previousSender === message.senderProfileId && message.kind === "text";
    previousDay = day;
    previousSender = message.senderProfileId;
    return { message, showDay, compact };
  });
}

export type ChatClientProps = {
  conversationId: string;
  viewerProfileId: string;
  otherProfileId: string;
  otherName: string;
  otherAge: number;
  otherLocality: string;
  otherPhotoId: string | null;
  initialMessages: ChatMessageDto[];
  initialSyncAt: string;
  active: boolean;
  muted: boolean;
  endedByMe: boolean;
  viewerAadhaarVerified?: boolean;
};

export function ChatClient({
  conversationId,
  viewerProfileId,
  otherProfileId,
  otherName,
  otherAge,
  otherLocality,
  otherPhotoId,
  initialMessages,
  initialSyncAt,
  active,
  muted: mutedProp,
  endedByMe,
  viewerAadhaarVerified = false,
}: ChatClientProps) {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();

  const [messages, setMessages] = useState<PendingMessage[]>(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [endedLocally, setEndedLocally] = useState(!active);
  const ended = !active || endedLocally;
  const [menuOpen, setMenuOpen] = useState(false);
  const [unmatchOpen, setUnmatchOpen] = useState(false);
  const [unmatching, setUnmatching] = useState(false);
  const [shareConfirmOpen, setShareConfirmOpen] = useState(false);
  const [, startTransition] = useTransition();

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const idsRef = useRef<Set<string>>(new Set(initialMessages.map((message) => message.id)));
  const cursorRef = useRef<string>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].createdAt : initialSyncAt,
  );
  const pollingRef = useRef(false);
  const messageCountRef = useRef(initialMessages.length);

  const messageIdsSignature = messages.map((message) => message.id).join("|");
  useEffect(() => {
    idsRef.current = new Set(messages.map((message) => message.id));
    const grew = messages.length > messageCountRef.current;
    messageCountRef.current = messages.length;
    if (grew) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageIdsSignature]);

  // Initial jump to the latest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, []);

  const mergeServerMessages = useCallback(
    (incoming: ChatMessageDto[], ownPending?: ChatMessageDto | null): boolean => {
      const fresh: ChatMessageDto[] = [];
      for (const message of incoming) {
        if (idsRef.current.has(message.id)) continue;
        idsRef.current.add(message.id);
        fresh.push(message);
      }
      const cursorMoved =
        incoming.length > 0 &&
        incoming[incoming.length - 1].createdAt.localeCompare(cursorRef.current) > 0;
      if (cursorMoved) cursorRef.current = incoming[incoming.length - 1].createdAt;
      if (fresh.length === 0 && !ownPending) return cursorMoved;

      setMessages((prev) => {
        let next = prev;
        if (ownPending) next = next.filter((message) => message.id !== ownPending.id);
        if (fresh.length > 0) {
          const existing = new Set(next.map((message) => message.id));
          const additions = fresh.filter((message) => !existing.has(message.id));
          next = [...next, ...additions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        }
        return next;
      });
      return true;
    },
    [],
  );

  const poll = useCallback(async () => {
    if (pollingRef.current || ended) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    pollingRef.current = true;
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages?after=${encodeURIComponent(cursorRef.current)}`,
        { cache: "no-store" },
      );
      if (response.status === 409) {
        setEndedLocally(true);
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as { messages: ChatMessageDto[]; serverTime: string };
      const incoming = data.messages ?? [];
      const cursor = cursorRef.current;
      const freshIncoming = incoming.filter(
        (message) => !idsRef.current.has(message.id) && message.senderProfileId !== viewerProfileId,
      );
      mergeServerMessages(incoming);
      // If there were no new messages yet, advance the cursor to the server clock.
      if (incoming.length === 0 && data.serverTime && data.serverTime.localeCompare(cursor) > 0) {
        cursorRef.current = data.serverTime;
      }
      if (freshIncoming.length > 0) {
        startTransition(() => router.refresh());
      }
    } catch {
      // Network hiccup — the next tick retries.
    } finally {
      pollingRef.current = false;
    }
  }, [conversationId, ended, mergeServerMessages, router, viewerProfileId]);

  useEffect(() => {
    if (ended) return;
    const timer = window.setInterval(() => {
      void poll();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    // Defer the first poll to a task so its state updates stay outside the effect body.
    const kickoff = window.setTimeout(() => {
      void poll();
    }, 0);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(kickoff);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ended, poll]);

  const hasSharedContact = useMemo(
    () =>
      messages.some(
        (message) =>
          message.senderProfileId === viewerProfileId && message.kind === "contact" && !message.pending,
      ),
    [messages, viewerProfileId],
  );

  const send = async () => {
    if (ended || sending) return;
    const body = text.replace(/\r\n/g, "\n").trim();
    if (!body) {
      toast.error(t.chat.emptyMessage);
      return;
    }
    if (body.length > MESSAGE_MAX) {
      toast.error(t.chat.tooLong);
      return;
    }
    const tempId = `pending-${Date.now()}`;
    const optimistic: PendingMessage = {
      id: tempId,
      senderProfileId: viewerProfileId,
      body,
      kind: "text",
      flagReason: null,
      readAt: null,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    idsRef.current.add(tempId);
    setMessages((prev) => [...prev, optimistic]);
    setText("");
    setSending(true);
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (response.status === 409) {
        setEndedLocally(true);
        toast.error(t.chat.conversationEnded);
        return;
      }
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        if (payload.error === "too_long") toast.error(t.chat.tooLong);
        else if (payload.error === "empty") toast.error(t.chat.emptyMessage);
        else toast.error(t.chat.messageNotSent);
        setMessages((prev) => prev.filter((message) => message.id !== tempId));
        setText((current) => current || body);
        return;
      }
      const payload = (await response.json()) as { message: ChatMessageDto };
      if (payload.message && payload.message.createdAt.localeCompare(cursorRef.current) > 0) {
        cursorRef.current = payload.message.createdAt;
      }
      mergeServerMessages(payload.message ? [payload.message] : [], optimistic);
      startTransition(() => router.refresh());
    } catch {
      toast.error(t.chat.messageNotSent);
      setMessages((prev) => prev.filter((message) => message.id !== tempId));
      setText((current) => current || body);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const shareContact = async () => {
    if (ended || sharing || hasSharedContact) return;
    setShareConfirmOpen(false);
    setSharing(true);
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "contact" }),
      });
      if (response.status === 409) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        if (payload.error === "contact_already_shared") {
          toast.info(isBn ? "আপনি ইতিমধ্যেই নম্বর শেয়ার করেছেন।" : "You have already shared your number.");
          startTransition(() => router.refresh());
          return;
        }
        setEndedLocally(true);
        toast.error(t.chat.conversationEnded);
        return;
      }
      if (!response.ok) {
        toast.error(t.chat.shareContactError);
        return;
      }
      const payload = (await response.json()) as { message: ChatMessageDto };
      if (payload.message && payload.message.createdAt.localeCompare(cursorRef.current) > 0) {
        cursorRef.current = payload.message.createdAt;
      }
      mergeServerMessages(payload.message ? [payload.message] : []);
      startTransition(() => router.refresh());
    } catch {
      toast.error(t.chat.shareContactError);
    } finally {
      setSharing(false);
    }
  };

  const confirmUnmatch = async () => {
    if (unmatching) return;
    setUnmatching(true);
    try {
      const formData = new FormData();
      formData.set("conversationId", conversationId);
      const result = await unmatchAction(null, formData);
      if (!result?.ok) {
        toast.error(t.common.error);
        return;
      }
      setUnmatchOpen(false);
      setMenuOpen(false);
      setEndedLocally(true);
      toast.success(isBn ? "সংযোগ বন্ধ করা হয়েছে।" : "Connection closed.");
      startTransition(() => router.refresh());
    } catch {
      toast.error(t.common.error);
    } finally {
      setUnmatching(false);
    }
  };

  const actionMessages = {
    muted: t.chat.muted,
    unmuted: t.chat.unmuted,
    conversation_ended: t.chat.conversationEnded,
    not_found: t.chat.endedNotice,
  };

  // Anchor "today" to the server sync time so render stays deterministic.
  const todayKey = dayKey(initialSyncAt);
  const yesterdayKey = dayKey(new Date(new Date(initialSyncAt).getTime() - 24 * 60 * 60 * 1000).toISOString());
  const labelForDay = (iso: string) => {
    const key = dayKey(iso);
    if (key === todayKey) return isBn ? "আজ" : "Today";
    if (key === yesterdayKey) return isBn ? "গতকাল" : "Yesterday";
    return formatDate(iso, locale, { day: "numeric", month: "long", year: "numeric" });
  };

  const visibleMessages = messages;
  const lastOwnMessageId = [...visibleMessages].reverse().find((m) => m.senderProfileId === viewerProfileId && !m.pending)?.id;
  const rows = annotateMessages(visibleMessages);

  return (
    <div className="flex h-[calc(100dvh-12.5rem)] min-h-[26rem] flex-col overflow-hidden rounded-3xl border border-line bg-shankha shadow-[var(--shadow-card)] lg:h-[calc(100dvh-6.5rem)] lg:max-h-[54rem]">
      {/* Header */}
      <div className="relative flex shrink-0 items-center gap-3 border-b border-line bg-shankha px-3.5 py-3 sm:px-5">
        <Avatar
          name={otherName}
          seed={otherProfileId}
          photoId={otherPhotoId}
          className="size-11 shrink-0 text-sm"
        />
        <div className="min-w-0 flex-1">
          <Link
            href={`/profiles/${otherProfileId}`}
            className="block truncate text-sm font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-4"
          >
            {otherName}
            <span className="ml-1.5 font-normal text-muted">{otherAge}</span>
          </Link>
          <p className="mt-0.5 truncate text-[11px] text-muted">{otherLocality}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!ended ? (
            <ActionForm action={toggleMuteAction} messages={actionMessages} errorToast={false}>
              <input type="hidden" name="conversationId" value={conversationId} />
              <ActionSubmit
                variant="ghost"
                size="iconSm"
                aria-label={mutedProp ? t.chat.unmuted : t.chat.mute}
                title={mutedProp ? t.chat.unmuted : t.chat.mute}
              >
                {mutedProp ? <BellOff aria-hidden /> : <Bell aria-hidden />}
              </ActionSubmit>
            </ActionForm>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="iconSm"
            aria-label={t.common.more}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreVertical aria-hidden />
          </Button>
        </div>

        {menuOpen ? (
          <>
            <button
              type="button"
              aria-label={t.common.close}
              className="fixed inset-0 z-10 cursor-default"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute right-3 top-[calc(100%+0.25rem)] z-20 w-56 overflow-hidden rounded-2xl border border-line bg-shankha p-1.5 shadow-[var(--shadow-lift)]">
              <Link
                href={`/profiles/${otherProfileId}`}
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-paper"
              >
                <Info className="size-4 text-muted" aria-hidden />
                {t.chat.viewProfile}
              </Link>
              <div onClick={() => setMenuOpen(false)}>
                <ReportDialog
                  targetProfileId={otherProfileId}
                  targetName={otherName}
                  triggerLabel={t.chat.reportUser}
                  triggerVariant="ghost"
                  triggerSize="sm"
                  triggerClassName="w-full justify-start gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-paper"
                />
              </div>
              <ActionForm action={blockProfileAction}>
                <input type="hidden" name="targetProfileId" value={otherProfileId} />
                <ActionSubmit
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-paper"
                >
                  <ShieldAlert aria-hidden />
                  {t.chat.blockUser}
                </ActionSubmit>
              </ActionForm>
              {!ended ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setUnmatchOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-sindoor hover:bg-sindoor-soft"
                >
                  <UserX className="size-4" aria-hidden />
                  {t.chat.unmatch}
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain bg-paper/45 px-3.5 py-4 sm:px-5">
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-mustard/60 bg-mustard-soft/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-sindoor" aria-hidden />
          <p>{t.chat.safetyBanner}</p>
        </div>

        {visibleMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-full border border-line bg-shankha">
              <Send className="size-5 text-ink" aria-hidden />
            </span>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">{t.chat.firstMessage}</p>
          </div>
        ) : null}

        <div role="log" aria-live="polite" aria-label={t.chat.title} className="space-y-1">
          {rows.map(({ message, showDay, compact }) => {
            const mine = message.senderProfileId === viewerProfileId;

            if (message.kind === "system") {
              return (
                <div key={message.id} className="py-2 text-center">
                  {showDay ? <DaySeparator label={labelForDay(message.createdAt)} /> : null}
                  <p className="inline-block rounded-full border border-line bg-shankha px-3 py-1 text-[11px] text-muted">
                    {message.body}
                  </p>
                </div>
              );
            }

            return (
              <div key={message.id}>
                {showDay ? <DaySeparator label={labelForDay(message.createdAt)} /> : null}
                <div className={cn("flex flex-col", mine ? "items-end" : "items-start", compact ? "mt-0.5" : "mt-2.5")}>
                  <div
                    className={cn(
                      "max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[72%]",
                      mine
                        ? "rounded-2xl rounded-br-md border border-ink bg-ink text-shankha"
                        : "rounded-2xl rounded-bl-md border border-line bg-shankha text-ink",
                      message.pending && "opacity-70",
                      message.kind === "contact" && "min-w-[13rem]",
                    )}
                  >
                    {message.kind === "contact" ? (
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-full",
                            mine ? "bg-mustard text-ink" : "bg-mustard-soft text-ink",
                          )}
                        >
                          <Phone className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className={cn("block text-[10px] font-bold uppercase tracking-wider", mine ? "text-shankha/60" : "text-muted")}>
                            {mine ? t.chat.shareContact : t.chat.contactCardTitle}
                          </span>
                          <span className="mt-0.5 block text-base font-bold tabular-nums tracking-wide">
                            {!viewerAadhaarVerified || message.body === "LOCKED_AADHAAR_REQUIRED" ? (
                              <Link href="/profile/verification" className="inline-flex items-center gap-1.5 text-sm underline decoration-mustard decoration-2 underline-offset-4">
                                <Lock className="size-3.5" aria-hidden />
                                {isBn ? "নম্বর দেখতে আধার যাচাই করুন" : "Verify Aadhaar to view number"}
                              </Link>
                            ) : (
                              message.body
                            )}
                          </span>
                          <span className={cn("mt-0.5 block text-[10px]", mine ? "text-shankha/55" : "text-muted")}>
                            {mine
                              ? isBn
                                ? "শুধু এই চ্যাটে দেখা যাচ্ছে"
                                : "Visible in this chat only"
                              : t.chat.contactCardBody}
                          </span>
                        </span>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    )}
                  </div>

                  {message.flagReason ? (
                    <p
                      className={cn(
                        "mt-1 flex max-w-[85%] items-start gap-1.5 rounded-lg bg-mustard-soft px-2.5 py-1.5 text-[10px] leading-snug text-ink sm:max-w-[72%]",
                        mine ? "text-right" : "",
                      )}
                    >
                      <TriangleAlert className="mt-px size-3 shrink-0 text-sindoor" aria-hidden />
                      {t.chat.messageFlagged}
                    </p>
                  ) : null}

                  <div
                    className={cn(
                      "mt-1 flex items-center gap-1.5 px-1 text-[10px] text-muted",
                      mine ? "flex-row-reverse" : "",
                    )}
                  >
                    <span>{formatTime(message.createdAt, locale)}</span>
                    {message.pending ? (
                      <Loader2 className="size-3 animate-spin" aria-hidden />
                    ) : mine && message.id === lastOwnMessageId ? (
                      <span className="inline-flex items-center gap-0.5">
                        <CheckCheck className={cn("size-3", message.readAt ? "text-moss" : "text-muted")} aria-hidden />
                        {message.readAt ? t.chat.readOn : t.chat.deliveredOn}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {ended ? (
        <div className="shrink-0 border-t border-line bg-shankha px-4 py-4 sm:px-5">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-4 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="flex items-center gap-2.5">
              <Lock className="size-4 shrink-0 text-muted" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-ink">{t.chat.conversationEnded}</p>
                {endedByMe ? null : <p className="text-xs text-muted">{t.chat.endedNotice}</p>}
              </div>
            </div>
            <Link href="/discover" className={buttonVariants({ variant: "outline", size: "sm" })}>
              {t.chat.findMatches}
            </Link>
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-line bg-shankha px-3 py-3 sm:px-4">
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            {hasSharedContact ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/25 bg-moss-soft px-2.5 py-1 text-[11px] font-semibold text-moss">
                <Check className="size-3" aria-hidden />
                {t.chat.contactShareLabel}
              </span>
            ) : !viewerAadhaarVerified ? (
              <Link
                href="/profile/verification"
                className={buttonVariants({ variant: "outline", size: "xs" })}
              >
                <Lock aria-hidden />
                {isBn ? "নম্বর শেয়ার করতে আধার যাচাই" : "Verify Aadhaar to share number"}
              </Link>
            ) : (
              <Button type="button" variant="outline" size="xs" onClick={() => setShareConfirmOpen(true)} disabled={sharing}>
                {sharing ? <Loader2 className="animate-spin" aria-hidden /> : <Phone aria-hidden />}
                {sharing ? t.chat.sharingContact : t.chat.shareContact}
              </Button>
            )}
            <span className="truncate text-[10px] text-muted">
              {hasSharedContact ? t.chat.contactCardBody : t.chat.shareContactNote}
            </span>
          </div>

          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <label htmlFor="chat-message-input" className="sr-only">
              {t.chat.placeholder}
            </label>
            <textarea
              id="chat-message-input"
              ref={inputRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={MESSAGE_MAX}
              placeholder={t.chat.placeholder}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line-strong bg-shankha px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-mustard/60"
            />
            <Button type="submit" size="icon" className="size-11 shrink-0" disabled={sending || text.trim().length === 0} aria-label={t.chat.send}>
              {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            </Button>
          </form>
          <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-muted">
            <span>{isBn ? "Enter চাপলে পাঠাবে · Shift+Enter নতুন লাইন" : "Enter to send · Shift+Enter for a new line"}</span>
            <span className="tabular-nums">{t.chat.charCount.replace("{count}", String(text.length)).replace("{max}", String(MESSAGE_MAX))}</span>
          </div>
        </div>
      )}

      <DialogPopup
        open={unmatchOpen}
        onOpenChange={setUnmatchOpen}
        title={t.chat.unmatchConfirmTitle}
        description={t.chat.unmatchConfirmBody}
        closeLabel={t.common.close}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => setUnmatchOpen(false)} disabled={unmatching}>
            {t.common.cancel}
          </Button>
          <Button type="button" variant="danger" onClick={() => void confirmUnmatch()} disabled={unmatching}>
            {unmatching ? <Loader2 className="animate-spin" aria-hidden /> : <UserX aria-hidden />}
            {t.chat.unmatch}
          </Button>
        </div>
      </DialogPopup>

      <DialogPopup
        open={shareConfirmOpen}
        onOpenChange={setShareConfirmOpen}
        title={t.chat.shareContact}
        description={
          isBn
            ? "আপনার মোবাইল নম্বর কেবল এই চ্যাটে দেখা যাবে এবং অপর পক্ষ তা সংরক্ষণ করতে পারবেন।"
            : "Your mobile number will appear only in this chat, and the other member will be able to see and retain it."
        }
        closeLabel={t.common.close}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => setShareConfirmOpen(false)} disabled={sharing}>
            {t.common.cancel}
          </Button>
          <Button type="button" variant="primary" onClick={() => void shareContact()} disabled={sharing}>
            {sharing ? <Loader2 className="animate-spin" aria-hidden /> : <Phone aria-hidden />}
            {t.chat.shareContact}
          </Button>
        </div>
      </DialogPopup>
    </div>
  );
}

function DaySeparator({ label }: { label: string }) {
  return (
    <div className="my-3 flex items-center gap-3" aria-hidden>
      <span className="h-px flex-1 bg-line" />
      <span className="rounded-full border border-line bg-shankha px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
        {label}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
