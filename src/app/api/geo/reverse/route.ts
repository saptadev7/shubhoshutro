import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getAllLocations } from "@/lib/data/access";
import { checkOtpIpRateLimit } from "@/lib/abuse";
import { findMatchingKolkataLocality, matchLocalityByText } from "@/lib/domain/geo";

const reverseSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

type DetectedAddress = {
  country: string;
  state: string;
  city: string;
  district: string;
  locality: string;
  postalCode: string;
};

async function reverseWithGoogle(lat: number, lng: number, apiKey: string): Promise<DetectedAddress | null> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${lat},${lng}`)}&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    status?: string;
    results?: { address_components?: { long_name: string; types: string[] }[] }[];
  };
  if (data.status !== "OK" || !data.results?.length) return null;
  const components = data.results[0]?.address_components ?? [];
  const pick = (...types: string[]) =>
    components.find((c) => types.some((t) => c.types.includes(t)))?.long_name ?? "";
  return {
    country: pick("country"),
    state: pick("administrative_area_level_1"),
    city: pick("locality", "postal_town", "administrative_area_level_2"),
    district: pick("administrative_area_level_2", "administrative_area_level_3"),
    locality: pick("sublocality_level_1", "sublocality", "neighborhood"),
    postalCode: pick("postal_code"),
  };
}

async function reverseWithNominatim(lat: number, lng: number): Promise<DetectedAddress | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&addressdetails=1&accept-language=en`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Shubhoshutro/1.0 (https://shubhoshutro.in)",
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    address?: Record<string, string | undefined>;
  };
  const addr = data.address ?? {};
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    "";
  const locality = addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter || "";
  return {
    country: addr.country ?? "",
    state: addr.state ?? addr.region ?? "",
    city,
    district: addr.state_district || addr.county || "",
    locality,
    postalCode: addr.postcode ?? "",
  };
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, code: "unauthorized" }, { status: 401 });
  }
  if (!(await checkOtpIpRateLimit("geo_reverse"))) {
    return NextResponse.json({ ok: false, code: "rate_limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: "invalid_json" }, { status: 400 });
  }

  const parsed = reverseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: "invalid_coordinates" }, { status: 400 });
  }

  const { lat, lng } = parsed.data;
  const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

  let detected: DetectedAddress | null = null;
  try {
    if (googleMapsKey) {
      detected = await reverseWithGoogle(lat, lng, googleMapsKey);
    }
    if (!detected) {
      detected = await reverseWithNominatim(lat, lng);
    }
  } catch {
    return NextResponse.json({ ok: false, code: "geocode_failed" }, { status: 502 });
  }

  if (!detected || (!detected.city && !detected.country)) {
    return NextResponse.json({ ok: false, code: "geocode_empty" }, { status: 404 });
  }

  const allLocalities = await getAllLocations();
  const matchedLocality =
    findMatchingKolkataLocality(lat, lng, allLocalities) ??
    matchLocalityByText(detected.locality, allLocalities) ??
    matchLocalityByText(detected.city, allLocalities);

  return NextResponse.json({
    ok: true,
    detected,
    matchedLocality: matchedLocality
      ? {
          id: matchedLocality.id,
          name: matchedLocality.name,
          nameBn: matchedLocality.nameBn,
          zone: matchedLocality.zone,
        }
      : null,
  });
}
