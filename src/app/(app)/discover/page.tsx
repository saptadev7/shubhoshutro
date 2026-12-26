import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftRight, ArrowRight, BookmarkPlus, MapPin, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { savedSearches } from "@/db/schema";
import { ProfileCard } from "@/components/app/profile-card";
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
  toMatchProfile,
  viewerDiscoveryParty,
  type RankedCandidate,
} from "@/lib/data/access";
import {
  ACTIVE_WINDOW_OPTIONS,
  DISCOVERY_SORTS,
  countActiveDiscoveryFilters,
  discoveryFiltersToSearchParams,
  evaluateCandidate,
  parseDiscoveryFilters,
  paginateDiscoveryCandidates,
  sortDiscoveryCandidates,
  toDiscoveryQueryString,
  type CandidateEvaluation,
  type RankableCandidate,
} from "@/lib/domain/discovery";
import {
  CASTES,
  DIETS,
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  FAMILY_TYPES,
  HABITS,
  KOLKATA_ZONES,
  MARITAL_STATUSES,
} from "@/lib/domain/constants";
import { calculateAge, isWithinDays } from "@/lib/format";
import { DISCOVERY_LABELS } from "@/lib/i18n/discovery-labels";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { MatchReason } from "@/lib/domain/matching";

const PAGE_SIZE = 9;
const NEW_MEMBER_DAYS = 14;

type RawParams = Record<string, string | string[] | undefined>;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const L = DISCOVERY_LABELS[locale];
  const isBn = locale === "bn";
  const { profile, prefs, location } = viewer;
  const raw = await searchParams;
  const filters = parseDiscoveryFilters(raw);

  const [locations, saved] = await Promise.all([
    getActiveLocations(),
    (async () => {
      const db = await getDb();
      return db
        .select()
        .from(savedSearches)
        .where(eq(savedSearches.profileId, profile.id))
        .orderBy(desc(savedSearches.createdAt))
        .limit(8);
    })(),
  ]);

  const locationMap = new Map(locations.map((row) => [row.id, row]));
  const locLabel = (id: string | null | undefined) => {
    if (!id) return "";
    return locationMap.get(id)?.name ?? locationMap.get(id)?.nameBn ?? "";
  };

  const grouped = KOLKATA_ZONES.map((zone) => ({
    zone,
    items: locations.filter((row) => row.zone === zone),
  })).filter((group) => group.items.length > 0);

  const viewerMatch = toMatchProfile(profile, prefs, location);
  const pool = await getCandidatePool({
    profileId: profile.id,
    gender: profile.gender,
    match: viewerMatch,
    party: viewerDiscoveryParty(viewer),
  });

  const evaluated = pool.map((candidate) => {
    const evaluation = evaluateCandidate(viewerMatch, candidate.match, {
      mode: "list",
      filters,
      hasPhoto: candidate.match.hasPhoto ?? false,
      verified: candidate.match.verified ?? false,
    });
    return { candidate, evaluation };
  });
  const entryById = new Map(evaluated.map((entry) => [entry.candidate.profile.id, entry]));
  const rankable = evaluated
    .filter((entry) => entry.evaluation.visible)
    .map((entry) => ({
      candidate: entry.candidate,
      evaluation: entry.evaluation,
      meta: {
        profileId: entry.candidate.profile.id,
        score: entry.evaluation.score,
        lastActiveAt: entry.candidate.match.lastActiveAt ?? undefined,
        completeness: entry.candidate.profile.completeness ?? 0,
        createdAt: entry.candidate.match.createdAt ?? undefined,
      } satisfies RankableCandidate,
    }));

  const sortedMeta = sortDiscoveryCandidates(rankable.map((entry) => entry.meta), filters.sort);
  const pageResult = paginateDiscoveryCandidates(sortedMeta, filters.page, PAGE_SIZE);
  const total = pageResult.total;
  const safePage = pageResult.page;
  const pageEntries = pageResult.items
    .map((meta) => entryById.get(meta.profileId))
    .filter((entry): entry is { candidate: RankedCandidate; evaluation: CandidateEvaluation } => Boolean(entry));

  const currentParams = discoveryFiltersToSearchParams(filters, { includePage: false });
  const hasActiveFilters = countActiveDiscoveryFilters(filters) > 0;

  const reasonLabel = (reason: MatchReason): string => ({
    settlement: t.profile.reasonSettlement,
    settlementSame: t.profile.reasonSettlementSame,
    age: t.profile.reasonAge,
    education: t.profile.reasonEducation,
    profession: t.profile.reasonProfession,
    lifestyle: t.profile.reasonLifestyle,
    area: t.profile.reasonArea,
  })[reason];

  const pageHref = (target: number) => {
    const params = { ...currentParams };
    if (target > 1) params.page = String(target);
    const str = Object.entries(params)
      .filter(([, value]) => Boolean(value))
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join("&");
    return str ? `/discover?${str}` : "/discover";
  };

  const renderFilters = () => (
    <form method="get" action="/discover" className="space-y-5">
      <div>
        <Label htmlFor="q" className="mb-1.5 block text-xs">
          {L.keyword}
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input id="q" name="q" defaultValue={filters.q} placeholder={L.keywordPlaceholder} className="pl-9" maxLength={80} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <Label htmlFor="minAge" className="mb-1.5 block text-xs">
            {L.ageMin}
          </Label>
          <Input id="minAge" name="minAge" type="number" min={18} max={80} defaultValue={filters.minAge ?? ""} placeholder="21" />
        </div>
        <div>
          <Label htmlFor="maxAge" className="mb-1.5 block text-xs">
            {L.ageMax}
          </Label>
          <Input id="maxAge" name="maxAge" type="number" min={18} max={80} defaultValue={filters.maxAge ?? ""} placeholder="40" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <Label htmlFor="minHeight" className="mb-1.5 block text-xs">
            {L.minHeight}
          </Label>
          <Input id="minHeight" name="minHeight" type="number" min={100} max={250} defaultValue={filters.minHeightCm ?? ""} placeholder="150" />
        </div>
        <div>
          <Label htmlFor="maxHeight" className="mb-1.5 block text-xs">
            {L.maxHeight}
          </Label>
          <Input id="maxHeight" name="maxHeight" type="number" min={100} max={250} defaultValue={filters.maxHeightCm ?? ""} placeholder="190" />
        </div>
      </div>

      <div>
        <Label htmlFor="zone" className="mb-1.5 block text-xs">
          {L.zone}
        </Label>
        <Select id="zone" name="zone" defaultValue={filters.zone ?? ""}>
          <option value="">{L.anyZone}</option>
          {KOLKATA_ZONES.map((z) => (
            <option key={z} value={z}>
              {t.enums.zone[z]}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="locality" className="mb-1.5 block text-xs">
          {L.locality}
        </Label>
        <Select id="locality" name="locality" defaultValue={filters.locality ?? ""}>
          <option value="">{L.anyLocality}</option>
          {grouped.map((group) => (
            <optgroup key={group.zone} label={t.enums.zone[group.zone]}>
              {group.items.map((row) => (
                <option key={row.id} value={row.id}>
                  {locLabel(row.id) || row.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="settle" className="mb-1.5 block text-xs">
          {L.settleAny}
        </Label>
        <Select id="settle" name="settle" defaultValue={filters.settle ?? ""}>
          <option value="">{L.settleAny}</option>
          <option value="plan">{L.settlePlan}</option>
          <option value="no_plan">{L.settleNoPlan}</option>
        </Select>
      </div>

      <div>
        <Label htmlFor="marital" className="mb-1.5 block text-xs">
          {L.maritalStatus}
        </Label>
        <Select id="marital" name="marital" defaultValue={filters.marital ?? ""}>
          <option value="">{L.any}</option>
          {MARITAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.enums.marital[s]}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="education" className="mb-1.5 block text-xs">
            {L.education}
          </Label>
          <Select id="education" name="education" defaultValue={filters.education ?? ""}>
            <option value="">{L.any}</option>
            {EDUCATION_LEVELS.map((s) => (
              <option key={s} value={s}>
                {t.enums.education[s]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="diet" className="mb-1.5 block text-xs">
            {L.diet}
          </Label>
          <Select id="diet" name="diet" defaultValue={filters.diet ?? ""}>
            <option value="">{L.any}</option>
            {DIETS.map((s) => (
              <option key={s} value={s}>
                {t.enums.diet[s]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="occupation" className="mb-1.5 block text-xs">
          {L.occupation}
        </Label>
        <Input id="occupation" name="occupation" defaultValue={filters.occupation} placeholder={L.occupationPlaceholder} maxLength={60} />
      </div>

      <div>
        <Label htmlFor="employment" className="mb-1.5 block text-xs">
          {L.employment}
        </Label>
        <Select id="employment" name="employment" defaultValue={filters.employment ?? ""}>
          <option value="">{L.any}</option>
          {EMPLOYMENT_TYPES.map((s) => (
            <option key={s} value={s}>
              {t.enums.employment[s]}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="smoking" className="mb-1.5 block text-xs">
          {L.smoking}
        </Label>
        <Select id="smoking" name="smoking" defaultValue={filters.smoking ?? ""}>
          <option value="">{L.any}</option>
          {HABITS.map((s) => (
            <option key={s} value={s}>
              {t.enums.habit[s]}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="drinking" className="mb-1.5 block text-xs">
          {L.drinking}
        </Label>
        <Select id="drinking" name="drinking" defaultValue={filters.drinking ?? ""}>
          <option value="">{L.any}</option>
          {HABITS.map((s) => (
            <option key={s} value={s}>
              {t.enums.habit[s]}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="community" className="mb-1.5 block text-xs">
          {L.community}
        </Label>
        <Input id="community" name="community" defaultValue={filters.community} placeholder={L.communityPlaceholder} maxLength={60} />
      </div>

      <div>
        <Label htmlFor="caste" className="mb-1.5 block text-xs">
          {L.caste}
        </Label>
        <Select id="caste" name="caste" defaultValue={filters.caste ?? ""}>
          <option value="">{L.any}</option>
          {CASTES.map((s) => (
            <option key={s} value={s}>
              {t.enums.caste[s] ?? s}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="familyType" className="mb-1.5 block text-xs">
          {L.familyType}
        </Label>
        <Select id="familyType" name="familyType" defaultValue={filters.familyType ?? ""}>
          <option value="">{L.any}</option>
          {FAMILY_TYPES.map((s) => (
            <option key={s} value={s}>
              {t.enums.familyType[s]}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Checkbox name="verified" value="1" defaultChecked={filters.verified} label={L.verifiedOnly} />
        <Checkbox name="hasPhoto" value="1" defaultChecked={filters.hasPhoto} label={L.hasPhotoOnly} />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <Label htmlFor="active" className="mb-1.5 block text-xs">
            {L.active}
          </Label>
          <Select id="active" name="active" defaultValue={filters.activeDays ?? ""}>
            <option value="">{L.any}</option>
            {ACTIVE_WINDOW_OPTIONS.map((d) => (
              <option key={d} value={String(d)}>
                {L.activeDays.replace("{days}", String(d))}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="joined" className="mb-1.5 block text-xs">
            {L.joined}
          </Label>
          <Select id="joined" name="joined" defaultValue={filters.joinedDays ?? ""}>
            <option value="">{L.any}</option>
            {ACTIVE_WINDOW_OPTIONS.map((d) => (
              <option key={d} value={String(d)}>
                {L.joinedDays.replace("{days}", String(d))}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="sort" className="mb-1.5 block text-xs">
          {L.sortBy}
        </Label>
        <Select id="sort" name="sort" defaultValue={filters.sort}>
          {DISCOVERY_SORTS.map((s) => (
            <option key={s} value={s}>
              {s === "best" ? L.sortBest : s === "newest" ? L.sortNewest : s === "recent" ? L.sortRecent : L.sortComplete}
            </option>
          ))}
        </Select>
      </div>

      <p className="text-xs leading-relaxed text-muted">{L.privacyNote}</p>

      <div className="flex gap-2 pt-1">
        <Button type="submit" className="flex-1">
          <Search aria-hidden />
          {L.apply}
        </Button>
        <Link href="/discover" className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={L.reset} title={L.reset}>
          <RotateCcw aria-hidden />
        </Link>
      </div>
    </form>
  );

  return (
    <div>
      <PageHeader kicker={t.nav.search} title={t.search.title} subtitle={t.search.subtitle} />

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr] xl:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-6 space-y-4">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <SlidersHorizontal className="size-4" aria-hidden />
                  {L.filters}
                </h2>
                {hasActiveFilters ? (
                  <Link href="/discover" className="text-[11px] font-semibold text-sindoor underline underline-offset-2">
                    {t.common.clear}
                  </Link>
                ) : null}
              </div>
              {renderFilters()}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-bold text-ink">{L.savedSearches}</h2>
              {saved.length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-muted">{L.noSavedSearches}</p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {saved.map((item) => {
                    const qs = toDiscoveryQueryString(parseDiscoveryFilters(item.params));
                    return (
                      <li key={item.id}>
                        <Link href={qs ? `/discover?${qs}` : "/discover"} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper/60 px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-ink">
                          <span className="truncate">{item.name}</span>
                          <ArrowRight className="size-3.5 shrink-0 text-muted" />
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
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { label: L.any, href: "/discover", active: !hasActiveFilters },
              { label: "Newest", href: "/discover?sort=newest", active: filters.sort === "newest" },
              { label: "South Kolkata", href: "/discover?zone=south_kolkata", active: filters.zone === "south_kolkata" },
              { label: "Salt Lake", href: "/discover?zone=salt_lake", active: filters.zone === "salt_lake" },
              { label: "New Town", href: "/discover?zone=new_town", active: filters.zone === "new_town" },
              { label: "Kolkata plans", href: "/discover?settle=plan", active: filters.settle === "plan" },
              { label: "Verified only", href: "/discover?verified=1", active: filters.verified },
              { label: "Has photo", href: "/discover?hasPhoto=1", active: filters.hasPhoto },
            ].map((chip) => (
              <Link key={chip.href} href={chip.href} className={cn("inline-flex min-h-10 shrink-0 items-center rounded-[10px] border px-3.5 text-xs font-semibold transition-colors active:scale-[0.97]", chip.active ? "border-ink bg-mustard text-ink" : "border-line-strong bg-shankha text-ink hover:border-ink/50")}>
                {chip.label}
              </Link>
            ))}
          </div>

          <div className="mb-5 rounded-[12px] border border-line-strong bg-shankha p-4 lg:hidden">
            <details className="space-y-4">
              <summary className="cursor-pointer text-[15px] font-bold text-ink">{L.showFilters}</summary>
              {renderFilters()}
            </details>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink">
              {total === 1 ? L.oneResult : L.resultsLabel.replace("{count}", String(total))}
            </p>
            {total > 0 ? <p className="text-xs text-muted">{safePage} / {total}</p> : null}
          </div>

          {pageEntries.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {pageEntries.map(({ candidate, evaluation }) => {
                  const p = candidate.profile;
                  const localityLabel = p.livesInKolkata && candidate.location
                    ? locLabel(candidate.location.id) || (isBn ? "Kolkata" : "Kolkata")
                    : p.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");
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
                      primaryPhotoId={candidate.primaryPhotoId}
                      areas={p.settlementAreaIds.map(locLabel).filter(Boolean)}
                      why={evaluation.reasons.filter((r) => r !== "age").map(reasonLabel)}
                      isNew={isWithinDays(p.createdAt, NEW_MEMBER_DAYS)}
                    />
                  );
                })}
              </div>
              {total > PAGE_SIZE ? (
                <nav className="mt-7 flex items-center justify-center gap-1.5" aria-label="Pagination">
                  {safePage > 1 ? (
                    <Link href={pageHref(safePage - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      <ArrowLeftRight className="size-3.5" aria-hidden />
                      {t.common.back}
                    </Link>
                  ) : null}
                  {Array.from({ length: pageResult.totalPages }, (_, index) => index + 1).map((item) => (
                    <Link
                      key={item}
                      href={pageHref(item)}
                      aria-current={item === safePage ? "true" : undefined}
                      className={cn("flex size-9 items-center justify-center rounded-full border text-sm font-semibold", item === safePage ? "border-ink bg-ink text-shankha" : "border-line bg-shankha text-ink hover:border-ink/50")}
                    >
                      {item}
                    </Link>
                  ))}
                  {safePage < pageResult.totalPages ? (
                    <Link href={pageHref(safePage + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      {t.common.next}
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState icon={<MapPin className="size-5" aria-hidden />} title={L.noResultsTitle} body={L.noResultsBody} action={<Link href="/discover" className={buttonVariants({ size: "sm" })}>{L.reset}</Link>} />
          )}

          <div className="mt-8 grid gap-4 rounded-3xl border border-line bg-shankha p-5 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <BookmarkPlus className="size-4" aria-hidden />
                {L.saveSearch}
              </h2>
              <ActionForm
                action={saveSearchAction}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                messages={{
                  search_saved: L.savedSearchDone,
                  name_required: isBn ? "সার্চের একটি নাম দিন (অন্তত ২ অক্ষর)।" : "Give this search a name (at least 2 characters).",
                  saved_limit: isBn ? "আপনি সর্বোচ্চ ১২টি সার্চ সেভ করতে পারবেন।" : "You can save up to 12 searches.",
                }}
              >
                <input type="hidden" name="params" value={JSON.stringify(currentParams)} />
                <Input name="name" placeholder={L.searchNamePlaceholder} maxLength={60} required aria-label={L.searchName} className="sm:max-w-xs" />
                <ActionSubmit variant="secondary">
                  <BookmarkPlus aria-hidden />
                  {L.saveSearch}
                </ActionSubmit>
              </ActionForm>
            </div>
            {saved.length > 0 ? (
              <div className="lg:hidden">
                <p className="mb-2 text-xs font-semibold text-muted">{L.savedSearches}</p>
                <div className="flex flex-wrap gap-1.5">
                  {saved.map((item) => {
                    const qs = toDiscoveryQueryString(parseDiscoveryFilters(item.params));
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
