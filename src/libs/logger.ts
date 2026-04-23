import type { Request } from "express";
import path from "node:path";
import pino, { type Logger, multistream } from "pino";
import pretty from "pino-pretty";
import { getToolkitConfig } from "../config/toolkit";
import { dateISO, dateNowMs } from "../utils/datetime.util";
import { fs } from "../utils/filestorage.util";
import { getPm2Id, isMasterProcess } from "./pm2/cluster";

type LogLevel = "info" | "warn" | "error" | "debug" | "trace" | "fatal";

function createRuntimeLogger() {
  const cfg = getToolkitConfig();
  const pm2Id = getPm2Id();

  const prettyStream = pretty({
    singleLine: true,
    colorize: true,
    translateTime: "SYS:standard",
    hideObject: false,
    messageFormat: `${pm2Id == 0 ? `\x1b[36m[PM2: ${pm2Id}]` : `\x1b[35m[PM2: ${pm2Id}]`} \x1b[33m{levelLabel}: {msg} {props}\x1b[0m`,
  });

  const exportFile = cfg.logger.exportFile;

  const streams = multistream([
    { stream: prettyStream },
    ...(exportFile
      ? [
          {
            stream: pretty({
              singleLine: true,
              colorize: false,
              translateTime: "SYS:standard",
              hideObject: false,
              messageFormat: `[PM2: ${pm2Id}] {levelLabel}: {msg} {props}`,
              destination: exportFile,
              mkdir: true,
              append: true,
            }),
          },
        ]
      : []),
  ]);

  return pino({ level: cfg.logger.level }, streams);
}

function runtimeLoggerKey() {
  const cfg = getToolkitConfig();
  return `${cfg.logger.level}|${cfg.logger.exportFile ?? ""}|${getPm2Id()}`;
}

let loggerKey = runtimeLoggerKey();
export let pinoGenericLogger: Logger = createRuntimeLogger();

function ensureLogger() {
  const nextKey = runtimeLoggerKey();
  if (nextKey === loggerKey) return pinoGenericLogger;

  pinoGenericLogger = createRuntimeLogger();
  loggerKey = nextKey;

  return pinoGenericLogger;
}

export const logger = {
  info(...args: Parameters<Logger["info"]>) {
    ensureLogger().info(...args);
  },
  warn(...args: Parameters<Logger["warn"]>) {
    ensureLogger().warn(...args);
  },
  error(...args: Parameters<Logger["error"]>) {
    ensureLogger().error(...args);
  },
  debug(...args: Parameters<Logger["debug"]>) {
    ensureLogger().debug(...args);
  },
  trace(...args: Parameters<Logger["trace"]>) {
    ensureLogger().trace(...args);
  },
  fatal(...args: Parameters<Logger["fatal"]>) {
    ensureLogger().fatal(...args);
  },
};

export function logInternalError(req: Request | undefined, err: unknown, context?: Record<string, unknown>) {
  const requestId =
    req && "id" in req && typeof (req as Record<string, unknown>).id === "string"
      ? ((req as Record<string, unknown>).id as string)
      : undefined;

  logger.error(
    { err, ...(req && { method: req.method, url: req.originalUrl || req.url, requestId }), ...(context || {}) },
    "Internal application error"
  );
}

export function logFatalError(err: unknown, context?: Record<string, unknown>) {
  logger.fatal({ err, ...(context || {}) }, "Fatal application error");
}

export function logMasterOnly(m: string, t: "info" | "warn" | "error" = "info") {
  if (!isMasterProcess()) return false;

  const msg = `${t === "warn" ? "\x1b[33m" : t === "error" ? "\x1b[31m" : ""}${m}${t === "info" ? "" : "\x1b[0m"}`;

  if (t === "warn") {
    console.warn(msg);
    return true;
  }

  if (t === "error") {
    console.error(msg);
    return true;
  }

  console.info(msg);
  return true;
}

export function loggerMasterOnly(m: string, t: LogLevel = "info") {
  if (!isMasterProcess()) return;
  logger[t](m);
}

export function purgeOldPinoInstanceExportLogs({ MAX_AGE_MS, keptOldLogs }: { MAX_AGE_MS: number; keptOldLogs?: boolean }) {
  try {
    const filePath = getToolkitConfig().logger.exportFile;
    if (!filePath) return;
    if (!fs.existsSync(filePath)) return;

    const data = fs.readFileSync(filePath, "utf8");
    if (!data.trim()) return;

    const lines = data.split("\n");
    const now = dateNowMs();

    const headerRe = /^\[(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d{3})?) ([+-]\d{4})\]/u;

    const kept: string[] = [];
    const removed: string[] = [];

    let sawHeader = false;
    let keepCurrent = true;

    let currentEntry: string[] = [];

    function flushCurrent() {
      if (currentEntry.length === 0) return;

      const target = !sawHeader ? kept : keepCurrent ? kept : removed;
      target.push(...currentEntry);
      currentEntry = [];
    }

    for (const line of lines) {
      if (line === "") {
        currentEntry.push(line);
        continue;
      }

      const m = headerRe.exec(line);

      if (m) {
        flushCurrent();

        sawHeader = true;

        const d = m[1];
        const t = m[2];
        const off = m[3];
        const tz = `${off.slice(0, 3)}:${off.slice(3)}`;
        const iso = `${d}T${t}${tz}`;
        const tsMs = Date.parse(iso);

        keepCurrent = Number.isNaN(tsMs) ? true : now - tsMs <= MAX_AGE_MS;

        currentEntry.push(line);
        continue;
      }

      currentEntry.push(line);
    }

    flushCurrent();

    const keptOut = kept.length ? `${kept.join("\n")}\n` : "";
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, keptOut);
    fs.renameSync(tmpPath, filePath);

    if (keptOldLogs && removed.length) {
      const today = dateISO().slice(0, 10);
      const dir = path.dirname(filePath);
      const base = path.basename(filePath);

      const archiveDir = path.join(dir, "archives");
      if (!fs.existsSync(archiveDir)) {
        fs.mkdirSync(archiveDir, { recursive: true });
      }

      const archivePath = path.join(archiveDir, `${base}.${today}.log`);
      const removedOut = `${removed.join("\n")}\n`;

      if (fs.existsSync(archivePath)) {
        fs.appendFileSync(archivePath, removedOut);
      } else {
        fs.writeFileSync(archivePath, removedOut);
      }

      logger.info(`[pinoExport] Purged old logs, archived removed entries to ${archivePath} (${dateISO()})`);
      return;
    }

    logger.info(`[pinoExport] Purged old logs (${dateISO()})`);
  } catch (err) {
    logger.error({ error: err }, "[pinoExport] purgeOldPinoInstanceExportLogs error:");
  }
}

export function purgeOldPinoInstanceExportArchives({ MAX_AGE_MS }: { MAX_AGE_MS: number }) {
  try {
    const filePath = getToolkitConfig().logger.exportFile;
    if (!filePath) return;

    const archiveDir = path.join(path.dirname(filePath), "archives");
    if (!fs.existsSync(archiveDir)) return;

    const files = fs.readdirSync(archiveDir);

    for (const name of files) {
      const m = /^.+\.(\d{4}-\d{2}-\d{2})\.log$/u.exec(name);
      if (!m) continue;

      const day = m[1];
      const ts = Date.parse(`${day}T00:00:00.000Z`);
      if (Number.isNaN(ts)) continue;

      if (dateNowMs() - ts > MAX_AGE_MS) {
        fs.unlinkSync(path.join(archiveDir, name));
      }
    }
  } catch (err) {
    logger.error({ error: err }, "[pinoExport] purgeOldPinoInstanceExportArchives error:");
  }
}
