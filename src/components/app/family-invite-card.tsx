"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Share2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { createManagerInviteAction } from "@/app/actions/family";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/client";
import type { ManagerPermission } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

export function FamilyInviteCard() {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const [permissions, setPermissions] = useState<ManagerPermission[]>(["edit_profile", "shortlist"]);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const options: { value: ManagerPermission; label: string; hint: string }[] = [
    {
      value: "edit_profile",
      label: t.family.permissionEdit,
      hint: isBn ? "প্রোফাইলের তথ্য ও ছবি হালনাগাদ করা" : "Update profile details and photos",
    },
    {
      value: "shortlist",
      label: t.family.permissionShortlist,
      hint: isBn ? "পছন্দের প্রোফাইলের তালিকা দেখা ও বদলানো" : "View and change the shortlist",
    },
  ];

  const toggle = (value: ManagerPermission) => {
    setPermissions((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value],
    );
  };

  const generate = async () => {
    if (pending) return;
    setPending(true);
    setCopied(false);
    try {
      const result = await createManagerInviteAction(permissions.length > 0 ? permissions : ["edit_profile"]);
      if (!result.ok || !result.inviteCode) {
        toast.error(
          result.code === "forbidden"
            ? isBn
              ? "স্থগিত প্রোফাইলের জন্য আমন্ত্রণ তৈরি করা যাবে না।"
              : "Invites cannot be created for a suspended profile."
            : t.common.error,
        );
        return;
      }
      setCode(result.inviteCode);
      toast.success(t.family.inviteReady);
    } catch {
      toast.error(t.common.error);
    } finally {
      setPending(false);
    }
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(t.common.copied);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(isBn ? "কপি করা যায়নি। কোডটি হাতে লিখে নিন।" : "Could not copy. Please note the code manually.");
    }
  };

  const share = async () => {
    if (!code) return;
    const text = isBn
      ? `শুভসূত্রে আমার প্রোফাইল পরিচালনায় সাহায্য করার জন্য এই একবার ব্যবহারযোগ্য কোডটি ব্যবহার করুন: ${code} (২৪ ঘণ্টায় মেয়াদ শেষ)`
      : `Use this one-time code to help manage my profile on Shubhoshutro: ${code} (expires in 24 hours)`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Shubhoshutro", text });
        return;
      } catch {
        // User dismissed the share sheet — fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(t.common.copied);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(isBn ? "শেয়ার করা যায়নি।" : "Could not share the code.");
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
          <UsersRound className="size-4.5" aria-hidden />
        </span>
        <div>
          <h2 className="font-editorial text-xl font-bold text-ink">{t.family.inviteTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t.family.inviteDesc}</p>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
          {isBn ? "তিনি কী করতে পারবেন" : "What they can do"}
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const checked = permissions.includes(option.value);
            const isLastChecked = checked && permissions.length === 1;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors",
                  checked ? "border-ink bg-mustard-soft/45" : "border-line bg-shankha hover:border-ink/40",
                  isLastChecked && "cursor-not-allowed opacity-80",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={isLastChecked}
                  onChange={() => toggle(option.value)}
                  className="mt-0.5 size-4 shrink-0 accent-[#080808]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{option.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <Button type="button" onClick={() => void generate()} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <KeyRound aria-hidden />}
          {pending ? t.family.generating : t.family.generate}
        </Button>
      </div>

      {code ? (
        <div className="mt-5 rounded-2xl border border-ink bg-ink p-4 text-shankha sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-mustard">{t.family.codeLabel}</p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <code
              className="select-all font-mono text-2xl font-bold tracking-[0.12em] text-shankha sm:text-3xl"
              aria-label={t.family.codeLabel}
            >
              {code}
            </code>
            <div className="flex gap-2">
              <Button type="button" variant="inverse" size="sm" onClick={() => void copy()}>
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? t.common.copied : t.common.copy}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void share()}
                className="border border-shankha/25 text-shankha hover:bg-shankha/10 hover:text-shankha"
              >
                <Share2 aria-hidden />
                {t.common.share}
              </Button>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-shankha/65">{t.family.codeHint}</p>
        </div>
      ) : null}
    </Card>
  );
}
