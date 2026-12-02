import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { SoilReport } from "../src/models/SoilReport.js";

const validReport = {
  farmer: "Asha Rao",
  crop: "Ragi",
  stage: "Vegetative",
  state: "Karnataka",
  district: "Mysuru",
  village: "Hullahalli",
  soilType: "Red soil",
  ph: 6.2,
  nitrogen: 82,
  phosphorus: 14,
  potassium: 105,
  nutrientUnit: "mg/kg",
  symptoms: "Yellow spots on older leaves",
  identifiedPestDisease: "Not identified",
  pestIdentificationStatus: "unknown",
  symptomSeverity: "moderate",
  symptomDuration: "3 days",
};

function matchingWeatherSnapshot() {
  return {
    source: "Open-Meteo",
    retrievedAt: "2026-11-10T08:00:00.000Z",
    resolvedLocation: { name: "Hullahalli", state: "Karnataka", district: "Mysuru", precision: "village" },
    timezone: "Asia/Kolkata",
    current: { temperature_2m: 25, relative_humidity_2m: 70, precipitation: 0, condition: "Mainly clear" },
    hourly: Array.from({ length: 48 }, (_, index) => ({ time: `hour-${index}`, precipitation: 0 })),
    daily: Array.from({ length: 7 }, (_, index) => ({ time: `day-${index}`, precipitation_sum: 0, condition: "Mainly clear" })),
  };
}

async function startServer(t) {
  const app = createApp();
  app.locals.database = { mode: "memory", connected: false };
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/api`;
}

test("farmer information submission persists crop, location, soil and pest observations", async (t) => {
  const api = await startServer(t);
  const response = await fetch(`${api}/advisory`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validReport),
  });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.data.crop, "Ragi");
  assert.equal(result.data.state, "Karnataka");
  assert.equal(result.data.district, "Mysuru");
  assert.equal(result.data.village, "Hullahalli");
  assert.equal(result.data.location, "Hullahalli, Mysuru, Karnataka");
  assert.equal(result.data.soilType, "Red soil");
  assert.equal(result.data.nutrientUnit, "mg/kg");
  assert.equal(result.data.symptoms, "Yellow spots on older leaves");
  assert.equal(result.data.identifiedPestDisease, "Not identified");
  assert.equal(result.data.pestIdentificationStatus, "unknown");
  assert.equal(result.data.symptomSeverity, "moderate");
  assert.equal(result.data.symptomDuration, "3 days");
  assert.equal(result.analysis.soilAssessment.soilType, "Red soil");
  assert.equal(result.analysis.nutrientAssessment[0].status, "unclassified");
  assert.equal(result.analysis.organicAdvisory.status, "personalized_screening");
  assert.match(result.analysis.organicAdvisory.recommendations[0].why, /Ragi crop is at Vegetative stage/);
  assert.equal(result.analysis.weatherContext.status, "unavailable");
  assert.equal(result.analysis.pestManagement.status, "no_verified_chemical_option");
  assert.equal(result.analysis.pestManagement.chemicalOptions.length, 0);
  assert.match(result.analysis.pestManagement.chemicalMessage, /No exact current, label-verified pesticide recommendation/);
  assert.ok(result.analysis.sources.some((source) => source.organization.includes("ICAR")));

  const reports = await fetch(`${api}/reports`).then((item) => item.json());
  assert.equal(reports.reports[0].crop, "Ragi");
  assert.equal(reports.reports[0].state, "Karnataka");
  assert.equal(reports.reports[0].advisory.cropStageGuidance.status, "unavailable");
  assert.equal(reports.reports[0].advisory.organicAdvisory.profile.crop, "Ragi");
  assert.equal(reports.reports[0].advisory.organicAdvisory.profile.location.district, "Mysuru");
});

test("matching Open-Meteo context is included in the persisted evidence-based report", async (t) => {
  const api = await startServer(t);
  const response = await fetch(`${api}/advisory`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...validReport, weather: matchingWeatherSnapshot() }),
  });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.analysis.weatherContext.status, "available");
  assert.equal(result.analysis.weatherContext.current.temperature_2m, 25);
  assert.equal(result.analysis.organicAdvisory.weatherContext.status, "context_only");
  assert.equal(result.analysis.pestManagement.weatherContext.status, "available");
  assert.equal(result.data.advisory.weatherContext.daily.length, 7);
  assert.equal(result.data.advisory.organicAdvisory.weatherContext.hourly.length, 48);
  assert.equal(result.data.advisory.pestManagement.weatherContext.current.temperature_2m, 25);
  const saved = await fetch(`${api}/reports`).then((item) => item.json());
  assert.equal(saved.reports[0].advisory.weatherContext.status, "available");
  assert.equal(saved.reports[0].advisory.organicAdvisory.weatherContext.daily.length, 7);
  assert.equal(saved.reports[0].advisory.pestManagement.weatherContext.status, "available");
  assert.equal("weather" in saved.reports[0], false);
});

test("pest-management knowledge endpoint reports verified coverage without fabricated combinations", async (t) => {
  const api = await startServer(t);
  const response = await fetch(`${api}/knowledge/pest-management`);
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.verifiedCombinationCount, 0);
  assert.deepEqual(result.pesticideRecommendations, []);
  assert.equal(result.approvedUseIndexCombinationCount, 48);
  assert.equal(result.verifiedProductCount, 0);
  assert.equal(result.verifiedNonChemicalManagementCount, 0);
  assert.equal(result.chemicalRecommendationsEnabled, false);
  assert.deepEqual(result.coveredCrops, ["Rice", "Tomato", "Maize", "Groundnut", "Cotton", "Chilli", "Brinjal", "Sugarcane", "Potato", "Onion"]);
  assert.equal(result.coverageByCrop.length, 24);
  assert.equal(result.coverageByCrop.find((item) => item.crop === "Rice").status, "approved_use_index_only");
  assert.ok(result.unsupportedCrops.includes("Ragi"));
  assert.match(result.unsupportedCombinationMessage, /Only exact source-backed crop and target entries/);
  assert.ok(result.approvedUseIndex.every((entry) => entry.labelVerificationStatus === "approved-use-list-only"));
  assert.ok(result.sources.some((source) => source.organization.includes("Plant Protection")));
  assert.match(result.note, /not pesticide recommendations/);
});

test("farmer information rejects missing required fields and missing soil test values", async (t) => {
  const api = await startServer(t);
  const cases = [
    { ...validReport, farmer: "" },
    { ...validReport, district: "" },
    { ...validReport, state: "" },
    { ...validReport, crop: "" },
    { ...validReport, stage: "" },
    { ...validReport, stage: "Tillering" },
    { ...validReport, soilType: "" },
    { ...validReport, soilType: "Unknown soil" },
    { ...validReport, symptomSeverity: "critical" },
    { ...validReport, pestIdentificationStatus: "diagnosed_by_ai" },
    { ...validReport, symptomDuration: "x".repeat(81) },
    { ...validReport, nutrientUnit: "g/kg" },
    { ...validReport, phosphorusForm: "P2O3" },
    { ...validReport, ph: null, nitrogen: null, phosphorus: null, potassium: null },
  ];
  for (const body of cases) {
    const response = await fetch(`${api}/advisory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 400);
  }
});

test("farmer information rejects out-of-range pH and negative NPK", async (t) => {
  const api = await startServer(t);
  for (const body of [{ ...validReport, ph: 14.1 }, { ...validReport, ph: -0.1 }, { ...validReport, nitrogen: -1 }, { ...validReport, phosphorus: -1 }, { ...validReport, potassium: -1 }]) {
    const response = await fetch(`${api}/advisory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 400);
  }
  for (const ph of [0, 14]) {
    const response = await fetch(`${api}/advisory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validReport, ph }),
    });
    assert.equal(response.status, 201);
  }
});

test("multipart crop image is persisted but omitted from report-list responses", async (t) => {
  const api = await startServer(t);
  const body = new FormData();
  body.append("report", JSON.stringify(validReport));
  body.append("cropImage", new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" }), "crop.png");
  const response = await fetch(`${api}/advisory`, { method: "POST", body });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.data.cropImageAvailable, true);
  assert.equal(result.data.cropImageContentType, "image/png");
  assert.equal("cropImageData" in result.data, false);
  assert.match(result.analysis.pestManagement.identification.photo, /not analyzed or used for diagnosis/);
  assert.match(result.analysis.organicAdvisory.pestManagement.message, /photo is retained but not analyzed/);

  const reports = await fetch(`${api}/reports`).then((item) => item.json());
  assert.equal(reports.reports[0].cropImageAvailable, true);
  assert.equal("cropImageData" in reports.reports[0], false);
});

test("multipart crop image rejects mismatched image content", async (t) => {
  const api = await startServer(t);
  const body = new FormData();
  body.append("report", JSON.stringify(validReport));
  body.append("cropImage", new Blob(["not a PNG"], { type: "image/png" }), "crop.png");
  const response = await fetch(`${api}/advisory`, { method: "POST", body });
  assert.equal(response.status, 400);
});

test("Mongo report schema retains structured location, pest notes and crop images", async () => {
  const report = new SoilReport({
    ...validReport,
    phStatus: "Broadly near-neutral",
    advisory: {},
    cropImageData: Buffer.from([1, 2, 3]),
    cropImageContentType: "image/png",
    cropImageAvailable: true,
    phosphorusForm: "P2O5",
    potassiumForm: "K2O",
    phosphorusTestMethod: "Olsen",
    potassiumTestMethod: "Ammonium acetate",
  });
  await report.validate();
  assert.equal(report.state, "Karnataka");
  assert.equal(report.district, "Mysuru");
  assert.equal(report.soilType, "Red soil");
  assert.equal(report.cropImageData.length, 3);
  assert.equal(report.cropImageAvailable, true);
  assert.equal(report.phosphorusForm, "P2O5");
  assert.equal(report.potassiumForm, "K2O");
  assert.equal(report.phosphorusTestMethod, "Olsen");
  assert.equal(report.potassiumTestMethod, "Ammonium acetate");
  assert.equal(report.symptomSeverity, "moderate");
  assert.equal(report.symptomDuration, "3 days");
  assert.equal(report.pestIdentificationStatus, "unknown");
});
