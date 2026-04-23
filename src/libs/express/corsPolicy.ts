import cors, { type CorsOptions, type CorsOptionsDelegate } from "cors";
import type { Request } from "express";
import { getToolkitConfig } from "../../config/toolkit";
import { logger } from "../logger";

function matchWildcardOrigin(origin: string, patterns: readonly string[]) {
  for (const p of patterns) {
    if (!p.includes("*")) continue;

    const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    const re = new RegExp(`^${escaped}$`, "i");

    if (re.test(origin)) return true;
  }
  return false;
}

const delegate: CorsOptionsDelegate<Request> = (req, callback) => {
  const cfg = getToolkitConfig().cors;
  const allowAll = cfg.origins.includes("*");

  if (!cfg.enabled) {
    callback(null, { origin: false });
    return;
  }

  const origin = req.header("Origin");

  if (!origin) {
    callback(null, { origin: true });
    return;
  }

  const allowed = allowAll || cfg.origins.includes(origin) || matchWildcardOrigin(origin, cfg.origins);

  const opts: CorsOptions = {
    origin: allowed,
    credentials: cfg.credentials,
    maxAge: Number.isFinite(cfg.maxAge) ? cfg.maxAge : 86400,
  };

  callback(null, opts);
};

export const corsMiddleware = cors(delegate);
export const corsPreflight = cors(delegate);

export function corsRules() {
  const cfg = getToolkitConfig().cors;
  const rules = {
    CORS_CREDENTIALS: cfg.credentials,
    CORS_ENABLED: cfg.enabled,
    CORS_MAX_AGE: cfg.maxAge,
    CORS_ORIGINS: cfg.origins,
    ALLOW_ALL: cfg.origins.includes("*"),
  };

  logger.info(
    `[CORS] enabled=${String(rules.CORS_ENABLED)} credentials=${String(rules.CORS_CREDENTIALS)} maxAge=${String(
      rules.CORS_MAX_AGE
    )} allowAll=${String(rules.ALLOW_ALL)} origins=${String(rules.CORS_ORIGINS)}`
  );
}
