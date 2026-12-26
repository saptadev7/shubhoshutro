export type AadhaarConfigStatus = {
  configured: boolean;
  demoMode: boolean;
  provider: "uidai_ekyc" | "demo";
};

function isAadhaarDemoMode(): boolean {
  if (process.env.DEMO_MODE === "true") return true;
  if (process.env.DEMO_MODE === "false") return false;
  return process.env.NODE_ENV !== "production";
}

/**
 * Checks whether an official UIDAI-supported verification provider is configured.
 * Never logs or persists raw Aadhaar numbers.
 */
export function getAadhaarConfigStatus(): AadhaarConfigStatus {
  const configured = Boolean(
    process.env.UIDAI_CLIENT_ID?.trim() &&
      process.env.UIDAI_CLIENT_SECRET?.trim() &&
      process.env.UIDAI_API_URL?.trim(),
  );
  const demoMode = isAadhaarDemoMode();
  return {
    configured,
    demoMode,
    provider: configured ? "uidai_ekyc" : "demo",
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

export async function initiateUidaiAadhaarOtp(
  aadhaarDigits: string,
): Promise<{ ok: true; txnId: string } | { ok: false; code: "not_configured" | "invalid_aadhaar" | "provider_error" }> {
  const clean = aadhaarDigits.replace(/\s+/g, "");
  if (!isValidAadhaarInput(clean)) {
    return { ok: false, code: "invalid_aadhaar" };
  }

  const status = getAadhaarConfigStatus();
  if (!status.configured) {
    if (status.demoMode) {
      return { ok: true, txnId: `demo-txn-${Date.now()}` };
    }
    return { ok: false, code: "not_configured" };
  }

  try {
    const res = await fetch(`${process.env.UIDAI_API_URL}/otp`, {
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

export async function verifyUidaiAadhaarOtp(
  txnId: string,
  otp: string,
): Promise<{ ok: true } | { ok: false; code: "not_configured" | "invalid_otp" | "provider_error" }> {
  const cleanOtp = otp.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, code: "invalid_otp" };
  }

  const status = getAadhaarConfigStatus();
  if (!status.configured) {
    if (status.demoMode && txnId.startsWith("demo-txn-")) {
      return cleanOtp === "123456" ? { ok: true } : { ok: false, code: "invalid_otp" };
    }
    return { ok: false, code: "not_configured" };
  }

  try {
    const res = await fetch(`${process.env.UIDAI_API_URL}/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": process.env.UIDAI_CLIENT_ID!,
        "X-Client-Secret": process.env.UIDAI_CLIENT_SECRET!,
      },
      body: JSON.stringify({ txnId, otp: cleanOtp }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "invalid_otp" };
    return { ok: true };
  } catch {
    return { ok: false, code: "provider_error" };
  }
}
