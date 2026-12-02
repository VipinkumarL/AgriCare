import {
  findApprovedUseIndexMatches,
  getPesticideKnowledgeCoverage,
  isIndianStateOrTerritory,
  pesticideKnowledgeSources,
  verifiedNonChemicalManagement,
} from "../data/pesticideKnowledge.js";

export const pestManagementSources = pesticideKnowledgeSources;

export const verifiedPesticideRecommendations = [];

const requiredRecommendationFields = [
  "crop",
  "target",
  "activeIngredient",
  "formulation",
  "dosage",
  "applicationMethod",
  "waterDilution",
  "preHarvestInterval",
  "reEntryInterval",
  "protectiveEquipment",
  "safetyPrecautions",
  "sourceOrganization",
  "labelTitle",
  "labelYear",
  "labelSection",
  "labelReference",
  "labelUrl",
  "jurisdiction",
  "verifiedAt",
  "registrationCheckedAt",
];

function completeCurrentRecommendation(item, now) {
  if (!item || item.labelVerified !== true || item.registrationCurrent !== true) return false;
  if (requiredRecommendationFields.some((field) => typeof item[field] !== "string" || !item[field].trim())) return false;
  if (!Array.isArray(item.applicableGrowthStages) || item.applicableGrowthStages.length === 0) return false;
  if (!/^https:\/\//i.test(item.labelUrl)) return false;
  const verifiedAt = Date.parse(item.verifiedAt);
  const registrationCheckedAt = Date.parse(item.registrationCheckedAt);
  if (!Number.isFinite(verifiedAt) || verifiedAt > now || now - verifiedAt > 90 * 24 * 60 * 60 * 1000 ||
      !Number.isFinite(registrationCheckedAt) || registrationCheckedAt > now ||
      now - registrationCheckedAt > 30 * 24 * 60 * 60 * 1000) return false;
  return true;
}

function weatherMatchesLocation(weatherContext, input) {
  return weatherContext?.status === "available" &&
    weatherContext.source === "Open-Meteo" &&
    typeof weatherContext.location?.state === "string" &&
    typeof weatherContext.location?.district === "string" &&
    weatherContext.location.state.trim().toLowerCase() === input.state.trim().toLowerCase() &&
    weatherContext.location.district.trim().toLowerCase() === input.district.trim().toLowerCase();
}

function matchesJurisdiction(item, input) {
  const jurisdiction = item.jurisdiction.trim().toLowerCase();
  const state = input.state.trim().toLowerCase();
  const stateMatch = jurisdiction === state || (jurisdiction === "india" && isIndianStateOrTerritory(input.state));
  if (!stateMatch) return false;
  return !Array.isArray(item.districts) ||
    item.districts.length === 0 ||
    (typeof input.district === "string" && item.districts.some((district) =>
      district.trim().toLowerCase() === input.district.trim().toLowerCase()));
}

export function findVerifiedPesticideRecommendations(input, knowledge = verifiedPesticideRecommendations, now = Date.now(), weatherContext = input.weatherContext) {
  const crop = input.crop?.trim().toLowerCase();
  const target = input.identifiedPestDisease?.trim().toLowerCase();
  const state = input.state?.trim().toLowerCase();
  const stage = input.stage?.trim().toLowerCase();
  if (!crop || !target || !state || !stage || input.pestIdentificationStatus !== "farmer_identified" ||
      !weatherMatchesLocation(weatherContext, input)) return [];
  return knowledge.filter((item) =>
    completeCurrentRecommendation(item, now) &&
    item.crop.trim().toLowerCase() === crop &&
    item.target.trim().toLowerCase() === target &&
    item.applicableGrowthStages.some((applicableStage) => applicableStage.trim().toLowerCase() === stage) &&
    state &&
    matchesJurisdiction(item, input));
}

export function buildPestAdvisory(input, { cropImageAvailable = false, weatherContext } = {}) {
  const pestName = input.identifiedPestDisease.trim();
  const identification = input.pestIdentificationStatus;
  const pestStatus = !pestName
    ? "not_identified"
    : identification === "suspected"
      ? "suspected"
      : identification === "farmer_identified"
        ? "farmer_identified_unverified"
        : "farmer_entered_unconfirmed";
  const matchingOptions = findVerifiedPesticideRecommendations(input, verifiedPesticideRecommendations, Date.now(), weatherContext)
    .map((item) => ({
      ...item,
      whyRelevant: `The current registered-label record exactly matches ${input.crop} / ${pestName} and includes the reported ${input.stage} stage and applicable ${input.state} jurisdiction. Weather is available for ${input.district}, ${input.state}; it is context only and does not establish that treatment conditions are suitable.`,
    }));
  const approvedUseMatches = findApprovedUseIndexMatches(input);
  const verifiedIpmMatches = verifiedNonChemicalManagement.filter((record) =>
    record.crop.trim().toLowerCase() === input.crop.trim().toLowerCase() &&
    record.targets.some((target) => target.trim().toLowerCase() === pestName.toLowerCase()) &&
    record.jurisdictions.some((jurisdiction) =>
      jurisdiction.trim().toLowerCase() === input.state.trim().toLowerCase()));

  const nonChemicalActions = [
    {
      title: "Observations to share",
      guidance: "If known, note the affected plant part, when symptoms first appeared, whether they seem to be spreading, and how many plants are affected. Share these observations with a qualified local adviser; this is not a diagnosis or control prescription.",
      category: "information_for_expert",
      sourceIds: [],
    },
    {
      title: "Confirm the cause before control",
      guidance: "A symptom or uploaded photo alone does not confirm a pest or disease. If the cause is uncertain, consult the nearest Krishi Vigyan Kendra, State Agricultural University extension service, or plant-protection officer before taking control action.",
      category: "expert_identification",
      sourceIds: ["ppqs-cibrc"],
    },
  ];

  const identificationMessage = pestStatus === "not_identified"
    ? "No pest or disease has been identified. Record symptoms and consult a local agricultural expert; no diagnosis or treatment is inferred."
    : pestStatus === "suspected"
      ? `“${pestName}” is recorded as suspected, not confirmed. Seek expert identification before selecting a control.`
      : `“${pestName}” was entered by the farmer; AgriCare has not independently confirmed it.`;
  const weatherStatus = weatherContext?.status || "unavailable";
  const personalizationMessage = approvedUseMatches.length
    ? `The crop and farmer-entered target exactly match a current CIB&RC approved-use index row, and ${input.state} is a recognized Indian state. The index is national and does not establish district- or growth-stage-specific suitability. Symptoms, crop stage, and weather are context only; they do not establish a diagnosis or permit a treatment instruction.`
    : `No exact current source-index match is loaded for ${input.crop} / ${pestName || "unidentified pest"} in ${input.state}. Crop stage, symptoms, and ${weatherStatus === "available" ? "available weather" : "unavailable weather"} do not fill that evidence gap or create a pesticide recommendation.`;

  return {
    status: matchingOptions.length ? "verified_options_available" : "no_verified_chemical_option",
    crop: input.crop,
    location: { state: input.state, district: input.district },
    personalization: {
      status: approvedUseMatches.length ? "exact_crop_target_index_match_only" : "unsupported_crop_target",
      context: {
        crop: input.crop,
        cropStage: input.stage || null,
        state: input.state,
        district: input.district,
        farmerEnteredTarget: pestName || null,
        symptoms: input.symptoms.trim() || null,
        weatherStatus,
      },
      explanation: personalizationMessage,
    },
    identification: {
      status: pestStatus,
      confidence: {
        status: pestStatus === "farmer_identified_unverified"
          ? "farmer_report_not_independently_verified"
          : "not_assessed",
        value: null,
        explanation: "AgriCare does not diagnose pests or diseases and has no validated confidence score. Farmer-entered names, symptoms, and photos are not independent confirmation.",
      },
      farmerEntry: pestName || null,
      symptoms: input.symptoms.trim() || null,
      severity: input.symptomSeverity,
      duration: input.symptomDuration.trim() || null,
      photo: cropImageAvailable
        ? "Uploaded and retained for review; not analyzed or used for diagnosis."
        : "No crop image uploaded.",
      message: identificationMessage,
    },
    nonChemicalActions: [
      ...nonChemicalActions,
      ...verifiedIpmMatches.map((record) => ({
        title: record.title,
        guidance: record.guidance,
        category: record.category,
        whyRelevant: record.whyRelevant,
        sourceIds: record.sourceIds,
      })),
    ],
    cropPestEvidence: {
      status: approvedUseMatches.length || verifiedIpmMatches.length ? "source_index_match" : "no_exact_verified_match",
      approvedUseIndexMatches: approvedUseMatches,
      verifiedNonChemicalManagement: verifiedIpmMatches,
      message: approvedUseMatches.length
        ? "A CIB&RC approved-use table entry exactly matches the farmer-reported crop and target. The table is not a full product label; no chemical instructions are shown until all product-specific safety details are verified."
        : "No exact source-verified crop and target match is loaded. Similar pest names are not treated as a match.",
    },
    nonChemicalCoverage: {
      status: verifiedIpmMatches.length ? "verified_records_available" : "no_verified_crop_target_records",
      culturalPractices: verifiedIpmMatches.filter((record) => record.category === "cultural"),
      mechanicalControl: verifiedIpmMatches.filter((record) => record.category === "mechanical"),
      biologicalControl: verifiedIpmMatches.filter((record) => record.category === "biological"),
      preventiveManagement: verifiedIpmMatches.filter((record) => record.category === "preventive"),
      monitoringMethods: verifiedIpmMatches.filter((record) => record.category === "monitoring"),
      economicThresholds: verifiedIpmMatches.filter((record) => record.category === "economic_threshold"),
      message: verifiedIpmMatches.length
        ? "Only source-verified records for this exact crop, target, and state are included."
        : `No verified cultural, mechanical, biological, preventive, monitoring, or economic-threshold records are loaded for ${input.crop} / ${pestName || "unidentified pest"} in ${input.state}.`,
    },
    economicThreshold: {
      status: "unavailable",
      message: `No verified economic-threshold source for ${input.crop} / ${pestName || "unidentified pest"} in ${input.state} is loaded.`,
      sourceIds: [],
    },
    chemicalOptions: matchingOptions,
    chemicalMessage: matchingOptions.length
      ? "A current, label-verified match is available. Read the complete product label and confirm the registered product and local directions before use."
      : approvedUseMatches.length
        ? `A CIB&RC Major Uses table entry is indexed for ${input.crop} / ${pestName}, but the full registered product label, registration details, re-entry interval, PPE and complete safety directions are not verified. This is not a pesticide recommendation; AgriCare will not provide application instructions.`
        : `No exact current, label-verified pesticide recommendation is loaded for ${input.crop} / ${pestName || "unidentified pest"} in ${input.state}. AgriCare will not suggest an active ingredient, product, dosage, dilution, waiting period, or application method.`,
    knowledgeCoverage: getPesticideKnowledgeCoverage(),
    weatherContext: weatherContext || {
      status: "unavailable",
      message: "Weather is unavailable for this report. No weather-based treatment inference was made.",
    },
    sources: pestManagementSources,
    limitations: [
      "No pest or disease is diagnosed by this system; the farmer-entered name, symptoms and photo are observations only.",
      "Chemical recommendations require a current Indian registration and an exact crop–target match on the approved label, including all specified use and safety details. No such entries are currently loaded.",
      "Weather is informational only. No pesticide spray threshold or weather-based application direction is inferred.",
      "The available CIB&RC national use table does not provide growth-stage, district-specific, symptom-severity or weather-linked guidance; those inputs do not alter the source-index match.",
      "Soil pH and NPK values are not used to identify pests or select pesticides.",
      "No crop–pest-specific cultural, mechanical, biological-control or economic-threshold records are currently source-verified and loaded. The farmer is directed to qualified local extension staff rather than receiving generic controls.",
      "Organic or biological products are not assumed to be harmless; follow verified product labels and qualified local guidance.",
    ],
    warning: "Do not apply a pesticide based only on this report, a symptom description, soil values, weather, or an uploaded photo. Follow current registered label directions and obtain local expert advice.",
  };
}
