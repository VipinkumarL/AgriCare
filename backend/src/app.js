import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import api from "./routes/api.js";
import { errorHandler, notFound } from "./middleware/errors.js";
dotenv.config();
export function createApp() { const app = express(); app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") || true })); app.use(express.json({ limit: "200kb" })); app.get("/", (req, res) => res.json({ message: "Welcome to AgriCare API", documentation: "/api/health" })); app.use("/api", api); app.use(notFound); app.use(errorHandler); return app; }
