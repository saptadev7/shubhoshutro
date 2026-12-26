"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, KeyRound, Loader2, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import {
  demoLoginAction,
  requestEmailOtpAction,
  requestOtpAction,
  verifyEmailOtpAction,
  verifyOtpAction,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/interpolate";
import { cn } from "@/lib/utils";

type Step = "phone" | "otp";
type AuthMethod = "phone" | "email";

export function LoginForm({
  demoMode,
  demoPhones,
  googleEnabled = false,
}: {
  demoMode: boolean;
  demoPhones: { member: boolean; male: boolean; admin: boolean };
  googleEnabled?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isBn = locale === "bn";
  const [method, setMethod] = useState<AuthMethod>("phone");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [sentTarget, setSentTarget] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const urlError = searchParams.get("error");
  const [error, setError] = useState<string | null>(
    urlError === "google_not_configured" ? (isBn ? "Google লগইন এখন কনফিগার করা নেই।" : "Google sign-in is not configured yet.")
    : urlError === "google_failed" || urlError === "google_invalid_state" ? (isBn ? "Google লগইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।" : "Google sign-in failed. Please try again.")
    : urlError === "account_blocked" ? (isBn ? "এই অ্যাকাউন্টটি সক্রিয় নয়।" : "This account is not active.")
    : null
  );
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const errorText = (code: string) => {
    switch (code) {
      case "invalid_phone":
        return t.auth.invalidPhone;
      case "rate_limited":
        return t.auth.rateLimited;
      case "sms_not_configured":
        return t.auth.smsNotConfigured;
      case "sms_failed":
        return isBn ? "SMS পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।" : "Could not send SMS OTP. Please try again shortly.";
      case "invalid_email":
        return isBn ? "সঠিক ইমেইল ঠিকানা লিখুন।" : "Enter a valid email address.";
      case "email_not_found":
        return isBn
          ? "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্টের জন্য মোবাইল OTP ব্যবহার করুন।"
          : "No account found with this email. Use Mobile OTP to create a new account.";
      case "email_not_configured":
        return isBn ? "ইমেইল OTP এখন কনফিগার করা নেই। মোবাইল OTP বা Google ব্যবহার করুন।" : "Email OTP is not configured yet. Use Mobile OTP or Google.";
      case "email_failed":
        return isBn ? "ইমেইল পাঠানো যায়নি। আবার চেষ্টা করুন।" : "Could not send email OTP. Please try again.";
      case "invalid_otp":
        return t.auth.invalidOtp;
      case "captcha_failed":
        return isBn ? "নিরাপত্তা যাচাই সম্পূর্ণ হয়নি। আবার চেষ্টা করুন।" : "Security check failed. Please try again.";
      default:
        return t.common.error;
    }
  };

  const submitPhone = () => {
    setError(null);
    startTransition(async () => {
      if (method === "email") {
        const result = await requestEmailOtpAction(email);
        if (!result.ok) {
          setError(errorText(result.code));
          return;
        }
        setSentTarget(result.email);
        setDevCode(result.devCode ?? null);
        setOtp(result.devCode ?? "");
        setCooldown(30);
        setStep("otp");
        toast.success(t.auth.otpSent);
        if (result.devCode) toast.message(interpolate(t.auth.devCode, { code: result.devCode }));
        return;
      }

      const result = await requestOtpAction(phone);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
      setSentTarget(result.phone);
      setDevCode(result.devCode ?? null);
      setOtp(result.devCode ?? "");
      setCooldown(30);
      setStep("otp");
      toast.success(t.auth.otpSent);
      if (result.devCode) toast.message(interpolate(t.auth.devCode, { code: result.devCode }));
    });
  };

  const submitOtp = () => {
    setError(null);
    startTransition(async () => {
      const result =
        method === "email"
          ? await verifyEmailOtpAction(sentTarget, otp)
          : await verifyOtpAction(sentTarget, otp);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
      router.replace(result.redirectTo);
      router.refresh();
    });
  };

  const resend = () => {
    if (cooldown > 0) return;
    setError(null);
    startTransition(async () => {
      const result =
        method === "email"
          ? await requestEmailOtpAction(sentTarget)
          : await requestOtpAction(sentTarget);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
      setCooldown(30);
      setDevCode(result.devCode ?? null);
      if (result.devCode) {
        setOtp(result.devCode);
        toast.message(interpolate(t.auth.devCode, { code: result.devCode }));
      } else {
        toast.success(t.auth.otpSent);
      }
    });
  };

  const demoLogin = (kind: "member" | "male" | "admin") => {
    setError(null);
    startTransition(async () => {
      const result = await demoLoginAction(kind);
      if (result && !result.ok) {
        setError(result.code === "demo_disabled" ? t.auth.demoDisabled : t.common.error);
      }
    });
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sindoor">{t.auth.kicker}</p>
        <h1 className="mt-2 font-editorial text-[26px] font-bold leading-snug tracking-tight text-ink sm:text-3xl">
          {step === "phone" ? t.auth.title : t.auth.otpTitle}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {step === "phone"
            ? t.auth.subtitle
            : interpolate(t.auth.otpSubtitle, {
                phone: method === "email" ? sentTarget : `+91 ${sentTarget}`,
              })}
        </p>
      </div>

      {step === "phone" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitPhone();
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-line-strong bg-paper p-1 text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                setMethod("phone");
                setError(null);
              }}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] transition-colors active:scale-[0.98]",
                method === "phone" ? "bg-mustard text-ink shadow-[inset_0_0_0_1px_#080808]" : "text-muted hover:text-ink",
              )}
            >
              <Smartphone className="size-4" aria-hidden />
              {isBn ? "মোবাইল OTP" : "Mobile OTP"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod("email");
                setError(null);
              }}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] transition-colors active:scale-[0.98]",
                method === "email" ? "bg-mustard text-ink shadow-[inset_0_0_0_1px_#080808]" : "text-muted hover:text-ink",
              )}
            >
              <Mail className="size-4" aria-hidden />
              {isBn ? "ইমেইল OTP" : "Email OTP"}
            </button>
          </div>

          {method === "phone" ? (
            <div className="space-y-1.5">
              <Label htmlFor="phone" required>
                {t.auth.phoneLabel}
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r border-line pl-3.5 pr-3 text-sm font-semibold text-muted">
                  +91
                </span>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  autoFocus
                  required
                  maxLength={14}
                  placeholder={t.auth.phonePlaceholder}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value.replace(/[^\d\s]/g, "").slice(0, 12))}
                  className="pl-17 tracking-wide"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "login-error" : undefined}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="email" required>
                {isBn ? "নিবন্ধিত ইমেইল (আগে লগইন করা সদস্যদের জন্য)" : "Registered email (returning members)"}
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
          )}

          {error ? (
            <p id="login-error" role="alert" className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3.5 py-2.5 text-sm text-sindoor">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={
              pending ||
              (method === "phone" ? phone.replace(/\D/g, "").length < 10 : !email.includes("@"))
            }
          >
            {pending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden />
                {t.auth.sendingOtp}
              </>
            ) : (
              <>
                {t.auth.sendOtp}
                <ArrowRight aria-hidden />
              </>
            )}
          </Button>

          <p className="text-xs leading-relaxed text-muted">
            {t.auth.consentNotice}{" "}
            <Link href="/legal/terms" className="font-medium text-ink underline decoration-mustard decoration-2 underline-offset-2">
              {t.auth.terms}
            </Link>{" "}
            ·{" "}
            <Link href="/legal/privacy" className="font-medium text-ink underline decoration-mustard decoration-2 underline-offset-2">
              {t.auth.privacy}
            </Link>
          </p>

      {googleEnabled ? (
        <div className="mt-5">
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-line" /></div>
            <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-[0.14em]">
              <span className="bg-shankha px-3 text-muted">{isBn ? "অথবা" : "or"}</span>
            </div>
          </div>
          <a
            href="/api/auth/google"
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[10px] border border-line-strong bg-shankha px-5 text-[15px] font-semibold text-ink transition hover:border-ink hover:bg-paper active:scale-[0.985]"
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5Z"/>
              <path fill="#34A853" d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.4-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.8v2.7C4.5 19.8 8 22 12 22Z"/>
              <path fill="#FBBC05" d="M6.3 13.7A6 6 0 0 1 6 12c0-.6.1-1.2.3-1.7V7.6H2.8A10 10 0 0 0 1.7 12c0 1.6.4 3.1 1.1 4.4l3.5-2.7Z"/>
              <path fill="#EA4335" d="M12 5.9c1.5 0 2.9.5 4 1.6l3-3C17.1 2.9 14.8 2 12 2 8 2 4.5 4.2 2.8 7.6l3.5 2.7c.8-2.4 3.1-4.4 5.7-4.4Z"/>
            </svg>
            {isBn ? "Google দিয়ে চালিয়ে যান" : "Continue with Google"}
          </a>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {isBn
              ? "আগে তৈরি অ্যাকাউন্ট থাকলে সরাসরি Google দিয়ে লগ ইন করুন। নতুন সদস্যদের প্রোফাইল জমা দেওয়ার আগে মোবাইল OTP যাচাই করতে হবে।"
              : "Returning members can sign in with Google anytime. New members must verify a mobile number via OTP before submitting a profile."}
          </p>
        </div>
      ) : null}
        </form>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitOtp();
          }}
          className="space-y-5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="otp" required>
              {t.auth.otpLabel}
            </Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                id="otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={6}
                placeholder="••••••"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className="h-[56px] pl-10 text-center text-[22px] font-bold tracking-[0.55em]"
                aria-invalid={Boolean(error)}
              />
            </div>
          </div>

          {devCode ? (
            <div className="flex items-center gap-2 rounded-[10px] border border-dashed border-line-strong bg-paper px-3.5 py-3 text-xs font-medium text-ink">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              {interpolate(t.auth.devCode, { code: devCode })}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-[10px] border border-sindoor bg-sindoor-soft/60 px-3.5 py-3 text-sm text-sindoor">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={pending || otp.length !== 6}>
            {pending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden />
                {t.auth.verifying}
              </>
            ) : (
              <>
                {t.auth.verify}
                <ArrowRight aria-hidden />
              </>
            )}
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <button
              type="button"
              onClick={resend}
              disabled={pending || cooldown > 0}
              className="min-h-11 font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 disabled:opacity-50"
            >
              {cooldown > 0 ? `${t.auth.resend} (${cooldown}s)` : t.auth.resend}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setError(null);
                setOtp("");
                setDevCode(null);
              }}
              disabled={pending}
              className="min-h-11 font-medium text-muted hover:text-ink"
            >
              {t.auth.changeNumber}
            </button>
          </div>
        </form>
      )}

      {demoMode && (demoPhones.member || demoPhones.male || demoPhones.admin) ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-paper/70 p-4">
          <p className="text-sm font-bold text-ink">{t.auth.demoTitle}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{t.auth.demoSubtitle}</p>
          <div className="mt-3 grid gap-2">
            {demoPhones.member ? (
              <DemoButton onClick={() => demoLogin("member")} disabled={pending} title={t.auth.demoMember} desc={t.auth.demoMemberDesc} />
            ) : null}
            {demoPhones.male ? (
              <DemoButton
                onClick={() => demoLogin("male")}
                disabled={pending}
                title={isBn ? "পুরুষ সদস্য হিসেবে ঢুকুন" : "Enter as a male member"}
                desc={isBn ? "সপ্তর্ষি, ৩১ · নিউ টাউন · সম্পূর্ণ প্রোফাইল" : "Saptarshi, 31 · New Town · complete profile"}
              />
            ) : null}
            {demoPhones.admin ? (
              <DemoButton onClick={() => demoLogin("admin")} disabled={pending} title={t.auth.demoAdmin} desc={t.auth.demoAdminDesc} />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DemoButton({
  onClick,
  disabled,
  title,
  desc,
}: {
  onClick: () => void;
  disabled: boolean;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-shankha px-3.5 py-2.5 text-left transition-colors hover:border-ink disabled:opacity-60",
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="block text-xs text-muted">{desc}</span>
      </span>
      <Smartphone className="size-4 shrink-0 text-muted" aria-hidden />
    </button>
  );
}
