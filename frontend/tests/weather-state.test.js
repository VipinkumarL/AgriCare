import test from "node:test";
import assert from "node:assert/strict";
import { initialWeatherState, weatherReducer } from "../src/weatherState.js";

test("weather state reports loading, success and failure for the form panel", () => {
  const loading = weatherReducer(initialWeatherState, { type: "loading" });
  assert.equal(loading.status, "loading");

  const success = weatherReducer(loading, { type: "success", data: { current: { temperature_2m: 20 } } });
  assert.equal(success.status, "success");
  assert.equal(success.data.current.temperature_2m, 20);

  const error = weatherReducer(loading, { type: "error", error: "No location match." });
  assert.equal(error.status, "error");
  assert.equal(error.error, "No location match.");
});

test("ambiguous weather locations wait for the farmer to select a candidate", () => {
  const candidates = [{ candidateId: "1", name: "Example" }, { candidateId: "2", name: "Example" }];
  const selection = weatherReducer(initialWeatherState, { type: "selection_required", candidates });
  assert.equal(selection.status, "selection_required");
  assert.deepEqual(selection.candidates, candidates);
});
