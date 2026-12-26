"use client";

import { useEffect, useMemo, useState } from "react";
import { Field, Input, Select } from "@/components/ui/form";

type CountryItem = { code: string; name: string };
type StateItem = { code: string; name: string };
type CityItem = { name: string };

let cachedCountries: CountryItem[] | null = null;
const cachedStates = new Map<string, StateItem[]>();
const cachedCities = new Map<string, CityItem[]>();

export function WorldPlaceSelector({
  country,
  state,
  city,
  locale,
  disabled = false,
  idPrefix = "place",
  onChange,
}: {
  country: string;
  state: string | null;
  city: string | null;
  locale: "bn" | "en";
  disabled?: boolean;
  idPrefix?: string;
  onChange: (next: { country: string; state: string | null; city: string | null }) => void;
}) {
  const isBn = locale === "bn";
  const [countries, setCountries] = useState<CountryItem[]>(() => cachedCountries ?? []);
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  useEffect(() => {
    if (cachedCountries) return;
    let active = true;
    fetch("/api/geo/places")
      .then((res) => res.json())
      .then((data: { countries?: CountryItem[] }) => {
        if (!active || !data.countries) return;
        cachedCountries = data.countries;
        setCountries(data.countries);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const indiaOnly = true;
  const selectedCountry = useMemo(() => {
    const list = indiaOnly ? countries.filter((c) => c.name.toLowerCase() === "india" || c.code.toUpperCase() === "IN") : countries;
    return (
      list.find(
        (c) =>
          c.name.toLowerCase() === (country || "India").trim().toLowerCase() ||
          c.code.toLowerCase() === (country || "").trim().toLowerCase(),
      ) ??
      list[0] ??
      null
    );
  }, [countries, country, indiaOnly]);

  useEffect(() => {
    if (!selectedCountry) return;
    if ((country || "").trim().toLowerCase() !== selectedCountry.name.toLowerCase()) {
      onChange({ country: selectedCountry.name, state: state ?? null, city: city ?? null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry?.name]);

  useEffect(() => {
    const code = selectedCountry?.code;
    if (!code) return;
    const cached = cachedStates.get(code);
    if (cached) {
      Promise.resolve().then(() => setStates(cached));
      return;
    }
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingStates(true);
    });
    fetch(`/api/geo/places?country=${encodeURIComponent(code)}`)
      .then((res) => res.json())
      .then((data: { states?: StateItem[] }) => {
        if (!active) return;
        const list = data.states ?? [];
        cachedStates.set(code, list);
        setStates(list);
      })
      .catch(() => {
        if (active) setStates([]);
      })
      .finally(() => {
        if (active) setLoadingStates(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCountry?.code]);

  const selectedState = useMemo(
    () =>
      states.find(
        (s) =>
          s.name.toLowerCase() === (state || "").trim().toLowerCase() ||
          s.code.toLowerCase() === (state || "").trim().toLowerCase(),
      ) ?? null,
    [states, state],
  );

  useEffect(() => {
    const cCode = selectedCountry?.code;
    const sCode = selectedState?.code;
    if (!cCode || !sCode) return;
    const cacheKey = `${cCode}:${sCode}`;
    const cached = cachedCities.get(cacheKey);
    if (cached) {
      Promise.resolve().then(() => setCities(cached));
      return;
    }
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingCities(true);
    });
    fetch(`/api/geo/places?country=${encodeURIComponent(cCode)}&state=${encodeURIComponent(sCode)}`)
      .then((res) => res.json())
      .then((data: { cities?: CityItem[] }) => {
        if (!active) return;
        const list = data.cities ?? [];
        cachedCities.set(cacheKey, list);
        setCities(list);
      })
      .catch(() => {
        if (active) setCities([]);
      })
      .finally(() => {
        if (active) setLoadingCities(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCountry?.code, selectedState?.code]);

  const countryList = indiaOnly
    ? countries.filter((c) => c.name.toLowerCase() === "india" || c.code.toUpperCase() === "IN")
    : countries;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label={isBn ? "দেশ" : "Country"} htmlFor={`${idPrefix}-country`} required>
        <Select
          id={`${idPrefix}-country`}
          disabled={disabled || indiaOnly || countryList.length === 0}
          value={selectedCountry?.name ?? "India"}
          onChange={(e) => {
            onChange({
              country: e.target.value,
              state: null,
              city: null,
            });
          }}
        >
          {countryList.length === 0 ? <option value="India">India</option> : null}
          {countryList.map((c) => (
            <option key={c.code} value={c.name}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={isBn ? "রাজ্য" : "State / Province"} htmlFor={`${idPrefix}-state`}>
        {states.length > 0 || loadingStates ? (
          <Select
            id={`${idPrefix}-state`}
            disabled={disabled || loadingStates}
            value={selectedState?.name ?? state ?? ""}
            onChange={(e) => {
              onChange({
                country: selectedCountry?.name ?? "India",
                state: e.target.value || null,
                city: null,
              });
            }}
          >
            <option value="">
              {loadingStates ? (isBn ? "লোড হচ্ছে..." : "Loading...") : isBn ? "রাজ্য বেছে নিন" : "Select state"}
            </option>
            {states.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            id={`${idPrefix}-state`}
            disabled={disabled}
            value={state ?? ""}
            onChange={(e) =>
              onChange({
                country: selectedCountry?.name ?? "India",
                state: e.target.value || null,
                city: city,
              })
            }
            placeholder={isBn ? "রাজ্য / প্রদেশ" : "State / Province"}
          />
        )}
      </Field>

      <Field label={isBn ? "শহর / জেলা" : "City / District"} htmlFor={`${idPrefix}-city`} required>
        {cities.length > 0 || loadingCities ? (
          <Select
            id={`${idPrefix}-city`}
            disabled={disabled || loadingCities || !selectedState}
            value={city ?? ""}
            onChange={(e) => {
              onChange({
                country: selectedCountry?.name ?? "India",
                state: selectedState?.name ?? state,
                city: e.target.value || null,
              });
            }}
          >
            <option value="">
              {loadingCities ? (isBn ? "লোড হচ্ছে..." : "Loading...") : isBn ? "শহর বেছে নিন" : "Select city"}
            </option>
            {city && !cities.some((c) => c.name.toLowerCase() === city.toLowerCase()) ? (
              <option value={city}>{city}</option>
            ) : null}
            {cities.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            id={`${idPrefix}-city`}
            disabled={disabled}
            value={city ?? ""}
            onChange={(e) =>
              onChange({
                country: selectedCountry?.name ?? "India",
                state: selectedState?.name ?? state,
                city: e.target.value || null,
              })
            }
            placeholder={isBn ? "শহর / জেলা" : "City / District"}
          />
        )}
      </Field>
    </div>
  );
}
