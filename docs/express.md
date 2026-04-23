# Express Usage

This toolkit is Express-only and is designed to be wired with a single namespace:

- `install.hardening(...)`
- `install.compression(...)`
- `install.cors(...)`
- `install.rateLimit(...)`
- `install.metrics(...)`

Runtime parameters must be injected from your service using `configureToolkitConfig(...)`.
The library does not read `process.env` directly.

## `src/services/api-toolkit.service.ts`

```ts
import type { Express } from "express";
import { configureToolkitConfig, install } from "@naskot/node-express-api-toolkit";

export function installApiToolkit(app: Express) {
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

  install.hardening(app, {
    trustProxy: true,
    helmetEnabled: true,
    helmetCspEnabled: false,
    hppEnabled: true,
    poweredBy: "MyApi",
  });

  install.compression(app, {
    enabled: true,
    threshold: 1024,
  });

  install.cors(app, {
    preflight: /.*/,
    logRules: true,
  });

  install.rateLimit(app, {
    enabled: false,
    points: 100,
    durationSec: 60,
    blockSec: 60,
    bypassPaths: ["/", "/health", "/metrics"],
    ignoreIps: [],
    redisCredentials: null,
    redisPoolName: "REDIS_CACHE",
    redisKeyPrefix: "{EXPRESS_RATE_LIMITER}",
  });

  install.metrics(app, {
    enabled: true,
    path: "/metrics",
    token: "",
  });
}
```

## Starter-style initializer flow

This matches the same bootstrap order used in starter-template:

- `53_hardening`
- `54_compression`
- `55_cors`
- `56_rate_limit`
- `57_metrics`

### `src/bootstrap/initializers/53_hardening.ts`

```ts
import type { Express } from "express";
import { install } from "@naskot/node-express-api-toolkit";

export function initHardening(app: Express) {
  install.hardening(app, {
    trustProxy: true,
    helmetEnabled: true,
    helmetCspEnabled: false,
    hppEnabled: true,
    poweredBy: "MyApi",
  });
}
```

### `src/bootstrap/initializers/54_compression.ts`

```ts
import type { Express } from "express";
import { install } from "@naskot/node-express-api-toolkit";

export function initCompression(app: Express) {
  install.compression(app, {
    enabled: true,
    threshold: 1024,
  });
}
```

### `src/bootstrap/initializers/55_cors.ts`

```ts
import type { Express } from "express";
import { install } from "@naskot/node-express-api-toolkit";

export function initCors(app: Express) {
  install.cors(app, {
    preflight: /.*/,
    logRules: true,
  });
}
```

### `src/bootstrap/initializers/56_rate_limit.ts`

```ts
import type { Express } from "express";
import { install } from "@naskot/node-express-api-toolkit";

export function initRateLimit(app: Express) {
  install.rateLimit(app, {
    enabled: false,
    points: 100,
    durationSec: 60,
    blockSec: 60,
    bypassPaths: ["/", "/health", "/metrics"],
    ignoreIps: [],
    redisCredentials: null,
    redisPoolName: "REDIS_CACHE",
    redisKeyPrefix: "{EXPRESS_RATE_LIMITER}",
  });
}
```

### `src/bootstrap/initializers/57_metrics.ts`

```ts
import type { Express } from "express";
import { install } from "@naskot/node-express-api-toolkit";

export function initMetrics(app: Express) {
  install.metrics(app, {
    enabled: true,
    path: "/metrics",
    token: "",
  });
}
```
