import { NextResponse } from "next/server";
import { City, Country, State } from "country-state-city";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const countryCode = searchParams.get("country")?.trim().toUpperCase() || "";
  const stateCode = searchParams.get("state")?.trim().toUpperCase() || "";

  if (!countryCode) {
    const countries = Country.getAllCountries()
      .map((c) => ({ code: c.isoCode, name: c.name }))
      .sort((a, b) => {
        if (a.code === "IN") return -1;
        if (b.code === "IN") return 1;
        return a.name.localeCompare(b.name);
      });
    return NextResponse.json({ countries });
  }

  if (!stateCode) {
    const states = State.getStatesOfCountry(countryCode)
      .map((s) => ({ code: s.isoCode, name: s.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ states });
  }

  const cities = City.getCitiesOfState(countryCode, stateCode)
    .map((c) => ({ name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ cities });
}
