"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, LocateFixed, MapPin, Pencil, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { formatCurrentResidence } from "@/lib/domain/geo";
import { WorldPlaceSelector } from "@/components/app/world-place-selector";

export type CurrentLocationValue = {
  currentCountry: string;
  currentState: string | null;
  currentCity: string | null;
  currentDistrict: string | null;
  currentNeighbourhood: string | null;
  currentPostalCode: string | null;
  locationConfirmed: boolean;
};

type LocationOption = { id: string; name: string; nameBn: string; zone: string };

type DetectedPreview = {
  country: string;
  state: string;
  city: string;
  district: string;
  locality: string;
  postalCode: string;
  matchedLocalityId: string | null;
  matchedLocalityName: string | null;
};

const GREATER_KOLKATA_CITIES = new Set([
  "kolkata",
  "calcutta",
  "howrah",
  "salt lake",
  "bidhannagar",
  "new town",
  "rajarhat",
  "dum dum",
  "barrackpore",
  "barasat",
  "serampore",
  "uttarpara",
  "chandannagar",
  "chinsurah",
  "kalyani",
  "sonarpur",
  "baruipur",
  "budge budge",
  "panihati",
  "kamarhati",
  "khardah",
  "titagarh",
  "bhatpara",
  "naihati",
  "halisahar",
  "kanchrapara",
  "garulia",
  "bansberia",
  "bhadreswar",
  "champdani",
  "konnagar",
  "rishra",
  "uluberia",
  "maheshtala",
  "pujali",
  "rajpur",
  "madhyamgram",
]);

export function isGreaterKolkataCity(country: string, city: string | null): boolean {
  const c = (country || "").trim().toLowerCase();
  if (c && c !== "india" && c !== "in") return false;
  return GREATER_KOLKATA_CITIES.has((city || "").trim().toLowerCase());
}

export function LocationDetector({
  value,
  locale,
  locations = [],
  currentLocalityId = "",
  onChange,
  onKolkataLocalityDetected,
}: {
  value: CurrentLocationValue;
  locale: "bn" | "en";
  locations?: LocationOption[];
  currentLocalityId?: string;
  onChange: (next: CurrentLocationValue) => void;
  onKolkataLocalityDetected?: (localityId: string | null) => void;
}) {
  const isBn = locale === "bn";
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedPreview | null>(null);
  const [manualOpen, setManualOpen] = useState(
    Boolean(!value.locationConfirmed || !value.currentCity),
  );

  const inGreaterKolkata = useMemo(
    () => Boolean(currentLocalityId || isGreaterKolkataCity(value.currentCountry, value.currentCity)),
    [currentLocalityId, value.currentCountry, value.currentCity],
  );

  const selectedBroadArea = useMemo(
    () => locations.find((l) => l.id === currentLocalityId) ?? null,
    [locations, currentLocalityId],
  );

  const formattedCurrent = formatCurrentResidence({
    neighbourhood: selectedBroadArea ? (isBn ? selectedBroadArea.nameBn : selectedBroadArea.name) : null,
    city: value.currentCity,
    state: value.currentState,
    country: value.currentCountry,
  });

  const handleDetect = () => {
    setDetectError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setDetectError(
        isBn
          ? "এই ব্রাউজারে লোকেশন ডিটেকশন উপলব্ধ নয়। নিচের তালিকা থেকে বেছে নিন।"
          : "Location detection is not available in this browser. Please select from the list below.",
      );
      setManualOpen(true);
      return;
    }

    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/geo/reverse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            detected?: {
              country: string;
              state: string;
              city: string;
              district: string;
              locality: string;
              postalCode: string;
            };
            matchedLocality?: { id: string; name: string; nameBn: string } | null;
          };
          if (!res.ok || !data.ok || !data.detected) {
            throw new Error("reverse_failed");
          }
          setDetected({
            ...data.detected,
            matchedLocalityId: data.matchedLocality?.id ?? null,
            matchedLocalityName:
              (isBn ? data.matchedLocality?.nameBn : data.matchedLocality?.name) ?? null,
          });
        } catch {
          setDetectError(
            isBn
              ? "বর্তমান লোকেশন শনাক্ত করা যায়নি। নিচের তালিকা থেকে বেছে নিন।"
              : "Could not detect your current location. Please select from the list below.",
          );
          setManualOpen(true);
        } finally {
          setDetecting(false);
        }
      },
      () => {
        setDetecting(false);
        setDetectError(
          isBn
            ? "লোকেশন অনুমতি দেওয়া হয়নি। নিচের তালিকা থেকে আপনার দেশ, রাজ্য ও শহর বেছে নিন।"
            : "Location permission was denied. Please select your country, state, and city below.",
        );
        setManualOpen(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  const confirmDetected = () => {
    if (!detected) return;
    onChange({
      currentCountry: detected.country || "India",
      currentState: detected.state || null,
      currentCity: detected.city || null,
      currentDistrict: detected.district || null,
      currentNeighbourhood: detected.matchedLocalityName || null,
      currentPostalCode: null,
      locationConfirmed: true,
    });
    if (onKolkataLocalityDetected) {
      onKolkataLocalityDetected(detected.matchedLocalityId);
    }
    setDetected(null);
    setManualOpen(false);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-paper/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">
            {isBn ? "বর্তমান বসবাসের স্থান" : "Current residential location"}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="size-3.5 text-moss" aria-hidden />
            {isBn
              ? "গোপনীয়তার জন্য কেবল বৃহত্তর এলাকা ও শহর সংরক্ষণ করা হয়—কোনো সঠিক ঠিকানা বা GPS নয়।"
              : "For your privacy, only broad area and city are stored — never your street address or GPS coordinates."}
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={handleDetect} disabled={detecting}>
          {detecting ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <LocateFixed className="size-3.5" aria-hidden />
          )}
          {isBn ? "লোকেশন শনাক্ত করুন" : "Detect my location"}
        </Button>
      </div>

      {detectError ? (
        <p className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3 py-2 text-xs text-sindoor" role="alert">
          {detectError}
        </p>
      ) : null}

      {detected ? (
        <div className="rounded-xl border border-mustard bg-mustard-soft p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink/70">
            {isBn ? "শনাক্তকৃত অবস্থান" : "Detected location"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <MapPin className="size-4 text-sindoor" aria-hidden />
            {formatCurrentResidence({
              neighbourhood: detected.matchedLocalityName ?? detected.locality,
              city: detected.city,
              state: detected.state,
              country: detected.country,
            })}
          </p>
          <p className="mt-2.5 text-xs font-semibold text-ink">
            {isBn ? "এটিই কি আপনার বর্তমান বসবাসের স্থান?" : "Is this your current residential location?"}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={confirmDetected}>
              <Check className="size-3.5" aria-hidden />
              {isBn ? "হ্যাঁ, নিশ্চিত করুন" : "Yes, confirm"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDetected(null);
                setManualOpen(true);
              }}
            >
              <Pencil className="size-3.5" aria-hidden />
              {isBn ? "না, তালিকা থেকে বাছব" : "No, choose from list"}
            </Button>
          </div>
        </div>
      ) : null}

      {value.locationConfirmed && formattedCurrent && !manualOpen ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-shankha px-3.5 py-2.5">
          <span className="flex items-center gap-2 text-sm font-medium text-ink">
            <MapPin className="size-4 text-sindoor" aria-hidden />
            {formattedCurrent}
          </span>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="text-xs font-semibold text-ink underline underline-offset-2"
          >
            {isBn ? "পরিবর্তন করুন" : "Change"}
          </button>
        </div>
      ) : null}

      {manualOpen ? (
        <div className="space-y-3">
          <WorldPlaceSelector
            country={value.currentCountry || "India"}
            state={value.currentState}
            city={value.currentCity}
            locale={locale}
            idPrefix="current"
            onChange={(next) => {
              const stillKolkata = isGreaterKolkataCity(next.country, next.city);
              onChange({
                ...value,
                currentCountry: next.country,
                currentState: next.state,
                currentCity: next.city,
                currentDistrict: null,
                currentNeighbourhood: stillKolkata ? value.currentNeighbourhood : null,
                currentPostalCode: null,
                locationConfirmed: Boolean(next.city),
              });
              if (!stillKolkata && onKolkataLocalityDetected) {
                onKolkataLocalityDetected(null);
              }
            }}
          />

          {inGreaterKolkata && locations.length > 0 ? (
            <Field
              label={isBn ? "বৃহত্তর কলকাতার এলাকা (বৃহৎ অঞ্চল)" : "Broad Greater Kolkata area"}
              htmlFor="currentLocalityId"
              hint={
                isBn
                  ? "যাদবপুর, বাঘাযতীন, সল্টলেক ইত্যাদি বৃহত্তর এলাকা বেছে নিন।"
                  : "Choose a broad area such as Jadavpur, Baghajatin, Salt Lake, etc."
              }
            >
              <Select
                id="currentLocalityId"
                value={currentLocalityId}
                onChange={(e) => {
                  const id = e.target.value || null;
                  const loc = locations.find((l) => l.id === id);
                  if (onKolkataLocalityDetected) onKolkataLocalityDetected(id);
                  onChange({
                    ...value,
                    currentNeighbourhood: loc ? (isBn ? loc.nameBn : loc.name) : null,
                    locationConfirmed: true,
                  });
                }}
              >
                <option value="">
                  {isBn ? "বৃহত্তর এলাকা বেছে নিন (ঐচ্ছিক)" : "Select broad area (optional)"}
                </option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {isBn ? loc.nameBn : loc.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
