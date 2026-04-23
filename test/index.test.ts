import { describe, expect, it } from "vitest";
import {
  configureToolkitConfig,
  getToolkitConfig,
  install,
  killSocket,
  logger,
  middlewarekillOnFlood,
  resetToolkitConfig,
} from "../src/index";

describe("package exports", () => {
  it("exports express toolkit helpers", () => {
    expect(typeof install).toBe("object");
    expect(typeof install.compression).toBe("function");
    expect(typeof install.hardening).toBe("function");
    expect(typeof install.metrics).toBe("function");
    expect(typeof install.rateLimit).toBe("function");
    expect(typeof install.cors).toBe("function");

    expect(typeof killSocket).toBe("function");
    expect(typeof middlewarekillOnFlood).toBe("function");

    expect(typeof logger.info).toBe("function");
    expect(typeof logger.warn).toBe("function");
    expect(typeof logger.error).toBe("function");
  });

  it("supports runtime config injection", () => {
    resetToolkitConfig();
    configureToolkitConfig({
      cors: {
        origins: ["https://example.com"],
      },
      killSocketMaxHits: 50,
    });

    const cfg = getToolkitConfig();
    expect(cfg.cors.origins).toEqual(["https://example.com"]);
    expect(cfg.killSocketMaxHits).toBe(50);
  });
});
