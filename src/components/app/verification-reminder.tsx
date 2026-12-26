"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Clock, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { dismissVerificationReminderAction } from "@/app/actions/aadhaar";
import { Button, buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { VisibilityChoiceDialog } from "./visibility-choice";

export type HomeVerificationState = "prompt" | "pending" | "failed";

/**
 * Non-blocking identity-verification card for the home screen.
 * - prompt: first-visit reminder with the exact required copy; "এখন নয়" opens the explicit visibility choice.
 * - pending / failed: status only, never a verification prompt.
 * The server only renders this when the feature is enabled and the state is not "none".
 */
export function VerificationReminder({ state }: { state: HomeVerificationState }) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [chooserOpen, setChooserOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [, startTransition] = useTransition();

  if (hidden) return null;

  if (state === "pending") {
    return (
      <div className="mb-5 flex flex-col gap-3 rounded-[10px] border border-line-strong bg-shankha px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden />
          <div>
            <p className="text-sm font-bold text-ink">
              {isBn ? "আপনার আধার যাচাই প্রক্রিয়াধীন" : "Your Aadhaar verification is pending"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {isBn
                ? "OTP যাচাই সম্পূর্ণ হলে আপনার পরিচয় যাচাইকৃত হিসেবে ধরা হবে। এটি ঐচ্ছিক।"
                : "Your identity will count as verified once the OTP step is complete. This is optional."}
            </p>
          </div>
        </div>
        <Link href="/profile/verification" className={buttonVariants({ variant: "outline", size: "sm" })}>
          {isBn ? "অবস্থা দেখুন" : "View status"}
        </Link>
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div className="mb-5 flex flex-col gap-3 rounded-[10px] border border-sindoor/40 bg-sindoor-soft/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-sindoor" aria-hidden />
          <div>
            <p className="text-sm font-bold text-ink">
              {isBn ? "আধার যাচাই সম্পূর্ণ হয়নি" : "Aadhaar verification did not complete"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {isBn
                ? "আপনি আবার চেষ্টা করতে পারেন। এটি ঐচ্ছিক এবং আপনার প্রোফাইলের দৃশ্যমানতায় কোনো প্রভাব ফেলে না।"
                : "You can try again. This is optional and does not affect your profile visibility."}
            </p>
          </div>
        </div>
        <Link href="/profile/verification" className={buttonVariants({ variant: "outline", size: "sm" })}>
          {isBn ? "আবার চেষ্টা করুন" : "Try again"}
        </Link>
      </div>
    );
  }

  const dismiss = () => {
    setDismissing(true);
    startTransition(async () => {
      const res = await dismissVerificationReminderAction();
      setDismissing(false);
      if (res?.ok) {
        setHidden(true);
        router.refresh();
      }
    });
  };

  return (
    <>
      <div className="mb-5 rounded-[10px] border border-mustard bg-mustard-soft/55 px-4 py-4 shadow-[inset_4px_0_0_#ffc400] sm:px-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">
              {isBn ? "আপনার পরিচয় যাচাই করুন" : "Verify your identity"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink/80">
              {isBn
                ? "Aadhaar verification-এর মাধ্যমে আপনার পরিচয় নিশ্চিত করতে পারেন। এতে সদস্যদের মধ্যে বিশ্বাসযোগ্যতা বাড়ে।"
                : "You can confirm your identity through Aadhaar verification. It helps build trust among members."}
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-muted">
              <BadgeCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {isBn
                ? "এটি ঐচ্ছিক। যাচাই না করেও Shubhoshutro ব্যবহার করতে পারবেন।"
                : "This is optional. You can use Shubhoshutro without verifying as well."}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Link href="/profile/verification" className={buttonVariants({ size: "sm" })}>
                <ShieldCheck aria-hidden />
                {isBn ? "Aadhaar যাচাই করুন" : "Verify Aadhaar"}
              </Link>
              <Button type="button" variant="outline" size="sm" onClick={() => setChooserOpen(true)}>
                {isBn ? "এখন নয়" : "Not now"}
              </Button>
              <button
                type="button"
                onClick={dismiss}
                disabled={dismissing}
                aria-label={isBn ? "রিমাইন্ডার বন্ধ করুন" : "Dismiss reminder"}
                className="ml-auto inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-shankha hover:text-ink disabled:opacity-50"
              >
                {dismissing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <span aria-hidden className="text-lg leading-none">×</span>}
              </button>
            </div>
          </div>
        </div>
      </div>
      <VisibilityChoiceDialog
        open={chooserOpen}
        onOpenChange={setChooserOpen}
        allowDismiss
      />
    </>
  );
}
