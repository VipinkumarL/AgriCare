import { Router } from "express";
import { createAdvisory, getReports } from "../controllers/advisoryController.js";
import { crops, organicPractices, pesticideSafety } from "../data/knowledge.js";
import multer from "multer";
import { extractReport, getOcrStatus } from "../controllers/ocrController.js";
import { analyzeGroundnutImage } from "../controllers/diseaseController.js";
import { getLocalWeather } from "../controllers/weatherController.js";
import { pestManagementSources, verifiedPesticideRecommendations } from "../services/pestAdvisoryService.js";
import {
  approvedUseIndex,
  getPesticideKnowledgeCoverage,
  verifiedNonChemicalManagement,
} from "../data/pesticideKnowledge.js";
import { getOrganicKnowledgeCatalog } from "../data/organicCropKnowledge.js";
const router = Router();
const reportUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
const cropImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
router.get("/health", (req, res) => res.json({ success: true, service: "AgriCare API", database: req.app.locals.database }));
router.get("/knowledge/crops", (req, res) => res.json({ success: true, crops }));
router.get("/knowledge/organic", (req, res) => res.json({
  success: true,
  practices: organicPractices,
  ...getOrganicKnowledgeCatalog(),
}));
router.get("/knowledge/pesticide-safety", (req, res) => res.json({ success: true, items: pesticideSafety }));
router.get("/knowledge/pest-management", (req, res) => {
  const coverage = getPesticideKnowledgeCoverage();
  res.json({
    success: true,
    verifiedCombinationCount: verifiedPesticideRecommendations.length,
    verifiedProductCount: coverage.verifiedProductCount,
    verifiedNonChemicalManagementCount: verifiedNonChemicalManagement.length,
    approvedUseIndexCombinationCount: approvedUseIndex.length,
    coveredCrops: coverage.cropsWithApprovedUseIndex,
    unsupportedCrops: coverage.cropsAwaitingApprovedUseEvidence,
    coverageByCrop: coverage.supportedCropCoverage,
    chemicalRecommendationsEnabled: verifiedPesticideRecommendations.length > 0,
    coverage,
    pesticideRecommendations: verifiedPesticideRecommendations,
    approvedUseIndex,
    nonChemicalManagement: verifiedNonChemicalManagement,
    sources: pestManagementSources,
    note: coverage.note,
    unsupportedCombinationMessage: "Only exact source-backed crop and target entries are supported. Absence from the index is not evidence that a pesticide or control is suitable.",
  });
});
router.get("/ocr/status", getOcrStatus);
router.post("/ocr/extract", reportUpload.single("report"), extractReport);
router.post("/groundnut/predict", cropImageUpload.single("image"), analyzeGroundnutImage);
router.post("/advisory", cropImageUpload.single("cropImage"), createAdvisory); router.get("/reports", getReports);
router.post("/weather", getLocalWeather);
export default router;
