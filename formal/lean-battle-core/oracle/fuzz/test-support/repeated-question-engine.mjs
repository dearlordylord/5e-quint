import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const real = await import(pathToFileURL(process.env.ORACLE_REAL_ENGINE).href);
const configuration = JSON.parse(process.env.ORACLE_REPEAT_CONFIGURATION);
let job, captured, answers;
process.on("message", (message) => {
  if (message?.type !== "job") return;
  job = message;
  captured = null;
  answers = 0;
});
const trace = (entry) => fs.appendFileSync(configuration.trace, `${JSON.stringify({ job: job.id, seed: job.seed, ...entry })}\n`);
const attackHole = (result) => result.tag === "needsHoles" && result.resolution.envelope.frontier.holes?.find((hole) => hole.kind === "attackRoll");

export const { sdk, cc, types, gameFacts } = real;
export const br = {
  ...real.br,
  settleBattleRuntimeTransaction(input) {
    const current = JSON.parse(fs.readFileSync(path.join(job.checkpointDir, "current.json"), "utf8"));
    const detail = { attempt: current.attempt, mode: current.mode, operation: current.pendingOperation, line: current.pendingLine, fills: input.operation.fills?.map((fill) => ({ kind: fill.kind, holeId: fill.holeId })) ?? [] };
    const selected = job.seed === configuration.seed && current.attempt === 2 && current.mode === "proposal";
    const answering = selected && captured && detail.fills.some((fill) => fill.kind === "attackRoll" && fill.holeId === captured.holeId);
    if (answering && configuration.branch === "pending" && answers === 2) {
      trace({ event: "pending", ...detail });
      fs.writeFileSync(configuration.marker, JSON.stringify({ ...detail, answers, holeId: captured.holeId }));
      for (;;) {} // Only the existing parent command deadline can stop this pending call.
    }
    // A supplied answer always reaches the real engine before any corrupt return.
    const result = real.br.settleBattleRuntimeTransaction(input);
    trace({ event: "real-return", ...detail, tag: result.tag });
    if (!selected || configuration.branch === "control") return result;
    if (answering) {
      assert.equal(result.tag, "settled", "the actual engine must accept the supplied miss before the question is repeated");
      answers++;
      // Reissue the captured valid operation, not the later answer. Its real
      // result is the deliberately stale frontier returned to the adapter.
      const repeated = real.br.settleBattleRuntimeTransaction(captured.input);
      assert.equal(attackHole(repeated)?.holeId, captured.holeId);
      trace({ event: "reissued-frontier", ...detail, answer: answers, holeId: captured.holeId, tag: repeated.tag });
      return repeated;
    }
    const hole = attackHole(result);
    if (hole && !captured) {
      captured = { input, holeId: hole.holeId };
      trace({ event: "captured-frontier", ...detail, holeId: hole.holeId });
      fs.writeFileSync(configuration.marker, JSON.stringify({ ...detail, holeId: hole.holeId }));
    }
    return result;
  },
};
