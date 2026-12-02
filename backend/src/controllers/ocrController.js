import { getMlServiceUrl } from "../services/mlService.js";

const allowed = new Map([[".pdf", { type: "application/pdf", signature: "%PDF-" }], [".jpg", { type: "image/jpeg", signature: "\xff\xd8\xff" }], [".jpeg", { type: "image/jpeg", signature: "\xff\xd8\xff" }], [".png", { type: "image/png", signature: "\x89PNG\r\n\x1a\n" }]]);

export function validateReportFile(file) {
  const extension = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf("."));
  const expected = allowed.get(extension);
  if (!expected || file.mimetype !== expected.type) { const error = new Error("Upload a PDF, JPG, or PNG file with a matching file type."); error.status = 400; throw error; }
  if (!file.buffer.subarray(0, expected.signature.length).equals(Buffer.from(expected.signature, "binary"))) { const error = new Error("The file content does not match its extension."); error.status = 400; throw error; }
  return expected.type;
}

export async function getOcrStatus(req, res) {
  try {
    const response = await fetch(`${getMlServiceUrl()}/ocr/status`, { signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error("OCR service did not return a status.");
    return res.json(await response.json());
  } catch {
    return res.json({ available: false, reason: "Python OCR service is not running." });
  }
}

export async function extractReport(req, res, next) {
  try {
    if (!req.file) { const error = new Error("Choose a PDF, JPG, or PNG report to upload."); error.status = 400; throw error; }
    const contentType = validateReportFile(req.file);
    const response = await fetch(`${getMlServiceUrl()}/ocr/extract`, {
      method: "POST",
      headers: { "Content-Type": contentType, "X-File-Name": `soil-report${contentType === "application/pdf" ? ".pdf" : contentType === "image/png" ? ".png" : ".jpg"}` },
      body: req.file.buffer,
      signal: AbortSignal.timeout(90000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.detail || "OCR extraction failed."); error.status = response.status; throw error; }
    res.json(result);
  } catch (error) { next(error); }
}
