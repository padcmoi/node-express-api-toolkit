import { install } from "@naskot/node-express-api-toolkit";
import type { BootstrapInitializer } from "../types.js";

const init: BootstrapInitializer = {
  name: "55_cors",
  run(app) {
    install.cors(app, {
      preflight: /.*/,
      logRules: true,
    });
  },
};

export default init;
