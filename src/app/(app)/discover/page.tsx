import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftRight, ArrowRight, BookmarkPlus, MapPin, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profilePhotos, savedSearches } from "@/db/schema";
import { LockedProfileCard, ProfileCard } from "@/components/app/profile-card";
import { EmptyState, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Label, Select } from "@/components/ui/form";
import { saveSearchAction } from "@/app/actions/discover";
import {
  getActiveLocations,
  getCandidatePool,
  getViewer,
  locationLabel,
  toMatchProfile,
  viewerDiscoveryParty,
} from "@/lib/data/access";
import { computeCompatibility, passesVisibilityFilters } from "@/lib/domain/matching";
import {
  DIETS,
  EDUCATION_LEVELS,
  KOLKATA_ZONES,
  MARITAL_STATUSES,
  isOneOf,
  type KolkataZone,
} from "@/lib/domain/constants";
import { calculateAge, isWithinDays } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 9;
const NEW_MEMBER_DAYS = 14;

type RawParams = Record<string, string | string[] | undefined>;

function pick(params: RawParams, key: string): string {
  const value = params[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const { profile, prefs, location } = viewer;
  const raw = await searchParams;

  const q = pick(raw, "q").trim().slice(0, 80);
  const minAgeRaw = pick(raw, "minAge");
  const maxAgeRaw = pick(raw, "maxAge");
  const zone = isOneOf(pick(raw, "zone"), KOLKATA_ZONES) ? (pick(raw, "zone") as KolkataZone) : "";
  const localityId = pick(raw, "locality");
  const settleOnly = pick(raw, "settle") === "1";
  const marital = isOneOf(pick(raw, "marital"), MARITAL_STATUSES) ? pick(raw, "marital") : "";
  const education = isOneOf(pick(raw, "education"), EDUCATION_LEVELS) ? pick(raw, "education") : "";
  const diet = isOneOf(pick(raw, "diet"), DIETS) ? pick(raw, "diet") : "";
  const sort = pick(raw, "sort") === "newest" ? "newest" : "relevance";
  const page = Math.max(1, Number.parseInt(pick(raw, "page") || "1", 10) || 1);

  const minAge = Number.parseInt(minAgeRaw, 10);
  const maxAge = Number.parseInt(maxAgeRaw, 10);
  const hasMinAge = Number.isFinite(minAge) && minAge >= 18 && minAge <= 80;
  const hasMaxAge = Number.isFinite(maxAge) && maxAge >= 18 && maxAge <= 80;

  const [locations, saved] = await Promise.all([
    getActiveLocations(),
    getDb().then((db) => db.select().from(savedSearches).where(eq(savedSearches.profileId, profile.id)).orderBy(desc(savedSearches.createdAt)).limit(8)),
  ]);
  const locationMap = new Map(locations.map((row) => [row.id, row]));
  const locLabel = (id: string | null | undefined) => {
    if (!id) return "";
    const row = locationMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const viewerMatch = toMatchProfile(profile, prefs, location);
  const pool = await getCandidatePool({
    profileId: profile.id,
    gender: profile.gender,
    match: viewerMatch,
    party: viewerDiscoveryParty(viewer),
  });

  const needle = q.toLowerCase();
  const filtered = pool
    .map((candidate) => ({
      ...candidate,
      compatibility: computeCompatibility(viewerMatch, candidate.match),
    }))
    .filter((candidate) => {
      const p = candidate.profile;
      const age = calculateAge(p.dateOfBirth);
      if (hasMinAge && age < minAge) return false;
      if (hasMaxAge && age > maxAge) return false;
      if (zone && candidate.location?.zone !== zone) return false;
      if (localityId && locationMap.has(localityId) && p.currentLocalityId !== localityId) return false;
      if (settleOnly && !(p.livesInKolkata || p.willingToSettleInKolkata)) return false;
      if (marital && p.maritalStatus !== marital) return false;
      if (education && p.qualification !== education) return false;
      if (diet && p.diet !== diet) return false;
      if (needle) {
        const haystack = [
          p.displayName,
          p.occupation,
          p.employer,
          p.institution,
          p.community,
          p.about,
          p.currentCity,
          candidate.location?.name,
          candidate.location?.nameBn,
          ...p.interests,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    })
    .sort((a, b) =>
      sort === "newest"
        ? b.profile.createdAt.getTime() - a.profile.createdAt.getTime()
        : b.compatibility.score - a.compatibility.score,
    );

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Approved photos only; restricted cards never request a photo.
  const ids = pageItems.map((candidate) => candidate.profile.id);
  const photoRows =
    ids.length > 0
      ? await getDb().then((db) =>
          db
            .select({ id: profilePhotos.id, profileId: profilePhotos.profileId })
            .from(profilePhotos)
            .where(and(inArray(profilePhotos.profileId, ids), eq(profilePhotos.status, "approved")))
            .orderBy(desc(profilePhotos.isPrimary), profilePhotos.sortOrder),
        )
      : [];
  const primaryPhoto = new Map<string, string>();
  for (const row of photoRows) if (!primaryPhoto.has(row.profileId)) primaryPhoto.set(row.profileId, row.id);

  const reasonLabel = (reason: (typeof pageItems)[number]["compatibility"]["reasons"][number]): string =>
    ({
      settlement: t.profile.reasonSettlement,
      settlementSame: t.profile.reasonSettlementSame,
      age: t.profile.reasonAge,
      education: t.profile.reasonEducation,
      profession: t.profile.reasonProfession,
      lifestyle: t.profile.reasonLifestyle,
      area: t.profile.reasonArea,
    })[reason];

  const currentParams: Record<string, string> = {};
  if (q) currentParams.q = q;
  if (hasMinAge) currentParams.minAge = String(minAge);
  if (hasMaxAge) currentParams.maxAge = String(maxAge);
  if (zone) currentParams.zone = zone;
  if (localityId) currentParams.locality = localityId;
  if (settleOnly) currentParams.settle = "1";
  if (marital) currentParams.marital = marital;
  if (education) currentParams.education = education;
  if (diet) currentParams.diet = diet;
  if (sort === "newest") currentParams.sort = "newest";

  const grouped = KOLKATA_ZONES.map((z) => ({
    zone: z,
    items: locations.filter((row) => row.zone === z),
  })).filter((group) => group.items.length > 0);

  const hasActiveFilters = Object.keys(currentParams).length > 0;

  const pageHref = (target: number) => {
    const qp = new URLSearchParams(currentParams);
    if (target > 1) qp.set("page", String(target));
    const str = qp.toString();
    return str ? `/discover?${str}` : "/discover";
  };

  const renderFilters = (prefix: string) => (
    <form method="get" action="/discover" className="space-y-5">
      <div>
        <Label htmlFor={`${prefix}-q`} className="mb-1.5 block text-xs">
          {t.search.keyword}
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id={`${prefix}-q`}
            name="q"
            defaultValue={q}
            placeholder={t.search.keywordPlaceholder}
            className="pl-9"
            maxLength={80}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <Label htmlFor={`${prefix}-minAge`} className="mb-1.5 block text-xs">{t.search.ageMin}</Label>
          <Input id={`${prefix}-minAge`} name="minAge" type="number" min={18} max={80} defaultValue={hasMinAge ? String(minAge) : ""} placeholder="21" />
        </div>
        <div>
          <Label htmlFor={`${prefix}-maxAge`} className="mb-1.5 block text-xs">{t.search.ageMax}</Label>
          <Input id={`${prefix}-maxAge`} name="maxAge" type="number" min={18} max={80} defaultValue={hasMaxAge ? String(maxAge) : ""} placeholder="40" />
        </div>
      </div>

      <div>
        <Label htmlFor={`${prefix}-zone`} className="mb-1.5 block text-xs">{t.search.zone}</Label>
        <Select id={`${prefix}-zone`} name="zone" defaultValue={zone}>
          <option value="">{t.search.anyZone}</option>
          {KOLKATA_ZONES.map((z) => (
            <option key={z} value={z}>{t.enums.zone[z]}</option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor={`${prefix}-locality`} className="mb-1.5 block text-xs">{t.search.locality}</Label>
        <Select id={`${prefix}-locality`} name="locality" defaultValue={localityId}>
          <option value="">{t.search.anyLocality}</option>
          {grouped.map((group) => (
            <optgroup key={group.zone} label={t.enums.zone[group.zone]}>
              {group.items.map((row) => (
                <option key={row.id} value={row.id}>{locationLabel(row, locale)}</option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="mb-1.5 text-xs font-semibold text-ink">{t.search.maritalStatus}</legend>
        <Select name="marital" defaultValue={marital} aria-label={t.search.maritalStatus}>
          <option value="">{t.search.any}</option>
          {MARITAL_STATUSES.map((status) => (
            <option key={status} value={status}>{t.enums.marital[status]}</option>
          ))}
        </Select>
      </fieldset>

      <div className="grid grid-cols-1 gap-3">
        <div>
          <Label htmlFor={`${prefix}-education`} className="mb-1.5 block text-xs">{t.search.education}</Label>
          <Select id={`${prefix}-education`} name="education" defaultValue={education}>
            <option value="">{t.search.any}</option>
            {EDUCATION_LEVELS.map((level) => (
              <option key={level} value={level}>{t.enums.education[level]}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor={`${prefix}-diet`} className="mb-1.5 block text-xs">{t.search.diet}</Label>
          <Select id={`${prefix}-diet`} name="diet" defaultValue={diet}>
            <option value="">{t.search.any}</option>
            {DIETS.map((item) => (
              <option key={item} value={item}>{t.enums.diet[item]}</option>
            ))}
          </Select>
        </div>
      </div>

      <Checkbox name="settle" value="1" defaultChecked={settleOnly} label={t.search.settlementOnly} />

      <div>
        <Label htmlFor={`${prefix}-sort`} className="mb-1.5 block text-xs">{t.search.sortBy}</Label>
        <Select id={`${prefix}-sort`} name="sort" defaultValue={sort}>
          <option value="relevance">{t.search.sortRelevance}</option>
          <option value="newest">{t.search.sortNewest}</option>
        </Select>
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="submit" className="flex-1">
          <Search aria-hidden />
          {t.search.apply}
        </Button>
        <Link href="/discover" className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={t.search.reset} title={t.search.reset}>
          <RotateCcw aria-hidden />
        </Link>
      </div>
    </form>
  );

  return (
    <div>
      <PageHeader kicker={t.nav.search} title={t.search.title} subtitle={t.search.subtitle} />

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr] xl:gap-8">
        {/* Desktop filters */}
        <aside className="hidden lg:block">
          <div className="sticky top-6 space-y-4">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <SlidersHorizontal className="size-4" aria-hidden />
                  {t.search.filters}
                </h2>
                {hasActiveFilters ? (
                  <Link href="/discover" className="text-[11px] font-semibold text-sindoor underline underline-offset-2">
                    {t.common.clear}
                  </Link>
                ) : null}
              </div>
              {renderFilters("desktop")}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-bold text-ink">{t.search.savedSearches}</h2>
              {saved.length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-muted">{t.search.noSavedSearches}</p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {saved.map((item) => {
                    const qs = new URLSearchParams(item.params).toString();
                    return (
                      <li key={item.id}>
                        <Link
                          href={qs ? `/discover?${qs}` : "/discover"}
                          className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper/60 px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-ink"
                        >
                          <span className="truncate">{item.name}</span>
                          <ArrowRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Quick filter chips */}
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { label: isBn ? "সব প্রোফাইল" : "All", href: "/discover", active: !hasActiveFilters },
              { label: isBn ? "নতুন সদস্য" : "Newest", href: "/discover?sort=newest", active: sort === "newest" && !zone },
              { label: isBn ? "দক্ষিণ কলকাতা" : "South Kolkata", href: "/discover?zone=south_kolkata", active: zone === "south_kolkata" },
              { label: isBn ? "সল্টলেক" : "Salt Lake", href: "/discover?zone=salt_lake", active: zone === "salt_lake" },
              { label: isBn ? "নিউ টাউন" : "New Town", href: "/discover?zone=new_town", active: zone === "new_town" },
              { label: isBn ? "কলকাতায় স্থায়ী হতে চান" : "Settling in Kolkata", href: "/discover?settle=1", active: settleOnly },
            ].map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center rounded-[10px] border px-3.5 text-xs font-semibold transition-colors active:scale-[0.97]",
                  chip.active
                    ? "border-ink bg-mustard text-ink"
                    : "border-line-strong bg-shankha text-ink hover:border-ink/50",
                )}
              >
                {chip.label}
              </Link>
            ))}
          </div>

          {/* Mobile filters */}
          <details className="mb-5 rounded-[12px] border border-line-strong bg-shankha lg:hidden">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[15px] font-bold text-ink active:bg-paper/60">
              <span className="flex items-center gap-2.5">
                <SlidersHorizontal className="size-4.5" aria-hidden />
                {t.search.showFilters}
                {hasActiveFilters ? (
                  <span className="flex size-5 items-center justify-center rounded-full bg-mustard text-[11px] font-bold text-ink shadow-[inset_0_0_0_1px_#080808]">
                    {Object.keys(currentParams).length}
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-semibold text-muted">{t.search.filters}</span>
            </summary>
            <div className="border-t border-line p-4">{renderFilters("mobile")}</div>
          </details>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink">
              {total === 1
                ? isBn
                  ? "১টি প্রোফাইল পাওয়া গেছে"
                  : "1 profile found"
                : t.search.resultsLabel.replace("{count}", String(total))}
            </p>
            {total > 0 ? (
              <p className="text-xs text-muted">
                {isBn ? "পৃষ্ঠা" : "Page"} {safePage} / {totalPages}
              </p>
            ) : null}
          </div>

          {pageItems.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {pageItems.map((candidate) => {
                  const p = candidate.profile;
                  const localityLabel = p.livesInKolkata
                    ? locLabel(p.currentLocalityId) || (isBn ? "কলকাতা" : "Kolkata")
                    : p.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");
                  if (p.visibility === "restricted" && !passesVisibilityFilters(candidate.match, viewerMatch)) {
                    return (
                      <LockedProfileCard
                        key={p.id}
                        profileId={p.id}
                        localityLabel={localityLabel}
                        title={t.profile.restrictedTitle}
                        body={t.profile.restrictedBody}
                      />
                    );
                  }
                  return (
                    <ProfileCard
                      key={p.id}
                      profileId={p.id}
                      displayName={p.displayName}
                      age={calculateAge(p.dateOfBirth)}
                      localityLabel={localityLabel}
                      occupation={p.occupation}
                      employer={p.employer}
                      qualificationLabel={p.qualification ? t.enums.education[p.qualification] : null}
                      primaryPhotoId={primaryPhoto.get(p.id) ?? null}
                      areas={p.settlementAreaIds.map(locLabel).filter(Boolean)}
                      why={candidate.compatibility.reasons.filter((r) => r !== "age").map(reasonLabel)}
                      isNew={isWithinDays(p.createdAt, NEW_MEMBER_DAYS)}
                    />
                  );
                })}
              </div>

              {totalPages > 1 ? (
                <nav className="mt-7 flex items-center justify-center gap-1.5" aria-label="Pagination">
                  {safePage > 1 ? (
                    <Link href={pageHref(safePage - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      <ArrowLeftRight className="size-3.5" aria-hidden />
                      {t.common.back}
                    </Link>
                  ) : null}
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((item) => (
                    <Link
                      key={item}
                      href={pageHref(item)}
                      aria-current={item === safePage ? "page" : undefined}
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                        item === safePage
                          ? "border-ink bg-ink text-shankha"
                          : "border-line bg-shankha text-ink hover:border-ink",
                      )}
                    >
                      {item}
                    </Link>
                  ))}
                  {safePage < totalPages ? (
                    <Link href={pageHref(safePage + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      {t.common.next}
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={<MapPin className="size-5" aria-hidden />}
              title={t.search.noResultsTitle}
              body={t.search.noResultsBody}
              action={
                <Link href="/discover" className={buttonVariants({ size: "sm" })}>
                  {t.search.reset}
                </Link>
              }
            />
          )}

          {/* Save search */}
          <div className="mt-8 grid gap-4 rounded-3xl border border-line bg-shankha p-5 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <BookmarkPlus className="size-4" aria-hidden />
                {t.search.saveSearch}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isBn
                  ? "বর্তমান ফিল্টারগুলো একটি নাম দিয়ে সেভ করুন, পরে এক ক্লিকেই ফিরে আসুন।"
                  : "Save the current filters under a name and return to them in one tap."}
              </p>
              <ActionForm
                action={saveSearchAction}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                messages={{
                  search_saved: t.search.savedSearchDone,
                  name_required: isBn ? "সার্চের একটি নাম দিন (অন্তত ২ অক্ষর)।" : "Give this search a name (at least 2 characters).",
                  saved_limit: isBn ? "আপনি সর্বোচ্চ ১২টি সার্চ সেভ করতে পারবেন।" : "You can save up to 12 searches.",
                }}
              >
                <input type="hidden" name="params" value={JSON.stringify(currentParams)} />
                <Input name="name" placeholder={t.search.searchNamePlaceholder} maxLength={60} required aria-label={t.search.searchName} className="sm:max-w-xs" />
                <ActionSubmit variant="secondary">
                  <BookmarkPlus aria-hidden />
                  {t.search.saveSearch}
                </ActionSubmit>
              </ActionForm>
            </div>
            {saved.length > 0 ? (
              <div className="lg:hidden">
                <p className="mb-2 text-xs font-semibold text-muted">{t.search.savedSearches}</p>
                <div className="flex flex-wrap gap-1.5">
                  {saved.map((item) => {
                    const qs = new URLSearchParams(item.params).toString();
                    return (
                      <Link key={item.id} href={qs ? `/discover?${qs}` : "/discover"} className="rounded-full border border-line-strong bg-paper px-3 py-1.5 text-xs font-medium text-ink">
                        {item.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
