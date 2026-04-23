import type { NextFunction, Request, Response } from "express";
import { getToolkitConfig } from "../../config/toolkit";
import { getRemoteIp } from "../../utils/ip.util";
import { logger } from "../logger";
import { RedisCache } from "../redis/redisCache";

export interface ErrorDetails {
  code: string;
  status: number;
  message: string;
  extra: unknown;
  requestId: string | undefined;
  pm2Id: number;
}
type FloodState = { count: number; firstAt: number };

const floodCache = new RedisCache("{FLOOD_KILL_SOCKET}", { defaultTtl: 2 });

const WINDOW_MS = 1500;
const TTL_SECONDS = 2;

function buildFloodKey(req: Request) {
  const ip = getRemoteIp(req) || (req.socket.remoteAddress ?? "unknown");
  const ua = (req.headers["user-agent"] ?? "unknown").toString();
  return `${ip}|${ua}|${req.method}|${req.path}`;
}

export async function killSocket(req: Request, res: Response, errorDetails: ErrorDetails) {
  try {
    const cfg = getToolkitConfig();
    const key = buildFloodKey(req);
    const now = Date.now();

    const prev = await floodCache.getJsonNow<FloodState>(key);

    const state: FloodState =
      prev && typeof prev.count === "number" && typeof prev.firstAt === "number" && now - prev.firstAt <= WINDOW_MS
        ? { count: prev.count + 1, firstAt: prev.firstAt }
        : { count: 1, firstAt: now };

    await floodCache.setJsonNow<FloodState>(key, state, TTL_SECONDS);

    if (state.count < cfg.killSocketMaxHits) {
      if (!res.headersSent) {
        res.setHeader("Connection", "close");
      }

      if (cfg.nodeEnv === "development") {
        logger.warn(errorDetails, "[ERROR HANDLER] FLOOD/LOOP FIRST HIT: RESPONSE CLOSED (NO SOCKET DESTROY)");
      }

      return false;
    }

    logger.warn(errorDetails, "[ERROR HANDLER] INTERNAL FLOOD CONNECTION DETECTED / ACTION: SOCKET RESET");

    req.socket.destroy();

    return true;
  } catch {
    return false;
  }
}

export function middlewarekillOnFlood(opts: { windowMs: number; max: number; maxHop: number }) {
  const store = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();

    const hop = Number(req.headers["x-gp3-hop"] ?? 0);
    if (Number.isFinite(hop) && hop > opts.maxHop) {
      req.socket.destroy();
      return;
    }

    const ip = (req.ip || req.socket.remoteAddress || "unknown").toString();
    const key = `${ip}|${req.method}|${req.path}`;

    const cur = store.get(key);
    if (!cur || cur.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + opts.windowMs });
      next();
      return;
    }

    cur.count += 1;

    if (cur.count > opts.max) {
      req.socket.destroy();
      return;
    }

    next();
  };
}
