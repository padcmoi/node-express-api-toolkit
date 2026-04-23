import compression from "compression";
import type { Express } from "express";

export type CompressionOptions = {
  enabled: boolean;
  threshold: number;
};

export function installCompression(app: Express, opts: CompressionOptions) {
  if (!opts.enabled) return;

  app.use(
    compression({
      threshold: opts.threshold,
    })
  );
}
