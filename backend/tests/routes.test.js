import test from "node:test";
import assert from "node:assert/strict";
import router from "../src/routes/api.js";
import { crops } from "../src/data/knowledge.js";

test("crop knowledge retains wheat and no wheat-yield routes are exposed", () => {
  const paths = router.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  const cropNames = new Set(crops.map((crop) => crop.name));
  for (const crop of ["Rice", "Wheat", "Maize", "Ragi", "Tomato", "Potato", "Cotton", "Groundnut", "Sugarcane"]) assert.ok(cropNames.has(crop));
  assert.ok(paths.includes("/knowledge/crops"));
  assert.ok(paths.includes("/ocr/extract"));
  assert.ok(paths.includes("/groundnut/predict"));
  assert.equal(paths.some((path) => path.startsWith("/ml/")), false);
});
