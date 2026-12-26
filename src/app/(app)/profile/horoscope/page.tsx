import Link from "next/link";
import { ArrowLeft, Save, Sparkles } from "lucide-react";
import { saveHoroscopeAction } from "@/app/actions/horoscope";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { requireViewer } from "@/lib/data/access";
import { GOTRAS, MANGLIK_STATUSES, NAKSHATRAS, RASHIS } from "@/lib/domain/constants";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Horoscope & birth details" };

export default async function HoroscopePage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const p = viewer.profile;

  const messages = {
    horoscope_saved: isBn ? "জ্যোতিষ ও জন্ম তথ্য সংরক্ষিত হয়েছে।" : "Horoscope & birth details saved.",
    unauthorized: t.common.error,
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/profile" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader
        kicker={isBn ? "ঐচ্ছিক তথ্য" : "Optional details"}
        title={isBn ? "জ্যোতিষ ও জন্ম তথ্য" : "Horoscope & birth details"}
        subtitle={
          isBn
            ? "রাশি, নক্ষত্র, গোত্র ও জন্ম বিবরণ সম্পূর্ণ ঐচ্ছিক। এর ভিত্তিতে কোনো প্রোফাইল র‍্যাঙ্ক বা বাদ দেওয়া হয় না।"
            : "Rashi, Nakshatra, Gotra, and birth details are completely optional and never used to rank or filter profiles."
        }
      />

      <Card className="p-5 sm:p-6">
        <ActionForm action={saveHoroscopeAction} messages={messages} showInline className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={isBn ? "গোত্র" : "Gotra"} htmlFor="gotra" optionalLabel={t.common.optional}>
              <Select id="gotra" name="gotra" defaultValue={p.gotra ?? ""}>
                <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                {GOTRAS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isBn ? "রাশি" : "Rashi"} htmlFor="rashi" optionalLabel={t.common.optional}>
              <Select id="rashi" name="rashi" defaultValue={p.rashi ?? ""}>
                <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                {RASHIS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isBn ? "নক্ষত্র" : "Nakshatra"} htmlFor="nakshatra" optionalLabel={t.common.optional}>
              <Select id="nakshatra" name="nakshatra" defaultValue={p.nakshatra ?? ""}>
                <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                {NAKSHATRAS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isBn ? "মাঙ্গলিক অবস্থা" : "Manglik status"} htmlFor="manglikStatus" optionalLabel={t.common.optional}>
              <Select id="manglikStatus" name="manglikStatus" defaultValue={p.manglikStatus ?? ""}>
                <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                {MANGLIK_STATUSES.map((m) => (
                  <option key={m} value={m}>
                    {m.replace(/_/g, " ")}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isBn ? "জন্ম সময়" : "Birth time"} htmlFor="birthTime" optionalLabel={t.common.optional}>
              <Input id="birthTime" name="birthTime" defaultValue={p.birthTime ?? ""} placeholder={isBn ? "যেমন: সকাল ৭:৩০" : "e.g. 07:30 AM"} maxLength={40} />
            </Field>

            <Field label={isBn ? "জন্মস্থান" : "Birth place"} htmlFor="birthPlace" optionalLabel={t.common.optional}>
              <Input id="birthPlace" name="birthPlace" defaultValue={p.birthPlace ?? ""} placeholder={isBn ? "যেমন: কলকাতা" : "e.g. Kolkata"} maxLength={100} />
            </Field>
          </div>

          <Checkbox
            name="horoscopeVisible"
            defaultChecked={p.horoscopeVisible}
            label={isBn ? "আমার প্রোফাইলে এই তথ্য দেখান" : "Show these details on my profile"}
            description={
              isBn
                ? "বন্ধ রাখলে শুধু আপনিই দেখতে পাবেন, অন্য সদস্যরা দেখতে পাবেন না।"
                : "When turned off, only you can view these details."
            }
          />

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Sparkles className="size-3.5" aria-hidden />
              {isBn ? "পাশাপাশি তুলনা ছাড়া কোনো স্বয়ংক্রিয় স্কোর নেই" : "Side-by-side display only, no auto scoring"}
            </span>
            <ActionSubmit size="lg">
              <Save aria-hidden />
              {t.common.save}
            </ActionSubmit>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
