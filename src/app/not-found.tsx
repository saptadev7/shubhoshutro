import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { BrandMark } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n";

export default async function NotFound() {
  const { locale } = await getI18n();
  const isBn = locale === "bn";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-shankha px-6 py-12 text-center">
      <BrandMark className="size-12 rounded-2xl" />
      <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-sindoor">404</p>
      <h1 className="mt-2 font-editorial text-2xl font-bold text-ink sm:text-3xl">
        {isBn ? "পাতাটি খুঁজে পাওয়া যায়নি" : "Page not found"}
      </h1>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
        {isBn
          ? "আপনি যে পাতাটি খুঁজছেন তা সরানো হয়েছে বা মেয়াদ শেষ হয়ে গেছে।"
          : "The page you are looking for may have moved, expired, or been removed."}
      </p>
      <div className="mt-7 flex w-full max-w-xs flex-col gap-2.5 sm:flex-row sm:justify-center">
        <Link href="/home" className={buttonVariants({ size: "lg", className: "w-full sm:w-auto" })}>
          <Home className="size-4" aria-hidden />
          {isBn ? "হোমে ফিরুন" : "Go Home"}
        </Link>
        <Link href="/discover" className={buttonVariants({ variant: "outline", size: "lg", className: "w-full sm:w-auto" })}>
          <Compass className="size-4" aria-hidden />
          {isBn ? "খুঁজুন" : "Discover"}
        </Link>
      </div>
    </div>
  );
}
