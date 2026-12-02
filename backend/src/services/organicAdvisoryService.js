import { getOrganicCropGuidance, organicCropKnowledgeSources } from "../data/organicCropKnowledge.js";

const organicSources = [
  {
    id: "icar-iiss-organic-management",
    organization: "ICAR-Indian Institute of Soil Science, Bhopal",
    title: "About Us",
    year: "Not stated (accessed 2026)",
    section: "Research areas: organic farming practices, enriched compost preparation, soil-test-based nutrient prescriptions and biofertilizers",
    url: "https://iiss.res.in/about.php",
    scope: "Institutional research scope; not a crop-specific prescription.",
    recommendationSupported: "Supports routing nutrient decisions through soil-test-based interpretation and treating compost/biofertilizer options as subjects for qualified, locally informed planning; it does not support a rate or a recommendation for this crop-region combination.",
  },
  {
    id: "fao-integrated-nutrient-management",
    organization: "Food and Agriculture Organization of the United Nations",
    title: "Plant Nutrition for Food Security: A Guide for Integrated Nutrient Management",
    year: "2006",
    section: "Part IV, Chapters 5–7: sources of plant nutrients and soil amendments; optimizing plant nutrition; management of plant nutrients and their sources",
    url: "https://www.fao.org/4/a0443e/a0443e00.htm",
    scope: "General nutrient-management reference; not locally calibrated to the submitted crop, soil and region.",
    recommendationSupported: "Supports considering nutrient sources and soil amendments within integrated nutrient management; it does not supply the personalized crop-region schedule or amount used here.",
  },
  ...organicCropKnowledgeSources,
  {
    id: "nconf-organic-farming-mandate",
    organization: "National Centre for Organic and Natural Farming, Government of India",
    title: "National Centre for Organic and Natural Farming",
    year: "Not stated (accessed 2026)",
    section: "Mandate: national knowledge repository for organic/natural farming; coordination with ICAR and State Agricultural Universities",
    url: "https://nconf.dac.gov.in/centre",
    scope: "Institutional mandate and referral context; not crop-specific pest-management advice.",
    recommendationSupported: "Supports consulting agricultural extension and validated local knowledge when AgriCare lacks crop-region guidance.",
  },
  {
    id: "pgs-india",
    organization: "National Centre for Organic and Natural Farming, Government of India",
    title: "PGS-India",
    year: "Not stated (accessed 2026)",
    section: "About PGS-India and its participatory quality-assurance system",
    url: "https://pgsindia-ncof.gov.in/",
    scope: "Official PGS-India program description; not agronomic crop advice.",
    recommendationSupported: "Supports directing certification questions to the relevant organic assurance program; this advisory does not confer PGS-India status.",
  },
  {
    id: "apeda-npop",
    organization: "Agricultural and Processed Food Products Export Development Authority, Government of India",
    title: "National Programme for Organic Production (NPOP)",
    year: "Not stated (accessed 2026)",
    section: "NPOP overview: production standards and accreditation framework",
    url: "https://organic.apeda.gov.in/npop",
    scope: "Certification and production-standard framework; not agronomic crop advice.",
    recommendationSupported: "Supports explaining that NPOP is a production-standards and accreditation framework, not certification conferred by this advisory.",
  },
];

const knownSoils = new Set([
  "red soil", "black soil", "alluvial soil", "laterite soil", "sandy soil", "clay soil", "loamy soil", "other / unknown",
]);

function measuredLabel(value, unit, form, method) {
  if (value === null || value === undefined || value === "") return "not provided";
  return `${value}${unit && unit !== "unknown" ? ` ${unit}` : ""}${form && form !== "unknown" ? ` (${form})` : ""}${method ? `; method: ${method}` : ""}`;
}

function getNutrientData(input, nutrient) {
  const field = nutrient.toLowerCase();
  return {
    value: input[field] ?? null,
    unit: input.measurementUnits?.[field] || input.nutrientUnit || "unknown",
    form: input[`${field}Form`] || "unknown",
    method: input[`${field}TestMethod`] || "",
  };
}

function isInterpretableBasis(nutrient) {
  return nutrient.value !== null && nutrient.unit !== "unknown" &&
    nutrient.form !== "unknown" && Boolean(nutrient.method.trim());
}

function addEvidence(sourceIds) {
  return sourceIds.map((id) => {
    const source = organicSources.find((item) => item.id === id);
    return {
      sourceId: id,
      recommendationSupported: source.recommendationSupported,
    };
  });
}

function buildPersonalizedSoilStep(input, nutrientData, soilAssessment) {
  const incomplete = Object.entries(nutrientData)
    .filter(([, nutrient]) => !isInterpretableBasis(nutrient))
    .map(([name]) => name);
  const missing = Object.entries(nutrientData)
    .filter(([, nutrient]) => nutrient.value === null)
    .map(([name]) => name);
  const measured = Object.entries(nutrientData)
    .map(([name, nutrient]) => `${name}: ${measuredLabel(nutrient.value, nutrient.unit, nutrient.form, nutrient.method)}`);

  const reasonDetails = [
    `Your ${input.crop} crop is at ${input.stage} stage in ${input.village ? `${input.village}, ` : ""}${input.district}, ${input.state}, and the reported soil is ${input.soilType}.`,
    `Reported pH: ${soilAssessment.phStatus === "Not provided" ? "not provided" : `${input.ph} (${soilAssessment.phStatus.toLowerCase()})`}.`,
    `Soil-test record: ${measured.join("; ")}.`,
  ].join(" ");

  if (missing.length || incomplete.length) {
    const dataGap = missing.length
      ? `Nutrient values are missing for ${missing.join(", ")}${incomplete.some((name) => !missing.includes(name)) ? `; unit, form or test method is also incomplete for ${incomplete.filter((name) => !missing.includes(name)).join(", ")}` : ""}.`
      : `The measurement unit, nutrient form or soil-test method is incomplete for ${incomplete.join(", ")}.`;
    return {
      id: "soil-test-interpretation",
      category: "soil_nutrient_planning",
      title: "Get the soil report interpreted before choosing organic inputs",
      action: `Ask a soil-testing laboratory or agricultural extension adviser to interpret the N, P and K results for ${input.crop}, ${input.soilType}, and ${input.district}, ${input.state}. Include the printed unit, nutrient form and test method for each result. Do not select or dose FYM, compost, vermicompost, green manure or a biofertilizer from this report alone.`,
      why: `${reasonDetails} ${dataGap} Therefore this report cannot determine an organic nutrient input or amount.`,
      evidenceType: "General soil-test-based planning, not crop- or region-specific input advice",
      verifiedForCropRegionStage: false,
      sourceIds: ["icar-iiss-organic-management", "fao-integrated-nutrient-management"],
      evidence: addEvidence(["icar-iiss-organic-management", "fao-integrated-nutrient-management"]),
    };
  }

  return {
    id: "soil-test-interpretation",
    category: "soil_nutrient_planning",
    title: "Request local calibration before planning an organic nutrient input",
    action: `Have the recorded soil test interpreted using locally calibrated references for ${input.crop}, ${input.soilType}, and ${input.district}, ${input.state} before selecting or dosing any organic nutrient input.`,
    why: `${reasonDetails} Although all three nutrients have a unit, form and method recorded, AgriCare has no verified crop-, soil- and region-calibrated organic nutrient schedule for this profile.`,
    evidenceType: "General soil-test-based planning, not crop- or region-specific input advice",
    verifiedForCropRegionStage: false,
    sourceIds: ["icar-iiss-organic-management", "fao-integrated-nutrient-management"],
    evidence: addEvidence(["icar-iiss-organic-management", "fao-integrated-nutrient-management"]),
  };
}

function buildPestStatus(input) {
  const hasObservations = Boolean(input.symptoms?.trim() || input.identifiedPestDisease?.trim());
  if (!hasObservations) {
    return {
      status: "not_requested",
      message: "No pest or disease observations were supplied. No organic pest treatment is suggested.",
      sourceIds: [],
    };
  }
  const identity = input.identifiedPestDisease?.trim();
  return {
    status: "localized_guidance_unavailable",
    message: `${identity ? `Farmer-entered identification: “${identity}” (not independently confirmed). ` : ""}${input.symptoms?.trim() ? "Reported symptoms are observations, not a diagnosis. " : ""}No verified ${input.crop}–pest–${input.state} biological, botanical, trap or other organic control guidance is loaded. Ask a KVK, State Agricultural University or qualified plant-health adviser to confirm the cause and locally suitable options before acting.${input.cropImageAvailable ? " The uploaded photo is retained but not analyzed." : ""}`,
    sourceIds: ["nconf-organic-farming-mandate"],
    evidence: addEvidence(["nconf-organic-farming-mandate"]),
  };
}

export function buildOrganicAdvisory(input, soilAssessment, weatherContext) {
  const nutrientData = {
    nitrogen: getNutrientData(input, "nitrogen"),
    phosphorus: getNutrientData(input, "phosphorus"),
    potassium: getNutrientData(input, "potassium"),
  };
  const soilStep = buildPersonalizedSoilStep(input, nutrientData, soilAssessment);
  const cropPracticeGuidance = getOrganicCropGuidance(input.crop, input.stage);
  const supportedSoil = knownSoils.has(input.soilType.trim().toLowerCase());
  const profile = {
    crop: input.crop,
    stage: input.stage,
    location: { village: input.village || null, district: input.district, state: input.state },
    soilType: input.soilType,
    ph: input.ph ?? null,
    phStatus: soilAssessment.phStatus,
    nutrients: Object.fromEntries(Object.entries(nutrientData).map(([name, nutrient]) => [
      name,
      { value: nutrient.value, unit: nutrient.unit, form: nutrient.form, testMethod: nutrient.method || null },
    ])),
    organicCarbon: input.organicCarbon ?? null,
  };
  const localizedMessage = cropPracticeGuidance.status === "crop_specific_practices_available"
    ? `${cropPracticeGuidance.message} No verified combination-specific schedule is loaded for ${input.soilType}, ${input.district}, ${input.state} at ${input.stage}; the separate source-backed practice below is not localized to this profile.`
    : cropPracticeGuidance.status === "unavailable"
      ? `The submitted crop (“${input.crop}”) is not covered by the structured organic practice rules. No crop-, soil-, region- or growth-stage-specific practice is recommended.`
      : cropPracticeGuidance.status === "source_lead_only"
        ? cropPracticeGuidance.message
        : supportedSoil
          ? `No verified crop-, soil-, region- and growth-stage-specific organic practice schedule is loaded for ${input.crop} in ${input.soilType}, ${input.district}, ${input.state} at ${input.stage} stage. The input-based next step below is a soil-test planning action, not a crop-specific practice prescription.`
          : `The submitted soil type (“${input.soilType}”) is not covered by the structured soil rules. No soil-specific organic practice is recommended.`;
  const practiceOptionsNotSelected = [
    {
      name: "Farmyard manure, compost and vermicompost",
      reason: cropPracticeGuidance.recommendations.length
        ? "A source-reported crop-only practice is shown separately. No local nutrient interpretation establishes whether it suits this report or whether another manure/compost practice is appropriate."
        : "No nutrient analysis, local soil-test calibration or crop-region rate is available to determine whether or how these inputs fit this report.",
    },
    { name: "Green manure, cover crops and crop rotation", reason: "No verified crop sequence, planting window or crop-region-stage guidance is loaded for this farm." },
    { name: "Crop residue management", reason: "Residue availability, prior crop, disease constraints and local practice guidance were not supplied or verified." },
    { name: "Biofertilizers", reason: "No crop-, soil- and region-matched inoculant recommendation or product-quality evidence is loaded." },
  ];

  return {
    status: "personalized_screening",
    profile,
    soilCondition: {
      summary: `${input.crop} · ${input.stage} · ${input.soilType} · ${input.district}, ${input.state}. Soil reaction: ${soilAssessment.phStatus}${input.ph === null || input.ph === undefined ? "" : ` (pH ${input.ph})`}.`,
      interpretation: input.ph === null || input.ph === undefined
        ? "pH was not supplied; no pH-based organic amendment guidance is generated."
        : `The measured pH is ${input.ph} (${soilAssessment.phStatus.toLowerCase()}). No crop-specific pH target or amendment response is configured, so pH is not used to select an input.`,
      nutrientSummary: Object.entries(nutrientData).map(([name, nutrient]) =>
        `${name.toUpperCase()}: ${measuredLabel(nutrient.value, nutrient.unit, nutrient.form, nutrient.method)}`),
      organicCarbonSummary: input.organicCarbon === null || input.organicCarbon === undefined
        ? "Organic carbon: not provided."
        : `Organic carbon: ${input.organicCarbon}${input.measurementUnits?.organicCarbon ? ` ${input.measurementUnits.organicCarbon}` : ""}; no locally calibrated interpretation is available.`,
    },
    recommendations: [soilStep],
    cropPracticeGuidance,
    organicSoilManagement: {
      status: cropPracticeGuidance.recommendations.length
        ? "crop_specific_guidance_with_limits"
        : "localized_guidance_unavailable",
      message: localizedMessage,
      practiceOptionsNotSelected,
      sourceIds: ["icar-iiss-organic-management", "fao-integrated-nutrient-management"],
      evidence: addEvidence(["icar-iiss-organic-management", "fao-integrated-nutrient-management"]),
    },
    cropStageGuidance: cropPracticeGuidance.recommendations.some((practice) => practice.stageMatch === true)
      ? {
          status: "source_timing_available",
          message: `The cited crop-specific record names ${input.stage} for the Panchagavya spray. Other source timing details are not adapted to this report; confirm local suitability before use.`,
          sourceIds: ["uasb-organic-technologies-2000-2025"],
        }
      : {
          status: "unavailable",
          message: `No verified organic practice timing for ${input.crop} at ${input.stage} stage in ${input.district}, ${input.state} is loaded. No timing or quantity is inferred beyond the source text displayed under crop-specific practices.`,
          sourceIds: cropPracticeGuidance.recommendations.length ? ["uasb-organic-technologies-2000-2025"] : [],
        },
    pestManagement: buildPestStatus(input),
    weatherContext: weatherContext.status === "available"
      ? {
          status: "context_only",
          source: weatherContext.source,
          sourceUrl: weatherContext.sourceUrl,
          attribution: weatherContext.attribution,
          location: weatherContext.location,
          timezone: weatherContext.timezone,
          retrievedAt: weatherContext.retrievedAt,
          current: weatherContext.current,
          next24Hours: weatherContext.hourly.slice(0, 24),
          hourly: weatherContext.hourly,
          daily: weatherContext.daily,
          message: "Weather is shown for context. No organic treatment, application threshold or pest inference is generated from this forecast.",
        }
      : {
          status: "unavailable",
          message: "Weather is unavailable for this report. No weather-based organic practice or treatment inference is generated.",
        },
    certification: {
      status: "not_assessed",
      message: "This advisory does not assess or certify organic status. NPOP and PGS-India are separate organic assurance programs; consult the applicable current program requirements before marketing produce as certified organic.",
      sourceIds: ["apeda-npop", "pgs-india"],
      evidence: addEvidence(["apeda-npop", "pgs-india"]),
    },
    sources: organicSources,
    limitations: [
      "The recommendation is personalized to the submitted profile as a soil-test interpretation step; it is not a verified crop- or region-specific organic production plan.",
      "NPK sufficiency is not inferred. Soil pH and soil type alone do not establish nutrient deficiencies or justify an amendment.",
      "No fertilizer, manure, compost, vermicompost, green-manure or biofertilizer quantities are supplied.",
      "Natural farming examples are not treated as equivalent to organic certification requirements or as automatically permitted inputs.",
      "No biological, botanical, trap-based or other organic pest control is recommended without verified crop–pest–region evidence. Images are not analyzed.",
      weatherContext.status === "available"
        ? "Weather is contextual only; no treatment timing or weather threshold is inferred."
        : "Weather is unavailable; no weather-related recommendation was generated.",
    ],
  };
}
