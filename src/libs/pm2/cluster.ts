import { getToolkitConfig } from "../../config/toolkit";

export function getNodeAppInstance() {
  return getToolkitConfig().pm2NodeAppInstance;
}

export function getPm2Id() {
  const nodeAppInstance = getNodeAppInstance();
  const pm2Id = Number(nodeAppInstance ?? "0");
  return Number.isFinite(pm2Id) ? pm2Id : 0;
}

export function isMasterProcess() {
  const nodeAppInstance = getNodeAppInstance();
  return nodeAppInstance === undefined || nodeAppInstance === "0";
}

export function isWorkerProcess() {
  return !isMasterProcess();
}
