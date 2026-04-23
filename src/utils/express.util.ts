import type { Request } from "express";
import type QueryString from "qs";

export function normalizePathname(p: string) {
  const v = p.trim();
  if (!v) return "";
  if (v === "/") return "/";
  return v.replace(/\/+$/, "");
}

export function queryValueToString(value?: string | QueryString.ParsedQs | (string | QueryString.ParsedQs)[]) {
  if (value === undefined) return "";

  const toScalar = (v: unknown) => {
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (v && typeof v === "object") return JSON.stringify(v);
    return "";
  };

  const objToQuery = (obj: QueryString.ParsedQs) => {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;

      if (Array.isArray(v)) {
        for (const it of v) {
          parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(toScalar(it))}`);
        }
      } else {
        parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(toScalar(v))}`);
      }
    }
    return parts.join("&");
  };

  const one = (v: string | QueryString.ParsedQs) => (typeof v === "string" ? v : objToQuery(v));

  if (Array.isArray(value)) {
    const first = value.at(0);
    return first ? one(first) : "";
  }

  return one(value);
}

export function serializeRequestQuery(req: Request) {
  return Object.entries(req.query)
    .map(([key, value]) => `${key}=${queryValueToString(value)}`)
    .join("&");
}
