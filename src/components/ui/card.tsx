import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  as: Comp = "div",
  ...props
}: React.HTMLAttributes<HTMLElement> & { as?: React.ElementType }) {
  return (
    <Comp
      className={cn("rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]", className)}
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
    info: "border-line-strong bg-paper/70 text-ink",
    success: "border-moss/35 bg-moss-soft text-moss",
    warning: "border-mustard bg-mustard-soft/60 text-ink shadow-[inset_4px_0_0_#ffc400]",
    danger: "border-sindoor bg-sindoor-soft/60 text-sindoor",
  };
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-[10px] border px-4 py-3 text-sm leading-relaxed", tones[tone], className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-line", className)} />;
}

export function AppSection({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("pt-2", className)}>
      {title ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className="divide-y divide-black/[0.06]">{children}</div>
    </section>
  );
}

export function AppRow({
  label,
  value,
  action,
  className,
}: {
  label: string;
  value: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-3 text-[15px]", className)}>
      <div className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted">{label}</span>
        <div className="mt-0.5 font-medium text-ink">{value}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
