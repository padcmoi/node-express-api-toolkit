import type { Express, NextFunction, Request, Response } from "express";
import { RateLimiterMemory, RateLimiterRedis } from "rate-limiter-flexible";
import { normalizePathname } from "../../utils/express.util";
import { getRemoteIp, isIpAllowed, isValidIp } from "../../utils/ip.util";
import { logger } from "../logger";
import { RedisPool, type RedisCredentials } from "../redis/redisShared";

export type RateLimitOptions = {
  enabled: boolean;
  points: number;
  durationSec: number;
  blockSec: number;
  bypassPaths: readonly string[];
  ignoreIps: readonly string[];
  redisCredentials: RedisCredentials | null;
  redisPoolName: string;
  redisKeyPrefix: string;
};

type LimiterMode = "redis-cache" | "memory";
type BypassRule = { kind: "all" } | { kind: "exact"; value: string } | { kind: "prefix"; value: string };

function ruleToPath(rule: string) {
  const r = rule.trim();
  if (!r) return "";

  if (r.startsWith("http://") || r.startsWith("https://")) {
    try {
      return normalizePathname(new URL(r).pathname);
    } catch {
      return normalizePathname(r);
    }
  }

  return normalizePathname(r);
}

function compileBypassRules(bypassPaths: readonly string[]) {
  const rules: BypassRule[] = [];

  for (const rawRule of bypassPaths) {
    const raw = rawRule.trim();
    if (!raw) continue;

    if (raw === "*") {
      rules.push({ kind: "all" });
      continue;
    }

    if (raw.endsWith("/*")) {
      const prefix = ruleToPath(raw.slice(0, -2));
      if (!prefix) continue;
      rules.push({ kind: "prefix", value: prefix });
      continue;
    }

    const exact = ruleToPath(raw);
    if (!exact) continue;
    rules.push({ kind: "exact", value: exact });
  }

  return rules;
}

function shouldBypass(pathname: string, rules: readonly BypassRule[]) {
  const path = normalizePathname(pathname);

  for (const r of rules) {
    if (r.kind === "all") return true;

    if (r.kind === "exact") {
      if (path === r.value) return true;
      continue;
    }

    if (path === r.value || path.startsWith(r.value + "/")) return true;
  }

  return false;
}

function getMsBeforeNext(v: unknown) {
  if (!v || typeof v !== "object") return null;
  if (!("msBeforeNext" in v)) return null;

  const ms = (v as Record<string, unknown>).msBeforeNext;

  if (typeof ms !== "number") return null;
  if (!Number.isFinite(ms)) return null;

  return ms;
}

export function installRateLimit(app: Express, opts: RateLimitOptions) {
  if (!opts.enabled) {
    return;
  }

  const memoryFallback = new RateLimiterMemory({
    points: opts.points,
    duration: opts.durationSec,
    blockDuration: opts.blockSec,
  });

  const cachePool = new RedisPool(opts.redisPoolName);
  const { getOrCreateEntry, ensureConnected } = cachePool;

  let redisLimiter: RateLimiterRedis | null = null;
  let redisInitTried = false;
  let lastMode: LimiterMode | null = null;

  async function getRedisClient(label?: string) {
    if (!opts.redisCredentials) {
      throw new Error("redisCredentials is null");
    }
    const entry = getOrCreateEntry(opts.redisCredentials);
    await ensureConnected(entry, label ?? "RATE_LIMIT");
    return entry.client;
  }

  async function getLimiter() {
    if (redisLimiter) return { limiter: redisLimiter, mode: "redis-cache" as const };

    if (redisInitTried) return { limiter: memoryFallback, mode: "memory" as const };
    redisInitTried = true;

    try {
      const client = await getRedisClient("RATE_LIMIT");

      redisLimiter = new RateLimiterRedis({
        storeClient: client,
        keyPrefix: opts.redisKeyPrefix,
        points: opts.points,
        duration: opts.durationSec,
        blockDuration: opts.blockSec,
        insuranceLimiter: memoryFallback,
      });

      return { limiter: redisLimiter, mode: "redis-cache" as const };
    } catch (e: unknown) {
      logger.warn({ error: e }, "[RATE_LIMIT] redis-cache unavailable => fallback memory");
      return { limiter: memoryFallback, mode: "memory" as const };
    }
  }

  const bypassRules = compileBypassRules(opts.bypassPaths);

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method === "OPTIONS" || shouldBypass(req.path, bypassRules)) {
      next();
      return;
    }

    const ip = getRemoteIp(req);

    if (isIpAllowed(ip, { allowedIps: opts.ignoreIps, allowedCidrs: opts.ignoreIps })) {
      next();
      return;
    }

    const { limiter, mode } = await getLimiter();

    if (lastMode !== mode) {
      lastMode = mode;
      logger.info(`[RATE_LIMIT] mode=${mode}`);
    }

    const key = isValidIp(ip) ? `ip:${ip}` : "ip:unknown";

    try {
      await limiter.consume(key, 1);
      next();
    } catch (e: unknown) {
      const ms = getMsBeforeNext(e);
      if (ms !== null) {
        const retryAfterSec = Math.max(1, Math.ceil(ms / 1000));
        res.setHeader("Retry-After", String(retryAfterSec));
      }

      res.status(429).json({ error: "Too many requests" });
    }
  });
}
