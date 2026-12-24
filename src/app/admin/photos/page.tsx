import Link from "next/link";
import { Check, ChevronDown, Image as ImageIcon, ShieldAlert, X } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profilePhotos, profiles, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { reviewPhotoAction } from "@/app/actions/admin";
import { formatRelativeTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Photo moderation" };

export default async function AdminPhotosPage() {
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const [pendingRows, reviewedRows] = await Promise.all([
    db
      .select({
        photo: profilePhotos,
        profileId: profiles.id,
        displayName: profiles.displayName,
        phone: users.phone,
      })
      .from(profilePhotos)
      .innerJoin(profiles, eq(profiles.id, profilePhotos.profileId))
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profilePhotos.status, "pending"))
      .orderBy(profilePhotos.createdAt)
      .limit(40),
    db
      .select({
        photo: profilePhotos,
        profileId: profiles.id,
        displayName: profiles.displayName,
      })
      .from(profilePhotos)
      .innerJoin(profiles, eq(profiles.id, profilePhotos.profileId))
      .where(inArray(profilePhotos.status, ["approved", "rejected"]))
      .orderBy(desc(profilePhotos.reviewedAt))
      .limit(12),
  ]);

  const messages = {
    photo_approved: t.admin.photoApproved,
    photo_rejected: t.admin.photoRejected,
    invalid_state: isBn
      ? "ছবিটি ইতিমধ্যেই পর্যালোচনা করা হয়েছে।"
      : "This photo has already been reviewed.",
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
    invalid: t.common.error,
  };

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.photosTitle} subtitle={t.admin.photosSubtitle} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-ink">
          <ImageIcon className="size-4.5 text-sindoor" aria-hidden />
          {isBn ? "পর্যালোচনার অপেক্ষায়" : "Awaiting review"}
          <span className="rounded-full bg-mustard px-2.5 py-0.5 text-xs font-bold text-ink">{pendingRows.length}</span>
        </h2>
        <p className="text-xs text-muted">
          {isBn
            ? "স্পষ্ট ছবি, একা তোলা, চেহারা স্পষ্ট দেখা যায় — তবেই অনুমোদন করুন।"
            : "Approve clear, recent photos of the member alone. Reject group photos, screenshots or unclear images."}
        </p>
      </div>

      {pendingRows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <p className="text-sm font-semibold text-ink">{t.admin.noPendingPhotos}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pendingRows.map(({ photo, profileId, displayName, phone }) => (
            <Card key={photo.id} className="overflow-hidden">
              <a
                href={`/api/media/${photo.id}`}
                target="_blank"
                rel="noreferrer"
                className="block aspect-[4/4.4] overflow-hidden bg-paper"
                title={isBn ? "পূর্ণ আকারে দেখুন" : "Open full size"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/media/${photo.id}`}
                  alt={`${displayName}`}
                  className="size-full object-cover"
                  loading="lazy"
                />
              </a>
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/profiles/${profileId}`}
                      className="text-sm font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-2"
                    >
                      {displayName}
                    </Link>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{phone ? `+91 ${phone}` : "—"}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatRelativeTime(photo.createdAt, locale)}
                  </span>
                </div>

                <div className="rounded-xl border border-line bg-paper/70 px-3 py-2 text-[11px] text-muted">
                  <p className="font-semibold text-ink">
                    {isBn ? "AI যাচাই" : "AI check"}: {photo.analysisStatus} {photo.analysisProvider ? `(${photo.analysisProvider})` : ""}
                  </p>
                  <p className="mt-0.5">
                    {isBn ? "মুখ" : "Faces"}: {photo.faceCount ?? "—"} · {isBn ? "NSFW স্কোর" : "NSFW score"}: {typeof photo.nsfwScore === "number" ? photo.nsfwScore.toFixed(2) : "—"}
                  </p>
                  {photo.analysisSummary ? <p className="mt-1 leading-relaxed">{photo.analysisSummary}</p> : null}
                  {Array.isArray(photo.analysisFlags) && photo.analysisFlags.length > 0 ? (
                    <p className="mt-1 text-sindoor">{(photo.analysisFlags as string[]).join(", ")}</p>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <ActionForm action={reviewPhotoAction} messages={messages}>
                    <input type="hidden" name="photoId" value={photo.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <ActionSubmit size="sm" className="w-full">
                      <Check aria-hidden />
                      {isBn ? "অনুমোদন" : "Approve"}
                    </ActionSubmit>
                  </ActionForm>
                  <details className="group rounded-full border border-sindoor/30 bg-transparent open:rounded-2xl">
                    <summary className="flex h-9 cursor-pointer list-none items-center justify-center gap-1.5 px-3 text-sm font-semibold text-sindoor">
                      <X className="size-4" aria-hidden />
                      {isBn ? "প্রত্যাখ্যান" : "Reject"}
                      <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="border-t border-sindoor/20 p-3">
                      <ActionForm action={reviewPhotoAction} messages={messages} showInline className="space-y-2">
                        <input type="hidden" name="photoId" value={photo.id} />
                        <input type="hidden" name="decision" value="reject" />
                        <label htmlFor={`photo-note-${photo.id}`} className="block text-[11px] font-semibold text-ink">
                          {isBn ? "সদস্যকে কারণ জানান (ঐচ্ছিক)" : "Reason for the member (optional)"}
                        </label>
                        <Input
                          id={`photo-note-${photo.id}`}
                          name="note"
                          maxLength={300}
                          placeholder={
                            isBn ? "যেমন: চেহারা স্পষ্ট নয়, একটু কাছের ছবি দিন" : "e.g. Face is unclear, please upload a closer photo"
                          }
                          className="h-9 bg-shankha text-xs"
                        />
                        <ActionSubmit size="xs" variant="danger" className="w-full">
                          <ShieldAlert aria-hidden />
                          {isBn ? "প্রত্যাখ্যান নিশ্চিত করুন" : "Confirm rejection"}
                        </ActionSubmit>
                      </ActionForm>
                    </div>
                  </details>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {reviewedRows.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-editorial text-xl font-bold text-ink">
            {isBn ? "সম্প্রতি পর্যালোচিত" : "Recently reviewed"}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {reviewedRows.map(({ photo, profileId, displayName }) => (
              <Link
                key={photo.id}
                href={`/profiles/${profileId}`}
                className="group overflow-hidden rounded-2xl border border-line bg-shankha"
              >
                <div className="relative aspect-square overflow-hidden bg-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/media/${photo.id}`}
                    alt={displayName}
                    className="size-full object-cover transition-transform group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <span className="absolute left-2 top-2">
                    <Badge
                      tone={photo.status === "approved" ? "moss" : "sindoor"}
                      className="text-[10px]"
                    >
                      {photo.status === "approved"
                        ? isBn
                          ? "অনুমোদিত"
                          : "Approved"
                        : isBn
                          ? "প্রত্যাখ্যাত"
                          : "Rejected"}
                    </Badge>
                  </span>
                </div>
                <p className="truncate px-3 py-2 text-xs font-semibold text-ink">{displayName}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
