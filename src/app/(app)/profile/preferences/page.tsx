import Link from "next/link";
import { ArrowLeft, Info, ListChecks, MapPin, Save } from "lucide-react";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, FormSection, Input, Select, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/app/profile-bits";
import { savePreferencesAction } from "@/app/actions/profile";
import { getActiveLocations, locationLabel, requireViewer } from "@/lib/data/access";
import {
  CASTE_PREFERENCES,
  DIETS,
  EDUCATION_LEVELS,
  KOLKATA_ZONES,
  MARITAL_STATUSES,
} from "@/lib/domain/constants";
import { feetInchesToCm } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export default async function PreferencesPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const prefs = viewer.prefs;
  const locations = await getActiveLocations();

  const grouped = KOLKATA_ZONES.map((zone) => ({
    zone,
    items: locations.filter((row) => row.zone === zone),
  })).filter((group) => group.items.length > 0);

  const messages = {
    preferences_saved: t.preferences.saved,
    invalid: t.preferences.invalidRange,
    forbidden: t.common.error,
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/profile" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader kicker={t.nav.preferences} title={t.preferences.title} subtitle={t.preferences.subtitle} />

      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-line bg-shankha px-4 py-3 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden />
        <p>{t.preferences.note}</p>
      </div>

      <div className="mb-5">
        <Card className="p-5 sm:p-6">
          <FormSection
            title={isBn ? "কঠোর পছন্দ" : "Strict preferences"}
            description={
              isBn
                ? "আপনার পছন্দগুলো কীভাবে প্রোফাইল দেখানোকে প্রভাবিত করবে তা আপনি নিয়ন্ত্রণ করুন।"
                : "Control how your saved preferences affect which profiles you see."
            }
          >
            <Checkbox
              name="strictPreferences"
              defaultChecked={Boolean(prefs.strictPreferences)}
              label={
                isBn
                  ? "শুধু আমার পছন্দের সাথে মেলে এমন সদস্যদের দেখান"
                  : "Only show members matching my preferences"
              }
              description={
                isBn
                  ? "চালু করলে আপনার নির্বাচিত শিক্ষা, পেশা, খাদ্যাভ্যাস, জাতি ও পছন্দের এলাকার শর্ত পূরণ না করা প্রোফাইল লুকানো হবে, ফলে কম প্রোফাইল দেখা যাবে। খালি রাখা পছন্দ কাউকে বাদ দেয় না। আপনি যেকোনো সময় এটি বন্ধ করতে পারবেন। বয়স, বৈবাহিক অবস্থা, উচ্চতা ও কলকাতায় বসবাসের শর্ত সবসময় প্রযোজ্য।"
                  : "When on, profiles that do not meet your selected education, occupation, diet, caste and preferred-area preferences are hidden, so you will see fewer profiles. Empty preferences never exclude anyone. You can turn this off at any time. Age, marital status, height and Kolkata settlement requirements always apply."
              }
            />
          </FormSection>
        </Card>
      </div>

      <ActionForm action={savePreferencesAction} messages={messages}>
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <FormSection title={t.search.ageRange}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.fields.minAge} htmlFor="minAge" required>
                  <Select id="minAge" name="minAge" defaultValue={String(prefs.minAge)} required>
                    {Array.from({ length: 53 }, (_, i) => 18 + i).map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.fields.maxAge} htmlFor="maxAge" required>
                  <Select id="maxAge" name="maxAge" defaultValue={String(prefs.maxAge)} required>
                    {Array.from({ length: 53 }, (_, i) => 18 + i).map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </FormSection>

            <div className="mt-6">
              <FormSection title={t.fields.maritalStatuses} description={isBn ? "অন্তত একটি নির্বাচন করুন।" : "Select at least one."}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {MARITAL_STATUSES.map((status, index) => (
                    <Checkbox
                      key={status}
                      name="maritalStatuses"
                      value={status}
                      defaultChecked={prefs.maritalStatuses.includes(status)}
                      required={index === 0 && prefs.maritalStatuses.length === 0}
                      label={t.enums.marital[status]}
                    />
                  ))}
                </div>
              </FormSection>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <FormSection title={isBn ? "উচ্চতা, শিক্ষা, পেশা ও জাতি" : "Height, education, profession & caste"}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={isBn ? "সর্বনিম্ন উচ্চতা" : "Minimum height"} htmlFor="minHeightCm" optionalLabel={t.common.optional}>
                  <Select id="minHeightCm" name="minHeightCm" defaultValue={prefs.minHeightCm ? String(prefs.minHeightCm) : ""}>
                    <option value="">{isBn ? "যেকোনো" : "Any"}</option>
                    {Array.from({ length: 31 }, (_, i) => 54 + i).map((inc) => {
                      const ft = Math.floor(inc / 12);
                      const r = inc % 12;
                      const cm = feetInchesToCm(ft, r);
                      return (
                        <option key={inc} value={cm}>
                          {isBn ? `${ft} ফুট ${r} ইঞ্চি (${cm} সেমি)` : `${ft}'${r}" (${cm} cm)`}
                        </option>
                      );
                    })}
                  </Select>
                </Field>
                <Field label={isBn ? "সর্বোচ্চ উচ্চতা" : "Maximum height"} htmlFor="maxHeightCm" optionalLabel={t.common.optional}>
                  <Select id="maxHeightCm" name="maxHeightCm" defaultValue={prefs.maxHeightCm ? String(prefs.maxHeightCm) : ""}>
                    <option value="">{isBn ? "যেকোনো" : "Any"}</option>
                    {Array.from({ length: 31 }, (_, i) => 54 + i).map((inc) => {
                      const ft = Math.floor(inc / 12);
                      const r = inc % 12;
                      const cm = feetInchesToCm(ft, r);
                      return (
                        <option key={inc} value={cm}>
                          {isBn ? `${ft} ফুট ${r} ইঞ্চি (${cm} সেমি)` : `${ft}'${r}" (${cm} cm)`}
                        </option>
                      );
                    })}
                  </Select>
                </Field>
              </div>

              <div>
                <p className="mb-2.5 text-sm font-semibold text-ink">
                  {t.fields.educationLevels} <span className="ml-1 text-xs font-normal text-muted">{t.common.optional}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {EDUCATION_LEVELS.map((level) => (
                    <label
                      key={level}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-shankha px-3.5 py-2 text-xs font-semibold text-ink transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-shankha"
                    >
                      <input
                        type="checkbox"
                        name="educationLevels"
                        value={level}
                        defaultChecked={prefs.educationLevels.includes(level)}
                        className="size-3.5 accent-[#FFC400]"
                      />
                      {t.enums.education[level]}
                    </label>
                  ))}
                </div>
              </div>

              <Field
                label={isBn ? "পেশাগত পছন্দ" : "Preferred occupations"}
                htmlFor="occupations"
                optionalLabel={t.common.optional}
                hint={isBn ? "কমা দিয়ে আলাদা করুন। যেমন: ইঞ্জিনিয়ার, ডাক্তার, শিক্ষক" : "Separate with commas, e.g. Engineer, Doctor, Teacher"}
              >
                <Input id="occupations" name="occupations" defaultValue={prefs.occupations.join(", ")} maxLength={600} />
              </Field>

              <div>
                <p className="mb-2.5 text-sm font-semibold text-ink">
                  {t.fields.castePreferences} <span className="ml-1 text-xs font-normal text-muted">{t.common.optional}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {CASTE_PREFERENCES.map((cp) => (
                    <label
                      key={cp}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-shankha px-3.5 py-2 text-xs font-semibold text-ink transition-colors has-[:checked]:border-sindoor has-[:checked]:bg-sindoor has-[:checked]:text-shankha"
                    >
                      <input
                        type="checkbox"
                        name="castePreferences"
                        value={cp}
                        defaultChecked={(prefs.castePreferences ?? ["any"]).includes(cp)}
                        className="size-3.5 accent-[#FFC400]"
                      />
                      {t.enums.castePref[cp]}
                    </label>
                  ))}
                </div>
              </div>
            </FormSection>
          </Card>

          <Card className="p-5 sm:p-6">
            <FormSection title={isBn ? "জীবনযাত্রা ও কলকাতায় বসবাস" : "Lifestyle and settling in Kolkata"}>
              <div>
                <p className="mb-2.5 text-sm font-semibold text-ink">
                  {t.fields.dietPreferences} <span className="ml-1 text-xs font-normal text-muted">{t.common.optional}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {DIETS.map((diet) => (
                    <label
                      key={diet}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-shankha px-3.5 py-2 text-xs font-semibold text-ink transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-shankha"
                    >
                      <input
                        type="checkbox"
                        name="dietPreferences"
                        value={diet}
                        defaultChecked={prefs.dietPreferences.includes(diet)}
                        className="size-3.5 accent-[#FFC400]"
                      />
                      {t.enums.diet[diet]}
                    </label>
                  ))}
                </div>
              </div>

              <Checkbox
                name="settlementRequired"
                defaultChecked={prefs.settlementRequired}
                label={t.fields.settlementRequired}
                description={
                  isBn
                    ? "শুধু কলকাতা বা আশেপাশে সংসার গড়তে ইচ্ছুক প্রোফাইল দেখানো হবে। এবং আপনার প্রোফাইল শর্তসাপেক্ষে দৃশ্যমান থাকলে এই শর্ত মানা সদস্যরাই দেখতে পাবেন।"
                    : "Only show profiles that intend to build their married life in or around Kolkata. It is also applied when your profile uses Restricted visibility."
                }
              />

              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <MapPin className="size-4 text-sindoor" aria-hidden />
                  {t.fields.preferredAreaIds}
                  <span className="ml-1 text-xs font-normal text-muted">{t.common.optional}</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {isBn
                    ? "যে এলাকাগুলোতে বসবাস করতে আগ্রহী সেগুলো বেছে নিন। মিল থাকলে প্রস্তাবের কারণ হিসেবে দেখানো হবে।"
                    : "Choose areas where you would be happy to live. Overlaps are shown as a reason in recommendations."}
                </p>
                <div className="mt-3 space-y-2">
                  {grouped.map((group) => {
                    const selectedCount = group.items.filter((row) => prefs.preferredAreaIds.includes(row.id)).length;
                    return (
                      <details
                        key={group.zone}
                        open={selectedCount > 0}
                        className="group rounded-2xl border border-line bg-paper/40"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-ink">
                          <span>{t.enums.zone[group.zone]}</span>
                          <span className="text-xs font-medium text-muted">
                            {selectedCount > 0 ? `${selectedCount} ✓` : group.items.length}
                          </span>
                        </summary>
                        <div className="flex flex-wrap gap-2 border-t border-line p-3.5">
                          {group.items.map((row) => (
                            <label
                              key={row.id}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-shankha px-3 py-1.5 text-xs font-medium text-ink transition-colors has-[:checked]:border-ink has-[:checked]:bg-mustard"
                            >
                              <input
                                type="checkbox"
                                name="preferredAreaIds"
                                value={row.id}
                                defaultChecked={prefs.preferredAreaIds.includes(row.id)}
                                className="sr-only"
                              />
                              {locationLabel(row, locale)}
                            </label>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </div>
            </FormSection>
          </Card>

          <Card className="p-5 sm:p-6">
            <FormSection title={t.fields.familyExpectations}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.fields.familyExpectations} htmlFor="familyExpectations" optionalLabel={t.common.optional}>
                  <Textarea id="familyExpectations" name="familyExpectations" rows={4} maxLength={800} defaultValue={prefs.familyExpectations} />
                </Field>
                <Field label={t.fields.otherExpectations} htmlFor="otherExpectations" optionalLabel={t.common.optional}>
                  <Textarea id="otherExpectations" name="otherExpectations" rows={4} maxLength={800} defaultValue={prefs.otherExpectations} />
                </Field>
              </div>
            </FormSection>
          </Card>

          <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <ListChecks className="size-3.5" aria-hidden />
              {isBn ? "পরিবর্তন সঙ্গে সঙ্গে প্রযোজ্য হবে।" : "Changes apply immediately."}
            </p>
            <ActionSubmit size="lg">
              <Save aria-hidden />
              {t.preferences.save}
            </ActionSubmit>
          </div>
        </div>
      </ActionForm>
    </div>
  );
}
