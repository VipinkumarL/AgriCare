import test from "node:test";
import assert from "node:assert/strict";
import {
  clearWeatherCache,
  getWeather,
  resolveLocation,
  weatherServiceConfig,
} from "../src/services/weatherService.js";

const location = { state: "Karnataka", district: "Mysuru", village: "Hullahalli" };

function geocodingResult(overrides = {}) {
  return {
    id: 101,
    name: "Hullahalli",
    latitude: 12.2,
    longitude: 76.6,
    country: "India",
    country_code: "IN",
    admin1: "Karnataka",
    admin2: "Mysuru",
    timezone: "Asia/Kolkata",
    ...overrides,
  };
}

function geocodingResponse(results) {
  return { ok: true, status: 200, json: async () => ({ results }) };
}

function forecastPayload(overrides = {}) {
  const hourlyTime = Array.from({ length: 48 }, (_, index) => `2026-11-${String(11 + Math.floor(index / 24)).padStart(2, "0")}T${String(index % 24).padStart(2, "0")}:00`);
  const dailyTime = Array.from({ length: 7 }, (_, index) => `2026-11-${String(11 + index).padStart(2, "0")}`);
  const hourlyFields = ["temperature_2m", "relative_humidity_2m", "precipitation_probability", "precipitation", "rain", "wind_speed_10m", "wind_gusts_10m", "weather_code"];
  const dailyFields = ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "precipitation_probability_max", "wind_speed_10m_max", "wind_gusts_10m_max"];
  const hourly = { time: hourlyTime };
  for (const field of hourlyFields) hourly[field] = Array(48).fill(field === "weather_code" ? 1 : 22);
  const daily = { time: dailyTime };
  for (const field of dailyFields) daily[field] = Array(7).fill(field === "weather_code" ? 2 : 28);
  return {
    timezone: "Asia/Kolkata",
    current: {
      time: "2026-11-10T12:00",
      temperature_2m: 27,
      relative_humidity_2m: 62,
      apparent_temperature: 29,
      precipitation: 0,
      rain: 0,
      showers: 0,
      weather_code: 1,
      wind_speed_10m: 12,
      wind_direction_10m: 90,
      wind_gusts_10m: 18,
    },
    hourly,
    daily,
    ...overrides,
  };
}

async function withMockedFetch(t, implementation) {
  clearWeatherCache();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = implementation;
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearWeatherCache();
  });
}

test("location resolution filters to India and exact state/district rather than choosing the first result", async (t) => {
  let url;
  await withMockedFetch(t, async (requestUrl) => {
    url = new URL(requestUrl);
    return geocodingResponse([
      geocodingResult({ id: 99, admin1: "Tamil Nadu", admin2: "Mysuru" }),
      geocodingResult({ id: 98, country_code: "NP" }),
      geocodingResult({ id: 101 }),
    ]);
  });
  const result = await resolveLocation(location);
  assert.equal(url.origin + url.pathname, weatherServiceConfig.GEOCODING_URL);
  assert.equal(url.searchParams.get("countryCode"), "IN");
  assert.equal(url.searchParams.get("name"), "Hullahalli");
  assert.equal(result.status, "resolved");
  assert.equal(result.candidate.candidateId, "101");
  assert.equal(result.candidate.stateVerified, true);
  assert.equal(result.candidate.districtVerified, true);
});

test("district search returns district-level precision and validates state and district", async (t) => {
  await withMockedFetch(t, async () => geocodingResponse([
    geocodingResult({ id: 102, name: "Mysuru", admin2: undefined }),
    geocodingResult({ id: 103, name: "Hullahalli", admin2: "Mysuru" }),
  ]));
  const result = await resolveLocation({ state: "Karnataka", district: "Mysuru" });
  assert.equal(result.status, "resolved");
  assert.equal(result.candidate.precision, "district");
  assert.equal(result.candidate.candidateId, "102");
});

test("ambiguous village names require selection and only a returned candidate can be selected", async (t) => {
  await withMockedFetch(t, async () => geocodingResponse([
    geocodingResult({ id: 201, latitude: 12.1 }),
    geocodingResult({ id: 202, latitude: 12.3, longitude: 76.8 }),
  ]));
  const result = await getWeather(location);
  assert.equal(result.status, "selection_required");
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates[0].precision, "village");

  const selected = await resolveLocation({ ...location, candidateId: "202" });
  assert.equal(selected.status, "resolved");
  assert.equal(selected.candidate.candidateId, "202");
  await assert.rejects(resolveLocation({ ...location, candidateId: "999" }), { status: 422 });
});

test("location without provider administrative data requires farmer confirmation", async (t) => {
  await withMockedFetch(t, async () => geocodingResponse([
    geocodingResult({ id: 203, admin1: undefined, admin2: undefined }),
  ]));
  const result = await resolveLocation(location);
  assert.equal(result.status, "selection_required");
  assert.equal(result.candidates[0].stateVerified, false);
  assert.equal(result.candidates[0].districtVerified, false);
});

test("location lookup rejects missing and invalid location fields before calling the provider", async (t) => {
  let calls = 0;
  await withMockedFetch(t, async () => { calls += 1; return geocodingResponse([]); });
  await assert.rejects(resolveLocation({ state: "Karnataka" }), { status: 400 });
  await assert.rejects(resolveLocation({ state: 5, district: "Mysuru" }), { status: 400 });
  assert.equal(calls, 0);
});

test("geocoding service failure and no matching district return errors, not fallback coordinates", async (t) => {
  await withMockedFetch(t, async () => { throw new Error("offline"); });
  await assert.rejects(resolveLocation(location), { status: 502 });

  clearWeatherCache();
  globalThis.fetch = async () => geocodingResponse([
    geocodingResult({ admin1: "Tamil Nadu", admin2: "Mysuru" }),
  ]);
  await assert.rejects(resolveLocation(location), { status: 404 });
});

test("malformed geocoding results are reported as provider errors", async (t) => {
  await withMockedFetch(t, async () => geocodingResponse([
    geocodingResult({ admin1: { name: "Karnataka" } }),
  ]));
  await assert.rejects(resolveLocation(location), { status: 502, message: /invalid location data/i });
});

test("weather response normalizes current, 48 hourly and 7 daily records and query units", async (t) => {
  let forecastUrl;
  await withMockedFetch(t, async (requestUrl) => {
    const url = new URL(requestUrl);
    if (url.origin.includes("geocoding-api")) return geocodingResponse([geocodingResult()]);
    forecastUrl = url;
    return { ok: true, status: 200, json: async () => forecastPayload() };
  });
  const result = await getWeather(location);
  assert.equal(forecastUrl.searchParams.get("forecast_hours"), "48");
  assert.equal(forecastUrl.searchParams.get("forecast_days"), "7");
  assert.equal(forecastUrl.searchParams.get("timezone"), "auto");
  assert.equal(forecastUrl.searchParams.get("temperature_unit"), "celsius");
  assert.equal(forecastUrl.searchParams.get("wind_speed_unit"), "kmh");
  assert.equal(forecastUrl.searchParams.get("precipitation_unit"), "mm");
  assert.deepEqual(forecastUrl.searchParams.get("current").split(","), [
    "temperature_2m", "relative_humidity_2m", "apparent_temperature", "precipitation", "rain",
    "showers", "weather_code", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
  ]);
  assert.equal(result.source, "Open-Meteo");
  assert.equal(result.resolvedLocation.precision, "village");
  assert.deepEqual(result.coordinates, { latitude: 12.2, longitude: 76.6 });
  assert.equal(result.current.temperature_2m, 27);
  assert.equal(result.current.condition, "Mainly clear");
  assert.equal(result.hourly.length, 48);
  assert.equal(result.daily.length, 7);
  assert.equal(result.timezone, "Asia/Kolkata");
  assert.ok(result.retrievedAt);
});

test("weather API timeout is reported as an error without fabricated data", async (t) => {
  await withMockedFetch(t, async (requestUrl) => {
    if (requestUrl.startsWith(weatherServiceConfig.GEOCODING_URL)) return geocodingResponse([geocodingResult()]);
    const error = new Error("timed out");
    error.name = "TimeoutError";
    throw error;
  });
  await assert.rejects(getWeather(location), { status: 504, message: /timed out/i });
});

test("invalid weather payloads and provider errors fail explicitly", async (t) => {
  await withMockedFetch(t, async (requestUrl) => {
    if (requestUrl.startsWith(weatherServiceConfig.GEOCODING_URL)) return geocodingResponse([geocodingResult()]);
    return { ok: true, status: 200, json: async () => ({ ...forecastPayload(), hourly: { time: [] } }) };
  });
  await assert.rejects(getWeather(location), { status: 502, message: /incomplete hourly/i });

  clearWeatherCache();
  globalThis.fetch = async (requestUrl) => requestUrl.startsWith(weatherServiceConfig.GEOCODING_URL)
    ? geocodingResponse([geocodingResult()])
    : { ok: false, status: 503, json: async () => ({}) };
  await assert.rejects(getWeather(location), { status: 502, message: /HTTP 503/ });
});

test("geocoding and forecasts are cached for repeated location requests", async (t) => {
  let geocodingCalls = 0;
  let forecastCalls = 0;
  await withMockedFetch(t, async (requestUrl) => {
    if (requestUrl.startsWith(weatherServiceConfig.GEOCODING_URL)) {
      geocodingCalls += 1;
      return geocodingResponse([geocodingResult()]);
    }
    forecastCalls += 1;
    return { ok: true, status: 200, json: async () => forecastPayload() };
  });
  const first = await getWeather(location);
  const second = await getWeather(location);
  assert.equal(geocodingCalls, 1);
  assert.equal(forecastCalls, 1);
  assert.equal(second.retrievedAt, first.retrievedAt);
});
