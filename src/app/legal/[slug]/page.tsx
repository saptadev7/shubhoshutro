import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Alert } from "@/components/ui/card";
import { getI18n } from "@/lib/i18n";
import { getLegalDoc, LEGAL_SLUGS, type LegalSlug } from "@/lib/legal-content";

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

type LegalPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: LegalPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { locale } = await getI18n();
  if (!LEGAL_SLUGS.includes(slug as LegalSlug)) return {};
  return { title: getLegalDoc(slug as LegalSlug, locale).title };
}

export default async function LegalPage({ params }: LegalPageProps) {
  const { slug } = await params;
  if (!LEGAL_SLUGS.includes(slug as LegalSlug)) notFound();
  const { locale, t } = await getI18n();
  const doc = getLegalDoc(slug as LegalSlug, locale);
  const isBn = locale === "bn";

  return (
    <div className="min-h-dvh bg-shankha">
      <header className="border-b border-line bg-shankha/90">
        <div className="mx-auto flex h-18 w-full max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo href="/" variant="dark" className="w-36" />
          <LanguageSwitcher />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden />
          {t.legal.backToHome}
        </Link>
        <div className="mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sindoor">
          <FileText className="size-4" aria-hidden />
          {t.legal.lastUpdated}
        </div>
        <h1 className="mt-3 font-editorial text-4xl font-bold leading-tight text-ink sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{doc.intro}</p>

        {t.legal.draftNotice ? (
          <Alert tone="warning" className="mt-6">
            {t.legal.draftNotice}
          </Alert>
        ) : null}

        <div className="mt-10 space-y-9">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-editorial text-xl font-bold text-ink sm:text-2xl">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-sm leading-7 text-ink/80 sm:text-[15px]">
                  {paragraph}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-3 space-y-2">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2.5 text-sm leading-7 text-ink/80">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-sindoor" aria-hidden />
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-line bg-paper p-5">
          <h2 className="text-sm font-bold text-ink">{t.legal.grievanceTitle}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{t.legal.grievanceBody}</p>
        </div>

        <div className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-6 text-sm">
          <Link href="/legal/terms" className="font-medium text-ink underline decoration-mustard decoration-2 underline-offset-4">
            {t.legal.termsTitle}
          </Link>
          <Link href="/legal/privacy" className="font-medium text-ink underline decoration-mustard decoration-2 underline-offset-4">
            {t.legal.privacyTitle}
          </Link>
          <Link href="/legal/guidelines" className="font-medium text-ink underline decoration-mustard decoration-2 underline-offset-4">
            {t.legal.guidelinesTitle}
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted">
          {isBn ? "প্রশ্ন থাকলে অ্যাপের ভিতর থেকে সহায়তা ও নিরাপত্তা পাতার মাধ্যমে যোগাযোগ করুন।" : "If you have questions, contact us from Help & safety inside the app."}
        </p>
      </main>
    </div>
  );
}
