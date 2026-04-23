import type { Request } from "express";
import { isIP } from "net";
import os from "os";

export function getServerIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    const entries = ifaces[name];
    if (!entries) continue;

    for (const iface of entries) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "127.0.0.1";
}

export function getRemoteIp(req: Request) {
  const forwarded = req.headers["x-forwarded-for"];
  const realIp = req.headers["x-real-ip"];

  const remoteAddr =
    (typeof forwarded === "string" && forwarded.split(",")[0].trim()) ||
    (typeof realIp === "string" && realIp) ||
    req.socket?.remoteAddress ||
    "";

  let remoteNormalized = remoteAddr;

  if (remoteNormalized.startsWith("::ffff:")) {
    remoteNormalized = remoteNormalized.replace(/^::ffff:/, "");
  }

  if (remoteNormalized === "::1" || remoteNormalized === "0:0:0:0:0:0:0:1") {
    remoteNormalized = "127.0.0.1";
  }

  return remoteNormalized;
}

export function isValidIp(ip?: string) {
  if (!ip) return false;
  return /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/.test(ip.trim());
}

export function cleanRemoteIp(input?: string) {
  if (!input) return "";
  const first = input.split(",")[0]?.trim() ?? "";
  const v = first.startsWith("::ffff:") ? first.slice("::ffff:".length) : first;
  const m = /^(\d+\.\d+\.\d+\.\d+):\d+$/.exec(v);
  return m ? m[1] : v;
}

export function ipv4ToInt(ip: string) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;

  const a = Number(parts[0]);
  const b = Number(parts[1]);
  const c = Number(parts[2]);
  const d = Number(parts[3]);

  if (!Number.isInteger(a) || a < 0 || a > 255) return null;
  if (!Number.isInteger(b) || b < 0 || b > 255) return null;
  if (!Number.isInteger(c) || c < 0 || c > 255) return null;
  if (!Number.isInteger(d) || d < 0 || d > 255) return null;

  return ((a << 24) >>> 0) + (b << 16) + (c << 8) + d;
}

export function isIpv4InCidr(ip: string, cidr: string) {
  const [base, maskStr] = cidr.split("/");
  const mask = Number(maskStr);
  if (!base || !Number.isInteger(mask) || mask < 0 || mask > 32) return false;

  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base);
  if (ipInt === null || baseInt === null) return false;

  const maskBits = mask === 0 ? 0 : (~((1 << (32 - mask)) - 1) >>> 0) >>> 0;
  return (ipInt & maskBits) === (baseInt & maskBits);
}

export function isIpAllowed(remoteIp: string, opts: { allowedIps?: readonly string[]; allowedCidrs?: readonly string[] }) {
  const ip = cleanRemoteIp(remoteIp);
  if (!ip) return false;

  const ipKind = isIP(ip);
  if (ipKind === 0) return false;

  const allowedIps = opts.allowedIps ?? [];
  if (allowedIps.some((x) => cleanRemoteIp(x) === ip)) return true;

  const allowedCidrs = opts.allowedCidrs ?? [];
  if (ipKind === 4) {
    if (allowedCidrs.some((c) => c.includes(".") && isIpv4InCidr(ip, c))) return true;
  }

  return false;
}
