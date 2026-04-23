import type { RedisCredentials } from "../libs/redis/redisShared";

export type RuntimeEnv = "development" | "production" | "test";
export type LoggerLevel = "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";

export type ToolkitConfig = {
  nodeEnv: RuntimeEnv;
  logger: {
    level: LoggerLevel;
    exportFile?: string;
  };
  cors: {
    enabled: boolean;
    origins: string[];
    credentials: boolean;
    maxAge: number;
  };
  killSocketMaxHits: number;
  redisCache: RedisCredentials;
  pm2NodeAppInstance?: string;
};

export type ToolkitConfigInput = Partial<{
  nodeEnv: RuntimeEnv;
  logger: Partial<ToolkitConfig["logger"]>;
  cors: Partial<ToolkitConfig["cors"]>;
  killSocketMaxHits: number;
  redisCache: Partial<ToolkitConfig["redisCache"]>;
  pm2NodeAppInstance: string;
}>;

const DEFAULT_CONFIG: ToolkitConfig = {
  nodeEnv: "development",
  logger: {
    level: "info",
    exportFile: undefined,
  },
  cors: {
    enabled: true,
    origins: ["*"],
    credentials: false,
    maxAge: 86400,
  },
  killSocketMaxHits: 30,
  redisCache: {
    host: "redis_cache",
    port: 6379,
    username: "",
    password: "",
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  },
  pm2NodeAppInstance: undefined,
};

let toolkitConfig: ToolkitConfig = {
  ...DEFAULT_CONFIG,
  logger: { ...DEFAULT_CONFIG.logger },
  cors: { ...DEFAULT_CONFIG.cors },
  redisCache: { ...DEFAULT_CONFIG.redisCache },
};

function normalizeRuntimeEnv(v: unknown) {
  if (v === "production" || v === "test" || v === "development") return v;
  return toolkitConfig.nodeEnv;
}

function normalizeLoggerLevel(v: unknown) {
  if (v === "fatal" || v === "error" || v === "warn" || v === "info" || v === "debug" || v === "trace" || v === "silent") {
    return v;
  }
  return toolkitConfig.logger.level;
}

function sanitizeOrigins(v: unknown) {
  if (!Array.isArray(v)) return toolkitConfig.cors.origins;

  const out = v.map((item) => (typeof item === "string" ? item.trim() : "")).filter((item) => item.length > 0);

  return out.length > 0 ? out : toolkitConfig.cors.origins;
}

function normalizePositiveInt(v: unknown, fallback: number) {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function configureToolkitConfig(input: ToolkitConfigInput) {
  toolkitConfig = {
    ...toolkitConfig,
    ...(input.nodeEnv !== undefined ? { nodeEnv: normalizeRuntimeEnv(input.nodeEnv) } : {}),
    ...(input.killSocketMaxHits !== undefined
      ? { killSocketMaxHits: normalizePositiveInt(input.killSocketMaxHits, toolkitConfig.killSocketMaxHits) }
      : {}),
    ...(input.pm2NodeAppInstance !== undefined ? { pm2NodeAppInstance: input.pm2NodeAppInstance } : {}),
    ...(input.logger
      ? {
          logger: {
            ...toolkitConfig.logger,
            ...(input.logger.level !== undefined ? { level: normalizeLoggerLevel(input.logger.level) } : {}),
            ...(input.logger.exportFile !== undefined ? { exportFile: input.logger.exportFile || undefined } : {}),
          },
        }
      : {}),
    ...(input.cors
      ? {
          cors: {
            ...toolkitConfig.cors,
            ...(input.cors.enabled !== undefined ? { enabled: Boolean(input.cors.enabled) } : {}),
            ...(input.cors.credentials !== undefined ? { credentials: Boolean(input.cors.credentials) } : {}),
            ...(input.cors.maxAge !== undefined
              ? { maxAge: normalizePositiveInt(input.cors.maxAge, toolkitConfig.cors.maxAge) }
              : {}),
            ...(input.cors.origins !== undefined ? { origins: sanitizeOrigins(input.cors.origins) } : {}),
          },
        }
      : {}),
    ...(input.redisCache
      ? {
          redisCache: {
            ...toolkitConfig.redisCache,
            ...(input.redisCache.host !== undefined ? { host: String(input.redisCache.host) } : {}),
            ...(input.redisCache.port !== undefined
              ? { port: normalizePositiveInt(input.redisCache.port, toolkitConfig.redisCache.port) }
              : {}),
            ...(input.redisCache.username !== undefined ? { username: String(input.redisCache.username) } : {}),
            ...(input.redisCache.password !== undefined ? { password: String(input.redisCache.password) } : {}),
            ...(input.redisCache.lazyConnect !== undefined ? { lazyConnect: Boolean(input.redisCache.lazyConnect) } : {}),
            ...(input.redisCache.maxRetriesPerRequest !== undefined
              ? { maxRetriesPerRequest: input.redisCache.maxRetriesPerRequest }
              : {}),
            ...(input.redisCache.enableReadyCheck !== undefined
              ? { enableReadyCheck: Boolean(input.redisCache.enableReadyCheck) }
              : {}),
          },
        }
      : {}),
  };

  return getToolkitConfig();
}

export function resetToolkitConfig() {
  toolkitConfig = {
    ...DEFAULT_CONFIG,
    logger: { ...DEFAULT_CONFIG.logger },
    cors: { ...DEFAULT_CONFIG.cors },
    redisCache: { ...DEFAULT_CONFIG.redisCache },
  };

  return getToolkitConfig();
}

export function getToolkitConfig() {
  return {
    ...toolkitConfig,
    logger: { ...toolkitConfig.logger },
    cors: { ...toolkitConfig.cors },
    redisCache: { ...toolkitConfig.redisCache },
  };
}
