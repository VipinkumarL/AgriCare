import test from "node:test";
import assert from "node:assert/strict";
import { mergeOcrSuggestions } from "../src/ocrForm.js";

test("OCR suggestions populate blank soil fields and mark their source", () => {
  const result = mergeOcrSuggestions(
    { ph: "", nitrogen: "", phosphorus: "", potassium: "" },
    { ph: 6.4, nitrogen: 85, phosphorus: null, potassium: 120 },
    {},
    {},
  );
  assert.deepEqual(result.values, { ph: 6.4, nitrogen: 85, phosphorus: "", potassium: 120 });
  assert.deepEqual(result.extracted, { ph: true, nitrogen: true, potassium: true });
});

test("a farmer's correction survives suggestions from another OCR report", () => {
  const first = mergeOcrSuggestions({ ph: "", nitrogen: "" }, { ph: 5.8, nitrogen: 40 }, {}, {});
  const manuallyCorrected = { ...first.values, ph: "6.1" };
  const correctedFields = { ph: true };
  const second = mergeOcrSuggestions(manuallyCorrected, { ph: 5.5, nitrogen: 55 }, correctedFields, first.extracted);
  assert.equal(second.values.ph, "6.1");
  assert.equal(second.values.nitrogen, 55);
  assert.equal(second.extracted.ph, true);
});
