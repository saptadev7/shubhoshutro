import { describe, expect, it } from "vitest";
import { safetyFlagMessageKey, scanMessageSafety } from "@/lib/domain/safety";

describe("scanMessageSafety", () => {
  it("returns null for ordinary Bengali and English conversation", () => {
    expect(scanMessageSafety("নমস্কার, কেমন আছেন?")).toBeNull();
    expect(scanMessageSafety("Would you like to meet for coffee with our families?")).toBeNull();
  });

  it("flags OTP and credential requests in both scripts", () => {
    expect(scanMessageSafety("Please share the OTP you just received")).toBe("otp_or_credentials");
    expect(scanMessageSafety("আপনার ওটিপি নম্বরটা পাঠান")).toBe("otp_or_credentials");
    expect(scanMessageSafety("What is your password?")).toBe("otp_or_credentials");
  });

  it("flags bank and UPI details", () => {
    expect(scanMessageSafety("Send me your bank account and IFSC")).toBe("bank_details");
    expect(scanMessageSafety("আপনার ইউপিআই আইডি দিন")).toBe("bank_details");
  });

  it("flags investment and crypto talk", () => {
    expect(scanMessageSafety("I can double your bitcoin investment")).toBe("investment_or_crypto");
    expect(scanMessageSafety("ক্রিপ্টো ট্রেডিংয়ে ভালো মুনাফা হবে")).toBe("investment_or_crypto");
  });

  it("flags money requests", () => {
    expect(scanMessageSafety("I need urgent money for hospital fees")).toBe("money_request");
    expect(scanMessageSafety("একটু টাকা পাঠান")).toBe("money_request");
  });

  it("flags external links and phone numbers", () => {
    expect(scanMessageSafety("See https://example.com")).toBe("external_link");
    expect(scanMessageSafety("Add me on wa.me")).toBe("external_link");
    expect(scanMessageSafety("Call me on 9830000001")).toBe("phone_number");
    expect(scanMessageSafety("+91 98300 00001")).toBe("phone_number");
  });

  it("checks credential rules before money and links", () => {
    expect(scanMessageSafety("Send money and your OTP")).toBe("otp_or_credentials");
  });

  it("returns a translation key for the generic safety reminder", () => {
    expect(safetyFlagMessageKey(null)).toBeNull();
    expect(safetyFlagMessageKey("money_request")).toBe("chat.messageFlagged");
  });
});
