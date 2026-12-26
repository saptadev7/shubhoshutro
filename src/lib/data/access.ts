import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  blocks,
  connections,
  hiddenProfiles,
  locations,
  profileManagers,
  profilePreferences,
  profiles,
  users,
} from "@/db/schema";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import type { DiscoveryAudience, IdentityVerificationStatus, KolkataZone, ManagerPermission } from "@/lib/domain/constants";
import { evaluateCandidate } from "@/lib/domain/discovery";
import { type Compatibility, type MatchPreferences, type MatchProfile } from "@/lib/domain/matching";
import { canDiscover, isIdentityVerified, type DiscoveryParty } from "@/lib/domain/verification";

export type ProfileRow = typeof profiles.$inferSelect;
export type PrefRow = typeof profilePreferences.$inferSelect;
export type LocationRow = typeof locations.$inferSelect;
export type UserRow = typeof users.$inferSelect;

export type ViewerContext = {
  user: SessionUser;
  profile: ProfileRow;
  prefs: PrefRow;
  location: LocationSummary | null;
};

export const defaultPreferences = (profileId: string): PrefRow => ({
  profileId,
  minAge: 24,
  maxAge: 34,
  minHeightCm: null,
  maxHeightCm: null,
  maritalStatuses: ["never_married"],
  educationLevels: [],
  occupations: [],
  preferredAreaIds: [],
  strictPreferences: false,
  settlementRequired: true,
  dietPreferences: [],
  castePreferences: [],
  communityPreferences: [],
  familyExpectations: "",
  otherExpectations: "",
  updatedAt: new Date(),
});

export const getViewer = cache(async (): Promise<ViewerContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const db = await getDb();
  const profileRows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);
  const profile = profileRows[0];
  if (!profile) return null;

  const [prefRows, locationRows] = await Promise.all([
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, profile.id)).limit(1),
    profile.currentLocalityId
      ? db
          .select({
            id: locations.id,
            name: locations.name,
            nameBn: locations.nameBn,
            zone: locations.zone,
            district: locations.district,
            municipality: locations.municipality,
            serviceEligible: locations.serviceEligible,
            isActive: locations.isActive,
            sortOrder: locations.sortOrder,
          })
          .from(locations)
          .where(eq(locations.id, profile.currentLocalityId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  return {
    user,
    profile,
    prefs: prefRows[0] ?? defaultPreferences(profile.id),
    location: locationRows[0] ?? null,
  };
});

export function hasCompletedOnboarding(
  profile: Pick<ProfileRow, "onboardingCompletedAt"> | null | undefined,
): boolean {
  return Boolean(profile?.onboardingCompletedAt);
}

/** Returns the viewer only when onboarding is finished and the mobile number is verified. */
export async function getCompletedViewer(): Promise<ViewerContext | null> {
  const viewer = await getViewer();
  if (!viewer) return null;
  if (!hasCompletedOnboarding(viewer.profile)) return null;
  if (!viewer.user.phoneVerifiedAt) return null;
  return viewer;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Gate for every post-onboarding member surface.
 * - No profile or onboarding not finished -> /onboarding (never the OTP screen).
 * - Onboarding finished but phone unverified -> /onboarding?step=verify-mobile.
 */
export async function requireViewer(): Promise<ViewerContext> {
  const user = await requireUser();
  const viewer = await getViewer();
  if (!viewer || !hasCompletedOnboarding(viewer.profile)) redirect("/onboarding");
  if (!user.phoneVerifiedAt) redirect("/onboarding?step=verify-mobile");
  return viewer;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "moderator") redirect("/home");
  if (!user.phoneVerifiedAt) redirect("/onboarding?step=verify-mobile");
  return user;
}

export function isAdmin(user: Pick<SessionUser, "role"> | null | undefined): boolean {
  return user?.role === "admin" || user?.role === "moderator";
}

export type LocationSummary = Pick<
  LocationRow,
  "id" | "name" | "nameBn" | "zone" | "district" | "municipality" | "serviceEligible" | "isActive" | "sortOrder"
>;

const fetchActiveLocationsCached = unstable_cache(
  async (): Promise<LocationSummary[]> => {
    const db = await getDb();
    return db
      .select({
        id: locations.id,
        name: locations.name,
        nameBn: locations.nameBn,
        zone: locations.zone,
        district: locations.district,
        municipality: locations.municipality,
        serviceEligible: locations.serviceEligible,
        isActive: locations.isActive,
        sortOrder: locations.sortOrder,
      })
      .from(locations)
      .where(and(eq(locations.isActive, true), eq(locations.serviceEligible, true)))
      .orderBy(locations.sortOrder, locations.name);
  },
  ["active-locations-v1"],
  { revalidate: 120, tags: ["locations"] },
);

const fetchAllLocationsCached = unstable_cache(
  async (): Promise<LocationSummary[]> => {
    const db = await getDb();
    return db
      .select({
        id: locations.id,
        name: locations.name,
        nameBn: locations.nameBn,
        zone: locations.zone,
        district: locations.district,
        municipality: locations.municipality,
        serviceEligible: locations.serviceEligible,
        isActive: locations.isActive,
        sortOrder: locations.sortOrder,
      })
      .from(locations)
      .orderBy(locations.sortOrder, locations.name);
  },
  ["all-locations-v1"],
  { revalidate: 120, tags: ["locations"] },
);

export const getActiveLocations = cache(async (): Promise<LocationSummary[]> => fetchActiveLocationsCached());

export const getAllLocations = cache(async (): Promise<LocationSummary[]> => fetchAllLocationsCached());

export function locationLabel(location: Pick<LocationRow, "name" | "nameBn">, locale: "bn" | "en") {
  return locale === "bn" ? location.nameBn : location.name;
}

export function toMatchPreferences(prefs: PrefRow): MatchPreferences {
  return {
    minAge: prefs.minAge,
    maxAge: prefs.maxAge,
    minHeightCm: prefs.minHeightCm,
    maxHeightCm: prefs.maxHeightCm,
    maritalStatuses: prefs.maritalStatuses,
    educationLevels: prefs.educationLevels,
    occupations: prefs.occupations,
    preferredAreaIds: prefs.preferredAreaIds,
    strictPreferences: prefs.strictPreferences ?? false,
    settlementRequired: prefs.settlementRequired,
    dietPreferences: prefs.dietPreferences,
    castePreferences: prefs.castePreferences ?? [],
  };
}

export function toMatchProfile(
  profile: ProfileRow,
  prefs: PrefRow,
  location: Pick<LocationRow, "zone" | "name" | "nameBn"> | null,
): MatchProfile {
  return {
    profileId: profile.id,
    gender: profile.gender,
    dateOfBirth: profile.dateOfBirth,
    maritalStatus: profile.maritalStatus,
    status: profile.status,
    availability: profile.availability,
    visibility: profile.visibility,
    livesInKolkata: profile.livesInKolkata,
    willingToSettleInKolkata: profile.willingToSettleInKolkata,
    settlementIntention: profile.settlementIntention,
    settlementTimeline: profile.settlementTimeline,
    zone: (location?.zone as KolkataZone | undefined) ?? null,
    currentLocalityId: profile.currentLocalityId,
    settlementAreaIds: profile.settlementAreaIds,
    qualification: profile.qualification,
    occupation: profile.occupation,
    community: profile.community,
    caste: profile.caste ?? null,
    diet: profile.diet,
    smoking: profile.smoking,
    drinking: profile.drinking,
    heightCm: profile.heightCm,
    preferences: toMatchPreferences(prefs),
    displayName: profile.displayName,
    about: profile.about,
    employer: profile.employer,
    institution: profile.institution,
    interests: profile.interests,
    currentCity: profile.currentCity,
    locationName: location?.name ?? null,
    locationNameBn: location?.nameBn ?? null,
    employmentType: profile.employmentType,
    familyType: profile.familyType,
    createdAt: profile.createdAt,
    lastActiveAt: profile.lastActiveAt,
    completeness: profile.completeness,
    hasPhoto: false,
    verified: false,
  };
}

export type CandidateRecord = {
  profile: ProfileRow;
  prefs: PrefRow;
  location: LocationSummary | null;
  match: MatchProfile;
};

export const getExcludedProfileIds = cache(async (profileId: string): Promise<Set<string>> => {
  const db = await getDb();
  const [blockRows, hiddenRows] = await Promise.all([
    db
      .select({ a: blocks.blockerProfileId, b: blocks.blockedProfileId })
      .from(blocks)
      .where(or(eq(blocks.blockerProfileId, profileId), eq(blocks.blockedProfileId, profileId))),
    db
      .select({ hiddenProfileId: hiddenProfiles.hiddenProfileId })
      .from(hiddenProfiles)
      .where(eq(hiddenProfiles.profileId, profileId)),
  ]);
  const excluded = new Set<string>();
  for (const row of blockRows) {
    excluded.add(row.a === profileId ? row.b : row.a);
  }
  for (const row of hiddenRows) excluded.add(row.hiddenProfileId);
  return excluded;
});

/**
 * Discovery identity of a member: explicit audience preference plus identity-verification state.
 * Used everywhere the two-way audience rule is enforced.
 */
export function toDiscoveryParty(
  profile: Pick<ProfileRow, "discoveryAudience">,
  user: Pick<UserRow, "identityVerificationStatus" | "aadhaarVerifiedAt"> | Pick<SessionUser, "identityVerificationStatus" | "aadhaarVerifiedAt">,
): DiscoveryParty {
  return {
    audience: (profile.discoveryAudience ?? "undecided") as DiscoveryAudience,
    verified: isIdentityVerified({
      identityVerificationStatus: user.identityVerificationStatus as IdentityVerificationStatus | undefined,
      aadhaarVerifiedAt: user.aadhaarVerifiedAt,
    }),
  };
}

export function viewerDiscoveryParty(viewer: ViewerContext): DiscoveryParty {
  return toDiscoveryParty(viewer.profile, viewer.user);
}

/** Loads another member's discovery identity for server-side audience checks. */
export async function getDiscoverySubject(
  profileId: string,
): Promise<{ profile: ProfileRow; party: DiscoveryParty } | null> {
  const db = await getDb();
  const rows = await db
    .select({
      profile: profiles,
      identityVerificationStatus: users.identityVerificationStatus,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(eq(profiles.id, profileId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    profile: row.profile,
    party: toDiscoveryParty(row.profile, {
      identityVerificationStatus: row.identityVerificationStatus,
      aadhaarVerifiedAt: row.aadhaarVerifiedAt,
    }),
  };
}

/**
 * Batch audience filter for profile lists. Returns the ids the viewer's discovery party may see
 * under the two-way rule. Owners/staff checks stay the caller's responsibility.
 */
export async function filterDiscoverableProfileIds(
  viewerParty: DiscoveryParty,
  profileIds: string[],
): Promise<Set<string>> {
  if (profileIds.length === 0) return new Set();
  const db = await getDb();
  const rows = await db
    .select({
      profile: profiles,
      identityVerificationStatus: users.identityVerificationStatus,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(inArray(profiles.id, profileIds));
  const allowed = new Set<string>();
  for (const row of rows) {
    const party = toDiscoveryParty(row.profile, {
      identityVerificationStatus: row.identityVerificationStatus,
      aadhaarVerifiedAt: row.aadhaarVerifiedAt,
    });
    if (canDiscover(viewerParty, party)) allowed.add(row.profile.id);
  }
  return allowed;
}

/** True when the viewer's discovery party may open/contact the target profile under the two-way rule. */
export async function canPartyDiscoverProfile(
  viewerParty: DiscoveryParty,
  targetProfileId: string,
): Promise<boolean> {
  const subject = await getDiscoverySubject(targetProfileId);
  if (!subject) return false;
  if (
    subject.profile.status !== "approved" ||
    subject.profile.visibility === "hidden" ||
    subject.profile.availability !== "actively_looking"
  ) {
    return false;
  }
  return canDiscover(viewerParty, subject.party);
}

/** Batch lookup of identity-verified flags keyed by profile id. */
export async function getVerifiedProfileIds(profileIds: string[]): Promise<Set<string>> {
  if (profileIds.length === 0) return new Set();
  const db = await getDb();
  const rows = await db
    .select({
      profileId: profiles.id,
      identityVerificationStatus: users.identityVerificationStatus,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(inArray(profiles.id, profileIds));
  const verified = new Set<string>();
  for (const row of rows) {
    if (
      isIdentityVerified({
        identityVerificationStatus: row.identityVerificationStatus,
        aadhaarVerifiedAt: row.aadhaarVerifiedAt,
      })
    ) {
      verified.add(row.profileId);
    }
  }
  return verified;
}

/** True when both members' audience choices allow them to discover each other. */
export function canViewerDiscoverProfile(
  viewerProfile: Pick<ProfileRow, "discoveryAudience">,
  viewerVerified: boolean,
  targetProfile: Pick<ProfileRow, "discoveryAudience">,
  targetVerified: boolean,
): boolean {
  return canDiscover(
    { audience: viewerProfile.discoveryAudience ?? "undecided", verified: viewerVerified },
    { audience: targetProfile.discoveryAudience ?? "undecided", verified: targetVerified },
  );
}

export type ViewerMatchInput = {
  profileId: string;
  gender: ProfileRow["gender"];
  match: MatchProfile;
  /** Viewer's discovery party so candidate visibility follows the two-way audience rule. */
  party: DiscoveryParty;
};

export const getCandidatePool = cache(async (viewer: ViewerMatchInput): Promise<RankedCandidate[]> => {
  const db = await getDb();
  const excluded = await getExcludedProfileIds(viewer.profileId);
  const rows = await db
    .select({
      profile: profiles,
      prefs: profilePreferences,
      identityVerificationStatus: users.identityVerificationStatus,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
      location: {
        id: locations.id,
        name: locations.name,
        nameBn: locations.nameBn,
        zone: locations.zone,
        district: locations.district,
        municipality: locations.municipality,
        serviceEligible: locations.serviceEligible,
        isActive: locations.isActive,
        sortOrder: locations.sortOrder,
      },
    })
    .from(profiles)
    .innerJoin(profilePreferences, eq(profilePreferences.profileId, profiles.id))
    .innerJoin(users, eq(users.id, profiles.userId))
    .leftJoin(locations, eq(locations.id, profiles.currentLocalityId))
    .where(
      and(
        ne(profiles.gender, viewer.gender),
        eq(profiles.status, "approved"),
        ne(profiles.visibility, "hidden"),
        eq(profiles.availability, "actively_looking"),
        ne(profiles.id, viewer.profileId),
      ),
    );

  const today = new Date();
  const candidates: (CandidateRecord & { compatibility: Compatibility })[] = [];
  for (const row of rows) {
    if (excluded.has(row.profile.id)) continue;
    const candidateParty = toDiscoveryParty(row.profile, {
      identityVerificationStatus: row.identityVerificationStatus,
      aadhaarVerifiedAt: row.aadhaarVerifiedAt,
    });
    if (!canDiscover(viewer.party, candidateParty)) continue;
    const match = toMatchProfile(row.profile, row.prefs, row.location);
    match.verified = candidateParty.verified;

    // Canonical list-mode evaluation: access/hidden gates, mutual eligibility,
    // strict preferences, restricted visibility removal and (later) session filters.
    const evaluation = evaluateCandidate(viewer.match, match, {
      mode: "list",
      today,
      blocked: false,
      hiddenByViewer: false,
      audienceAllowed: true,
    });
    if (!evaluation.visible) continue;

    candidates.push({
      profile: row.profile,
      prefs: row.prefs,
      location: row.location,
      match,
      compatibility: {
        eligible: evaluation.eligible,
        score: evaluation.score,
        reasons: evaluation.reasons,
      },
    });
  }

  const decorated = await decorateRankedCandidates(viewer.profileId, candidates);
  for (const candidate of decorated) {
    candidate.match.hasPhoto = candidate.photoCount > 0;
  }
  return decorated;
});

export type RankedCandidate = CandidateRecord & {
  compatibility: Compatibility;
  primaryPhotoId: string | null;
  photoCount: number;
};

export async function getPhotoMapForProfiles(
  viewerProfileId: string,
  targets: { id: string; photoVisibility: ProfileRow["photoVisibility"]; ownerUserId?: string }[],
): Promise<Map<string, { id: string; isPrimary: boolean }[]>> {
  const db = await getDb();
  const allIds = targets.filter((t) => t.photoVisibility === "all").map((t) => t.id);
  const connectionOnlyIds = targets
    .filter((t) => t.photoVisibility === "connections")
    .map((t) => t.id);

  if (connectionOnlyIds.length > 0) {
    const connectionRows = await db
      .select({ a: connections.profileAId, b: connections.profileBId })
      .from(connections)
      .where(
        and(
          eq(connections.status, "active"),
          or(eq(connections.profileAId, viewerProfileId), eq(connections.profileBId, viewerProfileId)),
        ),
      );
    for (const row of connectionRows) {
      const other = row.a === viewerProfileId ? row.b : row.a;
      if (connectionOnlyIds.includes(other) && !allIds.includes(other)) allIds.push(other);
    }
  }

  const map = new Map<string, { id: string; isPrimary: boolean }[]>();
  if (allIds.length === 0) return map;

  const { profilePhotos } = await import("@/db/schema");
  const rows = await db
    .select({
      id: profilePhotos.id,
      profileId: profilePhotos.profileId,
      isPrimary: profilePhotos.isPrimary,
      sortOrder: profilePhotos.sortOrder,
    })
    .from(profilePhotos)
    .where(and(inArray(profilePhotos.profileId, allIds), eq(profilePhotos.status, "approved")))
    .orderBy(profilePhotos.sortOrder);

  for (const row of rows) {
    const list = map.get(row.profileId) ?? [];
    if (row.isPrimary) list.unshift({ id: row.id, isPrimary: true });
    else list.push({ id: row.id, isPrimary: false });
    map.set(row.profileId, list);
  }
  return map;
}

export async function decorateRankedCandidates(
  viewerProfileId: string,
  candidates: (CandidateRecord & { compatibility: RankedCandidate["compatibility"] })[],
): Promise<RankedCandidate[]> {
  const photoMap = await getPhotoMapForProfiles(
    viewerProfileId,
    candidates.map((c) => ({ id: c.profile.id, photoVisibility: c.profile.photoVisibility })),
  );
  return candidates.map((c) => {
    const photos = photoMap.get(c.profile.id) ?? [];
    return {
      ...c,
      primaryPhotoId: photos[0]?.id ?? null,
      photoCount: photos.length,
    };
  });
}

export type ManagedProfile = {
  profile: ProfileRow;
  owner: { id: string; displayName: string; phone: string | null };
  permissions: ManagerPermission[];
};

export async function getManagedProfiles(userId: string): Promise<ManagedProfile[]> {
  const db = await getDb();
  const rows = await db
    .select({
      profile: profiles,
      ownerId: users.id,
      ownerName: users.phone,
      permissions: profileManagers.permissions,
    })
    .from(profileManagers)
    .innerJoin(profiles, eq(profiles.id, profileManagers.profileId))
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profileManagers.managerUserId, userId), eq(profileManagers.status, "active")));

  return rows.map((row) => ({
    profile: row.profile,
    owner: { id: row.ownerId, displayName: row.profile.displayName, phone: row.ownerName },
    permissions: row.permissions,
  }));
}

export type ProfileAccess = {
  profile: ProfileRow;
  prefs: PrefRow;
  location: LocationRow | null;
  isOwner: boolean;
  permissions: ManagerPermission[];
};

export async function getProfileAccess(
  userId: string,
  profileId: string,
): Promise<ProfileAccess | null> {
  const db = await getDb();
  const rows = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
  const profile = rows[0];
  if (!profile) return null;

  const isOwner = profile.userId === userId;
  let permissions: ManagerPermission[] = [];

  if (!isOwner) {
    const managerRows = await db
      .select({ permissions: profileManagers.permissions })
      .from(profileManagers)
      .where(
        and(
          eq(profileManagers.profileId, profileId),
          eq(profileManagers.managerUserId, userId),
          eq(profileManagers.status, "active"),
        ),
      )
      .limit(1);
    if (!managerRows[0]) return null;
    permissions = managerRows[0].permissions;
  } else {
    permissions = ["edit_profile", "shortlist"];
  }

  const [prefRows, locationRows] = await Promise.all([
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, profileId)).limit(1),
    profile.currentLocalityId
      ? db.select().from(locations).where(eq(locations.id, profile.currentLocalityId)).limit(1)
      : Promise.resolve([]),
  ]);

  return {
    profile,
    prefs: prefRows[0] ?? defaultPreferences(profileId),
    location: locationRows[0] ?? null,
    isOwner,
    permissions,
  };
}

export async function isActiveConnection(profileAId: string, profileBId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .select({ id: connections.id })
    .from(connections)
    .where(
      and(
        eq(connections.status, "active"),
        or(
          and(eq(connections.profileAId, profileAId), eq(connections.profileBId, profileBId)),
          and(eq(connections.profileAId, profileBId), eq(connections.profileBId, profileAId)),
        ),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
