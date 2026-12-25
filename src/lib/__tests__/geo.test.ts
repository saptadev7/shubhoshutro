import { describe, expect, it } from "vitest";
import {
  findMatchingKolkataLocality,
  formatCurrentResidence,
  formatHometown,
  isPointInPolygon,
  matchLocalityByText,
  type GeoLocality,
} from "../domain/geo";

const saltLakePolygon = {
  type: "Polygon" as const,
  coordinates: [
    [
      [88.40, 22.56],
      [88.44, 22.56],
      [88.44, 22.61],
      [88.40, 22.61],
      [88.40, 22.56],
    ],
  ],
};

const sampleLocalities: GeoLocality[] = [
  {
    id: "salt-lake",
    name: "Salt Lake",
    nameBn: "সল্টলেক",
    aliases: ["Bidhannagar", "Sector V"],
    zone: "salt_lake",
    municipality: "Bidhannagar Municipal Corporation",
    district: "North 24 Parganas",
    centerLat: 22.58,
    centerLng: 88.42,
    boundaryGeoJson: saltLakePolygon,
    serviceEligible: true,
    isActive: true,
  },
  {
    id: "excluded-area",
    name: "Kalyani",
    nameBn: "কল্যাণী",
    aliases: [],
    zone: "greater_kolkata",
    municipality: "Kalyani Municipality",
    district: "Nadia",
    centerLat: 22.975,
    centerLng: 88.434,
    boundaryGeoJson: null,
    serviceEligible: false,
    isActive: true,
  },
];

describe("geo helpers", () => {
  it("detects point inside polygon and rejects outside point", () => {
    expect(isPointInPolygon(22.58, 88.42, saltLakePolygon)).toBe(true);
    expect(isPointInPolygon(51.5072, -0.1276, saltLakePolygon)).toBe(false);
  });

  it("matches active service-eligible Greater Kolkata locality and ignores excluded ones", () => {
    expect(findMatchingKolkataLocality(22.585, 88.415, sampleLocalities)?.id).toBe("salt-lake");
    expect(findMatchingKolkataLocality(22.975, 88.434, sampleLocalities)).toBeNull();
    expect(findMatchingKolkataLocality(51.5072, -0.1276, sampleLocalities)).toBeNull();
  });

  it("matches locality by alias", () => {
    expect(matchLocalityByText("Bidhannagar", sampleLocalities)?.id).toBe("salt-lake");
    expect(matchLocalityByText("London", sampleLocalities)).toBeNull();
  });

  it("formats worldwide current residence and hometown without duplicating parts", () => {
    expect(
      formatCurrentResidence({
        neighbourhood: "Salt Lake",
        city: "Kolkata",
        state: "West Bengal",
        country: "India",
      }),
    ).toBe("Salt Lake, Kolkata, West Bengal, India");
    expect(
      formatCurrentResidence({
        city: "London",
        state: "England",
        country: "UK",
      }),
    ).toBe("London, England, UK");
    expect(
      formatHometown({
        city: "Kolkata",
        state: "West Bengal",
        country: "India",
      }),
    ).toBe("Kolkata, West Bengal, India");
  });
});
