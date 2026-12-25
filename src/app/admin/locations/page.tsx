import { Download, MapPin, Pencil, Plus, Power, Save, Upload } from "lucide-react";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { locations } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { addLocationAction, bulkImportLocationsAction, editLocationAction, toggleLocationAction } from "@/app/actions/admin";
import { KOLKATA_ZONES, type KolkataZone } from "@/lib/domain/constants";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Greater Kolkata localities" };

export default async function AdminLocationsPage() {
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();
  const rows = await db.select().from(locations).orderBy(asc(locations.sortOrder), asc(locations.name));

  const byZone = KOLKATA_ZONES.map((zone) => ({
    zone,
    items: rows.filter((row) => row.zone === zone),
  }));
  const knownZones = new Set<string>(KOLKATA_ZONES);
  const other = rows.filter((row) => !knownZones.has(row.zone));
  const totalActive = rows.filter((row) => row.isActive).length;

  const addMessages = {
    location_added: t.admin.added,
    location_exists: t.admin.locationExists,
    location_missing: t.admin.locationMissing,
    invalid: isBn ? "জোন সঠিক নয় বা নাম খুব বড়।" : "Choose a valid zone and keep names within the limit.",
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
  };
  const toggleMessages = {
    location_updated: isBn ? "এলাকার তথ্য হালনাগাদ হয়েছে।" : "Locality updated.",
    location_missing: t.admin.locationMissing,
    not_found: t.common.error,
    forbidden: addMessages.forbidden,
    invalid: addMessages.invalid,
  };

  return (
    <div>
      <PageHeader
        kicker={t.admin.kicker}
        title={t.admin.locationsTitle}
        subtitle={t.admin.locationsSubtitle}
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-line bg-shankha px-3 py-1.5 font-semibold text-ink">
            {isBn ? "মোট এলাকা" : "Total localities"}: {rows.length}
          </span>
          <span className="rounded-full border border-moss/25 bg-moss-soft px-3 py-1.5 font-semibold text-moss">
            {t.admin.active}: {totalActive}
          </span>
          <span className="rounded-full border border-line bg-paper px-3 py-1.5 font-semibold text-muted">
            {t.admin.inactive}: {rows.length - totalActive}
          </span>
        </div>
        <a
          href="/api/admin/locations/export"
          download="greater-kolkata-locations.json"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-shankha px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink"
        >
          <Download className="size-3.5" aria-hidden />
          {isBn ? "JSON ডাউনলোড" : "Export JSON"}
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        {/* Add locality */}
        <Card className="p-5 sm:p-6 lg:sticky lg:top-36 lg:self-start">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-ink">
            <Plus className="size-4.5 text-sindoor" aria-hidden />
            {t.admin.addLocation}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {isBn
              ? "নতুন এলাকা যোগ করলে তা সঙ্গে সঙ্গে অনবোর্ডিং, প্রোফাইল সম্পাদনা ও পছন্দের তালিকায় দেখা যাবে।"
              : "A new locality immediately appears in onboarding, profile editing and partner preferences."}
          </p>

          <ActionForm action={addLocationAction} messages={addMessages} showInline className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.admin.locationNameEn} htmlFor="loc-name" required>
                <Input id="loc-name" name="name" required minLength={2} maxLength={80} placeholder="e.g. Lake Gardens" />
              </Field>
              <Field label={t.admin.locationNameBn} htmlFor="loc-name-bn" required>
                <Input
                  id="loc-name-bn"
                  name="nameBn"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="যেমন: লেক গার্ডেন্স"
                  className="font-bengali"
                />
              </Field>
            </div>
            <Field label={t.admin.locationZone} htmlFor="loc-zone" required>
              <Select id="loc-zone" name="zone" defaultValue="south_kolkata" required>
                {KOLKATA_ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {t.enums.zone[zone]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t.admin.locationDistrict}
              htmlFor="loc-district"
              hint={
                isBn
                  ? "খালি রাখলে “Kolkata” ধরা হবে। হাওড়া, বাঁকুড়া ইত্যাদি হতে পারে।"
                  : "Leave blank for “Kolkata”. Could be Howrah, Bankura, etc."
              }
            >
              <Input id="loc-district" name="district" maxLength={60} placeholder="Kolkata" />
            </Field>
            <div className="flex justify-end">
              <ActionSubmit>
                <Plus aria-hidden />
                {t.admin.add}
              </ActionSubmit>
            </div>
          </ActionForm>

          <details className="mt-6 border-t border-line pt-5">
            <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink">
              <Upload className="size-3.5 text-sindoor" aria-hidden />
              {isBn ? "একসাথে একাধিক এলাকা আমদানি (JSON)" : "Bulk import localities (JSON)"}
            </summary>
            <ActionForm
              action={bulkImportLocationsAction}
              messages={{
                locations_imported: isBn ? "নতুন এলাকা আমদানি সম্পন্ন হয়েছে।" : "Localities imported.",
                invalid_json: isBn ? "সঠিক JSON ফরম্যাট দিন।" : "Invalid JSON format.",
                nothing_added: isBn ? "কোনো নতুন এলাকা যোগ করার মতো ছিল না।" : "No new unique localities found to import.",
                forbidden: addMessages.forbidden,
                invalid: isBn ? "সঠিক JSON অ্যারে দিন।" : "Provide a valid JSON array.",
              }}
              className="mt-3 space-y-3"
            >
              <Textarea
                name="payload"
                rows={4}
                required
                placeholder='[{"name":"Sonarpur","nameBn":"সোনারপুর","zone":"greater_kolkata","district":"South 24 Parganas"}]'
                className="font-mono text-xs"
              />
              <div className="flex justify-end">
                <ActionSubmit size="xs" variant="dark">
                  <Upload aria-hidden />
                  {isBn ? "আমদানি করুন" : "Import"}
                </ActionSubmit>
              </div>
            </ActionForm>
          </details>
        </Card>

        {/* Existing localities */}
        <div className="space-y-5">
          {([...byZone, { zone: "other" as const, items: other }] as { zone: KolkataZone | "other"; items: typeof rows }[])
            .filter((group) => group.items.length > 0)
            .map((group) => {
              const activeCount = group.items.filter((item) => item.isActive).length;
              return (
                <Card key={group.zone} className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/40 px-4 py-3.5 sm:px-5">
                    <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
                      <MapPin className="size-4 text-sindoor" aria-hidden />
                      {group.zone === "other" ? (isBn ? "অন্যান্য" : "Other") : t.enums.zone[group.zone]}
                    </h2>
                    <span className="text-[11px] text-muted">
                      {activeCount} / {group.items.length} {t.admin.active.toLowerCase()}
                    </span>
                  </div>
                  <ul className="divide-y divide-line">
                    {group.items.map((item) => (
                      <li key={item.id} className="px-4 py-3 sm:px-5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                              {item.name}
                              <span className="text-muted">/</span>
                              <span className="font-bengali font-medium">{item.nameBn}</span>
                              <Badge tone={item.isActive ? "moss" : "neutral"} className="text-[10px]">
                                {item.isActive ? t.admin.active : t.admin.inactive}
                              </Badge>
                              <Badge tone={item.serviceEligible ? "mustard" : "neutral"} className="text-[10px]">
                                {item.serviceEligible
                                  ? isBn
                                    ? "পরিষেবা অন্তর্ভুক্ত"
                                    : "Service area"
                                  : isBn
                                    ? "বহির্ভূত"
                                    : "Excluded"}
                              </Badge>
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted">
                              {item.municipality ? `${item.municipality} · ` : ""}
                              {item.district}
                              {item.aliases?.length ? ` · ${item.aliases.join(", ")}` : ""}
                              {" · "}
                              {isBn ? "ক্রম" : "Order"} {item.sortOrder}
                            </p>
                          </div>
                          <ActionForm action={toggleLocationAction} messages={toggleMessages}>
                            <input type="hidden" name="locationId" value={item.id} />
                            <ActionSubmit
                              variant={item.isActive ? "outline" : "primary"}
                              size="xs"
                              className={item.isActive ? "text-sindoor hover:border-sindoor hover:bg-sindoor-soft" : ""}
                            >
                              <Power aria-hidden />
                              {item.isActive
                                ? isBn
                                  ? "নিষ্ক্রিয় করুন"
                                  : "Pause"
                                : isBn
                                  ? "সক্রিয় করুন"
                                  : "Activate"}
                            </ActionSubmit>
                          </ActionForm>
                        </div>

                        <details className="mt-2">
                          <summary className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-muted hover:text-ink">
                            <Pencil className="size-3" aria-hidden />
                            {isBn ? "সম্পাদনা" : "Edit locality"}
                          </summary>
                          <ActionForm
                            action={editLocationAction}
                            messages={toggleMessages}
                            className="mt-2.5 grid gap-2.5 rounded-2xl border border-line bg-paper/40 p-3 sm:grid-cols-2"
                          >
                            <input type="hidden" name="locationId" value={item.id} />
                            <Input name="name" defaultValue={item.name} required minLength={2} maxLength={80} className="h-9 text-xs" />
                            <Input name="nameBn" defaultValue={item.nameBn} required minLength={2} maxLength={100} className="h-9 font-bengali text-xs" />
                            <Select name="zone" defaultValue={item.zone} className="h-9 text-xs">
                              {KOLKATA_ZONES.map((zone) => (
                                <option key={zone} value={zone}>
                                  {t.enums.zone[zone]}
                                </option>
                              ))}
                            </Select>
                            <div className="flex gap-2">
                              <Input name="district" defaultValue={item.district} maxLength={60} className="h-9 flex-1 text-xs" placeholder="District" />
                              <Input name="sortOrder" type="number" defaultValue={item.sortOrder} min={0} max={9999} className="h-9 w-20 text-xs" />
                            </div>
                            <Input name="municipality" defaultValue={item.municipality ?? ""} maxLength={100} className="h-9 text-xs" placeholder="Municipality / Corporation (e.g. KMC)" />
                            <Input name="aliases" defaultValue={(item.aliases ?? []).join(", ")} maxLength={200} className="h-9 text-xs" placeholder="Aliases (comma-separated)" />
                            <div className="flex gap-2">
                              <Input name="centerLat" type="number" step="any" defaultValue={item.centerLat ?? ""} className="h-9 flex-1 text-xs" placeholder="Center Lat" />
                              <Input name="centerLng" type="number" step="any" defaultValue={item.centerLng ?? ""} className="h-9 flex-1 text-xs" placeholder="Center Lng" />
                            </div>
                            <Select name="serviceEligible" defaultValue={String(item.serviceEligible)} className="h-9 text-xs">
                              <option value="true">{isBn ? "পরিষেবা এলাকায় অন্তর্ভুক্ত" : "Service area: Included"}</option>
                              <option value="false">{isBn ? "পরিষেবা এলাকা বহির্ভূত" : "Service area: Excluded"}</option>
                            </Select>
                            <Textarea
                              name="boundaryGeoJson"
                              rows={2}
                              defaultValue={item.boundaryGeoJson ? JSON.stringify(item.boundaryGeoJson) : ""}
                              placeholder='{"type":"Polygon","coordinates":[[[88.4,22.56],...]]}'
                              className="sm:col-span-2 font-mono text-[11px]"
                            />
                            <div className="sm:col-span-2 flex justify-end">
                              <ActionSubmit size="xs" variant="dark">
                                <Save aria-hidden />
                                {t.common.save}
                              </ActionSubmit>
                            </div>
                          </ActionForm>
                        </details>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}

          {rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
              <p className="text-sm font-semibold text-ink">{t.admin.noLocations}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
