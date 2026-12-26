import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark, Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { getOptionalUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n";

export default async function WelcomePage() {
  const user = await getOptionalUser();
  if (user) {
    redirect(user.role === "member" ? "/home" : "/admin");
  }

  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-shankha px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
      <header className="flex items-center justify-end py-2">
        <LanguageSwitcher />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center text-center">
        <BrandMark className="size-20 rounded-2xl" alt={t.brand.name} />
        <h1 className="sr-only">{t.brand.name}</h1>
        <Logo variant="dark" className="mt-5 w-48" alt={t.brand.name} />
        <p className="mt-3 max-w-xs text-base font-medium leading-relaxed text-muted">
          {isBn
            ? "দুই জীবন। এক শহর। একই ভবিষ্যৎ।"
            : "Two lives. One city. A shared future."}
        </p>
      </main>

      <footer className="flex flex-col gap-3 pt-6">
        <Link
          href="/login?mode=signup"
          className={buttonVariants({ size: "lg", className: "w-full" })}
        >
          {isBn ? "সাইন আপ করুন" : "Sign up"}
        </Link>
        <Link
          href="/login?mode=login"
          className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
        >
          {isBn ? "আমার আগে থেকেই অ্যাকাউন্ট আছে" : "I already have an account"}
        </Link>
      </footer>
    </div>
  );
}
