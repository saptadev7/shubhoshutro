import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Compass,
  Download,
  MapPin,
  MessageSquareLock,
  Search,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { getOptionalUser, isDemoMode } from "@/lib/auth";
import { getI18n, interpolate } from "@/lib/i18n";
import { KOLKATA_ZONES, type KolkataZone } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

// App store listing URL. Configure NEXT_PUBLIC_PLAY_STORE_URL in production.
const APP_STORE_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? "https://play.google.com/store/apps/details?id=in.shubhoshutro.app";

const ZONE_META: Record<KolkataZone, { areasBn: string; areasEn: string }> = {
  south_kolkata: { areasBn: "বালিগঞ্জ · টালিগঞ্জ · বেহালা · যাদবপুর", areasEn: "Ballygunge · Tollygunge · Behala · Jadavpur" },
  central_kolkata: { areasBn: "পার্ক সার্কাস · এন্টালি · বৌবাজার", areasEn: "Park Circus · Entally · Baubazar" },
  north_kolkata: { areasBn: "শ্যামবাজার · দমদম · বরাহনগর · দক্ষিণেশ্বর", areasEn: "Shyambazar · Dum Dum · Baranagar · Dakshineswar" },
  howrah: { areasBn: "শিবপুর · বালি · হাওড়া স্টেশন · সাঁতরাগাছি", areasEn: "Shibpur · Bally · Howrah Station · Santragachi" },
  salt_lake: { areasBn: "সল্টলেক সেক্টর ১–৫ · বাগুইআটি · কেষ্টোপুর", areasEn: "Salt Lake Sector 1–5 · Baguiati · Kestopur" },
  new_town: { areasBn: "নিউ টাউন · রাজারহাট · চিনার পার্ক · এক্সাইড", areasEn: "New Town · Rajarhat · Chinar Park · Axis Mall" },
  greater_kolkata: { areasBn: "ব্যারাকপুর · ভাটপাড়া · বজবজ · মহেশতলা", areasEn: "Barrackpore · Bhatpara · Budge Budge · Maheshtala" },
};

export default async function LandingPage() {
  const { locale, t } = await getI18n();
  const user = await getOptionalUser();
  const demo = isDemoMode();
  const isBn = locale === "bn";
  const year = new Date().getFullYear();

  const primaryHref = user ? "/home" : "/login";

  return (
    <div className="flex min-h-dvh flex-col bg-shankha">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-shankha/90 backdrop-blur-md">
        <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo href="/" variant="dark" className="w-36 sm:w-40" />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
            <a href="#why" className="transition-colors hover:text-ink">{t.landing.whyKicker}</a>
            <a href="#how" className="transition-colors hover:text-ink">{t.landing.howKicker}</a>
            <a href="#zones" className="transition-colors hover:text-ink">{t.landing.zonesKicker}</a>
            <a href="#safety" className="transition-colors hover:text-ink">{t.landing.safetyKicker}</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <Link
              href={primaryHref}
              className={cn(buttonVariants({ size: "sm" }), "hidden sm:inline-flex")}
            >
              {user ? t.nav.dashboard : t.common.login}
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-line">
          <div className="rule-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
          <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14">
            <div>
              <Badge tone="mustard" className="gap-1.5 px-3 py-1.5 text-xs">
                <MapPin className="size-3.5" aria-hidden />
                {t.landing.badge}
              </Badge>
              <h1 className="mt-6 font-editorial text-[2.35rem] font-bold leading-[1.18] tracking-tight text-ink sm:text-6xl sm:leading-[1.1]">
                {t.landing.heroTitle}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                {t.landing.heroLead}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
                  {t.landing.ctaDownload}
                  <Download aria-hidden />
                </a>
                <a href="#how" className={buttonVariants({ variant: "outline", size: "lg" })}>
                  {t.landing.ctaSecondary}
                </a>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5 font-semibold text-moss">
                  <BadgeCheck className="size-4" aria-hidden />
                  {t.landing.trustFree}
                </span>
                <span aria-hidden>·</span>
                <span>{t.landing.trustCommunity}</span>
                <span aria-hidden>·</span>
                <span>{t.landing.trustKolkata}</span>
              </p>
              {demo ? (
                <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-dashed border-line-strong bg-paper px-3.5 py-1.5 text-xs text-muted">
                  <Sparkles className="size-3.5 text-ink" aria-hidden />
                  {isBn
                    ? "ডেমো পরিবেশ — লগইন পাতা থেকে নমুনা অ্যাকাউন্টে ঢুকে দেখতে পারেন।"
                    : "Demo environment — try a sample account from the login page."}
                </p>
              ) : null}
            </div>

            {/* Editorial settlement card */}
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="absolute -right-4 -top-5 hidden h-full w-full rotate-2 rounded-[2rem] border border-line bg-paper sm:block" aria-hidden />
              <div className="relative rounded-[2rem] border border-ink bg-shankha p-5 shadow-[var(--shadow-lift)] sm:p-6">
                <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-full bg-mustard">
                      <Compass className="size-4.5 text-ink" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-bold leading-tight text-ink">
                        {isBn ? "কলকাতা সেটেলমেন্ট প্ল্যান" : "Kolkata settlement plan"}
                      </p>
                      <p className="text-[11px] text-muted">
                        {isBn ? "প্রতিটি প্রোফাইলের কেন্দ্রে" : "At the centre of every profile"}
                      </p>
                    </div>
                  </div>
                  <Badge tone="ink">{isBn ? "নমুনা" : "Sample"}</Badge>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-2xl border border-line bg-paper/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {isBn ? "এখন থাকেন" : "Lives now"}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-bold text-ink">
                      <MapPin className="size-4 text-sindoor" aria-hidden />
                      {isBn ? "বালিগঞ্জ, দক্ষিণ কলকাতা" : "Ballygunge, South Kolkata"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 px-1 text-xs text-muted">
                    <span className="h-px flex-1 bg-line" aria-hidden />
                    <span>{isBn ? "বিয়ের পরে" : "After marriage"}</span>
                    <span className="h-px flex-1 bg-line" aria-hidden />
                  </div>
                  <div className="rounded-2xl border-2 border-ink bg-mustard-soft/50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {isBn ? "একসাথে গড়তে চান" : "Wants to build a home in"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(isBn
                        ? ["বালিগঞ্জ", "সল্টলেক", "নিউ টাউন"]
                        : ["Ballygunge", "Salt Lake", "New Town"]
                      ).map((area, index) => (
                        <span
                          key={area}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold",
                            index === 0
                              ? "border-ink bg-ink text-shankha"
                              : "border-line-strong bg-shankha text-ink",
                          )}
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      {isBn
                        ? "সময়সূচি: আগামী ৬ মাসের মধ্যে · কলকাতার ভিতরে স্থানান্তরে রাজি"
                        : "Timeline: within 6 months · Open to relocating within Kolkata"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                  {[
                    { icon: ShieldCheck, label: isBn ? "ফোন যাচাই" : "Phone verified" },
                    { icon: UserRoundCheck, label: isBn ? "ছবি পর্যালোচনা" : "Photo reviewed" },
                    { icon: MessageSquareLock, label: isBn ? "গোপন চ্যাট" : "Private chat" },
                  ].map((item) => (
                    <div key={item.label} className="flex flex-col items-center gap-1.5 px-1">
                      <item.icon className="size-4.5 text-ink" aria-hidden />
                      <span className="text-[11px] font-medium leading-tight text-muted">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-b border-line bg-ink text-shankha">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-6 gap-y-5 px-5 py-7 sm:px-8 lg:grid-cols-4">
            {[
              { icon: MapPin, label: t.landing.trustKolkata, sub: isBn ? "১০০+ এলাকা, ৭টি জোন" : "100+ localities, 7 zones" },
              { icon: ShieldCheck, label: t.landing.trustSafety, sub: isBn ? "OTP যাচাই ও মানুষের ছবি পর্যালোচনা" : "OTP verification & human photo review" },
              { icon: Building2, label: t.landing.trustCommunity, sub: isBn ? "হিন্দু বাঙালি পরিবারের জন্য" : "Made for Hindu Bengali families" },
              { icon: BadgeCheck, label: t.landing.trustFree, sub: isBn ? "কোনো সাবস্ক্রিপশন নেই" : "No subscription needed" },
            ].map((item) => (
              <div key={item.label} className="flex items-start gap-3">
                <item.icon className="mt-0.5 size-5 shrink-0 text-mustard" aria-hidden />
                <div>
                  <p className="text-sm font-semibold leading-snug">{item.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-shankha/60">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Why */}
        <section id="why" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sindoor">{t.landing.whyKicker}</p>
              <h2 className="mt-3 font-editorial text-3xl font-bold leading-tight text-ink sm:text-5xl">
                {t.landing.whyTitle}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted">{t.landing.whyLead}</p>
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {[
                { icon: MapPin, title: t.landing.pillarKolkataTitle, desc: t.landing.pillarKolkataDesc, featured: true },
                { icon: Building2, title: t.landing.pillarCommunityTitle, desc: t.landing.pillarCommunityDesc },
                { icon: ShieldCheck, title: t.landing.pillarTrustTitle, desc: t.landing.pillarTrustDesc },
                { icon: BadgeCheck, title: t.landing.pillarFreeTitle, desc: t.landing.pillarFreeDesc },
              ].map((pillar, index) => (
                <article
                  key={pillar.title}
                  className={cn(
                    "relative overflow-hidden rounded-3xl border p-6 sm:p-8",
                    pillar.featured
                      ? "border-ink bg-ink text-shankha sm:col-span-2 sm:grid sm:grid-cols-[1fr_0.9fr] sm:items-end sm:gap-7"
                      : "border-line bg-shankha",
                  )}
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex size-11 items-center justify-center rounded-2xl border",
                          pillar.featured ? "border-mustard bg-mustard text-ink" : "border-line bg-paper text-ink",
                        )}
                      >
                        <pillar.icon className="size-5" aria-hidden />
                      </span>
                      <span
                        className={cn(
                          "font-editorial text-sm font-semibold",
                          pillar.featured ? "text-mustard" : "text-muted",
                        )}
                      >
                        0{index + 1}
                      </span>
                    </div>
                    <h3
                      className={cn(
                        "mt-5 text-xl font-bold tracking-tight",
                        pillar.featured ? "font-editorial text-2xl text-shankha sm:text-3xl" : "text-ink",
                      )}
                    >
                      {pillar.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-2.5 text-sm leading-relaxed",
                        pillar.featured ? "text-shankha/70 sm:text-base" : "text-muted",
                      )}
                    >
                      {pillar.desc}
                    </p>
                  </div>
                  {pillar.featured ? (
                    <div className="mt-6 grid grid-cols-2 gap-2 sm:mt-0" aria-hidden>
                      {KOLKATA_ZONES.slice(0, 6).map((zone) => (
                        <div
                          key={zone}
                          className="rounded-xl border border-shankha/15 bg-shankha/5 px-3 py-2.5 text-[11px] font-medium text-shankha/80"
                        >
                          {t.enums.zone[zone]}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-b border-line bg-paper/60 py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sindoor">{t.landing.howKicker}</p>
              <h2 className="mt-3 font-editorial text-3xl font-bold leading-tight text-ink sm:text-5xl">
                {t.landing.howTitle}
              </h2>
            </div>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: UserRoundCheck, title: t.landing.step1Title, desc: t.landing.step1Desc },
                { icon: MapPin, title: t.landing.step2Title, desc: t.landing.step2Desc },
                { icon: Search, title: t.landing.step3Title, desc: t.landing.step3Desc },
                { icon: MessageSquareLock, title: t.landing.step4Title, desc: t.landing.step4Desc },
              ].map((step, index) => (
                <li key={step.title} className="relative flex flex-col rounded-3xl border border-line bg-shankha p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-full border border-ink bg-mustard text-ink">
                      <step.icon className="size-4.5" aria-hidden />
                    </span>
                    <span className="font-editorial text-3xl font-bold text-line-strong">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{step.desc}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex flex-col items-start gap-4 rounded-3xl border border-ink bg-mustard p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <p className="max-w-xl text-sm font-medium leading-relaxed text-ink sm:text-base">
                {isBn
                  ? "আপনার প্রোফাইল আমাদের টিম দেখার পরেই সদস্যদের কাছে দেখা যাবে। ফোন নম্বর কখনও প্রকাশ্যে আসে না।"
                  : "Your profile appears to members only after our team reviews it. Your phone number is never shown publicly."}
              </p>
              <Link href={primaryHref} className={buttonVariants({ variant: "dark", size: "md" })}>
                {t.common.getStarted}
                <ArrowRight aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* Zones */}
        <section id="zones" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-sindoor">{t.landing.zonesKicker}</p>
                <h2 className="mt-3 font-editorial text-3xl font-bold leading-tight text-ink sm:text-5xl">
                  {t.landing.zonesTitle}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted">{t.landing.zonesLead}</p>
                <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-paper px-4 py-3 text-sm leading-relaxed text-ink">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-sindoor" aria-hidden />
                  {t.landing.zonesNote}
                </p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {KOLKATA_ZONES.map((zone) => (
                  <div key={zone} className="rounded-2xl border border-line bg-shankha p-4">
                    <p className="text-sm font-bold text-ink">{t.enums.zone[zone]}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {isBn ? ZONE_META[zone].areasBn : ZONE_META[zone].areasEn}
                    </p>
                  </div>
                ))}
                <div className="flex items-center justify-center rounded-2xl border border-dashed border-line-strong bg-paper/60 p-4 text-center text-xs leading-relaxed text-muted">
                  {isBn
                    ? "তালিকা প্রশাসন পরিচালিত — নতুন এলাকা যোগ হলে সবার প্রোফাইলে দেখা যাবে।"
                    : "Admin-managed list — new localities appear across profiles as the service area grows."}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Safety */}
        <section id="safety" className="scroll-mt-20 border-b border-line bg-ink py-16 text-shankha sm:py-24">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-mustard">{t.landing.safetyKicker}</p>
              <h2 className="mt-3 font-editorial text-3xl font-bold leading-tight text-shankha sm:text-5xl">
                {t.landing.safetyTitle}
              </h2>
              <ul className="mt-8 space-y-4">
                {[t.landing.safetyPoint1, t.landing.safetyPoint2, t.landing.safetyPoint3].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-shankha/80 sm:text-base">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-mustard text-ink">
                      <ShieldCheck className="size-3.5" aria-hidden />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-shankha/15 bg-shankha/[0.04] p-6 sm:p-8">
              <p className="font-editorial text-2xl font-semibold leading-snug text-shankha">
                {isBn
                  ? "“ভালো প্রোফাইল মানে সৎ তথ্য, স্পষ্ট উদ্দেশ্য আর সম্মান।”"
                  : "“A good profile means honest details, clear intentions and respect.”"}
              </p>
              <div className="mt-6 space-y-3 border-t border-shankha/15 pt-6 text-sm">
                {[
                  { k: isBn ? "কী যাচাই করা হয়" : "What we verify", v: isBn ? "শুধু মোবাইল নম্বর (OTP) ও আপলোড করা ছবি" : "Only mobile number (OTP) and uploaded photos" },
                  { k: isBn ? "যা যাচাই করা হয় না" : "What we do not verify", v: isBn ? "আয়, শিক্ষা, পেশা বা পরিচয়পত্র" : "Income, education, profession or identity documents" },
                  { k: isBn ? "পরিবার পরিচালিত প্রোফাইল" : "Family-managed profiles", v: isBn ? "প্রাপ্তবয়স্ক মালিকের সম্মতিতে, যে কোনো সময় প্রত্যাহারযোগ্য" : "With adult owner consent, revocable at any time" },
                ].map((row) => (
                  <div key={row.k} className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-6">
                    <span className="text-shankha/50">{row.k}</span>
                    <span className="font-medium text-shankha sm:text-right">{row.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden border-b border-line bg-mustard py-16 sm:py-20">
          <div className="dot-field pointer-events-none absolute inset-0 opacity-40" aria-hidden />
          <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start gap-7 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-editorial text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
                {t.landing.ctaTitle}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/75 sm:text-lg">{t.landing.ctaLead}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "dark", size: "lg" })}>
                {t.landing.ctaDownload}
                <Download aria-hidden />
              </a>
              <Link href="/login" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {t.common.login}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-shankha">
        <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
          <div className="grid gap-8 sm:grid-cols-[1.2fr_1fr_1fr]">
            <div>
              <Logo variant="dark" className="w-36" />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t.landing.footerTagline}</p>
              <p className="mt-2 text-xs text-muted">{t.landing.madeIn}</p>
            </div>
            <div className="text-sm">
              <p className="font-bold text-ink">{isBn ? "প্ল্যাটফর্ম" : "Platform"}</p>
              <ul className="mt-3 space-y-2 text-muted">
                <li><a href="#why" className="hover:text-ink">{t.landing.whyKicker}</a></li>
                <li><a href="#how" className="hover:text-ink">{t.landing.howKicker}</a></li>
                <li><a href="#zones" className="hover:text-ink">{t.landing.zonesKicker}</a></li>
                <li><Link href="/login" className="hover:text-ink">{t.common.login}</Link></li>
              </ul>
            </div>
            <div className="text-sm">
              <p className="font-bold text-ink">{isBn ? "আইনি ও নিরাপত্তা" : "Legal & safety"}</p>
              <ul className="mt-3 space-y-2 text-muted">
                <li><Link href="/legal/terms" className="hover:text-ink">{t.legal.termsTitle}</Link></li>
                <li><Link href="/legal/privacy" className="hover:text-ink">{t.legal.privacyTitle}</Link></li>
                <li><Link href="/legal/guidelines" className="hover:text-ink">{t.legal.guidelinesTitle}</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>{interpolate(t.landing.rights, { year })}</p>
            <p>{t.legal.draftNotice}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
