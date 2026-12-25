"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { requestPhoneLinkOtpAction, verifyPhoneLinkOtpAction } from "@/app/actions/auth";
import { useI18n } from "@/lib/i18n/client";

export function PhoneLinkForm({ hasPhone }: { hasPhone: boolean }) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const errorText = (errCode: string) => {
    if (errCode === "invalid_phone") return isBn ? "সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।" : "Enter a valid 10-digit Indian mobile number.";
    if (errCode === "phone_in_use") return isBn ? "এই নম্বরটি অন্য একটি অ্যাকাউন্টে যুক্ত আছে।" : "This number is already linked to another account.";
    if (errCode === "rate_limited") return isBn ? "অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।" : "Too many attempts. Please try again shortly.";
    if (errCode === "invalid_otp") return isBn ? "ওটিপি সঠিক নয় বা মেয়াদ শেষ হয়েছে।" : "Invalid or expired OTP.";
    return isBn ? "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Please try again.";
  };

  const handleRequest = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await requestPhoneLinkOtpAction(phone);
      if (!res.ok) {
        toast.error(errorText(res.code));
        return;
      }
      setDevCode(res.devCode ?? null);
      setStep("otp");
      toast.success(isBn ? "ওটিপি পাঠানো হয়েছে।" : "OTP sent.");
    });
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await verifyPhoneLinkOtpAction(phone, code);
      if (!res.ok) {
        toast.error(errorText(res.code));
        return;
      }
      toast.success(isBn ? "মোবাইল নম্বর যাচাই ও সংযুক্ত হয়েছে।" : "Mobile number verified and saved.");
      setOpen(false);
      setStep("phone");
      setPhone("");
      setCode("");
      setDevCode(null);
      router.refresh();
    });
  };

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setOpen(true)}>
        <Smartphone className="size-3.5" aria-hidden />
        {hasPhone
          ? isBn
            ? "মোবাইল নম্বর পরিবর্তন করুন"
            : "Change mobile number"
          : isBn
            ? "মোবাইল নম্বর যুক্ত করুন"
            : "Link mobile number"}
      </Button>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-line bg-shankha p-3.5">
      {step === "phone" ? (
        <form onSubmit={handleRequest} className="space-y-2.5">
          <label htmlFor="link-phone-input" className="block text-xs font-semibold text-ink">
            {isBn ? "নতুন ১০ সংখ্যার মোবাইল নম্বর" : "New 10-digit mobile number"}
          </label>
          <Input
            id="link-phone-input"
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98300 00000"
            required
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {isBn ? "ওটিপি পাঠান" : "Send OTP"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {isBn ? "বাতিল" : "Cancel"}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-2.5">
          <label htmlFor="link-otp-input" className="block text-xs font-semibold text-ink">
            {isBn ? "৬ সংখ্যার ওটিপি লিখুন" : "Enter 6-digit OTP"}
          </label>
          {devCode ? (
            <p className="text-[11px] font-medium text-muted">
              {isBn ? `ডেমো ওটিপি: ${devCode}` : `Demo OTP: ${devCode}`}
            </p>
          ) : null}
          <Input
            id="link-otp-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            required
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {isBn ? "যাচাই করুন" : "Verify"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setStep("phone");
                setCode("");
              }}
            >
              {isBn ? "পেছনে" : "Back"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
