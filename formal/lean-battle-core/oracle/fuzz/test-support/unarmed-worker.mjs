import fs from "node:fs";
import path from "node:path";
import { Checkpoint } from "../checkpoint.mjs";

let waiting;
process.on("message", async (job) => {
  if (job.type === "armed") { const resolve = waiting; waiting = null; resolve?.(); return; }
  if (job.type !== "job") return;
  if (job.seed === 2) return process.send({ type: "result", id: job.id, value: { recovered: true } });
  const checkpoint = new Checkpoint(job.checkpointDir, job.id, job.seed);
  const setup = { roster: [{ id: "fighter", sheet: "fighter1" }] };
  const output = { seed: job.seed, failures: [], found: [], contents: [] };
  const boundary = (type, attempt) => new Promise((resolve) => { waiting = resolve; process.send({ type, id: job.id, attempt }); });
  checkpoint.begin({ setup, priorResult: output });
  checkpoint.attempt = 1;
  checkpoint.begin({ setup, by: "fighter", commandLines: ["end"], priorResult: output });
  await boundary("begin", 1);
  checkpoint.armed();
  checkpoint.candidate("lines", ["end"]);
  checkpoint.line("begin", 0, "end");
  checkpoint.operation("begin", { kind: "ordinarySubject", automatic: false });
  checkpoint.operation("end", { tag: "settled" });
  checkpoint.line("end", 0, "end");
  const steps = [{ by: "fighter", lines: ["end"], inputs: ["end"] }];
  checkpoint.committed(steps);
  await boundary("end", 1);
  output.found.push({ independentLaw: true, sig: "previous-finding", text: "protocol fixture finding", setup, steps: [] });
  checkpoint.idle(steps, output);
  checkpoint.attempt = 2;
  checkpoint.begin({ setup, by: "fighter", commandLines: ["attack goblin"], priorSteps: steps, priorResult: output });
  if (job.phase === "begin") checkpoint.phase("begin");
  fs.writeFileSync(path.join(job.checkpointDir, "unarmed-marker.json"), JSON.stringify({ publishedAttempt: 2, lastAcknowledgedAttempt: 1, phase: job.phase }));
  if (job.exit) process.exit(23);
  for (;;) {} // Freeze exactly between durable publication and begin IPC.
});
process.send({ type: "ready" });
