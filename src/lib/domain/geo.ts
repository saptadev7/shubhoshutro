import type { GeoJsonPolygon } from "./constants";

export type GeoLocality = {
  id: string;
  name: string;
  nameBn: string;
  aliases?: string[];
  zone: string;
  municipality?: string | null;
  district: string;
  centerLat?: number | null;
  centerLng?: number | null;
  boundaryGeoJson?: GeoJsonPolygon | null;
  serviceEligible?: boolean;
  isActive: boolean;
};

/**
 * Ray-casting point-in-ring check.
 * GeoJSON coordinates are [longitude, latitude].
 */
function pointInRing(lat: number, lng: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]?.[0];
    const yi = ring[i]?.[1];
    const xj = ring[j]?.[0];
    const yj = ring[j]?.[1];
    if (xi === undefined || yi === undefined || xj === undefined || yj === undefined) continue;

    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonRings(lat: number, lng: number, rings: number[][][]): boolean {
  if (!rings.length || !pointInRing(lat, lng, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lat, lng, rings[i])) return false;
  }
  return true;
}

export function isPointInPolygon(lat: number, lng: number, geometry: GeoJsonPolygon): boolean {
  if (geometry.type === "Polygon") {
    return pointInPolygonRings(lat, lng, geometry.coordinates);
  }
  return geometry.coordinates.some((polygon) => pointInPolygonRings(lat, lng, polygon));
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Matches a transient GPS coordinate against active, service-eligible Greater Kolkata localities.
 * Prefers exact GeoJSON polygon containment, then falls back to nearest center within 3.5 km.
 */
export function findMatchingKolkataLocality<T extends GeoLocality>(
  lat: number,
  lng: number,
  localities: T[],
): T | null {
  const eligible = localities.filter((loc) => loc.isActive && loc.serviceEligible !== false);

  for (const loc of eligible) {
    if (loc.boundaryGeoJson && isPointInPolygon(lat, lng, loc.boundaryGeoJson)) {
      return loc;
    }
  }

  let best: { loc: T; dist: number } | null = null;
  for (const loc of eligible) {
    if (typeof loc.centerLat !== "number" || typeof loc.centerLng !== "number") continue;
    const dist = haversineKm(lat, lng, loc.centerLat, loc.centerLng);
    if (dist <= 3.5 && (!best || dist < best.dist)) {
      best = { loc, dist };
    }
  }
  return best?.loc ?? null;
}

export function matchLocalityByText<T extends GeoLocality>(
  query: string | null | undefined,
  localities: T[],
): T | null {
  const needle = query?.trim().toLowerCase();
  if (!needle) return null;
  const eligible = localities.filter((loc) => loc.isActive && loc.serviceEligible !== false);
  for (const loc of eligible) {
    if (loc.name.toLowerCase() === needle || loc.nameBn.toLowerCase() === needle) return loc;
    if (loc.aliases?.some((alias) => alias.trim().toLowerCase() === needle)) return loc;
  }
  for (const loc of eligible) {
    if (
      needle.includes(loc.name.toLowerCase()) ||
      loc.aliases?.some((alias) => alias.trim().length > 2 && needle.includes(alias.trim().toLowerCase()))
    ) {
      return loc;
    }
  }
  return null;
}

export function formatCurrentResidence(input: {
  neighbourhood?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
}): string {
  const parts = [input.neighbourhood, input.city, input.state, input.country]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  const deduped: string[] = [];
  for (const part of parts) {
    if (!deduped.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      deduped.push(part);
    }
  }
  return deduped.join(", ");
}

export function formatHometown(input: {
  city?: string | null;
  state?: string | null;
  country?: string | null;
}): string {
  return formatCurrentResidence({
    city: input.city,
    state: input.state,
    country: input.country,
  });
}
