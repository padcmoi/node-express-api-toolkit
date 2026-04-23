import type { Express } from "express";

export type BootstrapInitializer = {
  name: string;
  run: (app: Express) => void | Promise<void>;
};
