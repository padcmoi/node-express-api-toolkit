import { install } from "@naskot/node-express-api-toolkit";
import type { BootstrapInitializer } from "../types.js";

const init: BootstrapInitializer = {
  name: "56_rate_limit",
  run(app) {
    install.rateLimit(app, {
      enabled: false,
      points: 30,
      durationSec: 60,
      blockSec: 60,
      bypassPaths: ["/", "/hello", "/metrics"],
      ignoreIps: [],
      redisCredentials: null,
      redisPoolName: "REDIS_CACHE",
      redisKeyPrefix: "{EXPRESS_RATE_LIMITER}",
    });
  },
};

export default init;
