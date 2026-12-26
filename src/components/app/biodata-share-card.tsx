"use client";

import { useState } from "react";
import { Check, Copy, Link2, MessageCircle, Trash2 } from "lucide-react";
import { createBiodataShareLinkAction, revokeBiodataShareLinkAction } from "@/app/actions/biodata";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/client";

export function BiodataShareCard({
  activeToken,
  expiresAtIso,
  displayName,
}: {
  activeToken: string | null;
  expiresAtIso: string | null;
  displayName: string;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const [copied, setCopied] = useState(false);

  const shareUrl =
    activeToken && typeof window !== "undefined"
      ? `${window.location.origin}/biodata/${activeToken}`
      : activeToken
        ? `/biodata/${activeToken}`
        : null;

  const whatsappHref = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        isBn
          ? `${displayName}-এর বিবাহের জীবনবৃত্তান্ত (শুভসূত্র): ${shareUrl}`
          : `${displayName}'s matrimonial biodata on Shubhoshutro: ${shareUrl}`,
      )}`
    : null;

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const messages = {
    share_created: isBn ? "৭ দিনের শেয়ার লিংক তৈরি হয়েছে।" : "7-day share link created.",
    share_revoked: isBn ? "শেয়ার লিংক বাতিল করা হয়েছে।" : "Share link revoked.",
    unauthorized: isBn ? "অনুমতি নেই।" : "Unauthorized.",
  };

  return (
    <Card className="mb-5 p-5 print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-editorial text-lg font-bold text-ink">
            {isBn ? "পরিবারের সাথে বায়োডাটা শেয়ার করুন" : "Share biodata with family"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {isBn
              ? "লগইন ছাড়াই পড়া যাবে। মোবাইল নম্বর, ইমেইল, আধার বা ঠিকানা দেখানো হয় না। লিংক ৭ দিন পর আপনাআপনি বন্ধ হবে।"
              : "Recipients can view without logging in. Phone, email, Aadhaar, and exact address are never shown. Expires in 7 days."}
          </p>
        </div>
        {!activeToken ? (
          <ActionForm action={createBiodataShareLinkAction} messages={messages}>
            <ActionSubmit size="sm">
              <Link2 aria-hidden />
              {isBn ? "শেয়ার লিংক তৈরি করুন" : "Create share link"}
            </ActionSubmit>
          </ActionForm>
        ) : null}
      </div>

      {activeToken && shareUrl ? (
        <div className="mt-4 space-y-3 rounded-[10px] border border-line bg-paper/60 p-3.5">
          <p className="truncate font-mono text-xs text-ink">{shareUrl}</p>
          {expiresAtIso ? (
            <p className="text-[11px] text-muted">
              {isBn ? "মেয়াদ:" : "Expires:"}{" "}
              {new Date(expiresAtIso).toLocaleDateString(isBn ? "bn-IN" : "en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={copyLink}>
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? (isBn ? "কপি হয়েছে" : "Copied") : isBn ? "লিংক কপি করুন" : "Copy link"}
            </Button>
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-ink bg-mustard px-4 text-sm font-bold text-ink transition hover:bg-[#ffd233]"
              >
                <MessageCircle className="size-4" aria-hidden />
                {isBn ? "WhatsApp-এ শেয়ার" : "Share on WhatsApp"}
              </a>
            ) : null}
            <ActionForm action={revokeBiodataShareLinkAction} messages={messages} className="ml-auto">
              <ActionSubmit variant="dangerOutline" size="sm">
                <Trash2 aria-hidden />
                {isBn ? "লিংক বাতিল করুন" : "Revoke"}
              </ActionSubmit>
            </ActionForm>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
