import type { Request } from "express";
import { getRedisCacheCredentials } from "../../config/redis";
import { logger } from "../logger";
import type { Codec, RedisCredentials, RedisPoolEntry } from "./redisShared";
import { RedisPool } from "./redisShared";

const { getOrCreateEntry, ensureConnected, buildVariantFromParamsQuery, buildVariantFromName } = new RedisPool("REDIS_CACHE");

export class RedisCache {
  private static readonly defaultJsonCodec: Codec<unknown> = {
    encode: (v) => JSON.stringify(v),
    decode: (raw) => JSON.parse(raw) as unknown,
  };

  private readonly namespace: string;
  private readonly entry: RedisPoolEntry;
  private readonly defaultTtl: number;
  private readonly ttlMax: number;

  constructor(
    namespace: string,
    opts?: {
      credentials?: RedisCredentials;
      defaultTtl?: number;
      ttlMax?: number;
    }
  ) {
    const v = namespace.trim();
    if (!v) throw new Error("[REDIS_CACHE] namespace is required");

    this.namespace = v;

    const creds = opts?.credentials ?? getRedisCacheCredentials();
    this.entry = getOrCreateEntry(creds);

    this.defaultTtl = opts?.defaultTtl ?? 300;
    this.ttlMax = opts?.ttlMax ?? 300;

    if (opts?.ttlMax === undefined && opts?.defaultTtl !== undefined && opts?.defaultTtl > 300) {
      this.ttlMax = opts.defaultTtl + 5;
    }

    if (this.defaultTtl <= 0) throw new Error("[REDIS_CACHE] defaultTtl must be > 0");
    if (this.ttlMax <= 0) throw new Error("[REDIS_CACHE] ttlMax must be > 0");
    if (this.defaultTtl > this.ttlMax) throw new Error("[REDIS_CACHE] defaultTtl cannot exceed ttlMax");
  }

  key(...parts: string[]) {
    const safe = parts.filter((p) => p.trim().length > 0).map((p) => p.replace(/\s+/g, "_"));
    return [this.namespace, ...safe].join(":");
  }

  private assertTtl(ttl: number) {
    if (!Number.isFinite(ttl) || ttl <= 0) {
      throw new Error("[REDIS_CACHE] ttl must be a positive number");
    }
    if (ttl > this.ttlMax) {
      throw new Error(`[REDIS_CACHE] ttl must be <= ${this.ttlMax}s`);
    }
  }

  private getCodec<T>(codec?: Codec<T>) {
    return codec ?? (RedisCache.defaultJsonCodec as Codec<T>);
  }

  async get<T>(name: string, opts?: { codec?: Codec<T> }) {
    await ensureConnected(this.entry, this.namespace);

    const k = this.key(name);
    const raw = await this.entry.client.get(k);
    if (!raw) return null;

    const codec = this.getCodec(opts?.codec);

    try {
      return codec.decode(raw);
    } catch {
      return null;
    }
  }

  async set<T>(name: string, value: T, opts?: { codec?: Codec<T>; ttl?: number }) {
    await ensureConnected(this.entry, this.namespace);

    const ttl = opts?.ttl ?? this.defaultTtl;
    this.assertTtl(ttl);

    const codec = this.getCodec(opts?.codec);

    const k = this.key(name);
    await this.entry.client.set(k, codec.encode(value), "EX", ttl);
  }

  async setJsonNow<T>(name: string, value: T, ttl?: number) {
    const t = ttl ?? this.defaultTtl;

    try {
      await this.set(name, value, { ttl: t });
    } catch {
      // best effort
    }
  }

  async getJsonNow<T>(name: string) {
    return this.get<T>(name);
  }

  async del(name: string) {
    await ensureConnected(this.entry, this.namespace);
    await this.entry.client.del(this.key(name));
  }

  private readonly setBestEffort = async <T>(name: string, value: T, opts: { codec?: Codec<T>; ttl?: number }) => {
    try {
      await this.set(name, value, opts);

      const ttl = opts?.ttl ?? this.defaultTtl;
      logger.info(`[REDIS_CACHE] Cached namespace=${this.namespace} key=${name} ttl=${ttl}`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);

      if (msg.includes("OOM") || msg.includes("maxmemory") || msg.includes("evict") || msg.includes("memory")) {
        logger.warn(`[REDIS_CACHE] write skipped (pressure) namespace=${this.namespace} key=${name} msg=${msg}`);
        return;
      }

      logger.warn(`[REDIS_CACHE] write skipped namespace=${this.namespace} key=${name} msg=${msg}`);
    }
  };

  private async getCacheIfExists<T>(
    name: string,
    opts: {
      ttl?: number;
      compute: () => Promise<T>;
      codec?: Codec<T>;
      cacheNull?: boolean;
    }
  ) {
    const cached = await this.get<T>(name, { codec: opts.codec });
    if (cached !== null) return cached;

    const value = await opts.compute();

    if (value === null || value === undefined) {
      if (opts.cacheNull) {
        await this.setBestEffort<T>(name, value, { codec: opts.codec, ttl: opts.ttl });
      }
      return value as T;
    }

    await this.setBestEffort<T>(name, value, { codec: opts.codec, ttl: opts.ttl });
    return value;
  }

  private async getJsonCacheIfExists<T>(name: string, compute: () => Promise<T>, ttl?: number) {
    return this.getCacheIfExists<T>(name, { compute, ttl });
  }

  async getJsonCacheByReq<T>(name: string, req: Request, compute: () => Promise<T>, ttl?: number) {
    const variant = buildVariantFromParamsQuery(req);
    return this.getJsonCacheIfExists<T>(`${name}:${variant}`, compute, ttl);
  }

  async getJsonCacheByKey<T>(name: string, key: string, compute: () => Promise<T>, ttl?: number) {
    return this.getJsonCacheIfExists<T>(`${name}:{KEY}:${buildVariantFromName(key)}`, compute, ttl);
  }

  async clearCaches(...names: string[]) {
    await ensureConnected(this.entry, this.namespace);
    if (names.length === 0) return;

    const keys = (
      await Promise.all(names.map(async (n) => [this.key(n), ...(await this.entry.client.keys(this.key(`${n}:*`)))]))
    ).flat();

    await this.entry.client.del(...keys);
  }
}
