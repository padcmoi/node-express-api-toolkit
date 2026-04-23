import type { Express } from "express";
import helmet from "helmet";
import hpp from "hpp";

export type HardeningOptions = {
  trustProxy: Parameters<Express["set"]>[1];
  helmetEnabled: boolean;
  helmetCspEnabled: boolean;
  hppEnabled: boolean;
  poweredBy?: string;
};

export function installHardening(app: Express, opts: HardeningOptions) {
  app.disable("x-powered-by");
  app.set("trust proxy", opts.trustProxy);

  if (opts.helmetEnabled) {
    app.use(
      helmet({
        contentSecurityPolicy: opts.helmetCspEnabled,
        ...(opts.poweredBy ? { xPoweredBy: false } : {}),
      })
    );
  }

  if (opts.hppEnabled) {
    app.use(hpp());
  }

  if (opts.poweredBy) {
    app.use((_req, res, next) => {
      res.setHeader("X-Powered-By", opts.poweredBy ?? "");
      next();
    });
  }
}
