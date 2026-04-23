import type { Express } from "express";

export function registerRoutes(app: Express) {
  app.get("/", (_req, res) => {
    res.json({ ok: true, message: "node-express-api-toolkit POC" });
  });

  app.get("/hello", (_req, res) => {
    res.json({ hello: "world" });
  });
}
