import { describe, expect, it } from "vitest";
import { isValidAadhaarInput } from "@/lib/aadhaar";
import { BIODATA_SHARE_TTL_DAYS, defaultBiodataExpiry, isBiodataTokenActive } from "@/lib/domain/biodata-share";

describe("isValidAadhaarInput", () => {
  it("accepts 12-digit numbers with or without spaces", () => {
    expect(isValidAadhaarInput("2345 6789 0123")).toBe(true);
    expect(isValidAadhaarInput("234567890123")).toBe(true);
  });

  it("rejects short, non-numeric, or repeated-digit inputs", () => {
    expect(isValidAadhaarInput("12345")).toBe(false);
    expect(isValidAadhaarInput("111111111111")).toBe(false);
    expect(isValidAadhaarInput("23456789012a")).toBe(false);
  });
});

describe("biodata share token expiry & revocation", () => {
  it("defaults to 7 days expiry", () => {
    const start = new Date("2026-12-25T00:00:00Z");
    const expiry = defaultBiodataExpiry(start);
    const diffDays = Math.round((expiry.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    expect(diffDays).toBe(BIODATA_SHARE_TTL_DAYS);
    expect(diffDays).toBe(7);
  });

  it("checks active status against expiry and revocation", () => {
    const now = new Date("2026-12-25T12:00:00Z");
    const future = new Date("2026-12-30T12:00:00Z");
    const past = new Date("2026-12-20T12:00:00Z");

    expect(isBiodataTokenActive({ expiresAt: future, revokedAt: null }, now)).toBe(true);
    expect(isBiodataTokenActive({ expiresAt: past, revokedAt: null }, now)).toBe(false);
    expect(isBiodataTokenActive({ expiresAt: future, revokedAt: now }, now)).toBe(false);
  });
});
