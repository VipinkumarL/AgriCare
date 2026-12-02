import { organicCropGroups } from "./organicCropKnowledge.js";

const ppqsSourceDate = "2026-09-30";
const ppqsSourceIds = {
  portal: "ppqs-cibrc",
  insecticides: "ppqs-mup-insecticides-2026-09-30",
  fungicides: "ppqs-mup-fungicides-2026-09-30",
};

export const pesticideKnowledgeSources = [
  {
    id: ppqsSourceIds.portal,
    organization: "Directorate of Plant Protection, Quarantine & Storage, Government of India",
    title: "Central Insecticides Board & Registration Committee",
    year: "Current official portal (accessed 2026-11-10)",
    section: "Official CIB&RC portal; no product-use claim is derived from the portal landing page",
    url: "https://ppqs.gov.in/divisions/cib-rc",
    scope: "Official regulatory portal. Product-use records are sourced from the dated Major Uses lists below, not from this landing page.",
  },
  {
    id: ppqsSourceIds.insecticides,
    organization: "Central Insecticides Board & Registration Committee, Directorate of Plant Protection, Quarantine & Storage",
    title: "Major Uses of Pesticides (Registered under the Insecticides Act, 1968) — Insecticides",
    year: "2026 (list up to 2026-09-30; accessed 2026-11-10)",
    section: "Approved Uses of Registered Insecticides, printed page 12, Chlorantraniliprole 18.50% SC",
    url: "https://ppqs.gov.in/sites/default/files/MUP%20%28insecticide%29%20%2030.09.2026.pdf",
    scope: "The national table lists active ingredient, formulation, crop, common pest name, dose per hectare, water dilution and waiting period. The document says it is compiled for guidance and not for legal purposes. It is not a complete product label and does not provide product registration identifiers, re-entry intervals, PPE or full safety precautions.",
  },
  {
    id: ppqsSourceIds.fungicides,
    organization: "Central Insecticides Board & Registration Committee, Directorate of Plant Protection, Quarantine & Storage",
    title: "Major Uses of Pesticides — Fungicides",
    year: "2026 (list up to 2026-09-30; accessed 2026-11-10)",
    section: "Fungicides, single product formulations use; printed pages 2–23 and 75",
    url: "https://ppqs.gov.in/sites/default/files/Fungicide%20MUP%20%20as%20on%2030.09.2026.pdf",
    scope: "The national table lists active ingredient, formulation, crop, disease, dose, dilution and waiting period where stated. The document is a major-use index, not a complete commercial product label; it does not supply all product registration identifiers, re-entry intervals, PPE or complete safety precautions.",
  },
];

const chlorantraniliproleSource = {
  activeIngredient: "Chlorantraniliprole",
  formulation: "18.50% SC",
  sourceId: ppqsSourceIds.insecticides,
  sourcePage: "Printed page 12",
  sourceDate: ppqsSourceDate,
  sourceVerifiedAt: "2026-11-10",
  labelVerificationStatus: "approved-use-list-only",
  labelVerified: false,
  productRegistration: null,
  registrationCheckedAt: null,
  applicationMethod: null,
  reEntryInterval: null,
  protectiveEquipment: null,
  safetyWarnings: null,
  geographicApplicability: "India-wide entry in the national CIB&RC Major Uses list; no state- or district-specific condition is stated in this table.",
};

function useRecord(id, crop, targets, doseAi, formulationPerHa, water, waitingPeriod) {
  return {
    id,
    crop,
    targets,
    activeIngredient: chlorantraniliproleSource.activeIngredient,
    formulation: chlorantraniliproleSource.formulation,
    approvedUseTableEntry: {
      activeIngredientDosePerHa: doseAi,
      formulationDosePerHa: formulationPerHa,
      waterDilutionPerHa: water,
      waitingPeriod: waitingPeriod ? `${waitingPeriod} days` : null,
    },
    ...chlorantraniliproleSource,
    evidenceScope: "Exact crop, target, formulation and use values transcribed from the cited CIB&RC major-use table. This is not a verified commercial-product label or a farmer-specific treatment recommendation.",
    sourceTitle: pesticideKnowledgeSources.find((source) => source.id === ppqsSourceIds.insecticides).title,
    sourceSection: "Approved Uses of Registered Insecticides, Chlorantraniliprole 18.50% SC",
    sourceOrganization: pesticideKnowledgeSources.find((source) => source.id === ppqsSourceIds.insecticides).organization,
    sourceUrl: pesticideKnowledgeSources.find((source) => source.id === ppqsSourceIds.insecticides).url,
    sourceReference: `Printed page 12; ${crop}; ${targets.join(", ")}`,
  };
}

function fungicideUseRecord(id, crop, targets, activeIngredient, formulation, sourcePage, activeDose, formulationDose, water, waitingPeriod, sourceTargetLabel = targets.join(", "), applicationMethod = null) {
  const source = pesticideKnowledgeSources.find((item) => item.id === ppqsSourceIds.fungicides);
  return {
    id,
    crop,
    targets,
    activeIngredient,
    formulation,
    approvedUseTableEntry: {
      activeIngredientDosePerHa: activeDose,
      formulationDosePerHa: formulationDose,
      waterDilutionPerHa: water,
      waitingPeriod,
    },
    sourceId: ppqsSourceIds.fungicides,
    sourcePage: `Printed page ${sourcePage}`,
    sourceDate: ppqsSourceDate,
    sourceVerifiedAt: "2026-11-10",
    labelVerificationStatus: "approved-use-list-only",
    labelVerified: false,
    productRegistration: null,
    registrationCheckedAt: null,
    applicationMethod,
    reEntryInterval: null,
    protectiveEquipment: null,
    safetyWarnings: null,
    geographicApplicability: "India-wide entry in the national CIB&RC Major Uses list; no state- or district-specific condition is stated in this table.",
    evidenceScope: "Exact crop, target, formulation and use values transcribed from the cited CIB&RC major-use table. This is not a verified commercial-product label or a farmer-specific treatment recommendation.",
    sourceOrganization: source.organization,
    sourceTitle: source.title,
    sourceSection: `Fungicides, single product formulations use, ${activeIngredient} ${formulation}`,
    sourceReference: `${sourcePage}; ${crop}; ${sourceTargetLabel}`,
    sourceUrl: source.url,
  };
}

export const approvedUseIndex = [
  useRecord("ppqs-2026-chlorantraniliprole-rice-stem-borer", "Rice", ["Stem borer"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 47),
  useRecord("ppqs-2026-chlorantraniliprole-rice-leaf-folder", "Rice", ["Leaf folder"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 47),
  useRecord("ppqs-2026-chlorantraniliprole-tomato-fruit-borer", "Tomato", ["Fruit borer"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 3),
  useRecord("ppqs-2026-chlorantraniliprole-maize-spotted-stem-borer", "Maize", ["Spotted stem borer (Chilo partellus)"], "40 g a.i./ha", "200 ml/ha", "500 L/ha", 10),
  useRecord("ppqs-2026-chlorantraniliprole-maize-pink-stem-borer", "Maize", ["Pink stem borer (Sesamia inferens)"], "40 g a.i./ha", "200 ml/ha", "500 L/ha", 10),
  useRecord("ppqs-2026-chlorantraniliprole-maize-fall-armyworm", "Maize", ["Fall army worm (Spodoptera frugiperda)"], "40 g a.i./ha", "200 ml/ha", "500 L/ha", 10),
  useRecord("ppqs-2026-chlorantraniliprole-groundnut-tobacco-caterpillar", "Groundnut", ["Tobacco caterpillar (Spodoptera litura)"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 28),
  useRecord("ppqs-2026-chlorantraniliprole-cotton-american-bollworm", "Cotton", ["American bollworm"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 9),
  useRecord("ppqs-2026-chlorantraniliprole-cotton-spotted-bollworm", "Cotton", ["Spotted bollworm"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 9),
  useRecord("ppqs-2026-chlorantraniliprole-cotton-tobacco-caterpillar", "Cotton", ["Tobacco caterpillar"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 9),
  useRecord("ppqs-2026-chlorantraniliprole-chilli-fruit-borer", "Chilli", ["Fruit borer"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 3),
  useRecord("ppqs-2026-chlorantraniliprole-chilli-tobacco-caterpillar", "Chilli", ["Tobacco caterpillar"], "30 g a.i./ha", "150 ml/ha", "500 L/ha", 3),
  useRecord("ppqs-2026-chlorantraniliprole-brinjal-shoot-fruit-borer", "Brinjal", ["Shoot & Fruit borer"], "40 g a.i./ha", "200 ml/ha", "500–750 L/ha", 22),
  useRecord("ppqs-2026-chlorantraniliprole-sugarcane-termite", "Sugarcane", ["Termite"], "100–125 g a.i./ha", "500–625 ml/ha", "1000 L/ha", 208),
  useRecord("ppqs-2026-chlorantraniliprole-sugarcane-early-shoot-borer", "Sugarcane", ["Early shoot borer"], "75 g a.i./ha", "375 ml/ha", "1000 L/ha", 208),
  useRecord("ppqs-2026-chlorantraniliprole-sugarcane-top-borer", "Sugarcane", ["Top borer"], "75 g a.i./ha", "375 ml/ha", "1000 L/ha", 208),
  fungicideUseRecord("ppqs-2026-amisulbrom-potato-late-blight", "Potato", ["Late blight (Phytophthora infestans)"], "Amisulbrom", "20% SC", 2, "100 g a.i./ha", "500 ml/ha", "375–500 L/ha", "19 days"),
  fungicideUseRecord("ppqs-2026-azoxystrobin-chilli-fruitrot", "Chilli", ["Fruitrot"], "Azoxystrobin", "23% SC", 2, "125 g a.i./ha", "500 ml/ha", "500–750 L/ha", "5 days", "Fruitrot, Powdery mildew"),
  fungicideUseRecord("ppqs-2026-azoxystrobin-chilli-powdery-mildew", "Chilli", ["Powdery mildew"], "Azoxystrobin", "23% SC", 2, "125 g a.i./ha", "500 ml/ha", "500–750 L/ha", "5 days", "Fruitrot, Powdery mildew"),
  fungicideUseRecord("ppqs-2026-azoxystrobin-tomato-blights", "Tomato", ["Early blight", "Late blight"], "Azoxystrobin", "23% SC", 2, "125 g a.i./ha", "500 ml/ha", "500 L/ha", "3 days", "Early & Late blight"),
  fungicideUseRecord("ppqs-2026-azoxystrobin-potato-late-blight", "Potato", ["Late Blight"], "Azoxystrobin", "23% SC", 2, "0.025% (125 g)", "500 ml", "500 L", "12 days", "Late Blight"),
  fungicideUseRecord("ppqs-2026-bitertanol-groundnut-rust", "Groundnut", ["Rust"], "Bitertanol", "25% WP", 3, "250 g a.i./ha", "1000 g/ha", "500 L/ha", "30 days"),
  fungicideUseRecord("ppqs-2026-bitertanol-groundnut-tikka", "Groundnut", ["Tikka"], "Bitertanol", "25% WP", 3, "250 g a.i./ha", "1000 g/ha", "500 L/ha", "30 days"),
  fungicideUseRecord("ppqs-2026-flutriafol-rice-sheath-blight", "Rice", ["Sheath blight"], "Flutriafol", "23% w/w SC", 13, "150 g a.i./ha", "600 ml/ha", "500 L/ha", "24 days", "Sheath blight & brown spot"),
  fungicideUseRecord("ppqs-2026-flutriafol-rice-brown-spot", "Rice", ["Brown spot"], "Flutriafol", "23% w/w SC", 13, "150 g a.i./ha", "600 ml/ha", "500 L/ha", "24 days", "Sheath blight & brown spot"),
  fungicideUseRecord("ppqs-2026-hexaconazole-rice-blast", "Rice", ["Blast"], "Hexaconazole", "5% EC", 13, "50 g a.i./ha", "1000 ml/ha", "500 L/ha", "40 days", "Blast, Sheath blight"),
  fungicideUseRecord("ppqs-2026-hexaconazole-rice-sheath-blight", "Rice", ["Sheath blight"], "Hexaconazole", "5% EC", 13, "50 g a.i./ha", "1000 ml/ha", "500 L/ha", "40 days", "Blast, Sheath blight"),
  fungicideUseRecord("ppqs-2026-hexaconazole-chilli-powdery-mildew", "Chilli", ["Powdery mildew"], "Hexaconazole", "2% SC", 13, "60 g a.i./ha", "3.0 L/ha", "500 L/ha", "7 days", "Powdery mildew & Fruit rot"),
  fungicideUseRecord("ppqs-2026-hexaconazole-chilli-fruit-rot", "Chilli", ["Fruit rot"], "Hexaconazole", "2% SC", 13, "60 g a.i./ha", "3.0 L/ha", "500 L/ha", "7 days", "Powdery mildew & Fruit rot"),
  fungicideUseRecord("ppqs-2026-hexaconazole-potato-early-blight", "Potato", ["Early blight"], "Hexaconazole", "2% SC", 13, "60 g a.i./ha", "3.0 L/ha", "500 L/ha", "21 days", "Early blight & Late blight"),
  fungicideUseRecord("ppqs-2026-hexaconazole-potato-late-blight", "Potato", ["Late blight"], "Hexaconazole", "2% SC", 13, "60 g a.i./ha", "3.0 L/ha", "500 L/ha", "21 days", "Early blight & Late blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-rice-blast", "Rice", ["Blast"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "30 days", "Blast, Sheath blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-rice-sheath-blight", "Rice", ["Sheath blight"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "30 days", "Blast, Sheath blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-chilli-powdery-mildew", "Chilli", ["Powdery mildew"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Powdery mildew, Fruit rot, die back, twig blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-chilli-fruit-rot", "Chilli", ["Fruit rot"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Powdery mildew, Fruit rot, die back, twig blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-chilli-die-back", "Chilli", ["Die back"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Powdery mildew, Fruit rot, die back, twig blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-chilli-twig-blight", "Chilli", ["Twig blight"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Powdery mildew, Fruit rot, die back, twig blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-potato-early-blight", "Potato", ["Early blight"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Early blight & late blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-potato-late-blight", "Potato", ["late blight"], "Kresoxim-methyl", "44.3% SC", 16, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Early blight & late blight"),
  fungicideUseRecord("ppqs-2026-kresoxim-maize-turcicum-leaf-blight", "Maize", ["Turcicum leaf blight"], "Kresoxim-methyl", "44.3% SC", 17, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Turcicum leaf blight, Rust"),
  fungicideUseRecord("ppqs-2026-kresoxim-maize-rust", "Maize", ["Rust"], "Kresoxim-methyl", "44.3% SC", 17, "250 g a.i./ha", "500 ml/ha", "500 L/ha", "25 days", "Turcicum leaf blight, Rust"),
  fungicideUseRecord("ppqs-2026-metiram-onion-purple-blotch", "Onion", ["Purple Blotch"], "Metiram", "70% WG", 21, "875–1050 g a.i./ha", "1250–1500 g/ha", "500 L/ha", "7 days", "Purple Blotch and Stemphylium"),
  fungicideUseRecord("ppqs-2026-metiram-onion-stemphylium", "Onion", ["Stemphylium"], "Metiram", "70% WG", 21, "875–1050 g a.i./ha", "1250–1500 g/ha", "500 L/ha", "7 days", "Purple Blotch and Stemphylium"),
  fungicideUseRecord("ppqs-2026-oxathiapiprolin-potato-late-blight", "Potato", ["Late blight"], "Oxathiapiprolin", "10.1% OD", 22, "20 g a.i./ha", "200 ml/ha", "500 L/ha", "22 days"),
  fungicideUseRecord("ppqs-2026-pencycuron-rice-sheath-blight", "Rice", ["Sheath blight"], "Pencycuron", "22.9% SC", 23, "150–187.5 g a.i./ha", "600–750 ml/ha", "500 L/ha", "69 days"),
  fungicideUseRecord("ppqs-2026-picarbutrazox-tomato-early-blight", "Tomato", ["Early blight"], "Picarbutrazox", "9.53% w/w SC", 23, "100–125 g a.i./ha", "1000–1250 ml/ha", "500 L/ha", "7 days", "Early blight & Late blight"),
  fungicideUseRecord("ppqs-2026-picarbutrazox-tomato-late-blight", "Tomato", ["Late blight"], "Picarbutrazox", "9.53% w/w SC", 23, "100–125 g a.i./ha", "1000–1250 ml/ha", "500 L/ha", "7 days", "Early blight & Late blight"),
  fungicideUseRecord("ppqs-2026-captan-brinjal-damping-off", "Brinjal", ["Damping off (Nursery)"], "Captan", "75% WP", 4, "0.25%", "2500 g", "1000 L", "Not applicable (nursery treatment)", "Damping off (Nursery)", "Soil drench in the nursery"),
];

export const verifiedPesticideRecommendations = [];
export const verifiedNonChemicalManagement = [];

const supportedCrops = organicCropGroups.flatMap(({ crops }) => crops);
const indexedCrops = [...new Set(approvedUseIndex.map((record) => record.crop))];
const supportedCropCoverage = supportedCrops.map((crop) => {
  const indexedRecords = approvedUseIndex.filter((record) => record.crop === crop);
  const chemicalRecords = verifiedPesticideRecommendations.filter((record) => record.crop === crop);
  const nonChemicalRecords = verifiedNonChemicalManagement.filter((record) => record.crop === crop);
  return {
    crop,
    approvedUseIndexCombinationCount: indexedRecords.length,
    indexedTargets: indexedRecords.flatMap((record) => record.targets),
    verifiedChemicalCombinationCount: chemicalRecords.length,
    verifiedNonChemicalCombinationCount: nonChemicalRecords.length,
    status: chemicalRecords.length || nonChemicalRecords.length
      ? "verified_crop_pest_guidance_available"
      : indexedRecords.length
        ? "approved_use_index_only"
        : "no_verified_crop_pest_evidence",
  };
});
const indianStatesAndTerritories = new Set([
  "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh", "goa", "gujarat",
  "haryana", "himachal pradesh", "jharkhand", "karnataka", "kerala", "madhya pradesh",
  "maharashtra", "manipur", "meghalaya", "mizoram", "nagaland", "odisha", "punjab",
  "rajasthan", "sikkim", "tamil nadu", "telangana", "tripura", "uttar pradesh",
  "uttarakhand", "west bengal", "andaman and nicobar islands", "chandigarh",
  "dadra and nagar haveli and daman and diu", "delhi", "jammu and kashmir", "ladakh",
  "lakshadweep", "puducherry",
]);

export function isIndianStateOrTerritory(state) {
  return typeof state === "string" && indianStatesAndTerritories.has(state.trim().toLowerCase());
}

export const pesticideKnowledgeCoverage = {
  supportedCropCount: supportedCrops.length,
  supportedCrops,
  approvedUseIndexCombinationCount: approvedUseIndex.length,
  approvedUseIndexSourceDate: ppqsSourceDate,
  cropsWithApprovedUseIndex: indexedCrops,
  cropsAwaitingApprovedUseEvidence: supportedCrops.filter((crop) => !indexedCrops.includes(crop)),
  supportedCropCoverage,
  verifiedRecommendationCombinationCount: verifiedPesticideRecommendations.length,
  verifiedProductCount: new Set(verifiedPesticideRecommendations.map((record) => record.productRegistration).filter(Boolean)).size,
  verifiedNonChemicalManagementCount: verifiedNonChemicalManagement.length,
  note: "Approved-use index entries are not pesticide recommendations. Chemical recommendations require a current complete registered product label, including verified safety details; no complete product entries are loaded.",
};

const sourceIndexMaxAgeMs = 90 * 24 * 60 * 60 * 1000;

export function getPesticideKnowledgeCoverage(now = Date.now()) {
  const sourceDate = Date.parse(`${ppqsSourceDate}T00:00:00Z`);
  const ageMs = now - sourceDate;
  const current = Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= sourceIndexMaxAgeMs;
  return {
    ...pesticideKnowledgeCoverage,
    approvedUseIndexFreshness: current ? "current_within_90_days" : "stale_or_not_yet_valid",
    approvedUseIndexAgeDays: Number.isFinite(ageMs) && ageMs >= 0 ? Math.floor(ageMs / (24 * 60 * 60 * 1000)) : null,
  };
}

export function findApprovedUseIndexMatches(input, now = Date.now()) {
  if (getPesticideKnowledgeCoverage(now).approvedUseIndexFreshness !== "current_within_90_days") return [];
  const crop = input.crop?.trim().toLowerCase();
  const target = input.identifiedPestDisease?.trim().toLowerCase();
  const state = input.state?.trim().toLowerCase();
  if (!crop || !target || !isIndianStateOrTerritory(state) ||
      input.pestIdentificationStatus !== "farmer_identified") return [];
  return approvedUseIndex
    .filter((record) =>
      record.crop.toLowerCase() === crop &&
      record.targets.some((recordTarget) => recordTarget.toLowerCase() === target))
    .map((record) => ({
      id: record.id,
      crop: record.crop,
      targets: record.targets,
      activeIngredient: record.activeIngredient,
      formulation: record.formulation,
      labelVerificationStatus: record.labelVerificationStatus,
      jurisdiction: "India",
      sourceId: record.sourceId,
      sourcePage: record.sourcePage,
      sourceReference: record.sourceReference,
      sourceTitle: record.sourceTitle,
      sourceOrganization: record.sourceOrganization,
      sourceSection: record.sourceSection,
      sourceDate: record.sourceDate,
      sourceVerifiedAt: record.sourceVerifiedAt,
      sourceUrl: record.sourceUrl,
      status: "approved_use_list_entry_label_incomplete",
      whyRelevant: `The farmer-entered crop (${record.crop}) and target (${record.targets[0]}) exactly match a target listed in the cited national CIB&RC Major Uses table. This is an evidence-index match only, not a diagnosis or treatment recommendation.`,
    }));
}
