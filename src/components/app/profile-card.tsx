"use client";

import Link from "next/link";
import { ArrowUpRight, Briefcase, GraduationCap, Home, Lock, MapPin } from "lucide-react";
import { Avatar } from "@/components/app/profile-bits";
import { Badge } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function LockedProfileCard({
  profileId,
  localityLabel,
  title,
  body,
  className,
}: {
  profileId: string;
  localityLabel: string;
  title: string;
  body: string;
  className?: string;
}) {
  const { locale } = useI18n();
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-3xl border border-dashed border-line-strong bg-paper/60",
        className,
      )}
    >
      <div className="relative flex aspect-[4/3.6] flex-col items-center justify-center gap-3 border-b border-dashed border-line p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full border border-line-strong bg-shankha">
          <Lock className="size-5 text-muted" aria-hidden />
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-shankha px-2.5 py-1 text-[10px] font-semibold text-muted">
          <MapPin className="size-2.5" aria-hidden />
          {localityLabel}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-bold leading-tight text-ink">{title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{body}</p>
        <Link
          href={`/profiles/${profileId}`}
          className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ink underline decoration-mustard decoration-2 underline-offset-4"
        >
          {locale === "bn" ? "কেন সীমাবদ্ধ?" : "Why is this restricted?"}
        </Link>
      </div>
    </article>
  );
}

export type ProfileCardProps = {
  profileId: string;
  displayName: string;
  age: number;
  localityLabel: string;
  occupation: string | null;
  employer?: string | null;
  qualificationLabel?: string | null;
  heightLabel?: string | null;
  primaryPhotoId: string | null;
  areas: string[];
  why?: string[];
  isNew?: boolean;
  className?: string;
};

export function ProfileCard({
  profileId,
  displayName,
  age,
  localityLabel,
  occupation,
  employer,
  qualificationLabel,
  primaryPhotoId,
  areas,
  why,
  isNew,
  className,
}: ProfileCardProps) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  return (
    <article
      className={cn(
        "group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-shankha shadow-[var(--shadow-card)] transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] hover:-translate-y-0.5 hover:border-ink/50 hover:shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      <Link
        href={`/profiles/${profileId}`}
        className="relative block aspect-[4/3.6] overflow-hidden border-b border-line bg-paper"
        aria-label={`${displayName}, ${age}`}
      >
        {primaryPhotoId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/media/${primaryPhotoId}`}
            alt={displayName}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
          />
        ) : (
          <span className="flex size-full items-center justify-center bg-paper" aria-hidden>
            <Avatar name={displayName} className="size-24 text-3xl shadow-sm sm:size-28" />
          </span>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {isNew ? <Badge tone="ink">{isBn ? "নতুন" : "New"}</Badge> : null}
        </div>
        <span className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full border border-shankha/30 bg-ink/75 text-shankha opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">
          {areas.slice(0, 2).map((area) => (
            <span
              key={area}
              className="inline-flex items-center gap-1 rounded-full border border-shankha/25 bg-ink/80 px-2.5 py-1 text-[10px] font-semibold leading-none text-shankha backdrop-blur-sm"
            >
              <MapPin className="size-2.5 text-mustard" aria-hidden />
              {area}
            </span>
          ))}
          {areas.length > 2 ? (
            <span className="inline-flex items-center rounded-full border border-shankha/25 bg-ink/80 px-2 py-1 text-[10px] font-semibold leading-none text-shankha">
              +{areas.length - 2}
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-base font-bold leading-tight text-ink">
            <Link href={`/profiles/${profileId}`} className="hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-4">
              {displayName}
            </Link>
            <span className="ml-1.5 font-medium text-muted">{age}</span>
          </h3>
        </div>

        <div className="mt-2 space-y-1 text-xs text-muted">
          <p className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{localityLabel}</span>
          </p>
          {occupation ? (
            <p className="flex items-center gap-1.5">
              <Briefcase className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                {occupation}
                {employer ? ` · ${employer}` : ""}
              </span>
            </p>
          ) : null}
          {qualificationLabel ? (
            <p className="flex items-center gap-1.5">
              <GraduationCap className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{qualificationLabel}</span>
            </p>
          ) : null}
        </div>

        {why && why.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {why.slice(0, 2).map((reason) => (
              <li
                key={reason}
                className="inline-flex items-center gap-1 rounded-full border border-moss/20 bg-moss-soft px-2 py-1 text-[10px] font-semibold leading-tight text-moss"
              >
                {reason}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
            <Home className="size-3 shrink-0" aria-hidden />
            {isBn ? "কলকাতায় বসবাসের পরিকল্পনা" : "Kolkata settlement plan"}
          </span>
          <Link
            href={`/profiles/${profileId}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink bg-mustard px-3 py-1.5 text-[11px] font-bold leading-none text-ink transition-colors hover:bg-ink hover:text-shankha"
          >
            {isBn ? "দেখুন" : "View"}
            <ArrowUpRight className="size-3" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
