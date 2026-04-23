import { getToolkitConfig } from "./toolkit";

export function getRedisCacheCredentials() {
  return getToolkitConfig().redisCache;
}
