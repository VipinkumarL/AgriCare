import { validateCropImage } from "./advisoryController.js";
import { getMlServiceUrl } from "../services/mlService.js";

export async function analyzeGroundnutImage(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error("Choose a Groundnut leaf image to analyze.");
      error.status = 400;
      throw error;
    }
    validateCropImage(req.file);

    const body = new FormData();
    body.append("crop", "groundnut");
    body.append(
      "image",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname,
    );

    let response;
    try {
      response = await fetch(`${getMlServiceUrl()}/predict`, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(90000),
      });
    } catch (error) {
      const unavailable = new Error("The Groundnut model service is unavailable. Start it and try again.");
      unavailable.status = error.name === "TimeoutError" ? 504 : 503;
      throw unavailable;
    }

    let result;
    try {
      result = await response.json();
    } catch {
      const invalidResponse = new Error("The Groundnut model service returned an invalid response.");
      invalidResponse.status = 502;
      throw invalidResponse;
    }
    if (!response.ok) {
      const failure = new Error(result.detail || "Groundnut image analysis failed.");
      failure.status = response.status;
      throw failure;
    }
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}
