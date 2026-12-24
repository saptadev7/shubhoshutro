"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { demoLoginAction, requestOtpAction, verifyOtpAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/interpolate";
import { cn } from "@/lib/utils";

type Step = "phone" | "otp";

export function LoginForm({
  demoMode,
  demoPhones,
}: {
  demoMode: boolean;
  demoPhones: { member: boolean; male: boolean; admin: boolean };
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const isBn = locale === "bn";
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [sentPhone, setSentPhone] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const errorText = (code: string) => {
    switch (code) {
      case "invalid_phone":
        return t.auth.invalidPhone;
      case "rate_limited":
        return t.auth.rateLimited;
      case "sms_not_configured":
        return t.auth.smsNotConfigured;
      case "invalid_otp":
        return t.auth.invalidOtp;
      default:
        return t.common.error;
    }
  };

  const submitPhone = () => {
    setError(null);
    startTransition(async () => {
      const result = await requestOtpAction(phone);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
      setSentPhone(result.phone);
      setDevCode(result.devCode ?? null);
      setOtp(result.devCode ?? "");
      setStep("otp");
      toast.success(t.auth.otpSent);
      if (result.devCode) toast.message(interpolate(t.auth.devCode, { code: result.devCode }));
    });
  };

  const submitOtp = () => {
    setError(null);
    startTransition(async () => {
      const result = await verifyOtpAction(sentPhone, otp);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
      router.replace(result.redirectTo);
      router.refresh();
    });
  };

  const resend = () => {
    setError(null);
    startTransition(async () => {
      const result = await requestOtpAction(sentPhone);
      if (!result.ok) {
        setError(errorText(result.code));
        return;
      }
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
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sindoor">{t.auth.kicker}</p>
        <h1 className="mt-2.5 font-editorial text-3xl font-bold leading-tight text-ink sm:text-4xl">
          {step === "phone" ? t.auth.title : t.auth.otpTitle}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {step === "phone"
            ? t.auth.subtitle
            : interpolate(t.auth.otpSubtitle, { phone: `+91 ${sentPhone}` })}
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

          {error ? (
            <p id="login-error" role="alert" className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3.5 py-2.5 text-sm text-sindoor">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={pending || phone.replace(/\D/g, "").length < 10}>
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
                className="pl-10 text-center text-lg font-bold tracking-[0.5em]"
                aria-invalid={Boolean(error)}
              />
            </div>
          </div>

          {devCode ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-line-strong bg-paper px-3.5 py-2.5 text-xs font-medium text-ink">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              {interpolate(t.auth.devCode, { code: devCode })}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3.5 py-2.5 text-sm text-sindoor">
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

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={resend}
              disabled={pending}
              className="font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 disabled:opacity-50"
            >
              {t.auth.resend}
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
              className="text-muted hover:text-ink"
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
