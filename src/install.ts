import type { Express } from "express";
import type { PathParams } from "express-serve-static-core";
import { installCompression, type CompressionOptions } from "./libs/express/compression";
import { corsMiddleware, corsPreflight, corsRules } from "./libs/express/corsPolicy";
import { installHardening, type HardeningOptions } from "./libs/express/hardening";
import { installMetrics, type MetricsOptions } from "./libs/express/metrics";
import { installRateLimit, type RateLimitOptions } from "./libs/express/rateLimit";

export type InstallCorsOptions = {
  preflight?: false | PathParams;
  logRules?: boolean;
};

function installCors(app: Express, options: InstallCorsOptions = {}) {
  if (options.logRules) {
    corsRules();
  }

  app.use(corsMiddleware);

  if (options.preflight !== false) {
    app.options(options.preflight ?? /.*/, corsPreflight);
  }
}

export const install = {
  compression(app: Express, options: CompressionOptions) {
    installCompression(app, options);
  },

  hardening(app: Express, options: HardeningOptions) {
    installHardening(app, options);
  },

  metrics(app: Express, options: MetricsOptions) {
    installMetrics(app, options);
  },

  rateLimit(app: Express, options: RateLimitOptions) {
    installRateLimit(app, options);
  },

  cors(app: Express, options?: InstallCorsOptions) {
    installCors(app, options);
  },
};
