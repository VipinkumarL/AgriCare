import test from "node:test";
import assert from "node:assert/strict";
import { buildAdvisory } from "../src/services/advisoryService.js";

const base = {
  crop: "Tomato",
  stage: "Flowering",
  state: "Karnataka",
  district: "Mysuru",
  soilType: "Red soil",
  ph: 5.2,
  nutrientUnit: "unknown",
  nitrogen: null,
  phosphorus: null,
  potassium: null,
};

function weatherSnapshot(overrides = {}) {
  return {
    source: "Open-Meteo",
    retrievedAt: "2026-11-10T08:00:00.000Z",
    resolvedLocation: { name: "Mysuru", state: "Karnataka", district: "Mysuru", precision: "district" },
    timezone: "Asia/Kolkata",
    current: { temperature_2m: 25, relative_humidity_2m: 70, precipitation: 0, condition: "Mainly clear" },
    hourly: Array.from({ length: 48 }, (_, index) => ({ time: `2026-11-10T${String(index).padStart(2, "0")}:00`, precipitation: 0, temperature_2m: 25 })),
    daily: Array.from({ length: 7 }, (_, index) => ({ time: `2026-11-${String(10 + index).padStart(2, "0")}`, precipitation_sum: 0, condition: "Mainly clear" })),
    ...overrides,
  };
}

test("pH reports soil reaction without making an unsupported crop suitability claim", () => {
  assert.equal(buildAdvisory({ ...base, ph: 5.2 }).soilAssessment.phStatus, "Acidic");
  assert.equal(buildAdvisory({ ...base, ph: 7 }).soilAssessment.phStatus, "Neutral");
  const alkaline = buildAdvisory({ ...base, crop: "Rice", soilType: "Black soil", ph: 8.2 });
  assert.equal(alkaline.soilAssessment.phStatus, "Alkaline");
  assert.match(alkaline.soilAssessment.cropSpecificContext, /No verified crop-specific pH target/);
  assert.match(alkaline.soilAssessment.phInterpretation, /does not establish a crop deficiency/);
  assert.equal(alkaline.soilAssessment.soilType, "Black soil");
});

test("missing soil and nutrient values remain explicitly unassessed", () => {
  const result = buildAdvisory({ ...base, crop: "Maize", stage: "Seedling", soilType: "Sandy soil", ph: null });
  assert.equal(result.soilAssessment.phStatus, "Not provided");
  assert.equal(result.nutrientAssessment.every((item) => item.status === "not_provided"), true);
  assert.match(result.nutrientInterpretation, /No NPK values/);
  assert.equal(result.weatherContext.status, "unavailable");
});

test("different NPK magnitudes and units are never mislabelled low, adequate or high", () => {
  const values = [
    { nitrogen: 1, phosphorus: 1, potassium: 1, nutrientUnit: "mg/kg" },
    { nitrogen: 100, phosphorus: 80, potassium: 900, nutrientUnit: "kg/ha" },
  ];
  for (const nutrients of values) {
    const result = buildAdvisory({ ...base, ...nutrients });
    assert.ok(result.nutrientAssessment.every((item) => item.status === "unclassified"));
    assert.ok(result.nutrientAssessment.every((item) => !/\b(low|adequate|high|deficient|excessive)\b/i.test(item.interpretation)));
    assert.match(result.nutrientInterpretation, /not classified/i);
  }
});

test("unknown units, nutrient forms and extraction methods are identified separately", () => {
  const result = buildAdvisory({
    ...base,
    nutrientUnit: "unknown",
    nitrogen: 40,
    phosphorus: 15,
    potassium: 80,
    phosphorusForm: "P2O5",
    potassiumForm: "K2O",
    phosphorusTestMethod: "Olsen",
    potassiumTestMethod: "Ammonium acetate",
    measurementUnits: { nitrogen: "unknown", phosphorus: "mg/kg", potassium: "kg/ha" },
  });
  assert.match(result.nutrientAssessment[0].interpretation, /measurement unit, nutrient form, soil-test extraction\/interpretation method are not known/i);
  assert.match(result.nutrientAssessment[1].interpretation, /no verified crop-, soil- and region-calibrated threshold/i);
  assert.equal(result.nutrientAssessment[1].form, "P2O5");
  assert.equal(result.nutrientAssessment[2].unit, "kg/ha");
  assert.equal(result.nutrientAssessment[2].form, "K2O");
  assert.match(result.limitations[1], /not converted or treated as equivalent/i);
});

test("NPK with recorded unit, form and method still requires local calibration", () => {
  const result = buildAdvisory({
    ...base,
    crop: "Groundnut",
    state: "Tamil Nadu",
    district: "Coimbatore",
    soilType: "Alluvial soil",
    nutrientUnit: "kg/ha",
    nitrogen: 80,
    phosphorus: 30,
    potassium: 100,
    nitrogenForm: "N",
    phosphorusForm: "P",
    potassiumForm: "K",
    nitrogenTestMethod: "Reported nitrogen method",
    phosphorusTestMethod: "Reported phosphorus method",
    potassiumTestMethod: "Reported potassium method",
  });
  assert.ok(result.nutrientAssessment.every((item) => item.status === "unclassified"));
  assert.ok(result.nutrientAssessment.every((item) => /no verified crop-, soil- and region-calibrated threshold/i.test(item.interpretation)));
});

test("unsupported crop-region-stage combinations are reported without invented rates", () => {
  const result = buildAdvisory({ ...base, crop: "Millet", stage: "Fruiting", state: "Kerala", district: "Idukki" });
  assert.equal(result.cropStageGuidance.status, "unavailable");
  assert.match(result.cropStageGuidance.message, /no fertilizer dose or timing has been inferred/i);
  assert.ok(result.cropStageGuidance.sourceIds.length);
});

test("weather context includes a matching provider snapshot and degrades safely when unavailable", () => {
  const result = buildAdvisory({ ...base, weather: weatherSnapshot() });
  assert.equal(result.weatherContext.status, "available");
  assert.equal(result.weatherContext.source, "Open-Meteo");
  assert.equal(result.weatherContext.hourly.length, 48);
  assert.equal(result.weatherContext.daily.length, 7);
  assert.equal(result.weatherContext.current.temperature_2m, 25);

  const mismatched = buildAdvisory({ ...base, weather: weatherSnapshot({ resolvedLocation: { state: "Kerala", district: "Mysuru" } }) });
  assert.equal(mismatched.weatherContext.status, "unavailable");
  assert.match(mismatched.weatherContext.message, /no weather-based agronomic inference/i);
  assert.match(mismatched.limitations.join(" "), /Weather is unavailable/);
});

test("advisory carries traceable authoritative references for its practices and limitations", () => {
  const result = buildAdvisory(base);
  assert.ok(result.sources.some((source) => source.organization.includes("Food and Agriculture Organization") && source.year === "2006" && source.section && source.url));
  assert.ok(result.sources.some((source) => source.organization.includes("ICAR") && source.section && source.url));
  assert.ok(result.soilImprovementSuggestions.every((suggestion) => suggestion.sourceIds.length));
  assert.match(result.warning, /No fertilizer dosage, pesticide recommendation, ML prediction or pest diagnosis/);
});
