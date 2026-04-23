import { configureToolkitConfig } from "@naskot/node-express-api-toolkit";

export function configureApiToolkitService() {
  configureToolkitConfig({
    nodeEnv: "development",
    logger: {
      level: "info",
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
    pm2NodeAppInstance: "0",
  });
}
