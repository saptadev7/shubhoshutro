"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Smartphone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { requestPhoneLinkOtpAction, verifyPhoneLinkOtpAction, logoutAction } from "@/app/actions/auth";

export function MobileVerificationStep({
  initialPhone,
  onVerified,
  title,
  description,
  submitLabel,
  showSignOut = true,
}: {
  initialPhone?: string | null;
  onVerified?: () => Promise<void> | void;
  title?: string;
  description?: string;
  submitLabel?: string;
  showSignOut?: boolean;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [sentTo, setSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const t = (bn: string, en: string) => (isBn ? bn : en);

  const errText = (code: string) => {
    const map: Record<string, [string, string]> = {
      invalid_phone: ["একটি সঠিক ভারতীয় মোবাইল নম্বর দিন।", "Enter a valid Indian mobile number."],
      rate_limited: ["অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।", "Too many attempts. Please try again later."],
      phone_in_use: ["এই নম্বরটি ইতিমধ্যে অন্য একটি অ্যাকাউন্টের সাথে যুক্ত।", "This number is already associated with another account."],
      invalid_otp: ["কোডটি সঠিক নয় বা মেয়াদ শেষ হয়ে গেছে।", "The code is incorrect or expired."],
      sms_not_configured: ["এসএমএস সেবা এখনো চালু নেই।", "SMS service is not configured yet."],
      sms_failed: ["এসএমএস পাঠানো যায়নি। আবার চেষ্টা করুন।", "Could not send SMS. Please try again."],
      unauthorized: ["সেশন শেষ হয়ে গেছে। আবার লগ ইন করুন।", "Session expired. Please log in again."],
    };
    const v = map[code];
    return v ? t(v[0], v[1]) : t("কিছু একটা সমস্যা হয়েছে।", "Something went wrong.");
  };

  const send = () => {
    setError(null);
    startTransition(async () => {
      const res = await requestPhoneLinkOtpAction(phone);
      if (!res.ok) { setError(errText(res.code)); return; }
      setSentTo(res.phone);
      setDevCode(res.devCode ?? null);
      setOtp("");
      setStep("otp");
      setCooldown(30);
      toast.success(t("OTP পাঠানো হয়েছে।", "OTP sent."));
    });
  };

  const verify = () => {
    setError(null);
    startTransition(async () => {
      const res = await verifyPhoneLinkOtpAction(sentTo, otp);
      if (!res.ok) { setError(errText(res.code)); return; }
      toast.success(t("মোবাইল নম্বর যাচাই হয়েছে।", "Mobile number verified."));
      if (onVerified) {
        await onVerified();
        return;
      }
      router.replace("/home");
      router.refresh();
    });
  };

  return (
    <div className="mx-auto w-full max-w-md px-5 py-10 sm:px-0">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-mustard/20 text-ink">
          <ShieldCheck className="size-7" />
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink">{title ?? t("আপনার মোবাইল নম্বর যাচাই করুন", "Verify your mobile number")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          {description ?? t(
            "আপনার অ্যাকাউন্টের নিরাপত্তা ও সদস্যদের নিরাপদ সংযোগের জন্য মোবাইল নম্বর যাচাই প্রয়োজন।",
            "Mobile number verification is required for account security and to help members connect safely."
          )}
        </p>
      </div>

      {error ? <div className="mb-4 rounded-xl border border-sindoor/20 bg-[#fff5f5] px-4 py-3 text-sm text-sindoor" role="alert">{error}</div> : null}

      {step === "phone" ? (
        <div className="space-y-4">
          <div>
            <Label htmlFor="phone">{t("মোবাইল নম্বর", "Mobile number")}</Label>
            <div className="mt-1.5 flex gap-2">
              <div className="flex items-center rounded-xl border border-black/10 bg-white px-3 text-sm font-medium text-ink">+91</div>
              <div className="relative flex-1">
                <Smartphone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className="pl-10" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">{t("এই নম্বরটি আপনার প্রোফাইলে প্রকাশ্যে দেখানো হবে না।", "This number will not be shown publicly on your profile.")}</p>
          </div>
          <Button className="w-full" size="lg" onClick={send} disabled={pending || phone.trim().length < 10}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("OTP পাঠান", "Send OTP")}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-ink">
            {t(`+91 ${sentTo} নম্বরে একটি ৬ সংখ্যার কোড পাঠানো হয়েছে।`, `A 6-digit code was sent to +91 ${sentTo}.`)}
          </div>
          {devCode ? <p className="text-xs text-muted">{t(`ডেমো OTP: ${devCode}`, `Demo OTP: ${devCode}`)}</p> : null}
          <div>
            <Label htmlFor="otp">{t("এককালীন পাসওয়ার্ড (OTP)", "One-time password (OTP)")}</Label>
            <Input id="otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="------" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-1.5 text-center text-lg tracking-[0.3em]" />
          </div>
          <Button className="w-full" size="lg" onClick={verify} disabled={pending || otp.length !== 6}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {submitLabel ?? t("যাচাই করুন ও এগিয়ে যান", "Verify and continue")}
          </Button>
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" onClick={() => { setStep("phone"); setOtp(""); setError(null); }} className="text-muted underline underline-offset-2">{t("নম্বর বদলান", "Change number")}</button>
            <button type="button" onClick={send} disabled={pending || cooldown > 0} className="font-medium text-ink underline underline-offset-2 disabled:opacity-50">
              {cooldown > 0 ? t(`আবার পাঠান (${cooldown}s)`, `Resend (${cooldown}s)`) : t("আবার OTP পাঠান", "Resend OTP")}
            </button>
          </div>
        </div>
      )}

      {showSignOut ? (
        <div className="mt-8 space-y-3 text-center text-xs text-muted">
          <form action={logoutAction}>
            <button type="submit" className="font-medium text-ink underline underline-offset-2">
              {t("লগ আউট", "Sign out")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

