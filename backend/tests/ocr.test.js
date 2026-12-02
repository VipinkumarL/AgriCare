import test from "node:test";
import assert from "node:assert/strict";
import { validateReportFile } from "../src/controllers/ocrController.js";

test("accepts a signature-checked PDF upload", () => {
  const file = { originalname: "soil.pdf", mimetype: "application/pdf", buffer: Buffer.from("%PDF-1.7 sample") };
  assert.equal(validateReportFile(file), "application/pdf");
});

test("rejects unsupported and signature-mismatched files", () => {
  assert.throws(() => validateReportFile({ originalname: "soil.txt", mimetype: "text/plain", buffer: Buffer.from("text") }), { status: 400 });
  assert.throws(() => validateReportFile({ originalname: "soil.png", mimetype: "image/png", buffer: Buffer.from("not an image") }), { status: 400 });
});
