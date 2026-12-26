"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { requestAadhaarOtpAction, verifyAadhaarOtpAction } from "@/app/actions/aadhaar";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";

export function AadhaarVerificationForm({
  isVerified,
  configured,
  demoMode,
}: {
  isVerified: boolean;
  configured: boolean;
  demoMode: boolean;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [step, setStep] = useState<"aadhaar" | "otp">("aadhaar");
  const [aadhaar, setAadhaar] = useState("");
  const [txnId, setTxnId] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (isVerified) {
    return (
      <Alert tone="success" className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-bold">
            {isBn ? "আপনার আধার যাচাই সম্পন্ন হয়েছে" : "Your Aadhaar verification is complete"}
          </p>
          <p className="mt-1 text-xs opacity-90">
            {isBn
              ? "এখন আপনি চ্যাটে যোগাযোগের নম্বর শেয়ার করতে ও দেখতে পারবেন। এই তথ্য আপনার প্রোফাইলে দেখানো হয় না।"
              : "You can now share and view contact details in chat. Your verification is never shown as a public badge."}
          </p>
        </div>
      </Alert>
    );
  }

  if (!configured && !demoMode) {
    return (
      <Alert tone="warning">
        <p className="font-bold">
          {isBn ? "UIDAI যাচাই সংযোগ প্রক্রিয়াধীন" : "Official UIDAI integration pending configuration"}
        </p>
        <p className="mt-1 text-xs">
          {isBn
            ? "আপনি এখনই প্রোফাইল তৈরি করতে ও ম্যাচ দেখতে পারবেন। UIDAI সেবা সক্রিয় হলে এখানেই যাচাই সম্পন্ন করতে পারবেন।"
            : "You can continue browsing and matching freely. Once UIDAI e-KYC keys are active, you can complete verification here to unlock contact sharing."}
        </p>
      </Alert>
    );
  }

  const formatDigits = (raw: string) => {
    const clean = raw.replace(/\D/g, "").slice(0, 12);
    return clean.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  };

  const handleRequestOtp = () => {
    setError(null);
    startTransition(async () => {
      const res = await requestAadhaarOtpAction(aadhaar);
      if (!res.ok) {
        setError(
          res.code === "invalid_aadhaar"
            ? isBn
              ? "সঠিক ১২ সংখ্যার আধার নম্বর লিখুন।"
              : "Enter a valid 12-digit Aadhaar number."
            : res.code === "not_configured"
              ? isBn
                ? "UIDAI সেবা এখনও কনফিগার করা হয়নি।"
                : "UIDAI verification is not configured yet."
              : isBn
                ? "OTP পাঠানো যায়নি। আবার চেষ্টা করুন।"
                : "Could not request UIDAI OTP. Please try again.",
        );
        return;
      }
      setTxnId(res.txnId);
      setStep("otp");
      if (res.demoMode) {
        toast.message(isBn ? "ডেমো মোড: OTP হিসেবে 123456 ব্যবহার করুন।" : "Demo mode: use OTP 123456.");
      } else {
        toast.success(isBn ? "আধার নিবন্ধিত মোবাইলে OTP পাঠানো হয়েছে।" : "OTP sent to your Aadhaar-linked mobile.");
      }
    });
  };

  const handleVerifyOtp = () => {
    setError(null);
    startTransition(async () => {
      const res = await verifyAadhaarOtpAction(txnId, otp);
      if (!res.ok) {
        setError(
          res.code === "invalid_otp"
            ? isBn
              ? "OTP মিলছে না। আবার চেষ্টা করুন।"
              : "Invalid OTP. Please try again."
            : isBn
              ? "যাচাই সম্পন্ন করা যায়নি।"
              : "Could not complete verification.",
        );
        return;
      }
      toast.success(isBn ? "আধার যাচাই সফল হয়েছে!" : "Aadhaar verified!");
      router.refresh();
    });
  };

  return step === "aadhaar" ? (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleRequestOtp();
      }}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <Label htmlFor="aadhaar-number" required>
          {isBn ? "১২ সংখ্যার আধার নম্বর" : "12-digit Aadhaar number"}
        </Label>
        <Input
          id="aadhaar-number"
          inputMode="numeric"
          autoComplete="off"
          placeholder="XXXX XXXX XXXX"
          value={aadhaar}
          onChange={(e) => setAadhaar(formatDigits(e.target.value))}
          maxLength={14}
          className="tracking-[0.15em] font-mono"
        />
        <p className="text-xs text-muted">
          {isBn
            ? "আপনার আধার নম্বর শুভসূত্রের সার্ভারে সংরক্ষণ করা হয় না। শুধু UIDAI OTP যাচাইয়ের জন্য ব্যবহৃত হয়।"
            : "Your Aadhaar number is never stored on Shubhoshutro. It is passed directly for UIDAI OTP verification."}
        </p>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending || aadhaar.replace(/\D/g, "").length !== 12}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />}
        {isBn ? "UIDAI OTP পাঠান" : "Send UIDAI OTP"}
      </Button>
    </form>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleVerifyOtp();
      }}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <Label htmlFor="aadhaar-otp" required>
          {isBn ? "৬ সংখ্যার UIDAI OTP লিখুন" : "Enter 6-digit UIDAI OTP"}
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
        {isBn ? "যাচাই সম্পন্ন করুন" : "Verify Aadhaar"}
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
        {isBn ? "নম্বর বদলান" : "Change Aadhaar number"}
      </button>
    </form>
  );
}
