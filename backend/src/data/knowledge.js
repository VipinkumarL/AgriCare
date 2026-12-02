import { organicCropGroups } from "./organicCropKnowledge.js";

export const crops = organicCropGroups.flatMap(({ category, crops }) =>
  crops.map((name) => ({ name, category })),
);
export const soilAdvisorySources = [
  {
    id: "fao-plant-nutrition-2006",
    organization: "Food and Agriculture Organization of the United Nations",
    title: "Plant Nutrition for Food Security: A Guide for Integrated Nutrient Management",
    year: "2006",
    section: "Chapters 4–5 and 7–8: soil fertility, nutrient sources and amendments, nutrient-management principles, and crop guidelines",
    url: "https://www.fao.org/3/a0443e/a0443e00.htm",
  },
  {
    id: "icar-iiss-about",
    organization: "ICAR-Indian Institute of Soil Science, Bhopal",
    title: "About Us",
    year: "Not stated (accessed 2026)",
    section: "Research areas: soil-test-based nutrient prescriptions, compost preparation, integrated nutrient management and biofertilizers",
    url: "https://iiss.res.in/about.php",
  },
];
export const organicPractices = [
  { title: "Composting", summary: "Turn suitable residues into mature compost. Use only well-decomposed material and follow local nutrient plans.", source: "FAO sustainable soil management resources" },
  { title: "Vermicomposting", summary: "Earthworms can process suitable organic waste into a stable amendment. Protect beds from heat and unsuitable feedstock.", source: "FAO organic agriculture resources" },
  { title: "Crop rotation", summary: "Rotate crop families and include legumes where locally suitable to diversify nutrient demand and disrupt pest cycles.", source: "FAO integrated production guidance" },
  { title: "Integrated pest management", summary: "Monitor and identify pests, use cultural and biological options first, and follow approved labels when control is needed.", source: "FAO IPM guidance" },
];
export const pesticideSafety = [
  { title: "Read the label", detail: "Use only products registered for the crop and pest in your area. The label is authoritative for rate, interval, PPE and restrictions." },
  { title: "Wear required PPE", detail: "Wear the personal protective equipment specified on the label. Replace damaged equipment and wash it separately." },
  { title: "Protect water and people", detail: "Avoid drift-prone conditions and water bodies. Observe label re-entry and pre-harvest intervals." },
  { title: "Store and dispose safely", detail: "Keep products in original labelled containers, locked away from food and children. Follow local disposal rules." },
];
