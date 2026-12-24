import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Image as ImageIcon, Info, Lock, Save, ShieldCheck } from "lucide-react";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { NoticeCard, PageHeader } from "@/components/app/profile-bits";
import {
  togglePauseAction,
  updatePhotoVisibilityAction,
  updateVisibilityAction,
} from "@/app/actions/profile";
import { requireViewer } from "@/lib/data/access";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default async function PrivacyPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const { profile } = viewer;
  const isPaused = profile.visibility === "hidden";

  const messages = { privacy_saved: t.privacy.visibilitySaved, invalid: t.common.error };

  const radioClass =
    "flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-shankha p-4 transition-colors hover:border-ink/50 has-[:checked]:border-ink has-[:checked]:bg-mustard-soft/45";

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/me" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader kicker={t.nav.privacy} title={t.privacy.title} subtitle={t.privacy.subtitle} />

      {isPaused ? (
        <NoticeCard
          tone="warning"
          icon={<EyeOff className="size-5 text-ink" aria-hidden />}
          title={t.privacy.pausedNotice}
          body={
            isBn
              ? "প্রোফাইল আবার দৃশ্যমান করলে আপনার কলকাতা পরিকল্পনাও নিশ্চিত হিসেবে গণ্য হবে।"
              : "Making your profile visible again also reconfirms your Kolkata settlement plan."
          }
          action={
            <ActionForm action={togglePauseAction} messages={messages}>
              <input type="hidden" name="action" value="resume" />
              <ActionSubmit variant="dark" size="sm">
                <Eye aria-hidden />
                {t.privacy.resumeButton}
              </ActionSubmit>
            </ActionForm>
          }
        />
      ) : null}

      <div className="mt-5 space-y-5">
        {/* Profile visibility */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <Eye className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{t.privacy.visibilityTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t.privacy.visibilityDesc}</p>
            </div>
          </div>

          <ActionForm action={updateVisibilityAction} messages={messages} className="mt-5 space-y-3">
            <label className={radioClass}>
              <input
                type="radio"
                name="visibility"
                value="visible"
                defaultChecked={profile.visibility === "visible" || profile.visibility === "hidden"}
                className="mt-1 size-4 shrink-0 accent-[#080808]"
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{t.enums.visibility.visible}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  {isBn
                    ? "সব অনুমোদিত সদস্য আপনার প্রোফাইল খুঁজে পাবেন ও দেখতে পারবেন।"
                    : "All approved members can find and view your profile."}
                </span>
              </span>
            </label>
            <label className={radioClass}>
              <input
                type="radio"
                name="visibility"
                value="restricted"
                defaultChecked={profile.visibility === "restricted"}
                className="mt-1 size-4 shrink-0 accent-[#080808]"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Lock className="size-3.5" aria-hidden />
                  {t.privacy.restrictedTitle}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">{t.privacy.restrictedDesc}</span>
              </span>
            </label>
            <p className="flex items-start gap-2 rounded-xl border border-line bg-paper px-3.5 py-3 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {t.privacy.restrictedNote}
            </p>
            <div className="flex justify-end">
              <ActionSubmit>
                <Save aria-hidden />
                {t.privacy.saveVisibility}
              </ActionSubmit>
            </div>
          </ActionForm>
        </Card>

        {/* Photo visibility */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <ImageIcon className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{t.privacy.photoVisibilityTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t.privacy.photoVisibilityDesc}</p>
            </div>
          </div>

          <ActionForm action={updatePhotoVisibilityAction} messages={messages} className="mt-5 space-y-3">
            {(
              [
                { value: "all", label: t.privacy.photosAll },
                { value: "connections", label: t.privacy.photosConnections },
                { value: "hidden", label: t.privacy.photosHidden },
              ] as const
            ).map((option) => (
              <label key={option.value} className={cn(radioClass, "items-center py-3.5")}>
                <input
                  type="radio"
                  name="photoVisibility"
                  value={option.value}
                  defaultChecked={profile.photoVisibility === option.value}
                  className="size-4 shrink-0 accent-[#080808]"
                />
                <span className="text-sm font-semibold text-ink">{option.label}</span>
              </label>
            ))}
            <div className="flex justify-end">
              <ActionSubmit>
                <Save aria-hidden />
                {t.privacy.saveVisibility}
              </ActionSubmit>
            </div>
          </ActionForm>
        </Card>

        {/* Pause */}
        {!isPaused ? (
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
                <EyeOff className="size-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="font-editorial text-xl font-bold text-ink">{t.privacy.pauseTitle}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t.privacy.pauseDesc}</p>
              </div>
            </div>
            <ActionForm action={togglePauseAction} messages={messages} className="mt-5 flex justify-end">
              <input type="hidden" name="action" value="pause" />
              <ActionSubmit variant="outline">
                <EyeOff aria-hidden />
                {t.privacy.pauseButton}
              </ActionSubmit>
            </ActionForm>
          </Card>
        ) : null}

        <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-shankha px-4 py-3.5 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden />
          <p>
            {isBn
              ? "প্রোফাইল ছবি কখনও সর্বজনীন ওয়েব ঠিকানায় রাখা হয় না — শুধু অনুমোদিত সদস্যরাই আপনার প্রাইভেসি সেটিং অনুযায়ী দেখতে পান।"
              : "Profile photos are never stored at public web addresses — only signed-in members can load them, subject to your privacy settings."}
          </p>
        </div>
      </div>
    </div>
  );
}
