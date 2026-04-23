import { install } from "@naskot/node-express-api-toolkit";
import type { BootstrapInitializer } from "../types.js";

const init: BootstrapInitializer = {
  name: "53_hardening",
  run(app) {
    install.hardening(app, {
      trustProxy: true,
      helmetEnabled: true,
      helmetCspEnabled: false,
      hppEnabled: true,
      poweredBy: "Toolkit-POC",
    });
  },
};

export default init;
