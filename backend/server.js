
import { createApp } from "./src/app.js";
import { connectDatabase } from "./src/config/database.js";

const port = Number(process.env.PORT) || 5000;
const app = createApp();

async function start() {
  const database = await connectDatabase();
  app.locals.database = database;
  app.listen(port, () => console.log(`AgriCare API listening on http://localhost:${port} (${database.mode} storage)`));
}

start();

