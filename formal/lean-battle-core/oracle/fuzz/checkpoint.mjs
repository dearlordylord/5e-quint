import fs from "node:fs";
import path from "node:path";

// Atomic publication survives a killed worker, not a machine power failure.
export function atomic(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value)}\n`);
  fs.renameSync(temporary, file);
}

export class Checkpoint {
  constructor(directory, id, seed) {
    Object.assign(this, { directory, id, seed, attempt: 0 });
    fs.mkdirSync(directory, { recursive: true });
  }

  begin({ setup, priorSteps = [], priorResult, by = null, commandLines = [] }) {
    const base = { id: this.id, seed: this.seed, attempt: this.attempt, setup, priorSteps, priorResult, by, commandLines };
    atomic(path.join(this.directory, `attempt-${this.attempt}.json`), base);
    this.record = { id: this.id, attempt: this.attempt, candidate: 0, phase: "setup", mode: "setup", inputs: [], batchEnds: [], completedLines: [], pendingLine: null, acceptedOperations: [], pendingOperation: null, counts: {} };
    this.save();
  }

  save() { atomic(path.join(this.directory, "current.json"), this.record); }
  phase(phase) { this.record.phase = phase; this.save(); }
  candidate(mode, inputs, batchEnds = []) {
    Object.assign(this.record, { candidate: this.record.candidate + 1, mode, inputs: structuredClone(inputs), batchEnds: [...batchEnds], completedLines: [], pendingLine: null, acceptedOperations: [], pendingOperation: null, counts: {}, phase: mode });
    this.save();
  }
  proposal(lines, batchEnds) {
    Object.assign(this.record, { inputs: [[...lines]], batchEnds: [...batchEnds] });
    this.save();
  }
  line(event, index, text) {
    if (event === "begin") Object.assign(this.record, { phase: "line", pendingLine: { index, text } });
    else { this.record.completedLines.push({ index, text }); this.record.pendingLine = null; }
    this.save();
  }
  operation(event, operation) {
    if (event === "begin") {
      const ordinal = (this.record.counts.operations ?? 0) + 1;
      this.record.counts.operations = ordinal;
      this.record.pendingOperation = { ordinal, lineIndex: this.record.pendingLine?.index ?? null, ...operation };
      this.record.phase = operation.automatic ? "automatic-continuation" : "engine-call";
    } else {
      if (["settled", "needsHoles"].includes(operation.tag)) this.record.acceptedOperations.push({ ...this.record.pendingOperation, tag: operation.tag });
      this.record.pendingOperation = null;
      this.record.phase = "engine-returned";
    }
    this.save();
  }
}

export function readCheckpoint(directory, id, attempt) {
  try {
    const current = JSON.parse(fs.readFileSync(path.join(directory, "current.json"), "utf8"));
    if (current.id !== id || !Number.isInteger(current.attempt) || (attempt !== undefined && current.attempt !== attempt)) throw Error("stale job or attempt");
    const base = JSON.parse(fs.readFileSync(path.join(directory, `attempt-${current.attempt}.json`), "utf8"));
    if (base.id !== id || base.attempt !== current.attempt || !base.setup || !Array.isArray(base.priorSteps) || !Array.isArray(base.commandLines)) throw Error("invalid attempt base");
    if (!Array.isArray(current.inputs) || !current.inputs.every((input) => typeof input === "string" || Array.isArray(input) && input.every((line) => typeof line === "string")) || !Array.isArray(current.batchEnds) || !Array.isArray(current.completedLines) || !Array.isArray(current.acceptedOperations) || typeof current.phase !== "string" || !["setup", "proposal", "lines", "block"].includes(current.mode)) throw Error("invalid current candidate");
    return { base, current };
  } catch (error) { throw Error(`checkpoint error for ${id}: ${error.message}`); }
}
