import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark, Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { WelcomeAuth } from "@/components/auth/welcome-auth";
import { getSessionUser, hasProfile } from "@/lib/auth";
import { isGoogleAuthConfigured } from "@/lib/google-auth";

export const metadata: Metadata = {
  title: "Welcome",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const mode = typeof sp.mode === "string" ? sp.mode : undefined;
  const link = typeof sp.link === "string" ? sp.link : null;

  const user = await getSessionUser();
  if (user && mode !== "reset") {
    if (user.role !== "member") redirect("/admin");
    const profileExists = await hasProfile(user.id);
    if (!profileExists) redirect("/onboarding");
    if (!user.phoneVerifiedAt) redirect("/onboarding?step=verify-mobile");
    redirect("/home");
  }

  const googleEnabled = isGoogleAuthConfigured();
  const initialMode = mode === "reset" ? "reset" : "welcome";

  return (
    <div className="flex min-h-dvh flex-col bg-shankha">
      <div className="flex items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10 shrink-0 rounded-xl" />
          <Logo href="/login" variant="dark" className="w-32 sm:w-36" />
        </div>
        <LanguageSwitcher />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10 pt-2 sm:px-0">
        <WelcomeAuth googleEnabled={googleEnabled} initialMode={initialMode} linkToken={link} />
      </main>
    </div>
  );
}
