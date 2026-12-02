import mongoose from "mongoose";

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("MONGODB_URI is not set; using in-memory development storage. Reports will not persist after restart.");
    return { mode: "memory", connected: false, reason: "MONGODB_URI is not configured" };
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS) || 8000 });
    return { mode: "mongodb", connected: true };
  } catch (error) {
    console.error(`MongoDB unavailable: ${error.message}`);
    return { mode: "memory", connected: false, reason: error.message };
  }
}
