export type SafetyFlag =
  | "money_request"
  | "otp_or_credentials"
  | "bank_details"
  | "investment_or_crypto"
  | "external_link"
  | "phone_number";

type SafetyRule = {
  flag: SafetyFlag;
  pattern: RegExp;
};

const RULES: SafetyRule[] = [
  {
    flag: "otp_or_credentials",
    pattern: /\b(otp|one[\s-]?time\s+password|verification code|cvv|password|pin)\b|ওটিপি|পাসওয়ার্ড|ভেরিফিকেশন কোড/i,
  },
  {
    flag: "bank_details",
    pattern: /\b(bank account|account number|ifsc|net\s?banking|upi id|card number)\b|ব্যাঙ্ক|হিসাব নম্বর|ইউপিআই/i,
  },
  {
    flag: "investment_or_crypto",
    pattern: /\b(bitcoin|crypto|usdt|forex|trading|investment|profit|returns?)\b|ক্রিপ্টো|বিনিয়োগ|ট্রেডিং|মুনাফা/i,
  },
  {
    flag: "money_request",
    pattern:
      /\b(send|transfer|pay|need|urgent|help).{0,32}\b(money|cash|rupees?|inr|upi|gpay|paytm|phonepe|fees?)\b|\b(money|cash|টাকা|পয়সা).{0,24}(send|transfer|need|urgent|পাঠা|দরকার|লাগবে)|টাকা\s*পাঠা|টাকা\s*দরকার/i,
  },
  {
    flag: "external_link",
    pattern: /https?:\/\/|www\.|\b(t\.me|wa\.me|bit\.ly|tinyurl\.com)\b|[a-z0-9-]+\.(com|in|net|org|xyz|top)\b/i,
  },
  {
    flag: "phone_number",
    pattern: /(?<!\d)(?:\+?91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}(?!\d)/,
  },
];

/**
 * Flags messages that deserve a safety reminder and moderator visibility.
 * It never blocks delivery automatically: a false positive should not silence
 * a genuine conversation, and the reminder is shown to both participants.
 */
export function scanMessageSafety(text: string): SafetyFlag | null {
  for (const rule of RULES) {
    if (rule.pattern.test(text)) return rule.flag;
  }
  return null;
}

export function safetyFlagMessageKey(flag: SafetyFlag | null): string | null {
  if (!flag) return null;
  return "chat.messageFlagged";
}
