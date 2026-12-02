import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { buildAdvisory } from "../src/services/advisoryService.js";
import {
  getOrganicKnowledgeCatalog,
  organicCropRecords,
  organicKnowledgeCoverage,
} from "../src/data/organicCropKnowledge.js";

const farmerProfile = {
  farmer: "Lakshmi",
  crop: "Niger",
  stage: "Flowering",
  state: "Karnataka",
  district: "Mysuru",
  village: "Hullahalli",
  soilType: "Red soil",
  ph: 5.8,
  nitrogen: 24,
  phosphorus: 17,
  potassium: 80,
  nutrientUnit: "mg/kg",
  nitrogenForm: "N",
  phosphorusForm: "P",
  potassiumForm: "K",
  nitrogenTestMethod: "alkaline permanganate",
  phosphorusTestMethod: "Olsen",
  potassiumTestMethod: "ammonium acetate",
};

async function startServer(t) {
  const app = createApp();
  app.locals.database = { mode: "memory", connected: false };
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/api`;
}

test("organic crop catalog covers all initial crops without promoting unsupported records", () => {
  const expectedCrops = [
    "Rice", "Wheat", "Maize", "Ragi", "Red gram", "Green gram", "Black gram", "Cowpea", "Horse gram",
    "Groundnut", "Sunflower", "Niger", "Tomato", "Potato", "Brinjal", "Chilli", "Beans", "Onion",
    "Cotton", "Sugarcane", "Banana", "Mango", "Coconut", "Arecanut",
  ];
  assert.equal(organicCropRecords.length, 24);
  assert.deepEqual(new Set(organicCropRecords.map((record) => record.crop)), new Set(expectedCrops));
  assert.deepEqual(organicKnowledgeCoverage, {
    totalCrops: 24,
    levelARecords: 0,
    levelBRecords: 5,
    levelCGeneralEducationRecords: 1,
    cropsAwaitingRecommendations: 19,
    note: "Level A/B counts are crop records with directly verified practice text. Level C counts general education records only; Level C is never used as personalized agronomic advice.",
  });
  assert.ok(organicCropRecords.every((record) => record.category && record.status && record.missingEvidence));
  assert.equal(organicCropRecords.filter((record) => record.evidenceLevel === "B").length, 5);
  assert.ok(organicCropRecords.filter((record) => !record.evidenceLevel).every((record) => record.practices.length === 0));
});

test("Niger flowering guidance preserves the exact UASB practice and uses only supported profile fields", () => {
  const organic = buildAdvisory(farmerProfile).organicAdvisory;
  const guidance = organic.cropPracticeGuidance;
  assert.equal(guidance.evidenceLevel, "B");
  assert.equal(guidance.recommendations.length, 1);
  assert.equal(guidance.recommendations[0].stageMatch, true);
  assert.match(guidance.recommendations[0].action, /2 tonnes compost\/FYM/);
  assert.match(guidance.recommendations[0].action, /N-equivalent of 8 kg/);
  assert.match(guidance.recommendations[0].action, /500 litres of Jeevamrutha/);
  assert.match(guidance.recommendations[0].action, /72 kg cakes and 250 litres/);
  assert.match(guidance.recommendations[0].action, /3% Panchagavya during flowering/);
  assert.match(guidance.recommendations[0].sourceSection, /Page 16/);
  assert.deepEqual(guidance.personalization.inputsUsed, ["crop", "growth stage (the source explicitly names flowering)"]);
  assert.ok(guidance.personalization.inputsNotUsed.some((item) => item.includes("NPK")));
  assert.ok(guidance.personalization.inputsNotUsed.some((item) => item.includes("weather")));
  assert.equal(organic.cropStageGuidance.status, "source_timing_available");
});

test("crop-specific practice availability is not misrepresented as regional or soil-matched", () => {
  const first = buildAdvisory({ ...farmerProfile, crop: "Groundnut", stage: "Vegetative" }).organicAdvisory;
  const differentSoilAndTests = buildAdvisory({
    ...farmerProfile,
    crop: "Groundnut",
    stage: "Vegetative",
    state: "Tamil Nadu",
    district: "Coimbatore",
    soilType: "Black soil",
    ph: 8.1,
    nitrogen: 300,
    phosphorus: 0,
    potassium: 900,
    nutrientUnit: "kg/ha",
  }).organicAdvisory;
  assert.equal(first.cropPracticeGuidance.evidenceLevel, "B");
  assert.equal(first.cropPracticeGuidance.recommendations[0].stageMatch, false);
  assert.equal(first.cropPracticeGuidance.recommendations[0].action, differentSoilAndTests.cropPracticeGuidance.recommendations[0].action);
  assert.match(first.cropPracticeGuidance.message, /regional and soil applicability is not established/);
  assert.equal(first.cropStageGuidance.status, "unavailable");
});

test("onion and chilli expose source wording and do not invent stage timing or manure conversion", () => {
  const onion = buildAdvisory({ ...farmerProfile, crop: "Onion", stage: "Flowering" }).organicAdvisory.cropPracticeGuidance;
  const chilli = buildAdvisory({ ...farmerProfile, crop: "Chilli", stage: "Fruiting" }).organicAdvisory.cropPracticeGuidance;
  assert.match(onion.recommendations[0].action, /125 kg\/ha N-equivalent/);
  assert.match(onion.recommendations[0].action, /three sprays of 3% vermiwash/);
  assert.match(onion.recommendations[0].action, /does not specify.*spray dates/);
  assert.equal(onion.recommendations[0].stageMatch, null);
  assert.equal(chilli.recommendations.length, 2);
  assert.match(chilli.recommendations[0].sourceSection, /Page 110/);
  assert.match(chilli.recommendations[1].sourceSection, /Page 112/);
  assert.match(chilli.recommendations[1].action, /3% vermiwash or Panchagavya/);
  assert.ok(chilli.recommendations.every((practice) => practice.stageMatch === null));
});

test("crop package leads and unsupported crop combinations return no fabricated practice", () => {
  const rice = buildAdvisory({ ...farmerProfile, crop: "Rice" }).organicAdvisory.cropPracticeGuidance;
  const unknown = buildAdvisory({ ...farmerProfile, crop: "Foxtail millet" }).organicAdvisory.cropPracticeGuidance;
  assert.equal(rice.status, "source_lead_only");
  assert.equal(rice.recommendations.length, 0);
  assert.match(rice.message, /does not publish their content/);
  assert.equal(rice.sourceLeads[0].sourceId, "uasb-organic-technologies-2000-2025");
  assert.equal(unknown.status, "unavailable");
  assert.equal(unknown.recommendations.length, 0);
});

test("organic knowledge API returns crop groups, levels, source metadata and exact practice records", async (t) => {
  const api = await startServer(t);
  const [knowledgeResponse, cropResponse] = await Promise.all([
    fetch(`${api}/knowledge/organic`),
    fetch(`${api}/knowledge/crops`),
  ]);
  const knowledge = await knowledgeResponse.json();
  const cropList = await cropResponse.json();
  assert.equal(knowledgeResponse.status, 200);
  assert.equal(cropResponse.status, 200);
  assert.equal(knowledge.coverage.totalCrops, 24);
  assert.equal(knowledge.coverage.levelBRecords, 5);
  assert.equal(knowledge.coverage.cropsAwaitingRecommendations, 19);
  assert.equal(knowledge.records.length, 24);
  assert.equal(cropList.crops.length, 24);
  assert.ok(cropList.crops.some((crop) => crop.name === "Wheat"));
  const niger = knowledge.records.find((record) => record.crop === "Niger");
  assert.equal(niger.evidenceLevel, "B");
  assert.match(niger.practices[0].sourceSection, /Page 16/);
  const collectionSource = knowledge.sources.find((source) => source.id === "icar-cafri-organic-packages-44-crops-58-systems");
  assert.match(collectionSource.scope, /does not identify the 44 crops/);
  assert.ok(knowledge.sources.some((source) => source.id === "icar-organic-package-landmark-summary"));
  assert.equal(knowledge.education[0].evidenceLevel, "C");
  assert.equal(knowledge.education[0].personalized, false);
});
