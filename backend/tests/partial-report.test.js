import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";

test("confirmed partial report saves missing values as null", async (t) => {
  const app = createApp();
  app.locals.database = { mode: "memory", connected: false };
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/advisory`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ farmer: "Test farmer", crop: "Tomato", stage: "Vegetative", state: "North State", district: "North District", soilType: "Loamy soil", sampleId: "S-88", testDate: "2025-04-12", laboratory: "County Lab", ph: 6.2, nitrogen: null, phosphorus: null, potassium: null, measurementUnits: { ph: null, nitrogen: "kg/ha", phosphorus: "mg/kg" }, measurementMetadata: { nitrogen: { label: "Available N", confidence: "high", sourceText: "Available N: 100 kg/ha" } }, source: "ocr" }),
  });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.data.nitrogen, null);
  assert.equal(result.data.phosphorus, null);
  assert.equal(result.data.potassium, null);
  assert.equal(result.data.location, "North District, North State");
  assert.equal(result.data.state, "North State");
  assert.equal(result.data.district, "North District");
  assert.equal(result.data.sampleId, "S-88");
  assert.equal(result.data.testDate, "2025-04-12");
  assert.equal(result.data.laboratory, "County Lab");
  assert.equal(result.data.measurementUnits.nitrogen, "kg/ha");
  assert.equal(result.data.measurementUnits.phosphorus, "mg/kg");
  assert.equal(result.data.nutrientUnit, "unknown");
  assert.match(result.analysis.nutrientInterpretation, /No NPK values/i);
});
