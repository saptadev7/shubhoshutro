import * as React from "react";
import { cn } from "@/lib/utils";

const controlBase =
  "w-full rounded-xl border border-line-strong bg-shankha px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors hover:border-ink/50 focus:border-ink focus:outline-none focus:ring-2 focus:ring-mustard disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-sindoor";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlBase, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlBase, "min-h-28 resize-y leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        controlBase,
        "h-11 appearance-none [-webkit-appearance:none] [-moz-appearance:none] bg-[length:16px] bg-[right_0.85rem_center] bg-no-repeat pr-9",
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23080808' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cn("block text-sm font-semibold text-ink", className)} {...props}>
      {children}
      {required ? <span className="ml-1 text-sindoor">*</span> : null}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  optionalLabel,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optionalLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={htmlFor} required={required}>
          {label}
        </Label>
        {!required && optionalLabel ? (
          <span className="text-xs text-muted">{optionalLabel}</span>
        ) : null}
      </div>
      {children}
      {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
      {error ? (
        <p className="text-xs font-medium text-sindoor" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  className,
  label,
  description,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-shankha p-3 text-sm transition-colors hover:border-ink/50 has-[:checked]:border-ink has-[:checked]:bg-mustard-soft/40",
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-[#080808]"
        {...props}
      />
      <span className="min-w-0">
        <span className="block font-medium leading-snug text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span> : null}
      </span>
    </label>
  );
}

export function RadioCard({
  className,
  label,
  description,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-shankha p-4 transition-colors hover:border-ink/50 has-[:checked]:border-ink has-[:checked]:bg-mustard-soft/45 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mustard",
        className,
      )}
    >
      <input type="radio" className="mt-1 size-4 shrink-0 accent-[#080808]" {...props} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-snug text-ink">{label}</span>
        {description ? <span className="mt-1 block text-xs leading-relaxed text-muted">{description}</span> : null}
      </span>
    </label>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("space-y-4", className)}>
      {title ? (
        <legend className="mb-3 space-y-1">
          <span className="block text-base font-bold text-ink">{title}</span>
          {description ? <span className="block text-sm text-muted">{description}</span> : null}
        </legend>
      ) : null}
      {children}
    </fieldset>
  );
}
