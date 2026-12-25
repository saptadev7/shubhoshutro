"use client";

import { useState } from "react";
import { Check, Loader2, LocateFixed, MapPin, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { formatCurrentResidence } from "@/lib/domain/geo";

export type CurrentLocationValue = {
  currentCountry: string;
  currentState: string | null;
  currentCity: string | null;
  currentDistrict: string | null;
  currentNeighbourhood: string | null;
  currentPostalCode: string | null;
  locationConfirmed: boolean;
};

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

export function LocationDetector({
  value,
  locale,
  onChange,
  onKolkataLocalityDetected,
}: {
  value: CurrentLocationValue;
  locale: "bn" | "en";
  onChange: (next: CurrentLocationValue) => void;
  onKolkataLocalityDetected?: (localityId: string | null) => void;
}) {
  const isBn = locale === "bn";
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedPreview | null>(null);
  const [manualOpen, setManualOpen] = useState(
    Boolean(value.currentCity || value.currentCountry !== "India" || !value.locationConfirmed),
  );

  const formattedCurrent = formatCurrentResidence({
    neighbourhood: value.currentNeighbourhood,
    city: value.currentCity,
    state: value.currentState,
    country: value.currentCountry,
  });

  const handleDetect = () => {
    setDetectError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setDetectError(
        isBn
          ? "এই ব্রাউজারে লোকেশন ডিটেকশন উপলব্ধ নয়। অনুগ্রহ করে নিচে নিজে লিখুন।"
          : "Location detection is not available in this browser. Please enter your location manually below.",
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
              ? "বর্তমান লোকেশন শনাক্ত করা যায়নি। অনুগ্রহ করে নিচে নিজে লিখুন।"
              : "Could not detect your current location. Please enter it manually below.",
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
            ? "লোকেশন অনুমতি দেওয়া হয়নি। অনুগ্রহ করে নিচে আপনার বর্তমান ঠিকানার শহর ও দেশ লিখুন।"
            : "Location permission was denied. Please enter your current city and country manually below.",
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
      currentNeighbourhood: detected.locality || null,
      currentPostalCode: detected.postalCode || null,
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
            {isBn ? "বর্তমান বসবাসের স্থান (সারা বিশ্ব)" : "Current residential location (worldwide)"}
          </p>
          <p className="text-xs text-muted">
            {isBn
              ? "সঠিক GPS স্থানাঙ্ক সংরক্ষণ করা হয় না — কেবল দেশ, রাজ্য ও শহর রাখা হয়।"
              : "Precise GPS coordinates are never stored — only your country, state, and city/locality."}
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
              neighbourhood: detected.locality,
              city: detected.city,
              state: detected.state,
              country: detected.country,
            })}
            {detected.postalCode ? ` (${detected.postalCode})` : ""}
          </p>
          {detected.matchedLocalityName ? (
            <p className="mt-1 text-xs font-medium text-moss">
              {isBn
                ? `বৃহত্তর কলকাতা পরিষেবা এলাকা শনাক্ত হয়েছে: ${detected.matchedLocalityName}`
                : `Matched Greater Kolkata service area: ${detected.matchedLocalityName}`}
            </p>
          ) : null}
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
              {isBn ? "না, নিজে লিখব" : "No, enter manually"}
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
            {isBn ? "পরিবর্তন করুন" : "Edit"}
          </button>
        </div>
      ) : null}

      {manualOpen ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={isBn ? "দেশ" : "Country"} htmlFor="currentCountry" required>
            <Input
              id="currentCountry"
              value={value.currentCountry}
              onChange={(e) => onChange({ ...value, currentCountry: e.target.value, locationConfirmed: true })}
              placeholder="e.g. India, UK, Canada"
              maxLength={80}
            />
          </Field>
          <Field label={isBn ? "রাজ্য / প্রদেশ" : "State / Province"} htmlFor="currentState">
            <Input
              id="currentState"
              value={value.currentState ?? ""}
              onChange={(e) => onChange({ ...value, currentState: e.target.value || null, locationConfirmed: true })}
              placeholder="e.g. West Bengal, Maharashtra, England"
              maxLength={80}
            />
          </Field>
          <Field label={isBn ? "শহর / জেলা" : "City / District"} htmlFor="currentCity" required>
            <Input
              id="currentCity"
              value={value.currentCity ?? ""}
              onChange={(e) => onChange({ ...value, currentCity: e.target.value || null, locationConfirmed: true })}
              placeholder="e.g. Kolkata, Mumbai, London, Toronto"
              maxLength={80}
            />
          </Field>
          <Field label={isBn ? "এলাকা / পাড়া" : "Locality / Neighbourhood"} htmlFor="currentNeighbourhood">
            <Input
              id="currentNeighbourhood"
              value={value.currentNeighbourhood ?? ""}
              onChange={(e) =>
                onChange({ ...value, currentNeighbourhood: e.target.value || null, locationConfirmed: true })
              }
              placeholder="e.g. Salt Lake, Bandra, Canary Wharf"
              maxLength={80}
            />
          </Field>
          <Field label={isBn ? "পিন / পোস্টাল কোড" : "Postal code"} htmlFor="currentPostalCode">
            <Input
              id="currentPostalCode"
              value={value.currentPostalCode ?? ""}
              onChange={(e) =>
                onChange({ ...value, currentPostalCode: e.target.value || null, locationConfirmed: true })
              }
              placeholder="e.g. 700091"
              maxLength={20}
            />
          </Field>
        </div>
      ) : null}
    </div>
  );
}
