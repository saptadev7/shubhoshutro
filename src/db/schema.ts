import { randomUUID } from "node:crypto";
import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  AvailabilityStatus,
  ConnectionStatus,
  Diet,
  DiscoveryAudience,
  EducationLevel,
  EmploymentType,
  FamilyType,
  Gender,
  GeoJsonPolygon,
  Habit,
  IdentityVerificationStatus,
  IncomeRange,
  InterestStatus,
  Locale,
  ManagerPermission,
  ManglikStatus,
  MaritalStatus,
  MessageKind,
  NotificationPrefs,
  NotificationType,
  PhotoStatus,
  PhotoVisibility,
  ProfileStatus,
  ProfileVisibility,
  ReportCategory,
  ReportStatus,
  SettlementIntention,
  SettlementTimeline,
  TicketCategory,
  TicketStatus,
  UserRole,
  UserStatus,
  VerificationStatus,
  VerificationType,
} from "@/lib/domain/constants";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType() {
    return "bytea";
  },
});

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => randomUUID());
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const users = pgTable(
  "users",
  {
    id: id(),
    phone: text("phone"),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    /** Legacy verified timestamp kept for compatibility; source of truth is identityVerificationStatus. */
    aadhaarVerifiedAt: timestamp("aadhaar_verified_at", { withTimezone: true }),
    identityVerificationStatus: text("identity_verification_status")
      .$type<IdentityVerificationStatus>()
      .default("not_started")
      .notNull(),
    identityVerificationConsentAt: timestamp("identity_verification_consent_at", { withTimezone: true }),
    identityVerificationUpdatedAt: timestamp("identity_verification_updated_at", { withTimezone: true }),
    email: text("email"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    passwordHash: text("password_hash"),
    googleId: text("google_id"),
    avatarUrl: text("avatar_url"),
    role: text("role").$type<UserRole>().default("member").notNull(),
    status: text("status").$type<UserStatus>().default("active").notNull(),
    locale: text("locale").$type<Locale>().default("bn").notNull(),
    notificationPrefs: jsonb("notification_prefs")
      .$type<NotificationPrefs>()
      .default({ inApp: true, email: false, push: false, hideLockScreenDetails: true })
      .notNull(),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("users_phone_unique").on(t.phone),
    uniqueIndex("users_email_unique").on(t.email),
    uniqueIndex("users_google_id_unique").on(t.googleId),
    index("users_role_idx").on(t.role),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    userAgent: text("user_agent"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_phone_created_idx").on(t.phone, t.createdAt)],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"email_verify" | "password_reset" | "google_link">().notNull(),
    tokenHash: text("token_hash").notNull(),
    payload: text("payload"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("auth_tokens_user_kind_idx").on(t.userId, t.kind),
    index("auth_tokens_hash_idx").on(t.tokenHash),
  ],
);

export const locations = pgTable(
  "locations",
  {
    id: id(),
    name: text("name").notNull(),
    nameBn: text("name_bn").notNull(),
    aliases: jsonb("aliases").$type<string[]>().default([]).notNull(),
    zone: text("zone").notNull(),
    municipality: text("municipality"),
    district: text("district").notNull(),
    centerLat: real("center_lat"),
    centerLng: real("center_lng"),
    boundaryGeoJson: jsonb("boundary_geojson").$type<GeoJsonPolygon | null>(),
    serviceEligible: boolean("service_eligible").default(true).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("locations_name_zone_unique").on(t.name, t.zone),
    index("locations_zone_idx").on(t.zone),
  ],
);

export const profiles = pgTable(
  "profiles",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    fullName: text("full_name").notNull(),
    dateOfBirth: date("date_of_birth").notNull(),
    gender: text("gender").$type<Gender>().notNull(),
    heightCm: integer("height_cm"),
    maritalStatus: text("marital_status").$type<MaritalStatus>().notNull(),
    motherTongue: text("mother_tongue").default("Bengali").notNull(),
    religion: text("religion").default("Hindu").notNull(),
    community: text("community"),
    subCommunity: text("sub_community"),
    caste: text("caste"),
    about: text("about").default("").notNull(),
    livesInKolkata: boolean("lives_in_kolkata").default(false).notNull(),
    currentLocalityId: text("current_locality_id").references(() => locations.id, {
      onDelete: "set null",
    }),
    currentCity: text("current_city").default("Kolkata").notNull(),
    currentState: text("current_state"),
    currentCountry: text("current_country").default("India").notNull(),
    currentDistrict: text("current_district"),
    currentNeighbourhood: text("current_neighbourhood"),
    currentPostalCode: text("current_postal_code"),
    locationConfirmed: boolean("location_confirmed").default(false).notNull(),
    hometownCity: text("hometown_city"),
    hometownState: text("hometown_state"),
    hometownCountry: text("hometown_country").default("India").notNull(),
    addressLine: text("address_line"),
    addressLandmark: text("address_landmark"),
    addressPincode: text("address_pincode"),
    locationLat: real("location_lat"),
    locationLng: real("location_lng"),
    willingToSettleInKolkata: boolean("willing_to_settle_in_kolkata").default(false).notNull(),
    settlementIntention: text("settlement_intention")
      .$type<SettlementIntention>()
      .default("yes_definitely")
      .notNull(),
    settlementTimeline: text("settlement_timeline")
      .$type<SettlementTimeline>()
      .default("already_in_kolkata")
      .notNull(),
    settlementAreaIds: jsonb("settlement_area_ids").$type<string[]>().default([]).notNull(),
    workLocation: text("work_location"),
    openToRelocateWithinKolkata: boolean("open_to_relocate_within_kolkata").default(true).notNull(),
    qualification: text("qualification").$type<EducationLevel>(),
    institution: text("institution"),
    occupation: text("occupation"),
    employer: text("employer"),
    employmentType: text("employment_type").$type<EmploymentType>(),
    incomeRange: text("income_range").$type<IncomeRange>(),
    familyType: text("family_type").$type<FamilyType>(),
    familyIntro: text("family_intro").default("").notNull(),
    fatherOccupation: text("father_occupation"),
    motherOccupation: text("mother_occupation"),
    siblings: text("siblings"),
    familyMembersCount: integer("family_members_count"),
    familyLocation: text("family_location"),
    diet: text("diet").$type<Diet>(),
    smoking: text("smoking").$type<Habit>(),
    drinking: text("drinking").$type<Habit>().default("prefer_not_to_say").notNull(),
    interests: jsonb("interests").$type<string[]>().default([]).notNull(),
    lifestyle: text("lifestyle"),
    religiousPractices: text("religious_practices"),
    gotra: text("gotra"),
    rashi: text("rashi"),
    nakshatra: text("nakshatra"),
    manglikStatus: text("manglik_status").$type<ManglikStatus>(),
    birthTime: text("birth_time"),
    birthPlace: text("birth_place"),
    horoscopeVisible: boolean("horoscope_visible").default(false).notNull(),
    photoVisibility: text("photo_visibility").$type<PhotoVisibility>().default("all").notNull(),
    visibility: text("visibility").$type<ProfileVisibility>().default("visible").notNull(),
    /** Explicit audience choice; independent of verification status and never auto-restricted. */
    discoveryAudience: text("discovery_audience")
      .$type<DiscoveryAudience>()
      .default("undecided")
      .notNull(),
    verificationReminderDismissedAt: timestamp("verification_reminder_dismissed_at", { withTimezone: true }),
    verificationChoiceMadeAt: timestamp("verification_choice_made_at", { withTimezone: true }),
    availability: text("availability")
      .$type<AvailabilityStatus>()
      .default("actively_looking")
      .notNull(),
    status: text("status").$type<ProfileStatus>().default("draft").notNull(),
    /** Set when the member completes the final onboarding submission. Null while onboarding is still in progress. */
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
    completeness: integer("completeness").default(0).notNull(),
    lastSettlementConfirmedAt: timestamp("last_settlement_confirmed_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("profiles_user_unique").on(t.userId),
    index("profiles_status_idx").on(t.status),
    index("profiles_gender_status_idx").on(t.gender, t.status),
    index("profiles_locality_idx").on(t.currentLocalityId),
    index("profiles_updated_idx").on(t.updatedAt),
  ],
);

export const profilePreferences = pgTable("profile_preferences", {
  profileId: text("profile_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  minAge: integer("min_age").default(24).notNull(),
  maxAge: integer("max_age").default(34).notNull(),
  minHeightCm: integer("min_height_cm"),
  maxHeightCm: integer("max_height_cm"),
  maritalStatuses: jsonb("marital_statuses")
    .$type<MaritalStatus[]>()
    .default(["never_married"])
    .notNull(),
  educationLevels: jsonb("education_levels").$type<EducationLevel[]>().default([]).notNull(),
  occupations: jsonb("occupations").$type<string[]>().default([]).notNull(),
  preferredAreaIds: jsonb("preferred_area_ids").$type<string[]>().default([]).notNull(),
  /** When true, saved education/occupation/diet/caste/preferred-area preferences become hard filters. */
  strictPreferences: boolean("strict_preferences").default(false).notNull(),
  settlementRequired: boolean("settlement_required").default(true).notNull(),
  dietPreferences: jsonb("diet_preferences").$type<Diet[]>().default([]).notNull(),
  /** Deprecated: no longer collected or evaluated. Kept only to preserve existing stored data. */
  communityPreferences: jsonb("community_preferences").$type<string[]>().default([]).notNull(),
  castePreferences: jsonb("caste_preferences").$type<string[]>().default([]).notNull(),
  familyExpectations: text("family_expectations").default("").notNull(),
  otherExpectations: text("other_expectations").default("").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mediaObjects = pgTable(
  "media_objects",
  {
    id: id(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    /** Bytes stored in Postgres (legacy/local fallback). Null when the object lives in R2. */
    data: bytea("data"),
    /** Cloudflare R2 object key. Null for rows stored in Postgres. */
    objectKey: text("object_key"),
    createdAt: createdAt(),
  },
  (t) => [index("media_owner_idx").on(t.ownerUserId)],
);

export const profilePhotos = pgTable(
  "profile_photos",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    mediaId: text("media_id")
      .notNull()
      .references(() => mediaObjects.id, { onDelete: "cascade" }),
    status: text("status").$type<PhotoStatus>().default("pending").notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    moderationNote: text("moderation_note"),
    reviewedByUserId: text("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    analysisStatus: text("analysis_status").$type<"pending" | "passed" | "flagged" | "failed" | "skipped">().default("pending").notNull(),
    analysisProvider: text("analysis_provider"),
    analysisFlags: jsonb("analysis_flags").$type<string[]>().default([]).notNull(),
    faceCount: integer("face_count"),
    nsfwScore: real("nsfw_score"),
    analysisSummary: text("analysis_summary"),
    analysisMeta: jsonb("analysis_meta").$type<Record<string, unknown>>(),
    analyzedAt: timestamp("analyzed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("profile_photos_profile_idx").on(t.profileId),
    index("profile_photos_status_idx").on(t.status),
  ],
);

export const profileManagers = pgTable(
  "profile_managers",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    managerUserId: text("manager_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    permissions: jsonb("permissions").$type<ManagerPermission[]>().default(["edit_profile"]).notNull(),
    status: text("status").$type<"active" | "revoked">().default("active").notNull(),
    consentRecordedAt: timestamp("consent_recorded_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("profile_managers_unique").on(t.profileId, t.managerUserId),
    index("profile_managers_user_idx").on(t.managerUserId),
  ],
);

export const managerInvites = pgTable(
  "manager_invites",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    permissions: jsonb("permissions").$type<ManagerPermission[]>().default(["edit_profile"]).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("manager_invites_code_unique").on(t.codeHash)],
);

export const interests = pgTable(
  "interests",
  {
    id: id(),
    senderProfileId: text("sender_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    receiverProfileId: text("receiver_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    note: text("note"),
    status: text("status").$type<InterestStatus>().default("pending").notNull(),
    createdAt: createdAt(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("interests_pair_unique").on(t.senderProfileId, t.receiverProfileId),
    index("interests_receiver_status_idx").on(t.receiverProfileId, t.status),
    index("interests_sender_status_idx").on(t.senderProfileId, t.status),
  ],
);

export const connections = pgTable(
  "connections",
  {
    id: id(),
    profileAId: text("profile_a_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    profileBId: text("profile_b_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    interestId: text("interest_id").references(() => interests.id, { onDelete: "set null" }),
    status: text("status").$type<ConnectionStatus>().default("active").notNull(),
    createdAt: createdAt(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    endedByProfileId: text("ended_by_profile_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    index("connections_a_idx").on(t.profileAId, t.status),
    index("connections_b_idx").on(t.profileBId, t.status),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    connectionId: text("connection_id")
      .notNull()
      .references(() => connections.id, { onDelete: "cascade" }),
    profileAId: text("profile_a_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    profileBId: text("profile_b_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    mutedByA: boolean("muted_by_a").default(false).notNull(),
    mutedByB: boolean("muted_by_b").default(false).notNull(),
    deletedForAAt: timestamp("deleted_for_a_at", { withTimezone: true }),
    deletedForBAt: timestamp("deleted_for_b_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("conversations_connection_unique").on(t.connectionId),
    index("conversations_a_idx").on(t.profileAId),
    index("conversations_b_idx").on(t.profileBId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderProfileId: text("sender_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    kind: text("kind").$type<MessageKind>().default("text").notNull(),
    flagReason: text("flag_reason"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_created_idx").on(t.conversationId, t.createdAt)],
);

export const shortlists = pgTable(
  "shortlists",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    targetProfileId: text("target_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.targetProfileId] })],
);

export const hiddenProfiles = pgTable(
  "hidden_profiles",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    hiddenProfileId: text("hidden_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.hiddenProfileId] })],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerProfileId: text("blocker_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    blockedProfileId: text("blocked_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.blockerProfileId, t.blockedProfileId] })],
);

export const reports = pgTable(
  "reports",
  {
    id: id(),
    reporterUserId: text("reporter_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reporterProfileId: text("reporter_profile_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reportedProfileId: text("reported_profile_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reportedMessageId: text("reported_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    category: text("category").$type<ReportCategory>().notNull(),
    details: text("details").default("").notNull(),
    status: text("status").$type<ReportStatus>().default("open").notNull(),
    resolutionNote: text("resolution_note"),
    resolvedByUserId: text("resolved_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("reports_status_idx").on(t.status), index("reports_profile_idx").on(t.reportedProfileId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").$type<VerificationType>().notNull(),
    status: text("status").$type<VerificationStatus>().default("pending").notNull(),
    method: text("method"),
    notes: text("notes"),
    reviewedByUserId: text("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [index("verifications_profile_type_idx").on(t.profileId, t.type)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<NotificationType>().notNull(),
    titleBn: text("title_bn").notNull(),
    titleEn: text("title_en").notNull(),
    bodyBn: text("body_bn").notNull(),
    bodyEn: text("body_en").notNull(),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_created_idx").on(t.userId, t.createdAt)],
);

export const consentRecords = pgTable(
  "consent_records",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    version: text("version").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow().notNull(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, string>>().default({}).notNull(),
  },
  (t) => [index("consent_user_type_idx").on(t.userId, t.type)],
);

export const adminActions = pgTable(
  "admin_actions",
  {
    id: id(),
    adminUserId: text("admin_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("admin_actions_created_idx").on(t.createdAt)],
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: id(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    contact: text("contact").notNull(),
    category: text("category").$type<TicketCategory>().default("other").notNull(),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status").$type<TicketStatus>().default("open").notNull(),
    resolutionNote: text("resolution_note"),
    handledByUserId: text("handled_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("support_tickets_status_idx").on(t.status)],
);

export const savedSearches = pgTable(
  "saved_searches",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    params: jsonb("params").$type<Record<string, string>>().default({}).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("saved_searches_profile_idx").on(t.profileId)],
);

export const profileViews = pgTable(
  "profile_views",
  {
    viewerProfileId: text("viewer_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    targetProfileId: text("target_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.viewerProfileId, t.targetProfileId] }),
    index("profile_views_viewer_idx").on(t.viewerProfileId, t.viewedAt),
  ],
);

export const familyActivityLogs = pgTable(
  "family_activity_logs",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    details: text("details"),
    createdAt: createdAt(),
  },
  (t) => [index("family_activity_profile_idx").on(t.profileId, t.createdAt)],
);

export const biodataShareTokens = pgTable(
  "biodata_share_tokens",
  {
    id: id(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("biodata_share_token_unique").on(t.token),
    index("biodata_share_profile_idx").on(t.profileId, t.createdAt),
  ],
);
