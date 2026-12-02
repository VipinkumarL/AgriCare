import { soilAdvisorySources } from "../data/knowledge.js";
import { buildOrganicAdvisory } from "./organicAdvisoryService.js";

const sourceIds = {
  compost: ["fao-plant-nutrition-2006", "icar-iiss-about"],
  localGuidance: ["fao-plant-nutrition-2006", "icar-iiss-about"],
};

function classifyPh(ph) {
  if (ph === null || ph === undefined) return "Not provided";
  if (ph < 7) return "Acidic";
  if (ph > 7) return "Alkaline";
  return "Neutral";
}

function nutrientAssessment(name, value, form, unit, extractionMethod, measurementUnit) {
  if (value === null || value === undefined) {
    return {
      nutrient: name,
      value: null,
      unit: null,
      form: form || "unknown",
      status: "not_provided",
      interpretation: `${name} was not provided; no deficiency or excess assessment was made.`,
    };
  }

  const resolvedUnit = measurementUnit && measurementUnit !== "unknown" ? measurementUnit : unit;
  const missing = [];
  if (!resolvedUnit || resolvedUnit === "unknown") missing.push("measurement unit");
  if (!form || form === "unknown") missing.push("nutrient form");
  if (!extractionMethod?.trim()) missing.push("soil-test extraction/interpretation method");

  let interpretation;
  if (missing.length) {
    interpretation = `Recorded value ${value}${resolvedUnit && resolvedUnit !== "unknown" ? ` ${resolvedUnit}` : ""}; cannot rate sufficiency because ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not known.`;
  } else {
    interpretation = `Recorded as ${value} ${resolvedUnit} (${form}; ${extractionMethod.trim()}). It remains unclassified because no verified crop-, soil- and region-calibrated threshold is available in AgriCare.`;
  }

  return {
    nutrient: name,
    value,
    unit: resolvedUnit || "unknown",
    form: form || "unknown",
    extractionMethod: extractionMethod?.trim() || null,
    status: "unclassified",
    interpretation,
  };
}

function numericOrNull(value) {
  return value === null || value === undefined || (typeof value === "number" && Number.isFinite(value))
    ? value ?? null
    : null;
}

function normalizeWeather(weather, state, district) {
  const unavailable = {
    status: "unavailable",
    message: "Weather was not resolved for this report location; no weather-based agronomic inference was made.",
  };
  if (!weather || weather.source !== "Open-Meteo" || !weather.resolvedLocation ||
      typeof weather.resolvedLocation.state !== "string" ||
      typeof weather.resolvedLocation.district !== "string" ||
      weather.resolvedLocation.state.trim().toLowerCase() !== state.trim().toLowerCase() ||
      weather.resolvedLocation.district.trim().toLowerCase() !== district.trim().toLowerCase() ||
      !weather.current || typeof weather.current !== "object" || Array.isArray(weather.current) ||
      typeof weather.resolvedLocation.name !== "string" ||
      typeof weather.timezone !== "string" ||
      !Array.isArray(weather.hourly) || weather.hourly.length !== 48 ||
      !Array.isArray(weather.daily) || weather.daily.length !== 7 ||
      !Number.isFinite(Date.parse(weather.retrievedAt))) return unavailable;
  const validRows = (rows) => rows.every((row) => row && typeof row === "object" && typeof row.time === "string" &&
    Object.values(row).every((value) => value === null || typeof value === "string" || (typeof value === "number" && Number.isFinite(value))));
  if (!validRows(weather.hourly) || !validRows(weather.daily)) return unavailable;

  const currentKeys = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "precipitation",
    "rain",
    "showers",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m",
  ];
  return {
    status: "available",
    source: "Open-Meteo",
    sourceUrl: "https://open-meteo.com/",
    attribution: "Weather data by Open-Meteo",
    retrievedAt: weather.retrievedAt,
    location: {
      name: weather.resolvedLocation.name,
      state: weather.resolvedLocation.state,
      district: weather.resolvedLocation.district,
      precision: weather.resolvedLocation.precision,
    },
    timezone: weather.timezone,
    current: {
      ...Object.fromEntries(currentKeys.map((key) => [key, numericOrNull(weather.current[key])])),
      condition: typeof weather.current.condition === "string" ? weather.current.condition : "Condition unavailable",
    },
    hourly: weather.hourly.map(({ time, ...values }) => ({ time, ...values })),
    daily: weather.daily.map(({ time, ...values }) => ({ time, ...values })),
  };
}

export function buildAdvisory({
  crop,
  stage,
  state,
  district,
  village = "",
  soilType,
  ph,
  nutrientUnit = "unknown",
  nitrogen,
  phosphorus,
  potassium,
  nitrogenForm = "unknown",
  phosphorusForm = "unknown",
  potassiumForm = "unknown",
  nitrogenTestMethod = "",
  phosphorusTestMethod = "",
  potassiumTestMethod = "",
  measurementUnits = {},
  symptoms = "",
  identifiedPestDisease = "",
  pestIdentificationStatus = "unknown",
  organicCarbon,
  cropImageAvailable = false,
  weather,
}) {
  const phStatus = classifyPh(ph);
  const phInterpretation = ph === null || ph === undefined
    ? "No pH value was supplied, so soil reaction was not classified."
    : `${phStatus} soil reaction (pH ${ph}). Soil reaction can affect nutrient availability, but this value alone does not establish a crop deficiency or indicate a lime/other amendment rate.`;

  const nutrients = [
    nutrientAssessment("Nitrogen (N)", nitrogen, nitrogenForm, nutrientUnit, nitrogenTestMethod, measurementUnits.nitrogen),
    nutrientAssessment("Phosphorus (P)", phosphorus, phosphorusForm, nutrientUnit, phosphorusTestMethod, measurementUnits.phosphorus),
    nutrientAssessment("Potassium (K)", potassium, potassiumForm, nutrientUnit, potassiumTestMethod, measurementUnits.potassium),
  ];
  const recordedNutrients = nutrients.filter((item) => item.value !== null);
  const nutrientConcerns = recordedNutrients.length
    ? ["No N, P or K deficiency/excess is diagnosed: the provided values cannot be rated against a verified local soil-test calibration."]
    : ["N, P and K values are absent; no nutrient deficiency/excess assessment was made."];
  const nutrientInterpretation = recordedNutrients.length
    ? "Recorded NPK values are not classified because no verified crop-, soil- and region-calibrated soil-test thresholds are available."
    : "No NPK values were provided.";
  const weatherContext = normalizeWeather(weather, state, district);
  const organicAdvisory = buildOrganicAdvisory({
    crop,
    stage,
    state,
    district,
    village,
    soilType,
    ph,
    nutrientUnit,
    nitrogen,
    phosphorus,
    potassium,
    nitrogenForm,
    phosphorusForm,
    potassiumForm,
    nitrogenTestMethod,
    phosphorusTestMethod,
    potassiumTestMethod,
    measurementUnits,
    symptoms,
    identifiedPestDisease,
    pestIdentificationStatus,
    organicCarbon,
    cropImageAvailable,
  }, {
    phStatus,
  }, weatherContext);

  return {
    phStatus,
    summary: `${crop} at ${stage} stage in ${district}, ${state}; reported soil type: ${soilType}. ${ph === null || ph === undefined ? "Soil pH is not available." : `Measured soil reaction is ${phStatus.toLowerCase()}.`} NPK sufficiency is not inferred without an applicable calibrated soil-test interpretation.`,
    observations: [phInterpretation, `Reported soil type: ${soilType}.`, `Crop context: no validated crop-specific pH target is loaded for ${crop} in ${state}, ${district}.`],
    nutrientInterpretation,
    nextSteps: [
      "Use a current soil-laboratory report and locally validated crop guidance before selecting corrective inputs or rates.",
      "Discuss soil improvement with a local soil-testing laboratory or agricultural extension officer.",
    ],
    soilAssessment: {
      crop,
      stage,
      state,
      district,
      soilType,
      phStatus,
      phInterpretation,
      cropSpecificContext: `No verified crop-specific pH target for ${crop} in ${district}, ${state} is loaded. Treat this as a soil-reaction observation, not a crop suitability diagnosis.`,
    },
    nutrientAssessment: nutrients,
    organicAdvisory,
    nutrientConcerns,
    soilImprovementSuggestions: [
      {
        text: "Use a current soil-laboratory report and locally validated crop guidance before selecting corrective inputs or rates; the available values do not establish an amendment requirement.",
        sourceIds: sourceIds.localGuidance,
      },
      {
        text: "Quality-checked, well-decomposed compost may be considered as an organic matter input. Account for its nutrient analysis in a local nutrient plan; no application rate is prescribed here.",
        sourceIds: sourceIds.compost,
      },
    ],
    organicAlternatives: [
      {
        name: "Quality-checked compost",
        guidance: "A possible organic matter input; check maturity and nutrient analysis and follow locally validated crop guidance for use and rate.",
        sourceIds: sourceIds.compost,
      },
      {
        name: "Vermicompost and biofertilizers",
        guidance: `No crop-, soil- and region-matched verified product guidance is loaded for ${crop} in ${state}; this report does not recommend an inoculant or application rate.`,
        sourceIds: sourceIds.localGuidance,
      },
    ],
    cropStageGuidance: {
      status: "unavailable",
      message: `The crop and ${stage} stage are recorded, but a verified ${crop}-specific nutrient schedule for ${state}, ${district} is not available. No fertilizer dose or timing has been inferred.`,
      sourceIds: sourceIds.localGuidance,
    },
    weatherContext,
    sources: soilAdvisorySources,
    limitations: [
      "NPK values are not labelled low, adequate or high. A unit alone is insufficient: nutrient form, soil-test method and locally calibrated crop/soil interpretation thresholds are needed.",
      "Elemental P/K and oxide forms (P2O5/K2O) are not converted or treated as equivalent.",
      "No verified crop-region-stage nutrient schedule or crop-specific pH target is loaded; consult the relevant State Agricultural University or soil-testing laboratory.",
      weatherContext.status === "available"
        ? "Weather is shown for context only. It is not used to diagnose pests, prescribe inputs or determine spray suitability."
        : "Weather is unavailable for this report; no weather-based inference was made.",
      "Uploaded crop images and symptom notes are not classified or used to diagnose pests or diseases.",
    ],
    warning: "Educational soil decision support only. No fertilizer dosage, pesticide recommendation, ML prediction or pest diagnosis is provided.",
  };
}
