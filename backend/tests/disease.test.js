import test from "node:test";
import assert from "node:assert/strict";
import { analyzeGroundnutImage } from "../src/controllers/diseaseController.js";

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test("Groundnut analysis forwards a validated image and relays the model response", async () => {
  const originalFetch = globalThis.fetch;
  const originalServiceUrl = process.env.ML_SERVICE_URL;
  process.env.ML_SERVICE_URL = "http://ml.test/";
  let received;
  globalThis.fetch = async (url, options) => {
    received = { url, options };
    return new Response(JSON.stringify({ prediction_status: "uncertain", predicted_class: "rust" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const response = { json(value) { this.body = value; return this; } };
  try {
    await analyzeGroundnutImage({
      file: { originalname: "leaf.png", mimetype: "image/png", buffer: png },
    }, response, (error) => { throw error; });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalServiceUrl === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = originalServiceUrl;
  }

  assert.equal(received.url, "http://ml.test/predict");
  assert.equal(received.options.body.get("crop"), "groundnut");
  assert.equal(received.options.body.get("image").name, "leaf.png");
  assert.equal(response.body.prediction_status, "uncertain");
});

test("Groundnut analysis returns an explicit unavailable error when FastAPI is unreachable", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
  let forwardedError;
  try {
    await analyzeGroundnutImage({
      file: { originalname: "leaf.png", mimetype: "image/png", buffer: png },
    }, {}, (error) => { forwardedError = error; });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(forwardedError.status, 503);
  assert.match(forwardedError.message, /model service is unavailable/i);
});

test("Groundnut analysis rejects a file with a mismatched content signature", async () => {
  let forwardedError;
  await analyzeGroundnutImage({
    file: { originalname: "leaf.png", mimetype: "image/png", buffer: Buffer.from("not a PNG") },
  }, {}, (error) => { forwardedError = error; });

  assert.equal(forwardedError.status, 400);
});
