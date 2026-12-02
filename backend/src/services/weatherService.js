const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const SOURCE = "Open-Meteo";
const REQUEST_TIMEOUT_MS = 8000;
const GEOCODING_TTL_MS = 30 * 60 * 1000;
const FORECAST_TTL_MS = 10 * 60 * 1000;
const geocodingCache = new Map();
const forecastCache = new Map();

const currentFields = [
  "temperature_2m", "relative_humidity_2m", "apparent_temperature", "precipitation",
  "rain", "showers", "weather_code", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
];
const hourlyFields = [
  "temperature_2m", "relative_humidity_2m", "precipitation_probability", "precipitation",
  "rain", "wind_speed_10m", "wind_gusts_10m", "weather_code",
];
const dailyFields = [
  "weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum",
  "precipitation_probability_max", "wind_speed_10m_max", "wind_gusts_10m_max",
];

const weatherDescriptions = new Map([
  [0, "Clear sky"], [1, "Mainly clear"], [2, "Partly cloudy"], [3, "Overcast"],
  [45, "Fog"], [48, "Depositing rime fog"], [51, "Light drizzle"], [53, "Moderate drizzle"],
  [55, "Dense drizzle"], [56, "Light freezing drizzle"], [57, "Dense freezing drizzle"],
  [61, "Slight rain"], [63, "Moderate rain"], [65, "Heavy rain"], [66, "Light freezing rain"],
  [67, "Heavy freezing rain"], [71, "Slight snow"], [73, "Moderate snow"], [75, "Heavy snow"],
  [77, "Snow grains"], [80, "Slight rain showers"], [81, "Moderate rain showers"],
  [82, "Violent rain showers"], [85, "Slight snow showers"], [86, "Heavy snow showers"],
  [95, "Thunderstorm"], [96, "Thunderstorm with slight hail"], [99, "Thunderstorm with heavy hail"],
]);

function serviceError(message, status = 502) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizedName(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function cached(cache, key) {
  const item = cache.get(key);
  if (!item) return null;
  if (item.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return item.value;
}

function cacheValue(cache, key, value, ttl) {
  cache.set(key, { value, expiresAt: Date.now() + ttl });
  return value;
}

function validateLocation(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw serviceError("Provide a state and district to look up local weather.", 400);
  }
  const { state, district, village = "" } = input;
  if (typeof state !== "string" || typeof district !== "string" || typeof village !== "string") {
    throw serviceError("State, district and village must be text values.", 400);
  }
  const result = { state: state.trim(), district: district.trim(), village: village.trim() };
  if (!result.state || !result.district) throw serviceError("Enter both state and district to look up local weather.", 400);
  if (result.state.length > 100 || result.district.length > 100 || result.village.length > 100) {
    throw serviceError("Location fields must be no longer than 100 characters.", 400);
  }
  return result;
}

function geocodingFailure(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return serviceError("Open-Meteo location search timed out. Please try again.", 504);
  }
  return serviceError("Open-Meteo location search is temporarily unavailable. Please try again.", 502);
}

function getAdministrativeFields(result) {
  return [result.admin2, result.admin3, result.admin4].filter((value) => typeof value === "string" && value.trim());
}

function validGeocodingResult(result) {
  if (!result || typeof result !== "object" || Array.isArray(result) ||
      (typeof result.id !== "number" && typeof result.id !== "string") ||
      typeof result.name !== "string" ||
      !Number.isFinite(result.latitude) || !Number.isFinite(result.longitude)) return false;
  return ["country_code", "country", "admin1", "admin2", "admin3", "admin4", "timezone"]
    .every((field) => result[field] === undefined || result[field] === null || typeof result[field] === "string");
}

function mapCandidate(result, location) {
  const districtFields = getAdministrativeFields(result);
  const id = result.id === undefined || result.id === null ? "" : String(result.id);
  return {
    candidateId: id,
    name: result.name,
    state: result.admin1 || "",
    district: districtFields.find((value) => normalizedName(value) === normalizedName(location.district)) || result.admin2 || result.admin3 || result.admin4 || "",
    country: result.country || "India",
    countryCode: result.country_code || "IN",
    latitude: result.latitude,
    longitude: result.longitude,
    precision: location.village ? "village" : "district",
    districtVerified: districtFields.some((value) => normalizedName(value) === normalizedName(location.district)) ||
      (!location.village && normalizedName(result.name) === normalizedName(location.district)),
    stateVerified: Boolean(result.admin1 && normalizedName(result.admin1) === normalizedName(location.state)),
    timezone: result.timezone || null,
  };
}

function matchesLocation(result, location) {
  if (result.country_code && result.country_code.toUpperCase() !== "IN") return false;
  if (result.admin1 && normalizedName(result.admin1) !== normalizedName(location.state)) return false;
  const adminAreas = getAdministrativeFields(result);
  if (adminAreas.length && !adminAreas.some((area) => normalizedName(area) === normalizedName(location.district))) return false;
  if (location.village) return normalizedName(result.name || "") === normalizedName(location.village);
  return normalizedName(result.name || "") === normalizedName(location.district) ||
    adminAreas.some((area) => normalizedName(area) === normalizedName(location.district));
}

function validCandidate(candidate) {
  return candidate.candidateId &&
    typeof candidate.name === "string" &&
    Number.isFinite(candidate.latitude) && candidate.latitude >= -90 && candidate.latitude <= 90 &&
    Number.isFinite(candidate.longitude) && candidate.longitude >= -180 && candidate.longitude <= 180;
}

async function searchLocations(location) {
  const query = location.village || location.district;
  const key = `${normalizedName(query)}|${normalizedName(location.district)}|${normalizedName(location.state)}`;
  const cachedResults = cached(geocodingCache, key);
  if (cachedResults) return cachedResults;

  const params = new URLSearchParams({
    name: query,
    count: "10",
    language: "en",
    format: "json",
    countryCode: "IN",
  });
  let response;
  try {
    response = await fetch(`${GEOCODING_URL}?${params}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    throw geocodingFailure(error);
  }
  if (!response.ok) throw serviceError(`Open-Meteo location search failed (HTTP ${response.status}).`);

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw serviceError("Open-Meteo returned an unreadable location response.");
  }
  if (!payload || (payload.results !== undefined && !Array.isArray(payload.results))) {
    throw serviceError("Open-Meteo returned an invalid location response.");
  }

  const results = payload.results || [];
  if (results.length && results.some((result) => !validGeocodingResult(result))) {
    throw serviceError("Open-Meteo returned invalid location data.");
  }
  let candidates = results
    .filter((result) => matchesLocation(result, location))
    .map((result) => mapCandidate(result, location))
    .filter(validCandidate);
  if (!location.village) {
    const exactDistrictMatches = candidates.filter((candidate) =>
      normalizedName(candidate.name) === normalizedName(location.district));
    if (exactDistrictMatches.length) candidates = exactDistrictMatches;
  }
  const unique = [...new Map(candidates.map((candidate) => [
    `${candidate.candidateId}|${candidate.latitude}|${candidate.longitude}`,
    candidate,
  ])).values()];
  return cacheValue(geocodingCache, key, unique, GEOCODING_TTL_MS);
}

export async function resolveLocation(input) {
  const location = validateLocation(input);
  const candidates = await searchLocations(location);
  if (input.candidateId !== undefined && input.candidateId !== null) {
    if (typeof input.candidateId !== "string" || !input.candidateId) {
      throw serviceError("Choose one of the listed location matches.", 400);
    }
    const selected = candidates.find((candidate) => candidate.candidateId === input.candidateId);
    if (!selected) throw serviceError("That location match is no longer available. Search again and choose a listed result.", 422);
    return { status: "resolved", location, candidate: selected };
  }
  if (!candidates.length) {
    throw serviceError("No matching Indian location was found for that state and district. Check the spelling and try again.", 404);
  }
  if (candidates.length > 1 || !candidates[0].stateVerified || !candidates[0].districtVerified) {
    return { status: "selection_required", location, candidates };
  }
  return { status: "resolved", location, candidate: candidates[0] };
}

function validateSeries(data, keys, expectedLength, label) {
  if (!data || !Array.isArray(data.time) || data.time.length !== expectedLength ||
      data.time.some((time) => typeof time !== "string" || !time)) {
    throw serviceError(`Open-Meteo returned an incomplete ${label} forecast.`);
  }
  for (const key of keys) {
    if (!Array.isArray(data[key]) || data[key].length !== expectedLength ||
      data[key].some((value) => value !== null && (typeof value !== "number" || !Number.isFinite(value)))) {
      throw serviceError(`Open-Meteo returned invalid ${label} data for ${key}.`);
    }
  }
}

function weatherRows(data, keys) {
  return data.time.map((time, index) => Object.fromEntries([
    ["time", time],
    ...keys.map((key) => [key, data[key][index]]),
  ]));
}

function describeCode(code) {
  return weatherDescriptions.get(code) || "Condition unavailable";
}

async function fetchForecast(candidate) {
  const key = `${candidate.latitude.toFixed(5)},${candidate.longitude.toFixed(5)}`;
  const cachedForecast = cached(forecastCache, key);
  if (cachedForecast) return cachedForecast;

  const params = new URLSearchParams({
    latitude: String(candidate.latitude),
    longitude: String(candidate.longitude),
    current: currentFields.join(","),
    hourly: hourlyFields.join(","),
    daily: dailyFields.join(","),
    forecast_hours: "48",
    forecast_days: "7",
    timezone: "auto",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
  });
  let response;
  try {
    response = await fetch(`${FORECAST_URL}?${params}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw serviceError("Open-Meteo weather request timed out. Please retry.", 504);
    }
    throw serviceError("Open-Meteo weather data is temporarily unavailable. Please retry.", 502);
  }
  if (!response.ok) throw serviceError(`Open-Meteo weather request failed (HTTP ${response.status}).`);

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw serviceError("Open-Meteo returned an unreadable weather response.");
  }
  validateSeries(payload?.hourly, hourlyFields, 48, "hourly");
  validateSeries(payload?.daily, dailyFields, 7, "daily");
  if (!payload.current || currentFields.some((key) =>
    !Object.hasOwn(payload.current, key) ||
    (payload.current[key] !== null && (typeof payload.current[key] !== "number" || !Number.isFinite(payload.current[key]))))) {
    throw serviceError("Open-Meteo returned invalid current weather data.");
  }
  if (typeof payload.timezone !== "string" || !payload.timezone) {
    throw serviceError("Open-Meteo did not return a valid timezone.");
  }

  const current = Object.fromEntries(currentFields.map((key) => [key, payload.current[key] ?? null]));
  current.condition = describeCode(current.weather_code);
  const forecast = {
    retrievedAt: new Date().toISOString(),
    current,
    hourly: weatherRows(payload.hourly, hourlyFields),
    daily: weatherRows(payload.daily, dailyFields).map((day) => ({ ...day, condition: describeCode(day.weather_code) })),
    units: {
      temperature: "°C",
      humidity: "%",
      precipitation: "mm",
      windSpeed: "km/h",
      windDirection: "°",
      precipitationProbability: "%",
    },
    timezone: payload.timezone,
  };
  return cacheValue(forecastCache, key, forecast, FORECAST_TTL_MS);
}

export async function getWeather(input) {
  const resolution = await resolveLocation(input);
  if (resolution.status === "selection_required") return resolution;

  const weather = await fetchForecast(resolution.candidate);
  return {
    status: "resolved",
    source: SOURCE,
    sourceUrl: "https://open-meteo.com/",
    retrievedAt: weather.retrievedAt,
    resolvedLocation: {
      name: resolution.candidate.name,
      state: resolution.candidate.state || resolution.location.state,
      district: resolution.location.district,
      village: resolution.location.village || null,
      country: "India",
      precision: resolution.candidate.precision,
      districtVerified: resolution.candidate.districtVerified,
      stateVerified: resolution.candidate.stateVerified,
      candidateId: resolution.candidate.candidateId,
    },
    coordinates: {
      latitude: resolution.candidate.latitude,
      longitude: resolution.candidate.longitude,
    },
    timezone: weather.timezone,
    current: weather.current,
    hourly: weather.hourly,
    daily: weather.daily,
    units: weather.units,
    attribution: "Weather data by Open-Meteo",
  };
}

export function clearWeatherCache() {
  geocodingCache.clear();
  forecastCache.clear();
}

export const weatherServiceConfig = { GEOCODING_URL, FORECAST_URL, REQUEST_TIMEOUT_MS };
