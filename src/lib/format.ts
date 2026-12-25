import type { Locale } from "@/lib/domain/constants";

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-IN").format(value);
}

export function formatDate(
  value: Date | string | null | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-IN", {
    ...options,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/** Returns the instant `days` days before now. Kept in a helper so server components stay pure to lint. */
export function daysAgo(days: number, now: number = Date.now()): Date {
  return new Date(now - days * 24 * 60 * 60 * 1000);
}

export function isWithinDays(
  value: Date | string | null | undefined,
  days: number,
  now: number = Date.now(),
): boolean {
  if (!value) return false;
  const date = typeof value === "string" ? new Date(value) : value;
  return now - date.getTime() < days * 24 * 60 * 60 * 1000;
}

export function isOlderThanDays(
  value: Date | string | null | undefined,
  days: number,
  now: number = Date.now(),
): boolean {
  if (!value) return true;
  const date = typeof value === "string" ? new Date(value) : value;
  return now - date.getTime() > days * 24 * 60 * 60 * 1000;
}

export function formatTime(value: Date | string, locale: Locale): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatRelativeTime(
  value: Date | string | null | undefined,
  locale: Locale,
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  const diffMs = date.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const rtf = new Intl.RelativeTimeFormat(locale === "bn" ? "bn" : "en", { numeric: "auto" });
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (abs < hour) {
    const minutes = Math.round(diffMs / minute);
    return minutes === 0 ? (locale === "bn" ? "এখন" : "just now") : rtf.format(minutes, "minute");
  }
  if (abs < day) return rtf.format(Math.round(diffMs / hour), "hour");
  if (abs < 30 * day) return rtf.format(Math.round(diffMs / day), "day");
  return formatDate(date, locale);
}

export function calculateAge(dateOfBirth: string, now: Date = new Date()): number {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  if (!year || !month || !day) return 0;
  // Use the India time zone for age so a birthday changes at midnight IST.
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  const currentYear = Number(parts.find((part) => part.type === "year")?.value);
  const currentMonth = Number(parts.find((part) => part.type === "month")?.value);
  const currentDay = Number(parts.find((part) => part.type === "day")?.value);
  let age = currentYear - year;
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age -= 1;
  return Math.max(0, age);
}

export function minLegalAge(gender: "female" | "male"): number {
  // Hindu Marriage Act, 1955: 21 for a bridegroom, 18 for a bride.
  return gender === "male" ? 21 : 18;
}

export function formatHeight(cm: number | null | undefined): { ft: number; inch: number } | null {
  if (!cm || cm <= 0) return null;
  const totalInches = Math.round(cm / 2.54);
  return { ft: Math.floor(totalInches / 12), inch: totalInches % 12 };
}

export function feetInchesToCm(ft: number, inch: number): number {
  return Math.round((ft * 12 + inch) * 2.54);
}

export function formatHeightImperial(cm: number | null | undefined): string {
  const parsed = formatHeight(cm);
  if (!parsed) return "";
  return `${parsed.ft}'${parsed.inch}"`;
}

export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "শু";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join("");
  return (Array.from(parts[0])[0] ?? "") + (Array.from(parts[parts.length - 1])[0] ?? "");
}

export function avatarTone(seed: string): { bg: string; ink: string; accent: string } {
  const tones = [
    { bg: "#F3E3B3", ink: "#2B2200", accent: "#FFC400" },
    { bg: "#E9D6CF", ink: "#3B1712", accent: "#C8102E" },
    { bg: "#D9E0D2", ink: "#1B2A19", accent: "#3F5A3B" },
    { bg: "#E6DCCB", ink: "#2A2115", accent: "#8A6D3B" },
    { bg: "#D7DEE6", ink: "#152130", accent: "#3C5876" },
    { bg: "#EFD9B8", ink: "#3B2A12", accent: "#B56B20" },
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return tones[hash % tones.length];
}

export function normalizedPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/** Masks a phone number for operational/admin surfaces; never returns a literal "null". */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "—";
  const trimmed = phone.trim();
  if (!trimmed) return "—";
  if (trimmed.startsWith("deleted-")) return "Deleted";
  const digits = normalizedPhone(trimmed);
  if (digits.length < 6) return "••••";
  return `+91 ${digits.slice(0, 2)}*** **${digits.slice(-3)}`;
}

/** Masks a free-form contact field when it is phone-like, otherwise returns it as entered. */
export function maskContact(contact: string | null | undefined): string {
  if (!contact) return "—";
  const trimmed = contact.trim();
  if (!trimmed) return "—";
  if (/^[+\d\s()-]{7,40}$/.test(trimmed)) return maskPhone(trimmed);
  return trimmed;
}

export function isValidIndianMobile(input: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizedPhone(input));
}
