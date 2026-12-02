export function getMlServiceUrl() {
  return (process.env.ML_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
}
