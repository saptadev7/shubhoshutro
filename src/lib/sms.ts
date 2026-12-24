/**
 * SMS adapter. Production OTP delivery requires an Indian DLT-registered
 * sender/template. MSG91 Flow API is implemented here; other providers can be
 * added behind the same function without touching the auth flow.
 */
export function isSmsConfigured(): boolean {
  return Boolean(
    process.env.MSG91_AUTH_KEY &&
      process.env.MSG91_TEMPLATE_ID &&
      process.env.MSG91_SENDER_ID,
  );
}

export async function sendOtpSms(phone: string, code: string): Promise<boolean> {
  if (!isSmsConfigured()) return false;

  const templateVariable = process.env.MSG91_OTP_VAR || "OTP";
  const payload = {
    template_id: process.env.MSG91_TEMPLATE_ID,
    sender: process.env.MSG91_SENDER_ID,
    short_url: "0",
    recipients: [
      {
        mobiles: `91${phone}`,
        [templateVariable]: code,
      },
    ],
  };

  try {
    const response = await fetch("https://control.msg91.com/api/v5/flow/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: process.env.MSG91_AUTH_KEY ?? "",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error("MSG91 OTP request failed", response.status, await response.text());
      return false;
    }
    const result = (await response.json()) as { type?: string };
    return result.type === "success";
  } catch (error) {
    console.error("MSG91 OTP request error", error);
    return false;
  }
}
