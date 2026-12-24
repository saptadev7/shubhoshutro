import Link from "next/link";
import { cn } from "@/lib/utils";

type LogoVariant = "dark" | "light" | "mustard" | "red";

/**
 * Wordmark built from the supplied final Alinur-based SVG. Minimum usable width
 * is 140px; keep classes at or above that for primary brand placement.
 */
export function Logo({
  variant = "dark",
  className,
  href,
  alt = "শুভসূত্র",
}: {
  variant?: LogoVariant;
  className?: string;
  href?: string;
  alt?: string;
}) {
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/brand/wordmark-${variant}.svg`}
      alt={alt}
      width={2100}
      height={600}
      className={cn("block h-auto w-44 max-w-full", className)}
      decoding="async"
    />
  );
  if (href) {
    return (
      <Link href={href} aria-label={alt} className="inline-flex min-w-[140px] shrink-0 items-center">
        {image}
      </Link>
    );
  }
  return image;
}

export function BrandMark({ className, alt = "" }: { className?: string; alt?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/icons/mark.svg"
      alt={alt}
      width={64}
      height={64}
      className={cn("size-10 rounded-2xl", className)}
      decoding="async"
    />
  );
}
