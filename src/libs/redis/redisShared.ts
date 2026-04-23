import type { Request } from "express";
import type { CommonRedisOptions } from "ioredis";
import Redis from "ioredis";
import { createHash } from "node:crypto";
import { toSnakeCase } from "../../utils/string.util";
import { logger } from "../logger";

export type Codec<T> = {
  encode: (value: T) => string;
  decode: (raw: string) => T;
};

export interface RedisCredentials extends CommonRedisOptions {
  host: string;
  port: number;
  username: string;
  password: string;
}

export type RedisPoolEntry = {
  client: Redis;
  connectOnce: Promise<void> | null;
};

export class RedisPool {
  private readonly pool = new Map<string, RedisPoolEntry>();
  private readonly prefix: string;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  private readonly poolKey = (c: RedisCredentials) => {
    return `${c.host}:${c.port}:${c.username ?? ""}:${c.password ?? ""}:${c.lazyConnect ? "1" : "0"}`;
  };

  public readonly getOrCreateEntry = (creds: RedisCredentials) => {
    const k = this.poolKey(creds);
    const existing = this.pool.get(k);
    if (existing) return existing;

    const client = new Redis(creds);
    client.on("error", () => {
      // keep silent: logger is handled where needed
    });

    const entry: RedisPoolEntry = { client, connectOnce: null };
    this.pool.set(k, entry);
    return entry;
  };

  public readonly ensureConnected = async (entry: RedisPoolEntry, label?: string) => {
    if (entry.client.status === "ready") return;

    if (!entry.connectOnce) {
      entry.connectOnce = (async () => {
        await entry.client.connect();
        logger.info(`[${this.prefix}] ${label ?? ""} connected`);
      })().catch((e: unknown) => {
        entry.connectOnce = null;
        logger.error({ error: e }, `[${this.prefix}] ${label ?? ""} connect error`);
        throw e;
      });
    }

    await entry.connectOnce;
  };

  public readonly buildVariantFromParamsQuery = (req: Request) => {
    const params = req.params ?? {};
    const query = req.query ?? {};
    const hash = createHash("md5").update(req.url).update(JSON.stringify(params)).update(JSON.stringify(query)).digest("hex");

    return `${toSnakeCase(req.baseUrl)}_${hash}`;
  };

  public readonly buildVariantFromName = (name: string) => {
    return `${createHash("md5").update(name).digest("hex")}`;
  };
}
