import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { profilePhotos } from "@/db/schema";
import { PhotoManager } from "@/components/app/photo-manager";
import { PageHeader } from "@/components/app/profile-bits";
import { requireViewer } from "@/lib/data/access";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Manage photos" };

export default async function ProfilePhotosPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const photoRows = await db
    .select({
      id: profilePhotos.id,
      status: profilePhotos.status,
      isPrimary: profilePhotos.isPrimary,
      moderationNote: profilePhotos.moderationNote,
    })
    .from(profilePhotos)
    .where(and(eq(profilePhotos.profileId, viewer.profile.id), ne(profilePhotos.status, "removed")))
    .orderBy(desc(profilePhotos.isPrimary), asc(profilePhotos.sortOrder));

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/profile" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader
        kicker={t.nav.myProfile}
        title={isBn ? "ছবি পরিচালনা" : "Manage photos"}
        subtitle={
          isBn
            ? "স্পষ্ট ও সাম্প্রতিক ছবি যোগ করুন। প্রতিটি ছবি অনুমোদনের পর প্রোফাইলে দেখা যায়।"
            : "Add clear, recent portraits. Every photo is reviewed before appearing to members."
        }
      />
      <PhotoManager photos={photoRows} />
    </div>
  );
}
