import { install } from "@naskot/node-express-api-toolkit";
import type { BootstrapInitializer } from "../types.js";

const init: BootstrapInitializer = {
  name: "54_compression",
  run(app) {
    install.compression(app, {
      enabled: true,
      threshold: 1024,
    });
  },
};

export default init;
