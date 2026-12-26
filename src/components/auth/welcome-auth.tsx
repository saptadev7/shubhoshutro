"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Mail, Lock, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import {
  forgotPasswordAction,
  loginWithPasswordAction,
  registerWithPasswordAction,
  resetPasswordAction,
} from "@/app/actions/auth";

type Mode = "welcome" | "register" | "login" | "forgot" | "reset";

export function WelcomeAuth({
  googleEnabled,
  initialMode = "welcome",
  linkToken = null,
}: {
  googleEnabled: boolean;
  initialMode?: Mode;
  linkToken?: string | null;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const initialNotice =
    urlError === "google_link_required"
      ? (isBn
          ? "এই ইমেইল দিয়ে আগে থেকেই একটি অ্যাকাউন্ট আছে। Google লিংক করতে আগে আপনার পাসওয়ার্ড দিয়ে লগ ইন করুন।"
          : "An account with this email already exists. Sign in with your password first to link Google.")
      : null;
  const initialError =
    urlError === "google_failed" || urlError === "google_invalid_state"
      ? (isBn ? "Google সাইন-ইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।" : "Google sign-in failed. Please try again.")
      : urlError === "account_blocked"
        ? (isBn ? "এই অ্যাকাউন্টটি সক্রিয় নয়।" : "This account is not active.")
        : null;
  const [mode, setMode] = useState<Mode>(urlError === "google_link_required" ? "login" : initialMode);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);



  const t = (bn: string, en: string) => (isBn ? bn : en);

  const errText = (code: string) => {
    const map: Record<string, [string, string]> = {
      invalid_email: ["সঠিক ইমেইল ঠিকানা দিন।", "Enter a valid email address."],
      invalid_credentials: ["ইমেইল বা পাসওয়ার্ড সঠিক নয়।", "Incorrect email or password."],
      email_exists: ["এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।", "An account with this email already exists."],
      password_too_short: ["পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।", "Password must be at least 8 characters."],
      password_too_long: ["পাসওয়ার্ডটি খুব বড়।", "Password is too long."],
      password_mismatch: ["পাসওয়ার্ড দুটি মিলছে না।", "Passwords do not match."],
      invalid_or_expired_token: ["লিংকটি মেয়াদোত্তীর্ণ বা অবৈধ। আবার চেষ্টা করুন।", "This link is invalid or expired. Please try again."],
      server_error: ["কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।", "Something went wrong. Please try again."],
      rate_limited: ["অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।", "Too many attempts. Please try again later."],
    };
    const v = map[code];
    return v ? t(v[0], v[1]) : t("কিছু একটা সমস্যা হয়েছে।", "Something went wrong.");
  };

  const onRegister = () => {
    setError(null); setNotice(null);
    startTransition(async () => {
      const res = await registerWithPasswordAction({ email, password, confirmPassword });
      if (!res.ok) {
        if (res.code === "email_exists") {
          setError(errText(res.code));
          setNotice(t("লগ ইন করুন অথবা পাসওয়ার্ড রিসেট করুন।", "You can log in or reset your password."));
        } else {
          setError(errText(res.code));
        }
        return;
      }
      toast.success(t("অ্যাকাউন্ট তৈরি হয়েছে।", "Account created."));
      router.replace(res.redirectTo);
      router.refresh();
    });
  };

  const onLogin = () => {
    setError(null); setNotice(null);
    startTransition(async () => {
      const res = await loginWithPasswordAction({ email, password, linkToken });
      if (!res.ok) { setError(errText(res.code)); return; }
      router.replace(res.redirectTo);
      router.refresh();
    });
  };

  const onForgot = () => {
    setError(null); setNotice(null);
    startTransition(async () => {
      const res = await forgotPasswordAction({ email });
      if (!res.ok) { setError(errText((res as {code:string}).code)); return; }
      setNotice(t("যদি এই ইমেইলে অ্যাকাউন্ট থাকে, পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।", "If an account exists for this email, a password reset link has been sent."));
    });
  };

  const onReset = () => {
    setError(null); setNotice(null);
    const token = searchParams.get("token") || "";
    startTransition(async () => {
      const res = await resetPasswordAction({ token, password, confirmPassword });
      if (!res.ok) { setError(errText(res.code)); return; }
      toast.success(t("পাসওয়ার্ড আপডেট হয়েছে।", "Password updated."));
      router.replace(res.redirectTo);
      router.refresh();
    });
  };

  const googleHref = "/api/auth/google";

  if (mode === "welcome") {
    return (
      <div className="w-full">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sindoor">{t("বিশ্বস্ত হিন্দু বাঙালি বিবাহ মাধ্যম", "Trusted Hindu Bengali Matrimony")}</p>
          <h1 className="mt-3 font-editorial text-3xl font-bold leading-tight text-ink sm:text-4xl">{t("শুভসূত্রে স্বাগতম", "Welcome to Shubhoshutro")}</h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-muted">{t("সম্মানজনক ও নিরাপদভাবে নিজের বা পরিবারের জন্য উপযুক্ত জীবনসঙ্গী খুঁজুন।", "Find a suitable life partner for yourself or your family with dignity and safety.")}</p>
        </div>
        <div className="space-y-3">
          <Button className="w-full" size="lg" onClick={() => { setError(null); setNotice(null); setMode("register"); }}>
            {t("নতুন অ্যাকাউন্ট তৈরি করুন", "Create a new account")}
          </Button>
          <Button className="w-full" size="lg" variant="outline" onClick={() => { setError(null); setNotice(null); setMode("login"); }}>
            {t("আমার অ্যাকাউন্ট আছে", "I already have an account")}
          </Button>
          {googleEnabled ? (
            <a href={googleHref} className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:bg-paper">
              <GoogleIcon />
              {t("Google দিয়ে চালিয়ে যান", "Continue with Google")}
            </a>
          ) : null}
        </div>
        {error ? <p className="mt-4 text-sm text-sindoor" role="alert">{error}</p> : null}
        <p className="mt-8 text-center text-xs leading-relaxed text-muted">
          {t("এগিয়ে গেলে আপনি সম্মত হচ্ছেন ", "By continuing you agree to our ")}
          <Link href="/legal/terms" className="underline underline-offset-2">{t("সেবার শর্তাবলি", "Terms of Service")}</Link>
          {t(" এবং ", " and ")}
          <Link href="/legal/privacy" className="underline underline-offset-2">{t("গোপনীয়তা নীতি", "Privacy Policy")}</Link>
          {t("-এ।", ".")}
        </p>
      </div>
    );
  }

  const back = () => { setError(null); setNotice(null); setMode("welcome"); };

  return (
    <div className="w-full">
      <button type="button" onClick={mode === "reset" ? () => setMode("login") : back} className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t("ফিরে যান", "Back")}
      </button>
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sindoor">{t("শুভসূত্র", "Shubhoshutro")}</p>
        <h1 className="mt-2 font-editorial text-[28px] font-bold leading-tight text-ink">
          {mode === "register" && t("নতুন অ্যাকাউন্ট তৈরি করুন", "Create your account")}
          {mode === "login" && t("আপনার অ্যাকাউন্টে লগ ইন করুন", "Log in to your account")}
          {mode === "forgot" && t("পাসওয়ার্ড রিসেট", "Reset password")}
          {mode === "reset" && t("নতুন পাসওয়ার্ড সেট করুন", "Set a new password")}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {mode === "register" && t("ইমেইল ও পাসওয়ার্ড দিয়ে শুরু করুন। পরে ধাপে ধাপে প্রোফাইল তৈরি করবেন।", "Start with your email and password. You’ll complete your profile step by step.")}
          {mode === "login" && t("আপনার ইমেইল ও পাসওয়ার্ড দিয়ে লগ ইন করুন।", "Sign in with your email and password.")}
          {mode === "forgot" && t("আপনার নিবন্ধিত ইমেইল দিন। আমরা একটি নিরাপদ রিসেট লিংক পাঠাব।", "Enter your registered email. We’ll send a secure reset link.")}
          {mode === "reset" && t("কমপক্ষে ৮ অক্ষরের একটি নতুন পাসওয়ার্ড দিন।", "Choose a new password with at least 8 characters.")}
        </p>
      </div>

      {error ? <div className="mb-4 rounded-xl border border-sindoor/20 bg-[#fff5f5] px-4 py-3 text-sm text-sindoor" role="alert">{error}</div> : null}
      {notice ? <div className="mb-4 rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink">{notice}</div> : null}

      <form onSubmit={(e) => { e.preventDefault(); if (mode === "register") onRegister(); else if (mode === "login") onLogin(); else if (mode === "forgot") onForgot(); else onReset(); }} className="space-y-4">
        {(mode === "register" || mode === "login" || mode === "forgot") && (
          <div>
            <Label htmlFor="email">{t("ইমেইল ঠিকানা", "Email address")}</Label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" placeholder="you@example.com" />
            </div>
          </div>
        )}

        {(mode === "register" || mode === "login" || mode === "reset") && (
          <div>
            <Label htmlFor="password">{mode === "reset" ? t("নতুন পাসওয়ার্ড", "New password") : t("পাসওয়ার্ড", "Password")}</Label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input id="password" type={showPw ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10 pr-10" placeholder={t("কমপক্ষে ৮ অক্ষর", "At least 8 characters")} />
              <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label={t("পাসওয়ার্ড দেখুন", "Show password")}>{showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div>
          </div>
        )}

        {(mode === "register" || mode === "reset") && (
          <div>
            <Label htmlFor="confirmPassword">{t("পাসওয়ার্ড নিশ্চিত করুন", "Confirm password")}</Label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input id="confirmPassword" type={showPw2 ? "text" : "password"} autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="pl-10 pr-10" />
              <button type="button" onClick={() => setShowPw2(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label={t("পাসওয়ার্ড দেখুন", "Show password")}>{showPw2 ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div>
          </div>
        )}

        {mode === "login" && (
          <div className="flex justify-end">
            <button type="button" onClick={() => { setError(null); setNotice(null); setMode("forgot"); }} className="text-sm font-medium text-sindoor underline underline-offset-2">{t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")}</button>
          </div>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {mode === "register" && t("অ্যাকাউন্ট তৈরি করুন", "Create account")}
          {mode === "login" && t("লগ ইন", "Log in")}
          {mode === "forgot" && t("রিসেট লিংক পাঠান", "Send reset link")}
          {mode === "reset" && t("পাসওয়ার্ড আপডেট করুন", "Update password")}
        </Button>
      </form>

      {(mode === "login" || mode === "register") && googleEnabled ? (
        <div className="mt-4">
          <div className="my-4 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />{t("অথবা", "or")}<span className="h-px flex-1 bg-line" /></div>
          <a href={googleHref} className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:bg-paper">
            <GoogleIcon />
            {t("Google দিয়ে চালিয়ে যান", "Continue with Google")}
          </a>
        </div>
      ) : null}

      <div className="mt-6 text-center text-sm text-muted">
        {mode === "register" && (<>{t("আগে থেকেই অ্যাকাউন্ট আছে? ", "Already have an account? ")}<button type="button" onClick={() => { setError(null); setMode("login"); }} className="font-semibold text-ink underline underline-offset-2">{t("লগ ইন করুন", "Log in")}</button></>)}
        {mode === "login" && (<>{t("নতুন এখানে? ", "New here? ")}<button type="button" onClick={() => { setError(null); setMode("register"); }} className="font-semibold text-ink underline underline-offset-2">{t("অ্যাকাউন্ট তৈরি করুন", "Create an account")}</button></>)}
        {mode === "forgot" && (<button type="button" onClick={() => setMode("login")} className="font-semibold text-ink underline underline-offset-2">{t("লগ ইন-এ ফিরে যান", "Back to login")}</button>)}
      </div>

      {mode === "register" && (
        <p className="mt-6 text-center text-xs leading-relaxed text-muted">
          {t("অ্যাকাউন্ট তৈরি করে আপনি সম্মত হচ্ছেন ", "By creating an account you agree to our ")}
          <Link href="/legal/terms" className="underline underline-offset-2">{t("সেবার শর্তাবলি", "Terms")}</Link>{t(" এবং ", " and ")}
          <Link href="/legal/privacy" className="underline underline-offset-2">{t("গোপনীয়তা নীতি", "Privacy Policy")}</Link>{t("-এ।", ".")}
        </p>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"/>
    </svg>
  );
}
