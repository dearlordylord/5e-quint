import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const real = await import(pathToFileURL(process.env.ORACLE_REAL_ENGINE).href);
const configuration = JSON.parse(process.env.ORACLE_HANG_CONFIGURATION ?? "{}");
let job;
process.on("message", (message) => { if (message?.type === "job") job = message; });

function hang(branch, detail = {}) {
  if (configuration.branch !== branch || fs.existsSync(configuration.marker)) return;
  fs.writeFileSync(configuration.marker, JSON.stringify({ branch, job: job?.id, ...detail }));
  for (;;) {} // Deliberately blocks the worker event loop; only the real parent can stop it.
}
hang("before-ready");

export const { cc, types, gameFacts } = real;
export const sdk = {
  ...real.sdk,
  battleSessionFromSheets(input) {
    hang("open");
    return real.sdk.battleSessionFromSheets(input);
  },
};
export const br = {
  ...real.br,
  settleBattleRuntimeTransaction(input) {
    const current = JSON.parse(fs.readFileSync(path.join(job.checkpointDir, "current.json"), "utf8"));
    const operation = current.pendingOperation;
    const detail = { mode: current.mode, line: current.pendingLine, operation, acceptedOperations: current.acceptedOperations };
    if (configuration.trace) fs.appendFileSync(configuration.trace, `${JSON.stringify({ ...detail, subject: input.operation.subject?.command, fills: input.operation.fills?.map((fill) => fill.kind) })}\n`);
    if (current.mode === "proposal" && operation && !operation.automatic) {
      hang("proposal", detail);
      if (current.pendingLine?.index >= 2 && current.acceptedOperations.some((accepted) => accepted.lineIndex === 1)) hang("accepted-fill", detail);
    }
    if (current.mode === "proposal" && operation?.automatic && current.acceptedOperations.length) hang("automatic", detail);
    if (current.mode === "lines") hang("commit", detail);
    return real.br.settleBattleRuntimeTransaction(input);
  },
};
