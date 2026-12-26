import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Download,
  FileText,
  Globe,
  Info,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/form";
import { PageHeader } from "@/components/app/profile-bits";
import { PhoneLinkForm } from "@/components/app/phone-link-form";
import { logoutAction, logoutEverywhereAction } from "@/app/actions/auth";
import { changeLocaleAction } from "@/app/actions/locale";
import { deleteAccountAction, updateNotificationPrefsAction } from "@/app/actions/settings";
import { requireViewer } from "@/lib/data/access";
import { formatDate } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const viewer = await requireViewer();
  if (viewer.profile.status === "suspended") redirect("/profile");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const user = viewer.user;

  const copy = {
    title: isBn ? "সেটিংস" : "Settings",
    subtitle: isBn
      ? "ভাষা, সক্রিয় ডিভাইস এবং আপনার অ্যাকাউন্টের নিয়ন্ত্রণ।"
      : "Language, active devices and controls for your account.",
    languageTitle: isBn ? "ভাষা" : "Language",
    languageDesc: isBn
      ? "অ্যাপের ভাষা বেছে নিন। বাংলা আমাদের মূল ভাষা; ইংরেজিতেও সব কিছু পড়া যায়।"
      : "Choose the app language. Bengali is our default; everything is also available in English.",
    languageBn: "বাংলা",
    languageBnHint: isBn ? "বাংলা ইন্টারফেস" : "Bengali interface",
    languageEn: "English",
    languageEnHint: isBn ? "ইংরেজি ইন্টারফেস" : "English interface",
    accountTitle: isBn ? "অ্যাকাউন্ট" : "Account",
    accountDesc: isBn
      ? "আপনার মোবাইল নম্বর ও লগইন সংক্রান্ত তথ্য।"
      : "Your mobile number and sign-in details.",
    phoneLabel: isBn ? "মোবাইল নম্বর" : "Mobile number",
    verified: isBn ? "যাচাইকৃত" : "Verified",
    unverified: isBn ? "যাচাই বাকি" : "Not verified",
    phoneNote: isBn
      ? "আপনার নম্বর কখনও প্রোফাইলে দেখানো হয় না। শুধু লগইন ও জরুরি নিরাপত্তা বার্তার জন্য ব্যবহৃত হয়।"
      : "Your number is never shown on your profile. It is used only for sign-in and essential safety notices.",
    joinedLabel: isBn ? "যোগদানের তারিখ" : "Joined",
    sessionsTitle: isBn ? "ডিভাইস ও সেশন" : "Devices & sessions",
    sessionsDesc: isBn
      ? "এই ডিভাইস থেকে লগআউট করুন, অথবা সব ডিভাইস থেকে একসঙ্গে সেশন বন্ধ করুন।"
      : "Sign out of this device, or end sessions on every device at once.",
    logoutHere: isBn ? "এই ডিভাইস থেকে লগআউট" : "Log out on this device",
    logoutEverywhere: isBn ? "সব ডিভাইস থেকে লগআউট" : "Log out everywhere",
    logoutEverywhereNote: isBn
      ? "সব ডিভাইস থেকে লগআউট করলে আবার মোবাইল নম্বর দিয়ে ঢুকতে হবে।"
      : "Logging out everywhere means you will need to sign in again with your mobile number.",
    legalTitle: isBn ? "নীতিমালা ও আইনি নথি" : "Policies & legal documents",
    terms: isBn ? "ব্যবহারের শর্তাবলি" : "Terms of Use",
    privacy: isBn ? "গোপনীয়তা নীতি" : "Privacy Policy",
    guidelines: isBn ? "কমিউনিটি নির্দেশিকা" : "Community Guidelines",
    legalDraft: isBn
      ? "সদস্যদের জন্য ব্যবহারের শর্তাবলি, গোপনীয়তা নীতি এবং কমিউনিটি নির্দেশিকা এখানে পড়তে পারেন।"
      : "Review our Terms of Use, Privacy Policy, and Community Guidelines.",
    dangerTitle: isBn ? "অ্যাকাউন্ট মুছে ফেলা" : "Delete your account",
    dangerDesc: isBn
      ? "অ্যাকাউন্ট মুছে ফেললে আপনার প্রোফাইল, ছবি, আগ্রহ ও কথোপকথন স্থায়ীভাবে মুছে যাবে এবং অন্যরা আপনার প্রোফাইল আর দেখতে পাবে না। এই কাজটি ফিরিয়ে আনা যায় না।"
      : "Deleting your account permanently erases your profile, photos, interests and conversations, and your profile will no longer be visible to anyone. This cannot be undone.",
    dangerConfirm: isBn
      ? "আমি বুঝেছি যে আমার প্রোফাইল, ছবি ও কথোপকথন স্থায়ীভাবে মুছে যাবে।"
      : "I understand that my profile, photos and conversations will be permanently erased.",
    dangerSubmit: isBn ? "অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলুন" : "Permanently delete my account",
    dangerNote: isBn
      ? "আপনার নিরাপত্তা রিপোর্টের রেকর্ড আইন ও নিরাপত্তার প্রয়োজনে নাম ছাড়া সংরক্ষিত থাকতে পারে।"
      : "Safety reports may be retained without your identifying details where required for legal and safety reasons.",
    privacyLink: t.me.linkPrivacy,
    helpLink: t.me.linkSafety,
    back: t.nav.myProfile,
  };

  const locales: { code: "bn" | "en"; label: string; hint: string }[] = [
    { code: "bn", label: copy.languageBn, hint: copy.languageBnHint },
    { code: "en", label: copy.languageEn, hint: copy.languageEnHint },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/profile" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {copy.back}
      </Link>
      <PageHeader kicker={t.nav.settings} title={copy.title} subtitle={copy.subtitle} />

      <div className="space-y-5">
        {/* Language */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <Globe className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{copy.languageTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{copy.languageDesc}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {locales.map((item) => {
              const active = locale === item.code;
              return (
                <form key={item.code} action={changeLocaleAction}>
                  <input type="hidden" name="locale" value={item.code} />
                  <input type="hidden" name="next" value="/settings" />
                  <button
                    type="submit"
                    aria-pressed={active}
                    className={cn(
                      "flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[10px] border p-4 text-left transition-all active:scale-[0.99]",
                      active
                        ? "border-ink bg-mustard-soft/55 shadow-[inset_6px_0_0_#ffc400]"
                        : "border-line-strong bg-shankha hover:border-ink/50 hover:bg-paper/60",
                    )}
                  >
                    <span>
                      <span className={cn("block text-base font-bold text-ink", item.code === "bn" && "font-bengali")}>
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">{item.hint}</span>
                    </span>
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                        active ? "border-ink bg-ink" : "border-line-strong",
                      )}
                    >
                      {active ? <span className="size-1.5 rounded-full bg-mustard" /> : null}
                    </span>
                  </button>
                </form>
              );
            })}
          </div>
        </Card>

        {/* Account */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <Smartphone className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{copy.accountTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{copy.accountDesc}</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-paper/50 p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{copy.phoneLabel}</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-base font-bold tabular-nums text-ink">
                  {user.phone ? `+91 ${user.phone}` : isBn ? "যুক্ত করা হয়নি" : "Not linked"}
                </span>
                {user.phone && user.phoneVerifiedAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-moss/25 bg-moss-soft px-2 py-0.5 text-[10px] font-semibold text-moss">
                    <BadgeCheck className="size-3" aria-hidden />
                    {copy.verified}
                  </span>
                ) : (
                  <span className="rounded-full border border-line bg-shankha px-2 py-0.5 text-[10px] font-semibold text-muted">
                    {copy.unverified}
                  </span>
                )}
              </dd>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{copy.phoneNote}</p>
              <PhoneLinkForm hasPhone={Boolean(user.phone)} />
            </div>
            <div className="rounded-2xl border border-line bg-paper/50 p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{copy.joinedLabel}</dt>
              <dd className="mt-1 text-base font-bold text-ink">
                {formatDate(user.createdAt, locale, { day: "numeric", month: "long", year: "numeric" })}
              </dd>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/settings/privacy"
                  className="text-xs font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink"
                >
                  {copy.privacyLink}
                </Link>
                <span className="text-xs text-muted">·</span>
                <Link
                  href="/safety"
                  className="text-xs font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink"
                >
                  {copy.helpLink}
                </Link>
              </div>
            </div>
          </dl>
        </Card>

        {/* Notifications */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <Bell className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">
                {isBn ? "নোটিফিকেশন পছন্দ" : "Notification preferences"}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {isBn
                  ? "কীভাবে এবং কী ধরনের সতর্কতা পেতে চান তা নিয়ন্ত্রণ করুন।"
                  : "Control how you receive alerts and protect lock-screen privacy."}
              </p>
            </div>
          </div>
          <ActionForm
            action={updateNotificationPrefsAction}
            messages={{
              prefs_saved: isBn ? "নোটিফিকেশন পছন্দ সংরক্ষিত হয়েছে।" : "Notification preferences saved.",
              unauthorized: t.common.error,
            }}
            className="mt-5 space-y-3"
          >
            <Checkbox
              name="inApp"
              defaultChecked={user.notificationPrefs?.inApp ?? true}
              label={isBn ? "অ্যাপের ভেতরে নোটিফিকেশন" : "In-app notifications"}
            />
            <Checkbox
              name="push"
              defaultChecked={user.notificationPrefs?.push ?? false}
              label={isBn ? "ডিভাইস পুশ নোটিফিকেশন" : "Browser / device push notifications"}
            />
            <Checkbox
              name="email"
              defaultChecked={user.notificationPrefs?.email ?? false}
              label={isBn ? "ইমেইল সারাংশ ও জরুরি আপডেট" : "Email updates for new matches & messages"}
            />
            <Checkbox
              name="hideLockScreenDetails"
              defaultChecked={user.notificationPrefs?.hideLockScreenDetails ?? true}
              label={
                isBn
                  ? "লক-স্ক্রিন প্রিভিউতে প্রেরকের নাম ও ব্যক্তিগত তথ্য গোপন রাখুন"
                  : "Hide sender names and sensitive profile details in lock-screen previews"
              }
            />
            <div className="flex justify-end pt-1">
              <ActionSubmit size="sm">{t.common.save}</ActionSubmit>
            </div>
          </ActionForm>
        </Card>

        {/* Sessions */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <MonitorSmartphone className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{copy.sessionsTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{copy.sessionsDesc}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-paper/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-muted">{copy.logoutEverywhereNote}</p>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line-strong bg-transparent px-4 text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-paper"
                >
                  <LogOut className="size-4" aria-hidden />
                  {copy.logoutHere}
                </button>
              </form>
            </div>
            <form action={logoutEverywhereAction}>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-sindoor/40 px-5 text-sm font-semibold text-sindoor transition-colors hover:border-sindoor hover:bg-sindoor-soft"
              >
                <LogOut className="size-4" aria-hidden />
                {copy.logoutEverywhere}
              </button>
            </form>
          </div>
        </Card>

        {/* Legal */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <FileText className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{copy.legalTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{copy.legalDraft}</p>
            </div>
          </div>
          <ul className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper/40">
            {(
              [
                { slug: "terms", label: copy.terms },
                { slug: "privacy", label: copy.privacy },
                { slug: "guidelines", label: copy.guidelines },
              ] as const
            ).map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/legal/${item.slug}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-shankha"
                >
                  {item.label}
                  <span aria-hidden className="text-muted">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-line bg-paper/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-muted">
              {isBn
                ? "আপনার অ্যাকাউন্ট, প্রোফাইল ও কার্যকলাপের ব্যক্তিগত তথ্য JSON হিসেবে ডাউনলোড করুন।"
                : "Download a copy of your account, profile, and activity data as JSON."}
            </p>
            <a
              href="/api/profile/export"
              download="shubhoshutro-my-data.json"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line-strong bg-shankha px-4 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-paper"
            >
              <Download className="size-3.5" aria-hidden />
              {isBn ? "আমার তথ্য ডাউনলোড করুন" : "Download my data"}
            </a>
          </div>
        </Card>

        {/* Danger zone */}
        <Card className="border-sindoor/30 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-sindoor/25 bg-sindoor-soft text-sindoor">
              <TriangleAlert className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-sindoor">{copy.dangerTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{copy.dangerDesc}</p>
            </div>
          </div>
          <ActionForm
            action={deleteAccountAction}
            messages={{
              confirmation_required: isBn
                ? "মুছে ফেলার আগে নিচের ঘরটি টিক দিন।"
                : "Tick the box below before deleting your account.",
              unauthorized: t.common.error,
            }}
            showInline
            className="mt-5 space-y-4"
          >
            <Checkbox name="confirm" value="yes" required label={copy.dangerConfirm} />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {copy.dangerNote}
              </p>
              <ActionSubmit variant="dangerOutline" size="sm" className="shrink-0">
                <Trash2 aria-hidden />
                {copy.dangerSubmit}
              </ActionSubmit>
            </div>
          </ActionForm>
        </Card>

        <p className="flex items-center justify-center gap-1.5 pb-2 text-[11px] text-muted">
          <ShieldCheck className="size-3.5 text-moss" aria-hidden />
          {isBn
            ? "শুভসূত্র কখনও ফোন করে আপনার OTP বা পাসওয়ার্ড চাইবে না।"
            : "Shubhoshutro will never call you to ask for your OTP or password."}
        </p>
      </div>
    </div>
  );
}
