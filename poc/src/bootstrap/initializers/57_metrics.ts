import { install } from "@naskot/node-express-api-toolkit";
import type { BootstrapInitializer } from "../types.js";

const init: BootstrapInitializer = {
  name: "57_metrics",
  run(app) {
    install.metrics(app, {
      enabled: true,
      path: "/metrics",
      token: "",
    });
  },
};

export default init;
