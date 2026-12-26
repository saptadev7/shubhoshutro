"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  chooseDiscoveryAudienceAction,
  dismissVerificationReminderAction,
} from "@/app/actions/aadhaar";
import { Button } from "@/components/ui/button";
import { DialogPopup } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/client";
import type { DiscoveryAudience } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

type Choice = "all_members" | "non_verified_only";

export const VISIBILITY_COPY = {
  bn: {
    dialogTitle: "আপনার প্রোফাইল কারা দেখতে পাবে?",
    dialogBody:
      "আপনার দৃশ্যমানতার পছন্দ ঠিক করুন। এটি ঐচ্ছিক — আধার যাচাই না করলেও আপনার প্রোফাইল স্বাভাবিকভাবেই দৃশ্যমান থাকবে। কোনো পছন্দ স্বয়ংক্রিয়ভাবে আরোপ করা হয় না। আপনি যেকোনো সময় পরিবর্তন করতে পারবেন।",
    allMembersLabel: "সব সদস্যের কাছে দৃশ্যমান (আধার-যাচাইকৃত সদস্যসহ)",
    allMembersDesc:
      "সব সদস্য আপনাকে খুঁজে পাবেন, আপনার প্রোফাইল দেখতে পারবেন ও আগ্রহ পাঠাতে পারবেন। আপনিও সব সদস্যকে দেখতে পারবেন।",
    nonVerifiedLabel: "শুধু যাঁরা আধার যাচাই করেননি তাঁদের কাছে দৃশ্যমান",
    nonVerifiedDesc:
      "শুধু আধার-অযাচাইকৃত সদস্যরা আপনাকে খুঁজে পাবেন ও দেখতে পারবেন। আধার-যাচাইকৃত সদস্যদের কাছ থেকে আপনার প্রোফাইল লুকানো থাকবে এবং আপনিও শুধু আধার-অযাচাইকৃত সদস্যদের দেখতে পাবেন।",
    consequenceNote:
      "মনে রাখবেন: এই পছন্দটি পরে যেকোনো সময় বদলাতে পারবেন। আধার যাচাই করলে এই পছন্দের কারণে আপনার প্রোফাইল আধার-যাচাইকৃত সদস্যদের থেকে লুকানো থাকবে।",
    confirm: "এই পছন্দ নিশ্চিত করুন",
    confirmHint: "নিশ্চিত করার আগে একটি বিকল্প বেছে নিন।",
    dismissWithoutChoosing: "এখন নয়, পরে জানাব",
    cancel: "বাতিল",
    savedAll: "আপনার পছন্দ সংরক্ষিত হয়েছে: সব সদস্যের কাছে দৃশ্যমান।",
    savedNonVerified: "আপনার পছন্দ সংরক্ষিত হয়েছে: শুধু আধার-অযাচাইকৃত সদস্যদের কাছে দৃশ্যমান।",
    dismissed: "ঠিক আছে। ৭ দিন পর আবার মনে করিয়ে দেওয়া হবে।",
    error: "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।",
    currentTitle: "বর্তমান দৃশ্যমানতার পছন্দ",
    undecided: "এখনও ঠিক করা হয়নি (স্বাভাবিকভাবে সব সদস্যের কাছে দৃশ্যমান)",
    save: "পছন্দ সংরক্ষণ করুন",
    startChoice: "পছন্দ ঠিক করুন",
  },
  en: {
    dialogTitle: "Who can see your profile?",
    dialogBody:
      "Choose your visibility preference. This is optional — your profile stays visible as usual even without Aadhaar verification. No preference is ever applied automatically. You can change it at any time.",
    allMembersLabel: "Visible to all members (including Aadhaar-verified members)",
    allMembersDesc:
      "Everyone can discover your profile, view it and send you interests. You can also discover and view everyone.",
    nonVerifiedLabel: "Visible only to members who are not Aadhaar-verified",
    nonVerifiedDesc:
      "Only members who are not Aadhaar-verified can discover and view your profile. Your profile is hidden from Aadhaar-verified members, and you will only see members who are not Aadhaar-verified.",
    consequenceNote:
      "Remember: you can change this choice at any time. If you verify your Aadhaar later, this choice will still keep your profile hidden from Aadhaar-verified members.",
    confirm: "Confirm this choice",
    confirmHint: "Select an option before confirming.",
    dismissWithoutChoosing: "Not now, ask me later",
    cancel: "Cancel",
    savedAll: "Your preference is saved: visible to all members.",
    savedNonVerified: "Your preference is saved: visible only to non-Aadhaar-verified members.",
    dismissed: "Okay. We will remind you again after 7 days.",
    error: "Could not save. Please try again.",
    currentTitle: "Current visibility preference",
    undecided: "Not chosen yet (visible to everyone as usual)",
    save: "Save preference",
    startChoice: "Choose a preference",
  },
} as const;

function choiceLabel(choice: Choice, isBn: boolean) {
  const c = isBn ? VISIBILITY_COPY.bn : VISIBILITY_COPY.en;
  return choice === "all_members" ? c.allMembersLabel : c.nonVerifiedLabel;
}

export function VisibilityChoiceFields({
  choice,
  onChange,
  name,
  disabled,
}: {
  choice: Choice | null;
  onChange: (choice: Choice) => void;
  name: string;
  disabled?: boolean;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const c = isBn ? VISIBILITY_COPY.bn : VISIBILITY_COPY.en;

  const optionClass =
    "flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-shankha p-4 transition-colors hover:border-ink/50 has-[:checked]:border-ink has-[:checked]:bg-mustard-soft/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink has-[:focus-visible]:ring-offset-2";

  return (
    <div className="space-y-2.5">
      <label className={cn(optionClass, disabled && "cursor-not-allowed opacity-60")}>
        <input
          type="radio"
          name={name}
          value="all_members"
          checked={choice === "all_members"}
          onChange={() => onChange("all_members")}
          disabled={disabled}
          className="mt-1 size-4 shrink-0 accent-[#080808]"
        />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink">{c.allMembersLabel}</span>
          <span className="mt-1 block text-xs leading-relaxed text-muted">{c.allMembersDesc}</span>
        </span>
      </label>
      <label className={cn(optionClass, disabled && "cursor-not-allowed opacity-60")}>
        <input
          type="radio"
          name={name}
          value="non_verified_only"
          checked={choice === "non_verified_only"}
          onChange={() => onChange("non_verified_only")}
          disabled={disabled}
          className="mt-1 size-4 shrink-0 accent-[#080808]"
        />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink">{c.nonVerifiedLabel}</span>
          <span className="mt-1 block text-xs leading-relaxed text-muted">{c.nonVerifiedDesc}</span>
        </span>
      </label>
      {choice === "non_verified_only" ? (
        <p className="rounded-xl border border-mustard bg-mustard-soft/50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-ink">
          {c.consequenceNote}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Used from the home reminder ("এখন নয়"): requires an explicit radio choice + confirmation.
 * Choosing either option is saved atomically and suppresses future reminders (until the member changes it).
 * A member can also dismiss without choosing; that keeps the audience undecided and re-prompts after 7 days.
 */
export function VisibilityChoiceDialog({
  open,
  onOpenChange,
  initialChoice = "undecided",
  allowDismiss = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialChoice?: DiscoveryAudience;
  allowDismiss?: boolean;
}) {
  const { locale, t } = useI18n();
  const isBn = locale === "bn";
  const c = isBn ? VISIBILITY_COPY.bn : VISIBILITY_COPY.en;
  const router = useRouter();
  const [choice, setChoice] = useState<Choice | null>(
    initialChoice === "all_members" || initialChoice === "non_verified_only" ? initialChoice : null,
  );
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"confirm" | "dismiss" | null>(null);

  const confirm = () => {
    if (!choice) return;
    setBusy("confirm");
    startTransition(async () => {
      const res = await chooseDiscoveryAudienceAction(choice);
      setBusy(null);
      if (!res?.ok) {
        toast.error(c.error);
        return;
      }
      toast.success(choice === "all_members" ? c.savedAll : c.savedNonVerified);
      onOpenChange(false);
      router.refresh();
    });
  };

  const dismiss = () => {
    setBusy("dismiss");
    startTransition(async () => {
      const res = await dismissVerificationReminderAction();
      setBusy(null);
      if (!res?.ok) {
        toast.error(c.error);
        return;
      }
      toast.message(c.dismissed);
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <DialogPopup
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={c.dialogTitle}
      description={c.dialogBody}
      closeLabel={t.common.close}
    >
      <div className="space-y-4">
        <VisibilityChoiceFields
          choice={choice}
          onChange={setChoice}
          name="home-visibility-choice"
          disabled={pending}
        />
        {!choice ? <p className="text-xs text-muted">{c.confirmHint}</p> : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {allowDismiss ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={dismiss}
              disabled={pending}
              className="text-muted"
            >
              {busy === "dismiss" ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {c.dismissWithoutChoosing}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
              {c.cancel}
            </Button>
            <Button type="button" onClick={confirm} disabled={pending || !choice}>
              {busy === "confirm" ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <ShieldCheck aria-hidden />
              )}
              {c.confirm}
            </Button>
          </div>
        </div>
      </div>
    </DialogPopup>
  );
}

/** Inline form on the Verification & Privacy page: change the visibility preference at any time. */
export function VisibilityPreferenceForm({ current }: { current: DiscoveryAudience }) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const c = isBn ? VISIBILITY_COPY.bn : VISIBILITY_COPY.en;
  const router = useRouter();
  const [choice, setChoice] = useState<Choice | null>(
    current === "all_members" || current === "non_verified_only" ? current : null,
  );
  const [saved, setSaved] = useState<Choice | null>(
    current === "all_members" || current === "non_verified_only" ? current : null,
  );
  const [pending, startTransition] = useTransition();

  const save = () => {
    if (!choice) return;
    startTransition(async () => {
      const res = await chooseDiscoveryAudienceAction(choice);
      if (!res?.ok) {
        toast.error(c.error);
        return;
      }
      setSaved(choice);
      toast.success(choice === "all_members" ? c.savedAll : c.savedNonVerified);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-muted">
        {c.currentTitle}:{" "}
        <span className="font-bold text-ink">
          {saved ? choiceLabel(saved, isBn) : c.undecided}
        </span>
      </p>
      <VisibilityChoiceFields choice={choice} onChange={setChoice} name="settings-visibility-choice" disabled={pending} />
      <Button type="button" onClick={save} disabled={pending || !choice || choice === saved}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
        {saved ? c.save : c.startChoice}
      </Button>
    </div>
  );
}
