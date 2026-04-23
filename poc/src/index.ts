import { logger } from "@naskot/node-express-api-toolkit";
import express from "express";
import { runBootstrapInitializers } from "./bootstrap/run.js";
import { registerRoutes } from "./routes/index.js";
import { configureApiToolkitService } from "./services/api-toolkit.service.js";

const PORT = Number(process.env.PORT ?? 3015);

async function bootstrap() {
  const app = express();

  configureApiToolkitService();
  app.use(express.json());

  await runBootstrapInitializers(app);
  registerRoutes(app);

  app.listen(PORT, () => {
    logger.info(`[POC] listening on http://127.0.0.1:${PORT}`);
  });
}

void bootstrap();
