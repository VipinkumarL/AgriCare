export const organicCropGroups = [
  { category: "Cereals and millets", crops: ["Rice", "Wheat", "Maize", "Ragi"] },
  { category: "Pulses", crops: ["Red gram", "Green gram", "Black gram", "Cowpea", "Horse gram"] },
  { category: "Oilseeds", crops: ["Groundnut", "Sunflower", "Niger"] },
  { category: "Vegetables", crops: ["Tomato", "Potato", "Brinjal", "Chilli", "Beans", "Onion"] },
  { category: "Commercial crops", crops: ["Cotton", "Sugarcane"] },
  { category: "Fruits", crops: ["Banana", "Mango", "Coconut", "Arecanut"] },
];

export const organicCropKnowledgeSources = [
  {
    id: "nconf-natural-farming-concept",
    organization: "National Centre for Organic and Natural Farming, Government of India",
    title: "Concept of Natural Farming",
    year: "Not stated (accessed 2026)",
    section: "Features of Natural Farming: soil cover, farm-made bio-cultures and multiple cropping",
    url: "https://nconf.dac.gov.in/ConceptNaturalFarming",
    scope: "General natural-farming education; distinct from organic certification and not crop-specific advice.",
    recommendationSupported: "Supports only the general educational description. Its practices are not applied as personalized organic recommendations.",
  },
  {
    id: "uasb-organic-technologies-2000-2025",
    organization: "University of Agricultural Sciences, Bangalore",
    title: "UASB Technologies 2000-2025",
    year: "Not stated (the document covers technologies developed from 2000 to 2025)",
    section: "Agro-Technologies Developed by UASB, pages 16, 52, 110 and 112",
    url: "https://www.uasbangalore.edu.in/wp-content/uploads/2026/05/UASB-Technologies-developed-2000-2025.pdf",
    landingPageUrl: "https://www.uasbangalore.edu.in/en/uasb-technologies-2000-2025/",
    scope: "Contains specific organic-condition practices for the crops and pages cited on each record. The cited practices do not establish applicability to the farmer's district, soil, pH, nutrient test or weather.",
    recommendationSupported: "Supports only the practice text, quantities, preparation/application timing and reported research outcomes quoted in the corresponding crop record. It does not establish local suitability or certification approval.",
  },
  {
    id: "icar-cafri-organic-packages-44-crops-58-systems",
    organization: "ICAR-Central Agroforestry Research Institute",
    title: "Significant Achievements during 2014-23",
    year: "2023",
    section: "Organic farming package achievement summary: packages for 58 cropping systems involving 44 crops",
    url: "https://cafri.res.in/wp-content/publications/Significant%20Achievements%20During%202014-23%20English%2017%20July%2023.pdf",
    scope: "Collection-level coverage statement. The summary does not identify the 44 crops or provide the practice text; it is not evidence for a recommendation to any individual crop.",
    recommendationSupported: "Supports the reported size of the ICAR organic-practice package collection only. Crop mappings and recommendations require the underlying crop/system package documents.",
  },
  {
    id: "icar-organic-package-landmark-summary",
    organization: "Indian Council of Agricultural Research",
    title: "Landmark Technologies",
    year: "Not stated (accessed 2026)",
    section: "Natural Resource Management achievements: organic farming packages for 51 crops/cropping systems",
    url: "https://icar.org.in/en/landmark-technologies-1",
    scope: "Institutional collection-level summary. It does not list the 51 crop/system names or provide individual practice text.",
    recommendationSupported: "Supports only the existence of a broader ICAR organic package collection; it is not evidence for a crop-specific practice.",
  },
];

const uasbSourceId = "uasb-organic-technologies-2000-2025";
const uasbPackageLead = {
  sourceId: uasbSourceId,
  section: "Page 52, 2017: lists organic management practices as developed for finger millet, paddy, maize, red gram and groundnut",
  note: "This page confirms that crop-specific material was developed but does not state its practices. It is a source lead only and is not used to recommend a practice.",
};

const cropPractices = {
  niger: {
    evidenceLevel: "B",
    practices: [
      {
        id: "niger-organic-manures",
        title: "UAS Bangalore organic-condition nutrient-management options",
        sourceSection: "Page 16, section 2.4, “Application of organic manures in niger”",
        action: "The document reports two options: (1) basal application of 2 tonnes compost/FYM plus compost/FYM supplying an N-equivalent of 8 kg, and 500 litres of Jeevamrutha before intercultivation; or (2) the same basal compost/FYM and N-equivalent, plus 72 kg cakes and 250 litres of Jeevamrutha before intercultivation. Both options include 3% Panchagavya during flowering (the document gives 6 litres Panchagavya in 200 litres water).",
        reportedOutcome: "The document reports yields of 6.6–6.7 q/ha for option 1 and 6.4–6.5 q/ha for option 2; these are source-reported trial outcomes, not a forecast.",
        stage: "Flowering",
      },
    ],
  },
  groundnut: {
    evidenceLevel: "B",
    practices: [
      {
        id: "groundnut-organic-manures",
        title: "UAS Bangalore organic-condition nutrient-management options",
        sourceSection: "Page 16, section 2.4, “Application of organic manures in groundnut”",
        action: "The document reports two options: (1) basal application of 3 tonnes compost/FYM plus compost/FYM supplying an N-equivalent of 10 kg, and 625 litres of Jeevamrutha before intercultivation; or (2) the same basal compost/FYM and N-equivalent, plus 90 kg cakes and 313 litres of Jeevamrutha before intercultivation. Both options include 3% Panchagavya during flowering (the document gives 6 litres Panchagavya in 200 litres water).",
        reportedOutcome: "The document reports 23 q/ha for option 1 and 22 q/ha for option 2; these are source-reported trial outcomes, not a forecast.",
        stage: "Flowering",
      },
    ],
  },
  sunflower: {
    evidenceLevel: "B",
    practices: [
      {
        id: "sunflower-organic-manures",
        title: "UAS Bangalore organic-condition nutrient-management options",
        sourceSection: "Page 16, section 2.4, “Application of organic manures in sunflower”",
        action: "The document reports two options: (1) basal application of 3 tonnes compost/FYM plus compost/FYM supplying an N-equivalent of 15 kg, and 938 litres of Jeevamrutha before intercultivation; or (2) the same basal compost/FYM and N-equivalent, plus 134 kg cake and 469 litres of Jeevamrutha before intercultivation. Both options include 3% Panchagavya during flowering (the document gives 6 litres Panchagavya in 200 litres water).",
        reportedOutcome: "The document reports 21 q/ha for option 1 and 20 q/ha for option 2; these are source-reported trial outcomes, not a forecast.",
        stage: "Flowering",
      },
    ],
  },
  onion: {
    evidenceLevel: "B",
    practices: [
      {
        id: "onion-organic-nutrient-management",
        title: "Nutrient management for organic production of onion",
        sourceSection: "Page 110, 2017, “Nutrient management practices for organic production of onion”",
        technologyYear: "2017",
        action: "The document reports biodigested liquid manure or enriched biodigested liquid manure at 125 kg/ha N-equivalent, plus three sprays of 3% vermiwash, as a way to supplement nutrient demand under organic production. The source does not specify the liquid manure's N analysis or the spray dates; do not convert the N-equivalent to a manure volume or infer spray timing.",
        reportedOutcome: null,
        stage: null,
      },
    ],
  },
  chilli: {
    evidenceLevel: "B",
    practices: [
      {
        id: "hybrid-chilli-organic-nutrient-management",
        title: "Nutrient management for organic production of hybrid chilli",
        sourceSection: "Page 110, 2017, “Nutrient management practices for organic production of hybrid chilli”",
        technologyYear: "2017",
        action: "The document reports biodigested liquid manure or enriched biodigested liquid manure at 125 kg/ha N-equivalent, plus three sprays of 3% Panchagavya, to supplement nutrient demand under organic cultivation. The source does not specify the liquid manure's N analysis or spray dates; do not convert the N-equivalent to a manure volume or infer spray timing.",
        reportedOutcome: null,
        stage: null,
      },
      {
        id: "dry-chilli-organic-nutrient-management",
        title: "Nutrient management for organic production of dry chilli",
        sourceSection: "Page 112, 2016, “Nutrient management practices for organic production of dry chilli”",
        technologyYear: "2016",
        action: "The document reports biodigested liquid manure or enriched biodigested liquid manure at 125 kg/ha N-equivalent, plus three sprays of 3% vermiwash or Panchagavya, under organic cultivation. The source does not specify the liquid manure's N analysis or spray dates; do not convert the N-equivalent to a manure volume or infer spray timing.",
        reportedOutcome: "The document reports a yield of 20.6 q/ha; this is a source-reported outcome, not a forecast.",
        stage: null,
      },
    ],
  },
};

const sourceLeadCropNames = new Set(["Rice", "Maize", "Ragi", "Red gram"]);

export const organicCropRecords = organicCropGroups.flatMap(({ category, crops }) =>
  crops.map((crop) => {
    const key = crop.toLowerCase();
    const practiceData = cropPractices[key];
    return {
      crop,
      category,
      evidenceLevel: practiceData?.evidenceLevel || null,
      status: practiceData ? "crop_specific_practices_available" : sourceLeadCropNames.has(crop) ? "source_lead_only" : "awaiting_crop_specific_source",
      sourceIds: practiceData || sourceLeadCropNames.has(crop) ? [uasbSourceId] : [],
      practices: (practiceData?.practices || []).map((practice) => ({ ...practice, sourceId: uasbSourceId })),
      sourceLeads: sourceLeadCropNames.has(crop) ? [uasbPackageLead] : [],
      missingEvidence: practiceData
        ? "Regional, soil-type, pH, NPK-test-method and weather applicability are not established by the cited record."
        : sourceLeadCropNames.has(crop)
          ? "The cited UAS Bangalore page names development of crop-specific organic management practices but does not publish their content. Full package text is needed before recommending anything."
          : "No crop-specific organic practice recommendation has been verified in the reviewed sources.",
    };
  }),
);

export const organicEducationRecords = [
  {
    id: "nconf-natural-farming-education",
    evidenceLevel: "C",
    title: "General education: NCONF's natural-farming concepts",
    summary: "NCONF describes natural-farming concepts such as soil cover, farm-made bio-cultures and multiple cropping. This is general natural-farming education only; it is not a crop-specific organic recommendation, does not establish that a practice fits a farmer's soil or crop, and is not equivalent to organic certification.",
    sourceIds: ["nconf-natural-farming-concept"],
    personalized: false,
  },
];

export const organicKnowledgeCoverage = {
  totalCrops: organicCropRecords.length,
  levelARecords: organicCropRecords.filter((record) => record.evidenceLevel === "A").length,
  levelBRecords: organicCropRecords.filter((record) => record.evidenceLevel === "B").length,
  levelCGeneralEducationRecords: organicEducationRecords.filter((record) => record.evidenceLevel === "C").length,
  cropsAwaitingRecommendations: organicCropRecords.filter((record) => !record.evidenceLevel).length,
  note: "Level A/B counts are crop records with directly verified practice text. Level C counts general education records only; Level C is never used as personalized agronomic advice.",
};

export function getOrganicCropRecord(crop) {
  const normalized = String(crop || "").trim().toLowerCase();
  return organicCropRecords.find((record) => record.crop.toLowerCase() === normalized) || null;
}

export function getOrganicCropGuidance(crop, stage) {
  const record = getOrganicCropRecord(crop);
  if (!record) {
    return {
      status: "unavailable",
      evidenceLevel: null,
      message: `No structured organic crop record exists for “${crop}”. No crop-specific practice is recommended.`,
      recommendations: [],
      sourceLeads: [],
    };
  }
  if (!record.practices.length) {
    return {
      status: record.status,
      evidenceLevel: null,
      message: record.missingEvidence,
      recommendations: [],
      sourceLeads: record.sourceLeads,
    };
  }

  const recommendations = record.practices.map((practice) => ({
    ...practice,
    sourceId: uasbSourceId,
    evidenceLevel: record.evidenceLevel,
    stageMatch: practice.stage
      ? practice.stage.toLowerCase() === String(stage || "").trim().toLowerCase()
      : null,
    whySelected: `The saved crop is ${record.crop}, which matches the crop named in this UAS Bangalore record. The source does not establish this practice's suitability for the submitted region, soil type, pH, NPK test results or weather.`,
    applicabilityLimit: "Crop-specific evidence only (Level B); regional and soil applicability are not established. Verify with a local KVK/State Agricultural University and the applicable organic standard before use. Source-reported inputs are not automatically permitted for certified organic production.",
  }));
  const stageMatched = recommendations.some((practice) => practice.stageMatch === true);
  return {
    status: "crop_specific_practices_available",
    evidenceLevel: record.evidenceLevel,
    message: `Level ${record.evidenceLevel}: verified crop-specific practice text is available for ${record.crop}, but its regional and soil applicability is not established.`,
    personalization: {
      inputsUsed: ["crop", ...(stageMatched ? ["growth stage (the source explicitly names flowering)"] : [])],
      inputsNotUsed: [
        "state/district (regional applicability is not established in the source)",
        "soil type and pH (no matching soil/pH conditions are specified)",
        "NPK values and test methods (no lab interpretation is provided)",
        "weather and forecast (no weather rule is stated)",
      ],
    },
    recommendations,
    sourceLeads: [],
  };
}

export function getOrganicKnowledgeCatalog() {
  return {
    coverage: organicKnowledgeCoverage,
    records: organicCropRecords,
    cropGroups: organicCropGroups.map((group) => ({
      category: group.category,
      crops: group.crops.map((crop) => {
        const { practices, sourceLeads, ...summary } = getOrganicCropRecord(crop);
        return summary;
      }),
    })),
    education: organicEducationRecords,
    sources: organicCropKnowledgeSources,
  };
}
