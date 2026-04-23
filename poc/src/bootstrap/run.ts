import { logger } from "@naskot/node-express-api-toolkit";
import type { Express } from "express";
import initHardening from "./initializers/53_hardening.js";
import initCompression from "./initializers/54_compression.js";
import initCors from "./initializers/55_cors.js";
import initRateLimit from "./initializers/56_rate_limit.js";
import initMetrics from "./initializers/57_metrics.js";

const initializers = [initHardening, initCompression, initCors, initRateLimit, initMetrics];

export async function runBootstrapInitializers(app: Express) {
  for (const init of initializers) {
    logger.info(`[POC] run initializer: ${init.name}`);
    await init.run(app);
  }
}
