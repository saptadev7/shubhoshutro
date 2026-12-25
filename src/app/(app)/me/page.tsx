import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  HeartHandshake,
  ListChecks,
  MapPin,
  Pencil,
  Settings,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, profilePhotos, verifications } from "@/db/schema";
import { PhotoManager } from "@/components/app/photo-manager";
import { NoticeCard, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { confirmSettlementAction, submitVerificationAction } from "@/app/actions/profile";
import { getViewer, locationLabel } from "@/lib/data/access";
import { MAX_PHOTOS_PER_PROFILE } from "@/lib/domain/constants";
import { calculateAge, formatDate } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default async function MePage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const { profile, prefs, location, user } = viewer;
  const db = await getDb();

  const [photoRows, allLocations, verificationRows] = await Promise.all([
    db
      .select({
        id: profilePhotos.id,
        status: profilePhotos.status,
        isPrimary: profilePhotos.isPrimary,
        moderationNote: profilePhotos.moderationNote,
        sortOrder: profilePhotos.sortOrder,
      })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, profile.id), ne(profilePhotos.status, "removed")))
      .orderBy(desc(profilePhotos.isPrimary), asc(profilePhotos.sortOrder)),
    db.select().from(locations),
    db
      .select()
      .from(verifications)
      .where(eq(verifications.profileId, profile.id))
      .orderBy(desc(verifications.createdAt)),
  ]);
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (id: string) => {
    const row = locMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const photos = photoRows.map((row) => ({
    id: row.id,
    status: row.status,
    isPrimary: row.isPrimary,
    moderationNote: row.moderationNote,
  }));
  const approvedCount = photoRows.filter((row) => row.status === "approved").length;

  const statusNotice =
    profile.status === "pending"
      ? { tone: "warning" as const, title: t.me.statusNoticePending }
      : profile.status === "approved"
        ? { tone: "success" as const, title: t.me.statusNoticeApproved }
        : profile.status === "rejected"
          ? { tone: "danger" as const, title: t.me.statusNoticeRejected }
          : profile.status === "suspended"
            ? { tone: "danger" as const, title: t.me.statusNoticeSuspended }
            : null;

  const quickLinks = [
    { href: "/me/preferences", title: t.me.linkPreferences, desc: t.me.linkPreferencesDesc, icon: ListChecks },
    { href: "/me/privacy", title: t.me.linkPrivacy, desc: t.me.linkPrivacyDesc, icon: ShieldCheck },
    {
      href: "/me/recent",
      title: isBn ? "সম্প্রতি দেখা প্রোফাইল" : "Recently viewed",
      desc: isBn ? "আপনি যে প্রোফাইলগুলো দেখেছেন (ব্যক্তিগত)" : "Private list of profiles you opened",
      icon: Clock,
    },
    { href: "/family", title: t.me.linkFamily, desc: t.me.linkFamilyDesc, icon: UsersRound },
    { href: "/me/settings", title: t.me.linkSettings, desc: t.me.linkSettingsDesc, icon: Settings },
    { href: "/safety", title: t.me.linkSafety, desc: t.me.linkSafetyDesc, icon: HeartHandshake },
  ];

  const settlementAreas = profile.settlementAreaIds.map(locLabel).filter(Boolean);
  const age = calculateAge(profile.dateOfBirth);

  return (
    <div>
      <PageHeader
        kicker={t.nav.myProfile}
        title={t.me.title}
        subtitle={t.me.subtitle}
        actions={
          <>
            <Link href="/me/biodata" className={buttonVariants({ variant: "outline", size: "sm" })}>
              {isBn ? "বায়োডাটা" : "Biodata"}
            </Link>
            <Link href={`/profiles/${profile.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Eye aria-hidden />
              {t.me.previewProfile}
            </Link>
            <Link href="/me/edit" className={buttonVariants({ size: "sm" })}>
              <Pencil aria-hidden />
              {t.me.editProfile}
            </Link>
          </>
        }
      />

      {statusNotice ? (
        <div className="mb-5 space-y-3">
          <NoticeCard
            tone={statusNotice.tone}
            icon={
              profile.status === "approved" ? (
                <CheckCircle2 className="size-5 text-moss" aria-hidden />
              ) : (
                <ShieldCheck className="size-5" aria-hidden />
              )
            }
            title={statusNotice.title}
            body={
              profile.status === "pending"
                ? t.home.pendingTime
                : profile.status === "rejected" && profile.rejectionReason
                  ? profile.rejectionReason
                  : profile.status === "draft"
                    ? t.home.welcomeCardBody
                    : undefined
            }
            action={
              profile.status === "draft" ? (
                <Link href="/onboarding" className={buttonVariants({ variant: "dark", size: "sm" })}>
                  {t.home.completeNow}
                </Link>
              ) : profile.status === "rejected" ? (
                <Link href="/me/edit" className={buttonVariants({ variant: "danger", size: "sm" })}>
                  {t.me.editProfile}
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="space-y-5">
          <PhotoManager photos={photos} />

          {/* Profile summary */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-ink">
                  {profile.displayName}
                  <span className="ml-2 font-sans text-base font-medium text-muted">{age}</span>
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin className="size-3.5 shrink-0" aria-hidden />
                  {profile.livesInKolkata && location
                    ? locationLabel(location, locale)
                    : profile.livesInKolkata
                      ? profile.currentCity
                      : `${t.profile.livesElsewhere.replace("{city}", profile.currentCity || "—")}`}
                </p>
              </div>
              <Badge
                tone={
                  profile.status === "approved"
                    ? "moss"
                    : profile.status === "pending"
                      ? "mustard"
                      : profile.status === "rejected" || profile.status === "suspended"
                        ? "sindoor"
                        : "neutral"
                }
              >
                {t.me.statusLabel}: {t.enums.profileStatus[profile.status]}
              </Badge>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-semibold text-ink">
                    {isBn
                      ? `প্রোফাইলের তথ্য: ${profile.completeness}%`
                      : `Profile details: ${profile.completeness}%`}
                  </span>
                  <span className="text-xs font-medium text-muted">
                    {isBn
                      ? `ছবি: ${photos.length} / ${MAX_PHOTOS_PER_PROFILE}`
                      : `Photographs: ${photos.length} of ${MAX_PHOTOS_PER_PROFILE}`}
                  </span>
                </div>
                <Link href="/me/edit" className="text-xs font-bold text-ink underline decoration-mustard decoration-2 underline-offset-2">
                  {t.common.edit}
                </Link>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full border border-ink/10 bg-paper">
                <div
                  className={cn("h-full rounded-full", profile.completeness >= 80 ? "bg-moss" : "bg-mustard")}
                  style={{ width: `${Math.max(4, Math.min(100, profile.completeness))}%` }}
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">{t.home.welcomeCardBody}</p>
            </div>

            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-line pt-4">
              <Badge tone={user.phoneVerifiedAt ? "moss" : "neutral"}>
                <BadgeCheck className="size-3" aria-hidden />
                {t.profile.phoneVerifiedNote}
              </Badge>
              <Badge tone={approvedCount > 0 ? "moss" : "neutral"}>
                {t.profile.reviewedPhoto}: {approvedCount}
              </Badge>
              {profile.qualification ? <Badge>{t.enums.education[profile.qualification]}</Badge> : null}
              {profile.occupation ? <Badge>{profile.occupation}</Badge> : null}
            </div>
          </Card>

          {/* Kolkata plan */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-ink">{t.profile.kolkataTitle}</h2>
                <p className="mt-1 text-sm text-muted">{t.enums.timeline[profile.settlementTimeline]}</p>
              </div>
              <Link href="/me/edit" className={buttonVariants({ variant: "outline", size: "xs" })}>
                <Pencil aria-hidden />
                {t.common.edit}
              </Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {settlementAreas.length > 0 ? (
                settlementAreas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-mustard-soft px-3 py-1.5 text-xs font-semibold text-ink"
                  >
                    <MapPin className="size-3" aria-hidden />
                    {area}
                  </span>
                ))
              ) : (
                <p className="text-sm text-muted">{isBn ? "এখনও কোনো এলাকা বেছে নেওয়া হয়নি।" : "No areas selected yet."}</p>
              )}
            </div>
            {prefs.preferredAreaIds.length > 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                {t.profile.preferencesTitle}: {prefs.preferredAreaIds.map(locLabel).filter(Boolean).join(", ")}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-3">
              <p className="text-xs text-muted">
                {profile.lastSettlementConfirmedAt
                  ? `${isBn ? "শেষ নিশ্চিত করেছেন" : "Last confirmed"}: ${formatDate(profile.lastSettlementConfirmedAt, locale)}`
                  : isBn
                    ? "আপনার পরিকল্পনা এখনও নিশ্চিত করা হয়নি।"
                    : "You have not reconfirmed your plan yet."}
              </p>
              <ActionForm
                action={confirmSettlementAction}
                messages={{ settlement_confirmed: isBn ? "ধন্যবাদ — আপনার পরিকল্পনা নিশ্চিত হয়েছে।" : "Thank you — your plan is confirmed." }}
              >
                <ActionSubmit variant="outline" size="xs">
                  <CheckCircle2 aria-hidden />
                  {isBn ? "এখনও একই আছে" : "Still the same"}
                </ActionSubmit>
              </ActionForm>
            </div>
          </Card>

          {/* Verifications */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-editorial text-xl font-bold text-ink">
              {isBn ? "পরিচয় ও তথ্য যাচাই" : "Trust & Verification"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {isBn
                ? "প্রতিটি যাচাই আলাদাভাবে দেখানো হয় — যেমন পরিচয়, শিক্ষা বা পেশা।"
                : "Each badge reflects only the specific check completed — identity, photo, education, or profession."}
            </p>
            {verificationRows.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {verificationRows.map((v) => (
                  <Badge
                    key={v.id}
                    tone={v.status === "approved" ? "moss" : v.status === "rejected" ? "sindoor" : "mustard"}
                  >
                    {v.type}: {v.status}
                  </Badge>
                ))}
              </div>
            ) : null}
            <ActionForm
              action={submitVerificationAction}
              showInline
              messages={{
                verification_submitted: isBn ? "যাচাইয়ের অনুরোধ পাঠানো হয়েছে।" : "Verification request submitted for review.",
                already_pending: isBn ? "এই ধরনের যাচাই আগে থেকেই অপেক্ষমাণ।" : "A verification of this type is already pending.",
                already_approved: isBn ? "এই ধরনের যাচাই ইতিমধ্যেই অনুমোদিত।" : "This verification is already approved.",
                method_required: isBn ? "যাচাইয়ের তথ্য বা নথির বিবরণ লিখুন।" : "Please describe the verification method or reference.",
                invalid: t.common.error,
                unauthorized: t.common.error,
              }}
              className="mt-4 grid gap-2.5 sm:grid-cols-[160px_1fr_auto]"
            >
              <Select name="type" defaultValue="identity" className="h-10 text-xs">
                <option value="identity">{isBn ? "পরিচয়পত্র" : "Identity"}</option>
                <option value="photo">{isBn ? "সেলফি / ছবি" : "Selfie / Photo"}</option>
                <option value="education">{isBn ? "শিক্ষাগত যোগ্যতা" : "Education"}</option>
                <option value="profession">{isBn ? "পেশা" : "Profession"}</option>
              </Select>
              <Input
                name="method"
                required
                maxLength={100}
                placeholder={isBn ? "যেমন: আধার / পাসপোর্ট / ডিগ্রি / অফিস ইমেইল" : "e.g. Aadhaar / Passport / Degree / Work email"}
                className="h-10 text-xs"
              />
              <ActionSubmit size="sm" variant="dark">
                {isBn ? "অনুরোধ পাঠান" : "Submit"}
              </ActionSubmit>
            </ActionForm>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sindoor">{t.me.quickLinks}</p>
            </div>
            <ul className="divide-y divide-line">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center gap-3.5 px-5 py-4 transition-colors hover:bg-paper/60"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink transition-colors group-hover:border-ink group-hover:bg-mustard">
                      <item.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink">{item.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted">{item.desc}</span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <div className="rounded-3xl border border-ink bg-ink p-5 text-shankha">
            <Sparkles className="size-5 text-mustard" aria-hidden />
            <p className="mt-3 font-editorial text-lg font-bold leading-snug">
              {isBn ? "আপনার প্রোফাইল যত সম্পূর্ণ, তত ভালো প্রস্তাব।" : "A complete profile gets more thoughtful responses."}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-shankha/65">
              {isBn
                ? "পরিচিতি, পরিবারের বিবরণ, ছবি ও কলকাতার পরিকল্পনা হালনাগাদ রাখুন।"
                : "Keep your about section, family details, photos and Kolkata plan up to date."}
            </p>
            <Link href="/me/edit" className={buttonVariants({ variant: "inverse", size: "sm", className: "mt-4" })}>
              {t.me.editProfile}
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
