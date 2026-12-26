import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canDiscover,
  getVerificationHomeState,
  isIdentityVerified,
  normalizeIdentityStatus,
  VERIFICATION_REMINDER_INTERVAL_MS,
  type DiscoveryParty,
} from "@/lib/domain/verification";

describe("canDiscover (two-way audience rule)", () => {
  const party = (verified: boolean, audience: DiscoveryParty["audience"]): DiscoveryParty => ({
    verified,
    audience,
  });

  const cases: [string, DiscoveryParty, DiscoveryParty, boolean][] = [
    ["unverified undecided -> unverified undecided", party(false, "undecided"), party(false, "undecided"), true],
    ["verified undecided -> verified undecided", party(true, "undecided"), party(true, "undecided"), true],
    ["verified all -> verified all", party(true, "all_members"), party(true, "all_members"), true],
    ["verified all -> unverified all", party(true, "all_members"), party(false, "all_members"), true],
    ["unverified all -> verified all", party(false, "all_members"), party(true, "all_members"), true],
    ["unverified undecided -> verified all", party(false, "undecided"), party(true, "all_members"), true],
    ["unverified non_verified_only -> unverified all", party(false, "non_verified_only"), party(false, "all_members"), true],
    ["unverified non_verified_only -> verified all (viewer restricted)", party(false, "non_verified_only"), party(true, "all_members"), false],
    ["verified all -> unverified non_verified_only (target restricted)", party(true, "all_members"), party(false, "non_verified_only"), false],
    ["verified all -> verified non_verified_only", party(true, "all_members"), party(true, "non_verified_only"), false],
    ["verified non_verified_only -> verified all", party(true, "non_verified_only"), party(true, "all_members"), false],
    ["unverified all -> unverified non_verified_only", party(false, "all_members"), party(false, "non_verified_only"), true],
  ];

  for (const [label, viewer, target, expected] of cases) {
    it(`${label} => ${expected}`, () => {
      expect(canDiscover(viewer, target)).toBe(expected);
    });
  }

  it("is symmetric", () => {
    const parties = [
      party(true, "all_members"),
      party(false, "all_members"),
      party(true, "non_verified_only"),
      party(false, "non_verified_only"),
      party(true, "undecided"),
      party(false, "undecided"),
    ];
    for (const a of parties) {
      for (const b of parties) {
        expect(canDiscover(a, b)).toBe(canDiscover(b, a));
      }
    }
  });
});

describe("identity status helpers", () => {
  it("treats legacy aadhaarVerifiedAt as verified", () => {
    expect(isIdentityVerified({ aadhaarVerifiedAt: new Date() })).toBe(true);
    expect(normalizeIdentityStatus({ aadhaarVerifiedAt: new Date() })).toBe("verified");
  });

  it("uses explicit status when no legacy timestamp exists", () => {
    expect(isIdentityVerified({ identityVerificationStatus: "verified", aadhaarVerifiedAt: null })).toBe(true);
    expect(isIdentityVerified({ identityVerificationStatus: "pending", aadhaarVerifiedAt: null })).toBe(false);
    expect(normalizeIdentityStatus({ identityVerificationStatus: "pending" })).toBe("pending");
    expect(normalizeIdentityStatus({})).toBe("not_started");
  });
});

describe("getVerificationHomeState", () => {
  const now = new Date("2026-12-26T12:00:00.000Z");
  const base = {
    featureEnabled: true,
    status: "not_started" as const,
    audience: "undecided" as const,
    reminderDismissedAt: null as Date | null,
    now,
  };

  it("prompts new unverified undecided members", () => {
    expect(getVerificationHomeState(base)).toBe("prompt");
  });

  it("prompts again only after 7 days when dismissed without choosing", () => {
    const recent = new Date(now.getTime() - VERIFICATION_REMINDER_INTERVAL_MS + 60_000);
    const due = new Date(now.getTime() - VERIFICATION_REMINDER_INTERVAL_MS);
    expect(getVerificationHomeState({ ...base, reminderDismissedAt: recent })).toBe("none");
    expect(getVerificationHomeState({ ...base, reminderDismissedAt: due })).toBe("prompt");
  });

  it("never prompts again after an explicit audience choice", () => {
    expect(getVerificationHomeState({ ...base, audience: "all_members" })).toBe("none");
    expect(getVerificationHomeState({ ...base, audience: "non_verified_only" })).toBe("none");
    expect(
      getVerificationHomeState({
        ...base,
        audience: "all_members",
        reminderDismissedAt: new Date(now.getTime() - VERIFICATION_REMINDER_INTERVAL_MS * 2),
      }),
    ).toBe("none");
  });

  it("shows status only for pending and failed members", () => {
    expect(
      getVerificationHomeState({ ...base, status: "pending", reminderDismissedAt: new Date(0) }),
    ).toBe("pending");
    expect(getVerificationHomeState({ ...base, status: "failed" })).toBe("failed");
  });

  it("shows nothing once verified", () => {
    expect(getVerificationHomeState({ ...base, status: "verified" })).toBe("none");
  });

  it("shows nothing when the feature is disabled", () => {
    expect(getVerificationHomeState({ ...base, featureEnabled: false })).toBe("none");
    expect(
      getVerificationHomeState({ ...base, featureEnabled: false, status: "pending" }),
    ).toBe("none");
  });
});

describe("Aadhaar feature configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function load() {
    return import("@/lib/aadhaar");
  }

  it("defaults to enabled demo mode when no UIDAI credentials exist", async () => {
    vi.stubEnv("AADHAAR_VERIFICATION_ENABLED", "");
    vi.stubEnv("AADHAAR_DEMO_MODE", "");
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("UIDAI_CLIENT_ID", "");
    vi.stubEnv("UIDAI_CLIENT_SECRET", "");
    vi.stubEnv("UIDAI_API_URL", "");
    const { getAadhaarConfigStatus } = await load();
    const status = getAadhaarConfigStatus();
    expect(status.enabled).toBe(true);
    expect(status.demoMode).toBe(true);
    expect(status.provider).toBe("demo");
  });

  it("can be disabled with AADHAAR_VERIFICATION_ENABLED=false", async () => {
    vi.stubEnv("AADHAAR_VERIFICATION_ENABLED", "false");
    const { getAadhaarConfigStatus, initiateUidaiAadhaarOtp, verifyUidaiAadhaarOtp } = await load();
    const status = getAadhaarConfigStatus();
    expect(status.enabled).toBe(false);
    expect(status.provider).toBe("disabled");
    expect(await initiateUidaiAadhaarOtp("123456789012")).toEqual({ ok: false, code: "disabled" });
    expect(await verifyUidaiAadhaarOtp("demo-txn-1", "123456")).toEqual({ ok: false, code: "disabled" });
  });

  it("uses the configured provider when credentials exist and demo is off", async () => {
    vi.stubEnv("AADHAAR_VERIFICATION_ENABLED", "true");
    vi.stubEnv("AADHAAR_DEMO_MODE", "false");
    vi.stubEnv("UIDAI_CLIENT_ID", "id");
    vi.stubEnv("UIDAI_CLIENT_SECRET", "secret");
    vi.stubEnv("UIDAI_API_URL", "https://example.invalid");
    const { getAadhaarConfigStatus } = await load();
    const status = getAadhaarConfigStatus();
    expect(status.provider).toBe("uidai_ekyc");
    expect(status.demoMode).toBe(false);
  });

  it("demo flow accepts a valid Aadhaar number and the demo OTP only", async () => {
    vi.stubEnv("AADHAAR_VERIFICATION_ENABLED", "true");
    vi.stubEnv("AADHAAR_DEMO_MODE", "true");
    vi.stubEnv("UIDAI_CLIENT_ID", "");
    vi.stubEnv("UIDAI_CLIENT_SECRET", "");
    vi.stubEnv("UIDAI_API_URL", "");
    const { AADHAAR_DEMO_OTP, isValidAadhaarInput, initiateUidaiAadhaarOtp, verifyUidaiAadhaarOtp } =
      await load();
    expect(isValidAadhaarInput("1234 5678 9012")).toBe(true);
    expect(isValidAadhaarInput("111111111111")).toBe(false);
    const init = await initiateUidaiAadhaarOtp("123456789012");
    expect(init.ok).toBe(true);
    if (!init.ok) return;
    expect(AADHAAR_DEMO_OTP).toBe("123456");
    expect(await verifyUidaiAadhaarOtp(init.txnId, "000000")).toEqual({ ok: false, code: "invalid_otp" });
    expect(await verifyUidaiAadhaarOtp(init.txnId, "123456")).toEqual({ ok: true });
  });
});
