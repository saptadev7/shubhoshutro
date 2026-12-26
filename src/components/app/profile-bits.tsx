import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, MapPin, ShieldCheck } from "lucide-react";
import { avatarTone, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Avatar({
  name,
  seed,
  photoId,
  className,
  textClassName,
}: {
  name: string;
  seed?: string;
  photoId?: string | null;
  className?: string;
  textClassName?: string;
}) {
  if (photoId) {
    return (
      <span className={cn("relative block overflow-hidden rounded-full bg-paper", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/media/${photoId}`} alt={name} className="size-full object-cover" loading="lazy" />
      </span>
    );
  }
  const tone = avatarTone(seed ?? name);
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-full font-bold leading-none",
        className,
        textClassName,
      )}
      style={{ backgroundColor: tone.bg, color: tone.ink }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
  className,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-col gap-3.5 sm:mb-7 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {kicker ? (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sindoor">{kicker}</p>
        ) : null}
        <h1 className="mt-1 font-editorial text-[26px] font-bold leading-snug tracking-tight text-ink sm:text-3xl lg:text-4xl">
          {title}
        </h1>
        {subtitle ? <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-shankha px-6 py-12 text-center",
        className,
      )}
    >
      {icon ? (
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-line bg-paper text-ink">
          {icon}
        </span>
      ) : null}
      <h2 className="text-[17px] font-bold text-ink">{title}</h2>
      {body ? <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted">{body}</p> : null}
      {action ? <div className="mt-5 w-full max-w-xs sm:w-auto">{action}</div> : null}
    </div>
  );
}

export function TrustPills({
  phoneVerified,
  photoReviewed,
  className,
}: {
  phoneVerified?: boolean;
  photoReviewed?: boolean;
  className?: string;
}) {
  if (!phoneVerified && !photoReviewed) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {phoneVerified ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-moss/25 bg-moss-soft px-2 py-1 text-[10px] font-semibold text-moss">
          <ShieldCheck className="size-3" aria-hidden />
          Phone verified
        </span>
      ) : null}
      {photoReviewed ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-1 text-[10px] font-semibold text-ink">
          <BadgeCheck className="size-3" aria-hidden />
          Photo reviewed
        </span>
      ) : null}
    </div>
  );
}

export function LocalityLine({ icon: Icon = MapPin, children }: { icon?: React.ElementType; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-muted">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function NoticeCard({
  tone = "neutral",
  icon,
  title,
  body,
  action,
}: {
  tone?: "neutral" | "warning" | "danger" | "success" | "dark";
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const tones = {
    neutral: "border-line-strong bg-shankha",
    warning: "border-mustard bg-mustard-soft/55 shadow-[inset_4px_0_0_#ffc400]",
    danger: "border-sindoor bg-sindoor-soft/60",
    success: "border-moss/35 bg-moss-soft/75",
    dark: "border-ink bg-ink text-shankha",
  };
  return (
    <div className={cn("flex flex-col gap-3 rounded-[10px] border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between", tones[tone])}>
      <div className="flex items-start gap-3">
        {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
        <div>
          <p className={cn("text-sm font-bold", tone === "dark" ? "text-shankha" : "text-ink")}>{title}</p>
          {body ? (
            <p className={cn("mt-1 text-sm leading-relaxed", tone === "dark" ? "text-shankha/70" : "text-muted")}>{body}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function KeywordLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink">
      {children}
    </Link>
  );
}
