"use client";

import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { changeLocaleAction } from "@/app/actions/locale";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/domain/constants";

function LocaleButton({
  locale,
  label,
  active,
  tone,
}: {
  locale: Locale;
  label: string;
  active: boolean;
  tone: "light" | "dark";
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="locale"
      value={locale}
      disabled={pending || active}
      aria-pressed={active}
      className={cn(
        "rounded-full px-2.5 py-1 text-[11px] font-bold leading-none transition-all disabled:cursor-default",
        pending && "opacity-60 animate-pulse",
        active
          ? tone === "dark"
            ? "bg-mustard text-ink"
            : "bg-ink text-shankha"
          : tone === "dark"
            ? "text-shankha/70 hover:text-shankha"
            : "text-muted hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}

export function LanguageSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  return (
    <form
      action={changeLocaleAction}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border p-0.5",
        tone === "dark" ? "border-shankha/20 bg-ink" : "border-line bg-paper",
      )}
      aria-label={t.common.language}
    >
      <input type="hidden" name="next" value={pathname || "/"} />
      <LocaleButton locale="bn" label="বাংলা" active={locale === "bn"} tone={tone} />
      <LocaleButton locale="en" label="EN" active={locale === "en"} tone={tone} />
    </form>
  );
}
