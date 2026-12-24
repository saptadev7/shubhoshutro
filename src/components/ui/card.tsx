import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  as: Comp = "div",
  ...props
}: React.HTMLAttributes<HTMLElement> & { as?: React.ElementType }) {
  return (
    <Comp
      className={cn("rounded-3xl border border-line bg-shankha shadow-[var(--shadow-card)]", className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-1 p-5 pb-0 sm:p-6 sm:pb-0", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-lg font-bold tracking-tight text-ink", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm leading-relaxed text-muted", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 sm:p-6", className)} {...props} />;
}

type BadgeTone = "neutral" | "mustard" | "ink" | "sindoor" | "moss" | "outline" | "dark";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-line bg-paper text-ink",
  mustard: "border-ink/15 bg-mustard text-ink",
  ink: "border-ink bg-ink text-shankha",
  sindoor: "border-sindoor/25 bg-sindoor-soft text-sindoor",
  moss: "border-moss/25 bg-moss-soft text-moss",
  outline: "border-line-strong bg-transparent text-ink",
  dark: "border-shankha/25 bg-transparent text-shankha",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide",
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Alert({
  tone = "info",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: "info" | "success" | "warning" | "danger" }) {
  const tones = {
    info: "border-line-strong bg-paper text-ink",
    success: "border-moss/30 bg-moss-soft text-moss",
    warning: "border-mustard bg-mustard-soft/60 text-ink",
    danger: "border-sindoor/30 bg-sindoor-soft text-sindoor",
  };
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-2xl border px-4 py-3 text-sm leading-relaxed", tones[tone], className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-line", className)} />;
}
