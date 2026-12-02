import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPestAdvisory,
  findVerifiedPesticideRecommendations,
  verifiedPesticideRecommendations,
} from "../src/services/pestAdvisoryService.js";
import {
  approvedUseIndex,
  findApprovedUseIndexMatches,
  pesticideKnowledgeCoverage,
  verifiedNonChemicalManagement,
} from "../src/data/pesticideKnowledge.js";

const report = {
  crop: "Tomato",
  stage: "Vegetative",
  state: "Karnataka",
  district: "Mysuru",
  symptoms: "Spots on leaves",
  identifiedPestDisease: "Example pest",
  pestIdentificationStatus: "farmer_identified",
  symptomSeverity: "moderate",
  symptomDuration: "4 days",
};

const weatherContext = {
  status: "available",
  source: "Open-Meteo",
  location: { state: "Karnataka", district: "Mysuru" },
};

function matchRecommendations(input, entries = [labelEntry()]) {
  return findVerifiedPesticideRecommendations(input, entries, Date.now(), weatherContext);
}

function labelEntry(overrides = {}) {
  return {
    crop: "Tomato",
    applicableGrowthStages: ["Vegetative"],
    target: "Example pest",
    activeIngredient: "Verified-example only",
    formulation: "Verified-example only",
    dosage: "Verified-example only",
    applicationMethod: "Verified-example only",
    waterDilution: "Verified-example only",
    preHarvestInterval: "Verified-example only",
    reEntryInterval: "Verified-example only",
    protectiveEquipment: "Verified-example only",
    safetyPrecautions: "Verified-example only",
    sourceOrganization: "Test fixture, not an agricultural source",
    labelTitle: "Test fixture, not an approved label",
    labelYear: "Test-only",
    labelSection: "Test fixture",
    labelReference: "Test-only reference",
    labelUrl: "https://example.invalid/test-only",
    jurisdiction: "Karnataka",
    verifiedAt: new Date().toISOString(),
    registrationCheckedAt: new Date().toISOString(),
    labelVerified: true,
    registrationCurrent: true,
    ...overrides,
  };
}

test("unsupported crop-pest combinations return no fabricated pesticide advice", () => {
  assert.equal(verifiedPesticideRecommendations.length, 0);
  assert.equal(verifiedNonChemicalManagement.length, 0);
  const result = buildPestAdvisory(report);
  assert.equal(result.chemicalOptions.length, 0);
  assert.equal(result.status, "no_verified_chemical_option");
  assert.match(result.chemicalMessage, /will not suggest an active ingredient/);
  assert.equal(result.economicThreshold.status, "unavailable");
  assert.equal(result.identification.confidence.value, null);
  assert.match(result.identification.confidence.explanation, /does not diagnose/);
  assert.equal(result.personalization.status, "unsupported_crop_target");
  assert.equal(result.nonChemicalCoverage.status, "no_verified_crop_target_records");
});

test("PPQS approved-use index records stay distinct from complete product-label recommendations", () => {
  assert.equal(pesticideKnowledgeCoverage.supportedCropCount, 24);
  assert.equal(approvedUseIndex.length, 48);
  assert.equal(pesticideKnowledgeCoverage.approvedUseIndexCombinationCount, 48);
  assert.equal(pesticideKnowledgeCoverage.verifiedRecommendationCombinationCount, 0);
  assert.equal(pesticideKnowledgeCoverage.verifiedProductCount, 0);
  assert.deepEqual(pesticideKnowledgeCoverage.cropsWithApprovedUseIndex, [
    "Rice", "Tomato", "Maize", "Groundnut", "Cotton", "Chilli", "Brinjal", "Sugarcane", "Potato", "Onion",
  ]);
  assert.equal(pesticideKnowledgeCoverage.supportedCropCoverage.length, 24);
  assert.ok(pesticideKnowledgeCoverage.supportedCropCoverage.every((entry) =>
    entry.verifiedChemicalCombinationCount === 0 &&
    entry.verifiedNonChemicalCombinationCount === 0 &&
    ["approved_use_index_only", "no_verified_crop_pest_evidence"].includes(entry.status)));
  assert.deepEqual(pesticideKnowledgeCoverage.supportedCropCoverage
    .filter((entry) => entry.status === "no_verified_crop_pest_evidence")
    .map((entry) => entry.crop), pesticideKnowledgeCoverage.cropsAwaitingApprovedUseEvidence);
  assert.ok(approvedUseIndex.every((entry) =>
    entry.labelVerificationStatus === "approved-use-list-only" &&
    entry.labelVerified === false &&
    entry.productRegistration === null &&
    entry.registrationCheckedAt === null &&
    entry.reEntryInterval === null &&
    entry.protectiveEquipment === null &&
    entry.safetyWarnings === null &&
    entry.sourceDate === "2026-09-30" &&
    entry.sourceVerifiedAt === "2026-11-10"));
  const potatoLateBlight = approvedUseIndex.find((entry) => entry.id === "ppqs-2026-amisulbrom-potato-late-blight");
  assert.equal(potatoLateBlight.approvedUseTableEntry.waitingPeriod, "19 days");
  assert.equal(potatoLateBlight.sourcePage, "Printed page 2");
  assert.equal(potatoLateBlight.sourceId, "ppqs-mup-fungicides-2026-09-30");
});

test("approved-use index matching is exact, farmer-identified and restricted to Indian states", () => {
  const matches = findApprovedUseIndexMatches({
    ...report,
    crop: "Rice",
    identifiedPestDisease: "Stem borer",
  }, Date.parse("2026-11-10T00:00:00.000Z"));
  assert.equal(matches.length, 1);
  assert.equal(matches[0].status, "approved_use_list_entry_label_incomplete");
  assert.equal(matches[0].sourceVerifiedAt, "2026-11-10");
  assert.match(matches[0].sourceTitle, /Major Uses of Pesticides/);
  assert.match(matches[0].whyRelevant, /exactly match/);
  assert.deepEqual(findApprovedUseIndexMatches({
    ...report,
    crop: "Rice",
    identifiedPestDisease: "Yellow stem borer",
  }, Date.parse("2026-11-10T00:00:00.000Z")), []);
  assert.deepEqual(findApprovedUseIndexMatches({
    ...report,
    pestIdentificationStatus: "suspected",
  }, Date.parse("2026-11-10T00:00:00.000Z")), []);
  assert.deepEqual(findApprovedUseIndexMatches({
    ...report,
    state: "Unknown region",
  }, Date.parse("2026-11-10T00:00:00.000Z")), []);
});

test("expired PPQS source-index records cannot be presented as current evidence", () => {
  const result = findApprovedUseIndexMatches({
    ...report,
    crop: "Rice",
    identifiedPestDisease: "Stem borer",
  }, Date.parse("2027-01-15T00:00:00.000Z"));
  assert.deepEqual(result, []);
});

test("a PPQS index match never becomes a chemical recommendation without full label and safety evidence", () => {
  const result = buildPestAdvisory({
    ...report,
    crop: "Tomato",
    identifiedPestDisease: "Fruit borer",
  });
  assert.equal(result.cropPestEvidence.approvedUseIndexMatches.length, 1);
  assert.equal(result.chemicalOptions.length, 0);
  assert.equal(result.personalization.status, "exact_crop_target_index_match_only");
  assert.equal(result.identification.confidence.value, null);
  assert.match(result.chemicalMessage, /not a pesticide recommendation/i);
  assert.match(result.chemicalMessage, /full registered product label/i);
  assert.match(result.personalization.explanation, /weather are context only/);
});

test("unknown and suspected pests never match a chemical recommendation", () => {
  for (const pestIdentificationStatus of ["unknown", "suspected"]) {
    assert.deepEqual(matchRecommendations({ ...report, pestIdentificationStatus }), []);
  }
  const unknown = buildPestAdvisory({ ...report, identifiedPestDisease: "", pestIdentificationStatus: "unknown" });
  assert.equal(unknown.identification.status, "not_identified");
  assert.match(unknown.identification.message, /no diagnosis or treatment is inferred/i);
});

test("verified label matching requires exact crop, target, jurisdiction and a current complete entry", () => {
  const entry = labelEntry();
  assert.deepEqual(matchRecommendations(report, [entry]), [entry]);
  assert.deepEqual(matchRecommendations({ ...report, crop: "Rice" }, [entry]), []);
  assert.deepEqual(matchRecommendations({ ...report, identifiedPestDisease: "Other pest" }, [entry]), []);
  assert.deepEqual(matchRecommendations({ ...report, state: "Kerala" }, [entry]), []);
  assert.deepEqual(matchRecommendations({ ...report, stage: "Flowering" }, [entry]), []);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ verifiedAt: "2000-01-01T00:00:00.000Z" })]), []);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ registrationCheckedAt: "2000-01-01T00:00:00.000Z" })]), []);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ registrationCurrent: false })]), []);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ jurisdiction: "India" })]).length, 1);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ districts: ["Mysuru"] })]).length, 1);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ districts: ["Bengaluru"] })]), []);
  assert.deepEqual(matchRecommendations({ ...report, state: "Unknown region" }, [labelEntry({ jurisdiction: "India" })]), []);
});

test("missing dosage, waiting period, stage, safety, label or source details fail closed", () => {
  for (const field of ["activeIngredient", "formulation", "dosage", "applicationMethod", "waterDilution", "protectiveEquipment", "safetyPrecautions", "preHarvestInterval", "reEntryInterval", "labelYear", "labelSection", "labelUrl", "sourceOrganization"]) {
    assert.deepEqual(matchRecommendations(report, [labelEntry({ [field]: "" })]), [], `must reject missing ${field}`);
  }
  assert.deepEqual(matchRecommendations(report, [labelEntry({ labelUrl: "http://example.invalid/label" })]), []);
  assert.deepEqual(matchRecommendations(report, [labelEntry({ applicableGrowthStages: [] })]), []);
});

test("chemical matching fails closed when weather is unavailable or for a different location", () => {
  const entry = labelEntry();
  assert.deepEqual(findVerifiedPesticideRecommendations(report, [entry], Date.now()), []);
  assert.deepEqual(findVerifiedPesticideRecommendations(report, [entry], Date.now(), {
    ...weatherContext,
    location: { state: "Karnataka", district: "Bengaluru" },
  }), []);
});

test("photo and weather are context only and missing weather has no treatment implication", () => {
  const result = buildPestAdvisory(report, { cropImageAvailable: true });
  assert.match(result.identification.photo, /not analyzed or used for diagnosis/);
  assert.equal(result.weatherContext.status, "unavailable");
  assert.match(result.limitations.join(" "), /No pesticide spray threshold/);
  assert.match(result.warning, /Do not apply a pesticide based only on this report/);
});
