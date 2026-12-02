import { getWeather } from "../services/weatherService.js";

export async function getLocalWeather(req, res, next) {
  try {
    res.json(await getWeather(req.body));
  } catch (error) {
    next(error);
  }
}
