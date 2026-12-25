/**
 * SMS adapter supporting Indian DLT-registered providers:
 *   1. MSG91 Flow API (MSG91_AUTH_KEY, MSG91_TEMPLATE_ID, MSG91_SENDER_ID)
 *   2. 2Factor.in (TWOFACTOR_API_KEY, optional TWOFACTOR_TEMPLATE_NAME)
 *   3. Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER)
 */
export function isSmsConfigured(): boolean {
  const msg91 = Boolean(
    process.env.MSG91_AUTH_KEY &&
      process.env.MSG91_TEMPLATE_ID &&
      process.env.MSG91_SENDER_ID,
  );
  const twoFactor = Boolean(process.env.TWOFACTOR_API_KEY);
  const twilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER,
  );
  return msg91 || twoFactor || twilio;
}

async function sendViaMsg91(phone: string, code: string): Promise<boolean> {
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
    console.error("MSG91 OTP request failed", response.status);
    return false;
  }
  const result = (await response.json()) as { type?: string };
  return result.type === "success";
}

async function sendViaTwoFactor(phone: string, code: string): Promise<boolean> {
  const apiKey = encodeURIComponent(process.env.TWOFACTOR_API_KEY ?? "");
  const template = process.env.TWOFACTOR_TEMPLATE_NAME
    ? `/${encodeURIComponent(process.env.TWOFACTOR_TEMPLATE_NAME)}`
    : "";
  const url = `https://2factor.in/API/V1/${apiKey}/SMS/+91${phone}/${encodeURIComponent(code)}${template}`;
  const response = await fetch(url, { method: "GET", signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    console.error("2Factor OTP request failed", response.status);
    return false;
  }
  const result = (await response.json()) as { Status?: string };
  return result.Status === "Success";
}

async function sendViaTwilio(phone: string, code: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID ?? "";
  const token = process.env.TWILIO_AUTH_TOKEN ?? "";
  const from = process.env.TWILIO_FROM_NUMBER ?? "";
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const body = new URLSearchParams({
    To: `+91${phone}`,
    From: from,
    Body: `Your Shubhoshutro verification OTP is ${code}. Valid for 5 minutes. Do not share this code with anyone.`,
  });

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    console.error("Twilio OTP request failed", response.status);
    return false;
  }
  return true;
}

export async function sendOtpSms(phone: string, code: string): Promise<boolean> {
  if (!isSmsConfigured()) return false;
  try {
    if (
      process.env.MSG91_AUTH_KEY &&
      process.env.MSG91_TEMPLATE_ID &&
      process.env.MSG91_SENDER_ID
    ) {
      return await sendViaMsg91(phone, code);
    }
    if (process.env.TWOFACTOR_API_KEY) {
      return await sendViaTwoFactor(phone, code);
    }
    if (
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
    ) {
      return await sendViaTwilio(phone, code);
    }
    return false;
  } catch (error) {
    console.error("OTP SMS request error", error);
    return false;
  }
}
