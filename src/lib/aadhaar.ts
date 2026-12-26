export type AadhaarConfigStatus = {
  /** Master switch. When false the feature is completely hidden and all actions are rejected. */
  enabled: boolean;
  /** Whether a real UIDAI e-KYC provider is configured. */
  configured: boolean;
  /** Simulated OTP flow. Defaults to on until a real provider is configured or explicitly disabled. */
  demoMode: boolean;
  provider: "uidai_ekyc" | "demo" | "disabled";
};

export const AADHAAR_DEMO_OTP = "123456";

function isAadhaarEnabled(): boolean {
  const raw = process.env.AADHAAR_VERIFICATION_ENABLED?.trim().toLowerCase();
  return !(raw === "false" || raw === "0" || raw === "off");
}

function isAadhaarDemoMode(configured: boolean): boolean {
  const raw = process.env.AADHAAR_DEMO_MODE?.trim().toLowerCase();
  if (raw === "true" || raw === "1" || raw === "on") return true;
  if (raw === "false" || raw === "0" || raw === "off") return false;
  if (process.env.DEMO_MODE === "true") return true;
  // Demo stays on by default while no real provider exists, including in production.
  // Set AADHAAR_DEMO_MODE=false (or configure a provider) to turn the simulation off.
  return !configured;
}

/**
 * Current identity-verification configuration.
 * - Real provider: UIDAI_CLIENT_ID + UIDAI_CLIENT_SECRET + UIDAI_API_URL.
 * - Demo mode: simulated Aadhaar OTP (accepts any valid 12-digit number, OTP 123456).
 * - Disabled: AADHAAR_VERIFICATION_ENABLED=false hides the whole feature.
 * Never logs or persists raw Aadhaar numbers.
 */
export function getAadhaarConfigStatus(): AadhaarConfigStatus {
  const enabled = isAadhaarEnabled();
  const configured = Boolean(
    process.env.UIDAI_CLIENT_ID?.trim() &&
      process.env.UIDAI_CLIENT_SECRET?.trim() &&
      process.env.UIDAI_API_URL?.trim(),
  );
  if (!enabled) {
    return { enabled: false, configured, demoMode: false, provider: "disabled" };
  }
  const demoMode = isAadhaarDemoMode(configured);
  return {
    enabled,
    configured,
    demoMode,
    provider: configured && !demoMode ? "uidai_ekyc" : "demo",
  };
}

/**
 * Validates a 12-digit Aadhaar format only for initiating an official UIDAI OTP request.
 * Raw Aadhaar numbers are never stored in the database.
 */
export function isValidAadhaarInput(raw: string): boolean {
  const digits = raw.replace(/\s+/g, "");
  return /^\d{12}$/.test(digits) && !/^(\d)\1{11}$/.test(digits);
}

export type AadhaarInitiateResult =
  | { ok: true; txnId: string }
  | { ok: false; code: "disabled" | "not_configured" | "invalid_aadhaar" | "provider_error" };

export type AadhaarVerifyResult =
  | { ok: true }
  | { ok: false; code: "disabled" | "not_configured" | "invalid_otp" | "provider_error" };

export async function initiateUidaiAadhaarOtp(aadhaarDigits: string): Promise<AadhaarInitiateResult> {
  const status = getAadhaarConfigStatus();
  if (!status.enabled) return { ok: false, code: "disabled" };

  const clean = aadhaarDigits.replace(/\s+/g, "");
  if (!isValidAadhaarInput(clean)) {
    return { ok: false, code: "invalid_aadhaar" };
  }

  if (status.demoMode) {
    return { ok: true, txnId: `demo-txn-${Date.now()}` };
  }
  if (!status.configured) {
    return { ok: false, code: "not_configured" };
  }

  try {
    const res = await fetch(`${process.env.UIDAI_API_URL!.replace(/\/$/, "")}/otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": process.env.UIDAI_CLIENT_ID!,
        "X-Client-Secret": process.env.UIDAI_CLIENT_SECRET!,
      },
      body: JSON.stringify({ aadhaarNumber: clean }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "provider_error" };
    const data = (await res.json()) as { txnId?: string };
    if (!data?.txnId) return { ok: false, code: "provider_error" };
    return { ok: true, txnId: data.txnId };
  } catch {
    return { ok: false, code: "provider_error" };
  }
}

export async function verifyUidaiAadhaarOtp(txnId: string, otp: string): Promise<AadhaarVerifyResult> {
  const status = getAadhaarConfigStatus();
  if (!status.enabled) return { ok: false, code: "disabled" };

  const cleanOtp = otp.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, code: "invalid_otp" };
  }

  if (status.demoMode) {
    if (!txnId.startsWith("demo-txn-")) return { ok: false, code: "invalid_otp" };
    return cleanOtp === AADHAAR_DEMO_OTP ? { ok: true } : { ok: false, code: "invalid_otp" };
  }
  if (!status.configured) {
    return { ok: false, code: "not_configured" };
  }

  try {
    const res = await fetch(`${process.env.UIDAI_API_URL!.replace(/\/$/, "")}/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": process.env.UIDAI_CLIENT_ID!,
        "X-Client-Secret": process.env.UIDAI_CLIENT_SECRET!,
      },
      body: JSON.stringify({ txnId, otp: cleanOtp }),
      cache: "no-store",
    });
    if (!res.ok) {
      // 4xx from the provider usually means a wrong OTP; 5xx is a provider failure.
      return res.status >= 500 ? { ok: false, code: "provider_error" } : { ok: false, code: "invalid_otp" };
    }
    return { ok: true };
  } catch {
    return { ok: false, code: "provider_error" };
  }
}
