"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { requestAadhaarOtpAction, verifyAadhaarOtpAction } from "@/app/actions/aadhaar";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form";
import type { IdentityVerificationStatus } from "@/lib/domain/constants";
import { useI18n } from "@/lib/i18n/client";

const COPY = {
  bn: {
    verifiedTitle: "আপনার আধার যাচাই সম্পন্ন হয়েছে",
    verifiedBody:
      "আপনি এখন চ্যাটে যোগাযোগের নম্বর শেয়ার করতে ও দেখতে পারবেন। আপনার আধার নম্বর বা নথি কোথাও সংরক্ষণ বা প্রদর্শিত হয় না — শুধু যাচাইকৃত অবস্থা সংরক্ষিত থাকে।",
    disabledTitle: "আধার যাচাই এই মুহূর্তে বন্ধ আছে",
    disabledBody:
      "দুঃখিত, আধার যাচাই সেবাটি সাময়িকভাবে বন্ধ। এটি ঐচ্ছিক — আপনি সব সুবিধা স্বাভাবিকভাবেই ব্যবহার করতে পারবেন। আপনার দৃশ্যমানতার পছন্দ আগের মতোই সংরক্ষিত আছে।",
    pendingTitle: "আপনার আগের আধার OTP অনুরোধ এখনও অপেক্ষমাণ",
    pendingBody:
      "OTP মেয়াদ শেষ হয়ে থাকলে নিচ থেকে আবার OTP পাঠাতে পারেন। যাচাই সম্পূর্ণ না হওয়া পর্যন্ত আপনার প্রোফাইল আগের মতোই ব্যবহারযোগ্য।",
    consentTitle: "যাচাইয়ের আগে জেনে নিন",
    voluntary:
      "আধার যাচাই সম্পূর্ণ ঐচ্ছিক। যাচাই না করেও আপনি প্রোফাইল তৈরি, খোঁজা, আগ্রহ পাঠানো ও চ্যাট করতে পারবেন।",
    dataUse:
      "আপনার ১২-সংখ্যার আধার নম্বর শুধু OTP অনুরোধের সময় ব্যবহৃত হয় এবং আমাদের সার্ভারে সংরক্ষণ করা হয় না। যাচাই সফল হলে আমরা শুধু ‘যাচাইকৃত’ অবস্থা, সম্মতির সময় ও যাচাইয়ের সময় সংরক্ষণ করি — কোনো আধার নম্বর, নথি বা ছবি নয়।",
    whoSees:
      "অন্য সদস্যরা শুধু দেখতে পান যে আপনি যাচাইকৃত (হ্যাঁ/না)। আধার নম্বর কখনোই কারও কাছে, কোনো এক্সপোর্টে বা বায়োডাটায় দেখা যায় না।",
    alternative:
      "যাচাই না করতে চাইলে কোনো সমস্যা নেই। মোবাইল নম্বর যাচাই ও প্রোফাইল পর্যালোচনা ইতিমধ্যেই আপনার পরিচয়ের আস্থা বাড়ায়।",
    consentCheck:
      "আমি উপরের তথ্য পড়েছি এবং স্বেচ্ছায় আধার যাচাইয়ের জন্য সম্মতি দিচ্ছি।",
    consentButton: "সম্মতি দিয়ে এগিয়ে যান",
    demoBanner:
      "ডেমো মোড: এটি একটি প্রদর্শনী যাচাই। যেকোনো বৈধ ১২-সংখ্যার আধার নম্বর (যেমন 1234 5678 9012) এবং OTP 123456 ব্যবহার করুন। কোনো বাস্তব UIDAI অনুরোধ পাঠানো হবে না।",
    aadhaarLabel: "১২ সংখ্যার আধার নম্বর",
    aadhaarHint:
      "আপনার আধার নম্বর শুভসূত্রের সার্ভারে সংরক্ষণ করা হয় না। শুধু OTP যাচাইয়ের জন্য ব্যবহৃত হয়।",
    sendOtp: "OTP পাঠান",
    otpLabel: "৬ সংখ্যার OTP লিখুন",
    verify: "যাচাই সম্পূর্ণ করুন",
    changeNumber: "আধার নম্বর বদলান",
    sentDemo: "ডেমো মোড: OTP হিসেবে 123456 ব্যবহার করুন।",
    sentReal: "আপনার আধার-নিবন্ধিত মোবাইলে OTP পাঠানো হয়েছে।",
    success: "আধার যাচাই সফল হয়েছে!",
    errInvalidAadhaar: "সঠিক ১২ সংখ্যার আধার নম্বর লিখুন।",
    errInvalidOtp: "OTP মিলছে না। আবার চেষ্টা করুন।",
    errConsent: "এগিয়ে যেতে সম্মতি প্রয়োজন।",
    errDisabled: "আধার যাচাই এই মুহূর্তে বন্ধ আছে।",
    errNotConfigured: "UIDAI যাচাই এখনও কনফিগার করা হয়নি।",
    errGeneric: "দেখা যাচ্ছে কিছু ভুল হয়েছে। আবার চেষ্টা করুন।",
  },
  en: {
    verifiedTitle: "Your Aadhaar verification is complete",
    verifiedBody:
      "You can now share and view contact details in chat. Your Aadhaar number or documents are never stored or shown anywhere — only the verified status is kept.",
    disabledTitle: "Aadhaar verification is currently turned off",
    disabledBody:
      "Sorry, Aadhaar verification is temporarily unavailable. It is optional — you can keep using every feature as usual. Your visibility preference is unchanged.",
    pendingTitle: "Your earlier Aadhaar OTP request is still pending",
    pendingBody:
      "If the OTP has expired, you can request a new one below. Your profile stays fully usable while verification is incomplete.",
    consentTitle: "Before you verify",
    voluntary:
      "Aadhaar verification is completely optional. You can create your profile, browse, send interests and chat without verifying.",
    dataUse:
      "Your 12-digit Aadhaar number is used only to request the OTP and is never stored on our servers. On success we store only the ‘verified’ status, the consent time and the verification time — no Aadhaar number, document or photo.",
    whoSees:
      "Other members only see whether you are verified (yes/no). Your Aadhaar number is never shown to anyone, in exports or in your biodata.",
    alternative:
      "It is fine to decline. Phone verification and profile review already help establish trust in your identity.",
    consentCheck:
      "I have read the information above and give my voluntary consent for Aadhaar verification.",
    consentButton: "Continue with consent",
    demoBanner:
      "Demo mode: this is a simulated verification. Use any valid 12-digit Aadhaar number (e.g. 1234 5678 9012) and OTP 123456. No real UIDAI request is made.",
    aadhaarLabel: "12-digit Aadhaar number",
    aadhaarHint:
      "Your Aadhaar number is never stored on Shubhoshutro. It is used only for the OTP verification step.",
    sendOtp: "Send OTP",
    otpLabel: "Enter 6-digit OTP",
    verify: "Complete verification",
    changeNumber: "Change Aadhaar number",
    sentDemo: "Demo mode: use OTP 123456.",
    sentReal: "OTP sent to your Aadhaar-linked mobile.",
    success: "Aadhaar verified!",
    errInvalidAadhaar: "Enter a valid 12-digit Aadhaar number.",
    errInvalidOtp: "Invalid OTP. Please try again.",
    errConsent: "Consent is required to continue.",
    errDisabled: "Aadhaar verification is currently turned off.",
    errNotConfigured: "UIDAI verification is not configured yet.",
    errGeneric: "Something went wrong. Please try again.",
  },
} as const;

export function AadhaarVerificationForm({
  status,
  consentRecorded,
  configured,
  demoMode,
  enabled,
}: {
  status: IdentityVerificationStatus;
  consentRecorded: boolean;
  configured: boolean;
  demoMode: boolean;
  enabled: boolean;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const c = isBn ? COPY.bn : COPY.en;
  const router = useRouter();
  const [step, setStep] = useState<"consent" | "aadhaar" | "otp">(
    status === "verified" || !enabled ? "consent" : consentRecorded ? "aadhaar" : "consent",
  );
  const [consent, setConsent] = useState(consentRecorded);
  const [aadhaar, setAadhaar] = useState("");
  const [txnId, setTxnId] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (status === "verified") {
    return (
      <Alert tone="success" className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-bold">{c.verifiedTitle}</p>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{c.verifiedBody}</p>
        </div>
      </Alert>
    );
  }

  if (!enabled) {
    return (
      <Alert tone="warning">
        <p className="font-bold">{c.disabledTitle}</p>
        <p className="mt-1 text-xs leading-relaxed">{c.disabledBody}</p>
      </Alert>
    );
  }

  if (!configured && !demoMode) {
    return (
      <Alert tone="warning">
        <p className="font-bold">
          {isBn ? "UIDAI যাচাই সংযোগ প্রক্রিয়াধীন" : "Official UIDAI integration pending configuration"}
        </p>
        <p className="mt-1 text-xs leading-relaxed">
          {isBn
            ? "আপনি এখনই প্রোফাইল তৈরি করতে ও ম্যাচ দেখতে পারবেন। UIDAI সেবা সক্রিয় হলে এখানেই যাচাই সম্পন্ন করতে পারবেন।"
            : "You can continue browsing and matching freely. Once UIDAI e-KYC keys are active, you can complete verification here."}
        </p>
      </Alert>
    );
  }

  const formatDigits = (raw: string) => {
    const clean = raw.replace(/\D/g, "").slice(0, 12);
    return clean.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  };

  const mapError = (code: string) => {
    switch (code) {
      case "invalid_aadhaar":
        return c.errInvalidAadhaar;
      case "invalid_otp":
        return c.errInvalidOtp;
      case "consent_required":
        return c.errConsent;
      case "disabled":
        return c.errDisabled;
      case "not_configured":
        return c.errNotConfigured;
      default:
        return c.errGeneric;
    }
  };

  const handleRequestOtp = () => {
    setError(null);
    startTransition(async () => {
      const res = await requestAadhaarOtpAction(aadhaar, consent);
      if (!res.ok) {
        setError(mapError(res.code));
        if (res.code === "consent_required") setStep("consent");
        return;
      }
      setTxnId(res.txnId);
      setStep("otp");
      if (res.demoMode) toast.message(c.sentDemo);
      else toast.success(c.sentReal);
    });
  };

  const handleVerifyOtp = () => {
    setError(null);
    startTransition(async () => {
      const res = await verifyAadhaarOtpAction(txnId, otp, consent);
      if (!res.ok) {
        setError(mapError(res.code));
        return;
      }
      toast.success(c.success);
      router.push("/home");
      router.refresh();
    });
  };

  if (step === "consent") {
    return (
      <div className="space-y-4">
        {status === "pending" ? (
          <Alert tone="info">
            <p className="text-sm font-bold">{c.pendingTitle}</p>
            <p className="mt-1 text-xs leading-relaxed">{c.pendingBody}</p>
          </Alert>
        ) : null}
        <div className="rounded-2xl border border-line bg-paper/70 p-4">
          <p className="text-sm font-bold text-ink">{c.consentTitle}</p>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink/85">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
              <span>{c.voluntary}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
              <span>{c.dataUse}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
              <span>{c.whoSees}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
              <span>{c.alternative}</span>
            </li>
          </ul>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-shankha p-4 has-[:checked]:border-ink has-[:checked]:bg-mustard-soft/40">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[#080808]"
          />
          <span className="text-xs font-semibold leading-relaxed text-ink">{c.consentCheck}</span>
        </label>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={!consent || pending}
          onClick={() => {
            setError(null);
            setStep("aadhaar");
          }}
        >
          <ShieldCheck aria-hidden />
          {c.consentButton}
        </Button>
      </div>
    );
  }

  return step === "aadhaar" ? (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleRequestOtp();
      }}
      className="space-y-4"
    >
      {status === "pending" ? (
        <Alert tone="info">
          <p className="text-sm font-bold">{c.pendingTitle}</p>
          <p className="mt-1 text-xs leading-relaxed">{c.pendingBody}</p>
        </Alert>
      ) : null}
      {demoMode ? (
        <Alert tone="warning">
          <p className="text-xs font-semibold leading-relaxed">{c.demoBanner}</p>
        </Alert>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="aadhaar-number" required>
          {c.aadhaarLabel}
        </Label>
        <Input
          id="aadhaar-number"
          inputMode="numeric"
          autoComplete="off"
          placeholder="XXXX XXXX XXXX"
          value={aadhaar}
          onChange={(e) => setAadhaar(formatDigits(e.target.value))}
          maxLength={14}
          className="font-mono tracking-[0.15em]"
        />
        <p className="text-xs leading-relaxed text-muted">{c.aadhaarHint}</p>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending || aadhaar.replace(/\D/g, "").length !== 12}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />}
        {c.sendOtp}
      </Button>

      {consentRecorded ? null : (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setStep("consent");
          }}
          className="min-h-11 w-full text-center text-sm font-medium text-muted hover:text-ink"
        >
          {isBn ? "সম্মতির তথ্যে ফিরে যান" : "Back to consent details"}
        </button>
      )}
    </form>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleVerifyOtp();
      }}
      className="space-y-4"
    >
      {demoMode ? (
        <Alert tone="warning">
          <p className="text-xs font-semibold leading-relaxed">{c.demoBanner}</p>
        </Alert>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="aadhaar-otp" required>
          {c.otpLabel}
        </Label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id="aadhaar-otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            maxLength={6}
            className="pl-10 text-center text-xl font-bold tracking-[0.5em]"
          />
        </div>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending || otp.length !== 6}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
        {c.verify}
      </Button>

      <button
        type="button"
        onClick={() => {
          setStep("aadhaar");
          setOtp("");
          setError(null);
        }}
        className="min-h-11 w-full text-center text-sm font-medium text-muted hover:text-ink"
      >
        {c.changeNumber}
      </button>
    </form>
  );
}
