import { describe, expect, it } from "vitest";
import {
  avatarTone,
  calculateAge,
  formatDate,
  formatHeight,
  formatNumber,
  initials,
  isValidIndianMobile,
  minLegalAge,
  normalizedPhone,
} from "@/lib/format";

describe("phone helpers", () => {
  it("normalises Indian mobile formats", () => {
    expect(normalizedPhone("+91 98300 00001")).toBe("9830000001");
    expect(normalizedPhone("098300-00001")).toBe("9830000001");
    expect(normalizedPhone("919830000001")).toBe("9830000001");
    expect(normalizedPhone("9830000001")).toBe("9830000001");
  });

  it("accepts only 10-digit Indian mobiles starting 6-9", () => {
    expect(isValidIndianMobile("9830000001")).toBe(true);
    expect(isValidIndianMobile("+91 90000 00000")).toBe(true);
    expect(isValidIndianMobile("5830000001")).toBe(false);
    expect(isValidIndianMobile("983000001")).toBe(false);
    expect(isValidIndianMobile("98300000123")).toBe(false);
  });
});

describe("calculateAge", () => {
  it("computes age relative to IST date", () => {
    // 1996-01-15 → 27 until midnight IST on 2024-01-15, then 28.
    expect(calculateAge("1996-01-15", new Date("2024-01-14T12:00:00Z"))).toBe(27);
    expect(calculateAge("1996-01-15", new Date("2024-01-15T12:00:00Z"))).toBe(28);
    expect(calculateAge("1996-01-15", new Date("2024-06-15T12:00:00Z"))).toBe(28);
  });

  it("rolls over at midnight IST, not UTC", () => {
    // 2024-01-14T18:45Z is 2024-01-15 00:15 IST → birthday has arrived.
    expect(calculateAge("1996-01-15", new Date("2024-01-14T18:45:00Z"))).toBe(28);
    expect(calculateAge("1996-01-15", new Date("2024-01-14T18:15:00Z"))).toBe(27);
  });

  it("returns 0 for malformed input", () => {
    expect(calculateAge("")).toBe(0);
    expect(calculateAge("not-a-date")).toBe(0);
  });

  it("never returns a negative age", () => {
    expect(calculateAge("2030-01-01", new Date("2024-01-01T00:00:00Z"))).toBe(0);
  });
});

describe("minLegalAge", () => {
  it("uses 21 for men and 18 for women", () => {
    expect(minLegalAge("male")).toBe(21);
    expect(minLegalAge("female")).toBe(18);
  });
});

describe("display helpers", () => {
  it("formats heights into feet and inches", () => {
    expect(formatHeight(168)).toEqual({ ft: 5, inch: 6 });
    expect(formatHeight(150)).toEqual({ ft: 4, inch: 11 });
    expect(formatHeight(null)).toBeNull();
    expect(formatHeight(0)).toBeNull();
  });

  it("builds initials for Latin and Bengali names", () => {
    expect(initials("Ananya Chatterjee")).toBe("AC");
    expect(initials("সপ্তর্ষি")).toBe("সপ");
    expect(initials("")).toBe("শু");
  });

  it("keeps avatar tones stable for a seed", () => {
    expect(avatarTone("profile-1")).toEqual(avatarTone("profile-1"));
    expect(avatarTone("profile-1").bg).toMatch(/^#/);
  });

  it("formats dates and numbers for both locales", () => {
    expect(formatDate(null, "en")).toBe("");
    expect(formatDate("not-a-date", "en")).toBe("");
    expect(formatDate(new Date("2024-03-01T06:00:00Z"), "en")).toContain("2024");
    expect(formatNumber(1200, "en")).toBe("1,200");
    expect(formatNumber(1200, "bn")).not.toBe("1,200");
  });
});
