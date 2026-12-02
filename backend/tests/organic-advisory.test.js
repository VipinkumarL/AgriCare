import test from "node:test";
import assert from "node:assert/strict";
import { buildAdvisory } from "../src/services/advisoryService.js";

function weatherSnapshot(state, district) {
  return {
    source: "Open-Meteo",
    retrievedAt: "2026-11-10T08:00:00.000Z",
    resolvedLocation: { name: district, state, district, precision: "district" },
    timezone: "Asia/Kolkata",
    current: { temperature_2m: 25, relative_humidity_2m: 70, precipitation: 0.4, wind_speed_10m: 8, condition: "Partly cloudy" },
    hourly: Array.from({ length: 48 }, (_, index) => ({
      time: `hour-${index}`,
      precipitation: index < 24 ? 0.2 : 0,
      temperature_2m: 25,
    })),
    daily: Array.from({ length: 7 }, (_, index) => ({
      time: `day-${index}`,
      precipitation_sum: 2,
      condition: "Partly cloudy",
    })),
  };
}

const riceClayProfile = {
  crop: "Rice",
  stage: "Vegetative",
  state: "Karnataka",
  district: "Mysuru",
  village: "Hullahalli",
  soilType: "Clay soil",
  ph: 5.2,
  nutrientUnit: "unknown",
  nitrogen: null,
  phosphorus: null,
  potassium: null,
};

test("Scenario A: rice, clay soil, acidic pH and vegetative stage remain profile-specific without an invented schedule", () => {
  const organic = buildAdvisory(riceClayProfile).organicAdvisory;
  assert.equal(organic.status, "personalized_screening");
  assert.match(organic.soilCondition.summary, /Rice · Vegetative · Clay soil · Mysuru, Karnataka/);
  assert.match(organic.soilCondition.interpretation, /measured pH is 5.2 \(acidic\)/);
  assert.match(organic.recommendations[0].why, /Rice crop is at Vegetative stage.*Clay soil.*pH: 5.2 \(acidic\)/);
  assert.match(organic.recommendations[0].why, /missing for nitrogen, phosphorus, potassium/i);
  assert.equal(organic.recommendations[0].verifiedForCropRegionStage, false);
  assert.equal(organic.cropStageGuidance.status, "unavailable");
});

test("Scenario B: tomato and fully described NPK values produce a different cautious next step", () => {
  const organic = buildAdvisory({
    ...riceClayProfile,
    crop: "Tomato",
    stage: "Flowering",
    soilType: "Red soil",
    ph: 6.4,
    nutrientUnit: "mg/kg",
    nitrogen: 22,
    phosphorus: 18,
    potassium: 90,
    nitrogenForm: "N",
    phosphorusForm: "P",
    potassiumForm: "K",
    nitrogenTestMethod: "alkaline permanganate",
    phosphorusTestMethod: "Olsen",
    potassiumTestMethod: "ammonium acetate",
  }).organicAdvisory;
  assert.match(organic.recommendations[0].title, /Request local calibration/);
  assert.match(organic.recommendations[0].why, /Tomato crop is at Flowering stage.*Red soil/);
  assert.match(organic.recommendations[0].why, /nitrogen: 22 mg\/kg \(N\); method: alkaline permanganate/);
  assert.match(organic.recommendations[0].why, /no verified crop-, soil- and region-calibrated organic nutrient schedule/);
  assert.equal(organic.soilCondition.nutrientSummary[0], "NITROGEN: 22 mg/kg (N); method: alkaline permanganate");
});

test("Scenario C: maize region and weather are retained as context, not treatment instructions", () => {
  const input = {
    ...riceClayProfile,
    crop: "Maize",
    stage: "Seedling",
    state: "Tamil Nadu",
    district: "Coimbatore",
    village: "",
    soilType: "Black soil",
    ph: 7.4,
    nutrientUnit: "kg/ha",
    nitrogen: 60,
    phosphorus: 25,
    potassium: 40,
  };
  const organic = buildAdvisory({ ...input, weather: weatherSnapshot(input.state, input.district) }).organicAdvisory;
  assert.match(organic.soilCondition.summary, /Maize · Seedling · Black soil · Coimbatore, Tamil Nadu/);
  assert.equal(organic.weatherContext.status, "context_only");
  assert.equal(organic.weatherContext.hourly.length, 48);
  assert.equal(organic.weatherContext.daily.length, 7);
  assert.match(organic.weatherContext.message, /No organic treatment, application threshold or pest inference/);
  assert.equal(organic.cropStageGuidance.status, "unavailable");
});

test("Scenario D: incomplete soil report clearly identifies missing NPK and pH information", () => {
  const organic = buildAdvisory({ ...riceClayProfile, crop: "Potato", ph: null }).organicAdvisory;
  assert.match(organic.recommendations[0].why, /pH: not provided/);
  assert.match(organic.recommendations[0].why, /missing for nitrogen, phosphorus, potassium/);
  assert.match(organic.soilCondition.organicCarbonSummary, /not provided/);
  assert.equal(organic.weatherContext.status, "unavailable");
  assert.match(organic.weatherContext.message, /Weather is unavailable/);
});

test("Scenario E: unsupported crop and soil do not receive verified localized recommendations", () => {
  const organic = buildAdvisory({
    ...riceClayProfile,
    crop: "Unknown grain",
    stage: "Vegetative",
    soilType: "Peaty unknown",
    state: "Ladakh",
    district: "Leh",
  }).organicAdvisory;
  assert.match(organic.organicSoilManagement.message, /not covered by the structured organic practice rules/);
  assert.equal(organic.organicSoilManagement.status, "localized_guidance_unavailable");
  assert.equal(organic.recommendations.every((item) => item.verifiedForCropRegionStage === false), true);
});

test("recommendation sources identify scope and the exact claim they support", () => {
  const organic = buildAdvisory(riceClayProfile).organicAdvisory;
  const byId = new Map(organic.sources.map((source) => [source.id, source]));
  for (const evidence of organic.recommendations[0].evidence) {
    const source = byId.get(evidence.sourceId);
    assert.ok(source);
    assert.ok(source.organization && source.title && source.year && source.section && source.url);
    assert.ok(evidence.recommendationSupported);
  }
  assert.ok(byId.get("apeda-npop").scope.includes("not agronomic crop advice"));
  assert.ok(byId.get("nconf-natural-farming-concept").scope.includes("distinct from organic certification"));
});

test("reported pest observations are not diagnosed and do not receive unsupported organic controls", () => {
  const organic = buildAdvisory({
    ...riceClayProfile,
    symptoms: "Chewed leaf margins",
    identifiedPestDisease: "Unknown insect",
    pestIdentificationStatus: "suspected",
    cropImageAvailable: true,
  }).organicAdvisory;
  assert.equal(organic.pestManagement.status, "localized_guidance_unavailable");
  assert.match(organic.pestManagement.message, /not independently confirmed/);
  assert.match(organic.pestManagement.message, /photo is retained but not analyzed/);
  assert.match(organic.pestManagement.message, /No verified Rice–pest–Karnataka biological/);
});
