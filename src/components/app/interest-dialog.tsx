"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { sendInterestAction } from "@/app/actions/interests";
import { Button, type ButtonProps } from "@/components/ui/button";
import { DialogPopup } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { INTEREST_NOTE_MAX } from "@/lib/domain/constants";

export function InterestDialog({
  targetProfileId,
  targetName,
  buttonLabel,
  variant = "primary",
  size = "md",
  className,
  initialNote = "",
  triggerVariant,
  triggerClassName,
  children,
}: {
  targetProfileId: string;
  targetName: string;
  buttonLabel?: string;
  variant?: "primary" | "secondary" | "outline" | "dark" | "inverse";
  size?: ButtonProps["size"];
  className?: string;
  initialNote?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerClassName?: string;
  children?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(initialNote);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await sendInterestAction(targetProfileId, note);
      if (!result?.ok) {
        const code = result?.code ?? "";
        const map: Record<string, string> = {
          already_sent: isBn ? "আপনি ইতিমধ্যে আগ্রহ পাঠিয়েছেন।" : "You have already sent an interest.",
          already_connected: isBn ? "আপনারা ইতিমধ্যে যুক্ত হয়েছেন।" : "You are already connected.",
          declined_before: isBn ? "পূর্বে আগ্রহ প্রত্যাখ্যাত হয়েছে, তাই আবার পাঠানো যাবে না।" : "A previous interest was declined, so you cannot send another.",
          incoming_pending: isBn ? "এই সদস্য আপনাকে আগ্রহ পাঠিয়েছেন — উপরে গ্রহণ করুন।" : "This member has already sent you an interest — respond to it above.",
          daily_limit: isBn ? "আজকের আগ্রহ পাঠানোর সীমা শেষ হয়েছে। আগামীকাল আবার চেষ্টা করুন।" : "You have reached today's interest limit. Try again tomorrow.",
          profile_not_approved: isBn ? "প্রোফাইল অনুমোদনের পরেই আগ্রহ পাঠানো যাবে।" : "You can send interests once your profile is approved.",
          profile_hidden: isBn ? "প্রোফাইল লুকানো অবস্থায় আগ্রহ পাঠানো যাবে না।" : "Make your profile visible before sending an interest.",
          self: isBn ? "নিজের প্রোফাইলে আগ্রহ পাঠানো যায় না।" : "You cannot send an interest to yourself.",
        };
        setError(map[code] ?? t.common.error);
        return;
      }
      toast.success(t.profile.interestSentBody);
      setOpen(false);
      setNote("");
      router.refresh();
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant ?? variant}
        size={size}
        className={cn("w-full", triggerClassName ?? className)}
        onClick={() => setOpen(true)}
      >
        {children ?? (
          <>
            <Send aria-hidden />
            {buttonLabel ?? t.profile.expressInterest}
          </>
        )}
      </Button>
      <DialogPopup
        open={open}
        onOpenChange={setOpen}
        title={t.profile.expressInterestTitle}
        description={
          isBn
            ? `${targetName}-কে একটি ছোট, সম্মানজনক বার্তা পাঠান। তারা গ্রহণ করলে দুজনের জন্য চ্যাট খুলবে।`
            : `Send ${targetName} a short, respectful note. If they accept, a private chat opens for both of you.`
        }
        closeLabel={t.common.close}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="interest-note">{t.profile.interestNoteLabel}</Label>
              <span className="text-[11px] text-muted">{note.length}/{INTEREST_NOTE_MAX}</span>
            </div>
            <Textarea
              id="interest-note"
              rows={5}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={INTEREST_NOTE_MAX}
              placeholder={isBn ? "নমস্কার, আপনার প্রোফাইল ও কলকাতায় বসবাসের পরিকল্পনা পড়ে ভালো লাগল। যদি সম্মতি দেন, আপনার সঙ্গে আলাপ করতে আগ্রহী।" : t.profile.interestNotePlaceholder}
            />
            <p className="text-xs leading-relaxed text-muted">{t.profile.interestNoteHint}</p>
          </div>
          {error ? (
            <p role="alert" className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3.5 py-2.5 text-xs font-medium text-sindoor">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t.common.cancel}
            </Button>
            <Button type="button" onClick={submit} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              {pending ? t.profile.sendingInterest : t.profile.sendInterest}
            </Button>
          </div>
        </div>
      </DialogPopup>
    </>
  );
}
