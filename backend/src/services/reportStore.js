import mongoose from "mongoose";
import { SoilReport } from "../models/SoilReport.js";
const memoryReports = [];
export async function saveReport(data, database) {
  if (database.mode === "mongodb") return SoilReport.create(data);
  const report = { ...data, _id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: new Date(), updatedAt: new Date(), storage: "memory" };
  memoryReports.unshift(report); return report;
}
export async function listReports(database) {
  if (database.mode === "mongodb") return SoilReport.find().select("-cropImageData").sort({ createdAt: -1 }).limit(100).lean();
  return memoryReports.slice(0, 100).map(({ cropImageData, ...report }) => report);
}
export async function findReportById(id, database) { if (database.mode === "mongodb" && !mongoose.Types.ObjectId.isValid(id)) return null; return database.mode === "mongodb" ? SoilReport.findById(id).lean() : memoryReports.find((report) => report._id === id) || null; }
