import type { Express, NextFunction, Request, Response } from "express";
import client from "prom-client";

export type MetricsOptions = {
  enabled: boolean;
  path: string;
  token: string;
};

export function installMetrics(app: Express, opts: MetricsOptions) {
  if (!opts.enabled) return;

  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });

  const httpDuration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "path", "status"],
    registers: [registry],
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === opts.path) {
      next();
      return;
    }

    const end = httpDuration.startTimer();

    res.on("finish", () => {
      end({
        method: req.method,
        path: req.path,
        status: String(res.statusCode),
      });
    });

    next();
  });

  app.get(opts.path, async (req: Request, res: Response) => {
    if (opts.token) {
      const auth = (req.header("Authorization") ?? "").trim();
      if (auth !== `Bearer ${opts.token}`) {
        res.status(401).send("Unauthorized");
        return;
      }
    }

    res.setHeader("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  });
}
