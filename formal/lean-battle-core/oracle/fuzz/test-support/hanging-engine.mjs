import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const real = await import(pathToFileURL(process.env.ORACLE_REAL_ENGINE).href);
const configuration = JSON.parse(process.env.ORACLE_HANG_CONFIGURATION ?? "{}");
let job;
process.on("message", (message) => { if (message?.type === "job") job = message; });
const record = () => job ? JSON.parse(fs.readFileSync(path.join(job.checkpointDir, "current.json"), "utf8")) : null;

function hang(branch, detail = {}) {
  if (configuration.branch !== branch || fs.existsSync(configuration.marker)) return;
  fs.writeFileSync(configuration.marker, JSON.stringify({ branch, job: job?.id, ...detail }));
  for (;;) {} // Deliberately blocks the worker event loop; only the real parent can stop it.
}
hang("before-ready");
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  rename(from, to);
  if (configuration.branch === "committed-before-end" && path.basename(to) === "current.json") {
    const current = record();
    if (current.candidateCommitted) hang("committed-before-end", { current });
  }
};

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
  snapshotBattle(state) {
    const current = record();
    if (current?.state === "idle" && current.phase === "command-selection") {
      if (current.snapshot.steps.length === 1) hang("selection", { current });
      if (current.snapshot.result.refused === 1) hang("after-refusal", { current });
      if (current.snapshot.result.found.length === 1) hang("after-finding", { current });
    }
    return real.br.snapshotBattle(state);
  },
  settleBattleRuntimeTransaction(input) {
    const current = record();
    const operation = current.pendingOperation;
    const detail = { mode: current.mode, line: current.pendingLine, operation, acceptedOperations: current.acceptedOperations };
    if (configuration.trace) fs.appendFileSync(configuration.trace, `${JSON.stringify({ ...detail, subject: input.operation.subject?.command, fills: input.operation.fills?.map((fill) => fill.kind) })}\n`);
    if (current.mode === "proposal" && operation && !operation.automatic) {
      hang("proposal", detail);
      if (current.pendingLine?.index >= 2 && current.acceptedOperations.some((accepted) => accepted.lineIndex === 1)) hang("accepted-fill", detail);
    }
    if (current.mode === "proposal" && operation?.automatic && input.operation.subject?.command === "executeCompelledGrovel" && current.acceptedOperations.length) hang("automatic", detail);
    if (current.mode === "lines") hang("commit", detail);
    if (configuration.branch === "after-refusal" && current.state === "active" && current.mode !== "setup" && !fs.existsSync(configuration.marker) && input.operation.kind === "ordinarySubject") return real.br.settleBattleRuntimeTransaction({ ...input, operation: { ...input.operation, subject: { ...input.operation.subject, actorId: "skeleton" } } });
    const result = real.br.settleBattleRuntimeTransaction(input);
    if (configuration.branch === "after-finding" && current.state === "active" && current.mode !== "setup" && !fs.existsSync(configuration.marker) && ["settled", "needsHoles"].includes(result.tag)) {
      const session = result.tag === "settled" ? result.session : result.resolution.session;
      const [id, creature] = session.state.combatants.entries().next().value;
      const corrupted = { ...session, state: { ...session.state, combatants: new Map(session.state.combatants).set(id, { ...creature, hp: Number(creature.maxHp) + 1 }) } };
      return result.tag === "settled" ? { ...result, session: corrupted } : { ...result, resolution: { ...result.resolution, session: corrupted } };
    }
    return result;
  },
};
