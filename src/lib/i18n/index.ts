import { cookies } from "next/headers";
import { bn } from "./bn";
import { en, type Dictionary } from "./en";
import { DEFAULT_LOCALE, type Locale } from "@/lib/domain/constants";
import { interpolate } from "./interpolate";

export const LOCALE_COOKIE = "ss_locale";

export { interpolate };

export function getDictionary(locale: Locale): Dictionary {
  return locale === "en" ? en : bn;
}

export function parseLocale(value: string | undefined | null): Locale {
  return value === "en" || value === "bn" ? value : DEFAULT_LOCALE;
}

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return parseLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}

export type { Dictionary };
