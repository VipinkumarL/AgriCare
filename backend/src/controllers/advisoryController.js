import { buildAdvisory } from "../services/advisoryService.js";
import { buildPestAdvisory } from "../services/pestAdvisoryService.js";
import { listReports, saveReport } from "../services/reportStore.js";

const cropImageTypes = new Map([
  ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff])],
  ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
]);
const growthStages = new Set(["Sowing", "Seedling", "Vegetative", "Flowering", "Fruiting", "Maturity", "Harvesting"]);
const soilTypes = new Set(["Red soil", "Black soil", "Alluvial soil", "Laterite soil", "Sandy soil", "Clay soil", "Loamy soil", "Other / Unknown"]);
const symptomSeverities = new Set(["unknown", "mild", "moderate", "severe"]);
const pestIdentificationStatuses = new Set(["unknown", "suspected", "farmer_identified"]);

export function validateCropImage(file) {
  const signature = cropImageTypes.get(file.mimetype);
  if (!signature || !file.buffer.subarray(0, signature.length).equals(signature)) {
    const error = new Error("Upload a crop image in JPG or PNG format with matching file content.");
    error.status = 400;
    throw error;
  }
}

function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    const error = new Error("Provide farmer information fields."); error.status = 400; throw error;
  }
  const { farmer = "", crop = "", stage = "", state = "", district = "", village = "", soilType = "", symptoms = "", identifiedPestDisease = "", symptomSeverity = "unknown", symptomDuration = "", pestIdentificationStatus = "unknown", ph, nitrogen, phosphorus, potassium, organicCarbon, electricalConductivity, measurementMetadata = {}, measurementUnits = {}, metadataEvidence = {}, nutrientUnit = "unknown", nitrogenForm = "unknown", phosphorusForm = "unknown", potassiumForm = "unknown", nitrogenTestMethod = "", phosphorusTestMethod = "", potassiumTestMethod = "", weather, sampleId = "", testDate = "", laboratory = "", source = "manual" } = body;
  const values = [ph, nitrogen, phosphorus, potassium, organicCarbon, electricalConductivity].map((value) => value === undefined || value === null || value === "" ? null : Number(value));
  const testMethods = [nitrogenTestMethod, phosphorusTestMethod, potassiumTestMethod];
  const textFields = [farmer, crop, stage, state, district, village, soilType, symptoms, identifiedPestDisease, symptomDuration, ...testMethods, sampleId, testDate, laboratory];
  if (textFields.some((value) => typeof value !== "string") || !farmer.trim() || !crop.trim() || !stage.trim() || !state.trim() || !district.trim() || !soilType.trim()) {
    const error = new Error("Farmer name, crop, state, district, soil type, and growth stage are required."); error.status = 400; throw error;
  }
  if (!growthStages.has(stage) || !soilTypes.has(soilType)) {
    const error = new Error("Choose a supported crop growth stage and soil type."); error.status = 400; throw error;
  }
  if (!symptomSeverities.has(symptomSeverity) || !pestIdentificationStatuses.has(pestIdentificationStatus)) {
    const error = new Error("Choose a supported symptom severity and pest-identification status."); error.status = 400; throw error;
  }
  if (!values.some((value) => value !== null) || values.some((value) => value !== null && !Number.isFinite(value)) || (values[0] !== null && (values[0] < 0 || values[0] > 14)) || values.slice(1).some((value) => value !== null && value < 0)) {
    const error = new Error("Enter at least one soil test value. pH must be 0–14 and NPK/other measurements must be non-negative."); error.status = 400; throw error;
  }
  const nutrientForms = {
    nitrogenForm: ["N", "NO3-N", "NH4-N", "Total N", "unknown"],
    phosphorusForm: ["P", "P2O5", "unknown"],
    potassiumForm: ["K", "K2O", "unknown"],
  };
  if (!["mg/kg", "kg/ha", "unknown"].includes(nutrientUnit) ||
      Object.entries(nutrientForms).some(([field, options]) => !options.includes(body[field] ?? "unknown")) ||
      !["manual", "ocr"].includes(source) || farmer.length > 100 || crop.length > 60 ||
      stage.length > 60 || state.length > 100 || district.length > 100 || village.length > 100 ||
      soilType.length > 60 || symptoms.length > 2000 || identifiedPestDisease.length > 160 || symptomDuration.length > 80 ||
      testMethods.some((method) => method.length > 120) || sampleId.length > 100 || testDate.length > 40 || laboratory.length > 120) {
    const error = new Error("One or more report fields are invalid."); error.status = 400; throw error;
  }
  const objectOrEmpty = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const cleanState = state.trim(), cleanDistrict = district.trim(), cleanVillage = village.trim();
  return { farmer: farmer.trim(), crop: crop.trim(), stage: stage.trim(), state: cleanState, district: cleanDistrict, village: cleanVillage, location: [cleanVillage, cleanDistrict, cleanState].filter(Boolean).join(", "), soilType: soilType.trim(), symptoms: symptoms.trim(), identifiedPestDisease: identifiedPestDisease.trim(), symptomSeverity, symptomDuration: symptomDuration.trim(), pestIdentificationStatus, sampleId: sampleId.trim(), testDate: testDate.trim(), laboratory: laboratory.trim(), ph: values[0], nitrogen: values[1], phosphorus: values[2], potassium: values[3], organicCarbon: values[4], electricalConductivity: values[5], measurementMetadata: objectOrEmpty(measurementMetadata), measurementUnits: objectOrEmpty(measurementUnits), metadataEvidence: objectOrEmpty(metadataEvidence), nutrientUnit, nitrogenForm: nitrogenForm ?? "unknown", phosphorusForm: phosphorusForm ?? "unknown", potassiumForm: potassiumForm ?? "unknown", nitrogenTestMethod: nitrogenTestMethod.trim(), phosphorusTestMethod: phosphorusTestMethod.trim(), potassiumTestMethod: potassiumTestMethod.trim(), weather: objectOrEmpty(weather), source };
}

function reportResponse(report) {
  const value = typeof report.toObject === "function" ? report.toObject() : report;
  const { cropImageData, ...data } = value;
  return { ...data, cropImageAvailable: Boolean(data.cropImageAvailable ?? cropImageData) };
}

export async function createAdvisory(req, res, next) {
  try {
    let body = req.body;
    if (typeof body.report === "string") {
      try { body = JSON.parse(body.report); } catch { const error = new Error("Report details could not be read."); error.status = 400; throw error; }
    }
    const input = validate(body);
    if (req.file) validateCropImage(req.file);
    const { weather, ...reportInput } = input;
    const advisory = buildAdvisory({ ...reportInput, weather, cropImageAvailable: Boolean(req.file) });
    advisory.pestManagement = buildPestAdvisory(reportInput, {
      cropImageAvailable: Boolean(req.file),
      weatherContext: advisory.weatherContext,
    });
    const report = await saveReport({
      ...reportInput,
      cropImageData: req.file?.buffer || null,
      cropImageContentType: req.file?.mimetype || null,
      cropImageAvailable: Boolean(req.file),
      phStatus: advisory.soilAssessment.phStatus,
      advisory,
    }, req.app.locals.database);
    res.status(201).json({ success: true, message: "Farmer information saved", data: reportResponse(report), analysis: advisory, storage: req.app.locals.database.mode });
  } catch (error) { next(error); }
}

export async function getReports(req, res, next) {
  try {
    const reports = await listReports(req.app.locals.database);
    res.json({ success: true, count: reports.length, reports: reports.map(reportResponse), storage: req.app.locals.database.mode });
  } catch (error) { next(error); }
}
