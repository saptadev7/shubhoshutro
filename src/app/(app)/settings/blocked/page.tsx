import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, ShieldAlert, ShieldCheck } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { blocks, hiddenProfiles, locations, profiles } from "@/db/schema";
import { unblockProfileAction, unhideProfileAction } from "@/app/actions/interests";
import { Avatar, EmptyState, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { AppRow, AppSection, Card } from "@/components/ui/card";
import { locationLabel, requireViewer } from "@/lib/data/access";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Blocked & hidden profiles" };

export default async function BlockedProfilesPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const [blockRows, hiddenRows, allLocations] = await Promise.all([
    db
      .select({ targetProfileId: blocks.blockedProfileId, createdAt: blocks.createdAt })
      .from(blocks)
      .where(eq(blocks.blockerProfileId, viewer.profile.id))
      .orderBy(desc(blocks.createdAt)),
    db
      .select({ targetProfileId: hiddenProfiles.hiddenProfileId, createdAt: hiddenProfiles.createdAt })
      .from(hiddenProfiles)
      .where(eq(hiddenProfiles.profileId, viewer.profile.id))
      .orderBy(desc(hiddenProfiles.createdAt)),
    db.select().from(locations),
  ]);

  const ids = Array.from(
    new Set([...blockRows.map((r) => r.targetProfileId), ...hiddenRows.map((r) => r.targetProfileId)]),
  );

  const profileRows =
    ids.length > 0 ? await db.select().from(profiles).where(inArray(profiles.id, ids)) : [];

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const locMap = new Map(allLocations.map((l) => [l.id, l]));

  const locText = (p: (typeof profileRows)[number]) => {
    if (p.livesInKolkata && p.currentLocalityId) {
      const row = locMap.get(p.currentLocalityId);
      if (row) return locationLabel(row, locale);
    }
    return p.currentCity || (isBn ? "কলকাতা" : "Kolkata");
  };

  const messages = {
    unblocked: isBn ? "প্রোফাইল আনব্লক করা হয়েছে।" : "Profile unblocked.",
    unhidden: isBn ? "প্রোফাইল আবার দেখানো হবে।" : "Profile unhidden.",
    invalid: t.common.error,
    unauthorized: t.common.error,
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/settings/privacy" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.privacy}
      </Link>
      <PageHeader
        kicker={t.nav.privacy}
        title={isBn ? "ব্লক ও লুকানো প্রোফাইল" : "Blocked & hidden profiles"}
        subtitle={
          isBn
            ? "আপনি যে প্রোফাইলগুলো ব্লক বা আড়াল করেছেন তা এখানে দেখতে ও সরাতে পারবেন।"
            : "Review profiles you have blocked or hidden, and restore them anytime."
        }
      />

      {blockRows.length === 0 && hiddenRows.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="size-5" aria-hidden />}
          title={isBn ? "কোনো ব্লক বা লুকানো প্রোফাইল নেই" : "No blocked or hidden profiles"}
          body={
            isBn
              ? "কোনো প্রোফাইল ব্লক বা আড়াল করলে তা এখানে তালিকাভুক্ত হবে।"
              : "Any profile you block or hide from discovery will appear here."
          }
        />
      ) : (
        <div className="space-y-6">
          {blockRows.length > 0 ? (
            <Card className="p-5 sm:p-6">
              <AppSection title={isBn ? `ব্লক করা (${blockRows.length})` : `Blocked (${blockRows.length})`}>
                {blockRows.map((row) => {
                  const p = profileMap.get(row.targetProfileId);
                  if (!p) return null;
                  return (
                    <AppRow
                      key={p.id}
                      label={`${calculateAge(p.dateOfBirth)} · ${locText(p)}`}
                      value={
                        <span className="flex items-center gap-2.5">
                          <Avatar name={p.displayName} className="size-8 text-xs" />
                          <span>{p.displayName}</span>
                        </span>
                      }
                      action={
                        <ActionForm action={unblockProfileAction} messages={messages}>
                          <input type="hidden" name="targetProfileId" value={p.id} />
                          <ActionSubmit variant="outline" size="sm">
                            <ShieldAlert className="size-3.5" aria-hidden />
                            {isBn ? "আনব্লক করুন" : "Unblock"}
                          </ActionSubmit>
                        </ActionForm>
                      }
                    />
                  );
                })}
              </AppSection>
            </Card>
          ) : null}

          {hiddenRows.length > 0 ? (
            <Card className="p-5 sm:p-6">
              <AppSection title={isBn ? `আড়াল করা (${hiddenRows.length})` : `Hidden (${hiddenRows.length})`}>
                {hiddenRows.map((row) => {
                  const p = profileMap.get(row.targetProfileId);
                  if (!p) return null;
                  return (
                    <AppRow
                      key={p.id}
                      label={`${calculateAge(p.dateOfBirth)} · ${locText(p)}`}
                      value={
                        <span className="flex items-center gap-2.5">
                          <Avatar name={p.displayName} className="size-8 text-xs" />
                          <span>{p.displayName}</span>
                        </span>
                      }
                      action={
                        <ActionForm action={unhideProfileAction} messages={messages}>
                          <input type="hidden" name="targetProfileId" value={p.id} />
                          <ActionSubmit variant="outline" size="sm">
                            <Eye className="size-3.5" aria-hidden />
                            {isBn ? "আবার দেখুন" : "Unhide"}
                          </ActionSubmit>
                        </ActionForm>
                      }
                    />
                  );
                })}
              </AppSection>
            </Card>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-[10px] border border-line bg-shankha px-4 py-3 text-xs leading-relaxed text-muted">
            <EyeOff className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden />
            <p>
              {isBn
                ? "ব্লক তুললে আগের কথোপকথন স্বয়ংক্রিয়ভাবে চালু হয় না — তবে আবার অনুসন্ধানে প্রোফাইলটি দেখতে পাবেন।"
                : "Unblocking does not reopen previously closed chats, but allows you to see the profile in discovery again."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
