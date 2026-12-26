"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";

  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl border border-sindoor/30 bg-sindoor-soft text-sindoor">
        <AlertTriangle className="size-6" aria-hidden />
      </span>
      <h1 className="mt-5 font-editorial text-2xl font-bold text-ink">
        {isBn ? "কিছু একটা সমস্যা হয়েছে" : "Something went wrong"}
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        {isBn
          ? "দুঃখিত, এই মুহূর্তে পাতাটি লোড করা যায়নি। আবার চেষ্টা করুন।"
          : "Sorry, we could not load this screen right now. Please try again."}
      </p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5 sm:flex-row sm:justify-center">
        <Button type="button" size="lg" onClick={reset} className="w-full sm:w-auto">
          <RotateCcw className="size-4" aria-hidden />
          {isBn ? "আবার চেষ্টা করুন" : "Try again"}
        </Button>
        <Link href="/home" className={buttonVariants({ variant: "outline", size: "lg", className: "w-full sm:w-auto" })}>
          <Home className="size-4" aria-hidden />
          {isBn ? "হোম" : "Home"}
        </Link>
      </div>
    </div>
  );
}
