import fs from "node:fs";
import path from "node:path";

// Atomic publication survives a killed worker, not a machine power failure.
export function atomic(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value)}\n`);
  fs.renameSync(temporary, file);
}

export const seedResult = (seed) => ({ seed, openingAttempts: [], admission: null, failures: [], found: [], contents: [] });

export class Checkpoint {
  constructor(directory, id, seed) {
    Object.assign(this, { directory, id, seed, attempt: 0, revision: 0 });
    fs.mkdirSync(directory, { recursive: true });
  }

  begin({ setup, priorSteps = [], priorResult = seedResult(this.seed), by = null, commandLines = [] }) {
    const base = { id: this.id, seed: this.seed, attempt: this.attempt, previousBaseFile: this.record?.baseFile ?? null, setup, priorSteps, priorResult, by, commandLines };
    const baseFile = `attempt-${this.attempt}-${++this.revision}.json`;
    atomic(path.join(this.directory, baseFile), base);
    this.record = { id: this.id, attempt: this.attempt, baseFile, candidate: 0, state: this.attempt ? "unarmed" : "setup", candidateCommitted: false, snapshot: { steps: priorSteps, result: priorResult }, phase: "setup", mode: "setup", inputs: [], batchEnds: [], completedLines: [], pendingLine: null, acceptedOperations: [], pendingOperation: null, counts: { operations: 0 } };
    this.save();
  }

  save() { atomic(path.join(this.directory, "current.json"), this.record); }
  phase(phase) { this.record.phase = phase; this.save(); }
  armed() {
    if (this.record.state !== "unarmed") throw Error("attempt is not awaiting an armed acknowledgement");
    this.record.state = "active";
    this.phase("armed");
  }
  candidate(mode, inputs, batchEnds = []) {
    if (this.record.state !== "active") throw Error("candidate work before armed acknowledgement");
    Object.assign(this.record, { candidate: this.record.candidate + 1, state: "active", candidateCommitted: false, mode, inputs: structuredClone(inputs), batchEnds: [...batchEnds], completedLines: [], pendingLine: null, acceptedOperations: [], pendingOperation: null, counts: { operations: 0 }, phase: mode });
    this.save();
  }
  committed(steps) {
    this.record.snapshot.steps = structuredClone(steps);
    this.record.candidateCommitted = true;
    this.phase("committed");
  }
  output(result) { this.record.snapshot.result = structuredClone(result); this.save(); }
  idle(steps, result) {
    Object.assign(this.record, { state: "idle", mode: "idle", phase: "post-command", candidateCommitted: false, snapshot: { steps: structuredClone(steps), result: structuredClone(result) }, inputs: [], batchEnds: [], completedLines: [], pendingLine: null, acceptedOperations: [], pendingOperation: null, counts: { operations: 0 } });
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

export function readCheckpoint(directory, id, attempt, { unarmedAfter } = {}) {
  try {
    const current = JSON.parse(fs.readFileSync(path.join(directory, "current.json"), "utf8"));
    const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    const integer = (value, minimum = 0) => Number.isSafeInteger(value) && value >= minimum;
    const text = (value) => typeof value === "string" && value.length > 0;
    const strings = (value) => Array.isArray(value) && value.every(text);
    const inputs = (value) => Array.isArray(value) && value.every((input) => text(input) || strings(input) && input.length > 0);
    const require = (condition, label) => { if (!condition) throw Error(`invalid ${label}`); };
    function steps(value, committed = true) {
      return Array.isArray(value) && value.every((step) => object(step) && text(step.by) && strings(step.lines) && (!committed || step.lines.length > 0) && (committed ? inputs(step.inputs) && step.inputs.length > 0 && JSON.stringify(step.lines) === JSON.stringify(step.inputs.flat()) : step.inputs === undefined || inputs(step.inputs)) && (step.commands === undefined || integer(step.commands, 1) && step.commands <= step.lines.length) && (step.block === undefined || typeof step.block === "boolean"));
    }
    const failure = (value) => object(value) && text(value.kind) && typeof value.text === "string";
    const finding = (value) => object(value) && text(value.sig) && typeof value.text === "string" && object(value.setup) && steps(value.steps, false) && (value.independentLaw === undefined || typeof value.independentLaw === "boolean");
    function opening(probe, index) {
      if (!object(probe) || probe.index !== index + 1 || !object(probe.setup) || !Array.isArray(probe.setup.roster) || !text(probe.replayPath) || !text(probe.diagnosticsPath)) return false;
      if (probe.outcome === "admitted") return probe.finding === undefined && probe.failure === undefined;
      if (["roster-rejected", "infrastructure-failure"].includes(probe.outcome)) return failure(probe.failure) && probe.finding === undefined;
      return ["opening-difference", "opening-law"].includes(probe.outcome) && finding(probe.finding) && probe.finding.steps.length === 0 && JSON.stringify(probe.finding.setup) === JSON.stringify(probe.setup) && (probe.outcome !== "opening-law" || probe.finding.independentLaw === true);
    }
    function result(value) {
      return object(value) && Number.isSafeInteger(value.seed) && Array.isArray(value.openingAttempts) && value.openingAttempts.every(opening) && (value.admission === null || integer(value.admission, 1) && value.admission === value.openingAttempts.length && value.openingAttempts[value.admission - 1]?.outcome === "admitted") && value.openingAttempts.filter((probe) => probe.outcome === "admitted").length === (value.admission === null ? 0 : 1) && Array.isArray(value.failures) && value.failures.every(failure) && Array.isArray(value.found) && value.found.every(finding) && strings(value.contents) && (value.words === undefined || strings(value.words)) && ["wanted", "refused", "tried"].every((key) => value[key] === undefined || integer(value[key]));
    }
    const openingPrefix = (before, after) => before.openingAttempts.every((probe, index) => JSON.stringify(probe) === JSON.stringify(after.openingAttempts[index])) && (before.admission === null || before.admission === after.admission);
    const adjacent = integer(attempt) && unarmedAfter === attempt && current?.attempt === attempt + 1;
    require(object(current) && current.id === id && integer(current.attempt) && (attempt === undefined || current.attempt === attempt || adjacent), "job or attempt identity");
    require(typeof current.baseFile === "string" && new RegExp(`^attempt-${current.attempt}-[1-9][0-9]*\\.json$`).test(current.baseFile), "base reference");
    const base = JSON.parse(fs.readFileSync(path.join(directory, current.baseFile), "utf8"));
    const reference = (file, number) => typeof file === "string" && new RegExp(`^attempt-${number}-[1-9][0-9]*\\.json$`).test(file);
    const baseShape = (value) => object(value) && value.id === id && integer(value.attempt) && Number.isSafeInteger(value.seed) && object(value.setup) && Array.isArray(value.setup.roster) && value.setup.roster.every((entry) => object(entry) && text(entry.id) && text(entry.sheet)) && steps(value.priorSteps) && result(value.priorResult) && value.priorResult.seed === value.seed && strings(value.commandLines) && (value.attempt ? text(value.by) && value.commandLines.length > 0 && reference(value.previousBaseFile, value.attempt - 1) : value.by === null && value.commandLines.length === 0 && (value.previousBaseFile === null || reference(value.previousBaseFile, 0)));
    require(baseShape(base) && base.attempt === current.attempt, "attempt base");
    if (base.priorResult.admission !== null) require(JSON.stringify(base.setup) === JSON.stringify(base.priorResult.openingAttempts[base.priorResult.admission - 1].setup), "admitted setup");
    if (base.attempt) {
      const previous = JSON.parse(fs.readFileSync(path.join(directory, base.previousBaseFile), "utf8"));
      require(baseShape(previous) && previous.attempt === base.attempt - 1 && previous.seed === base.seed && JSON.stringify(previous.setup) === JSON.stringify(base.setup) && base.priorSteps.length >= previous.priorSteps.length && base.priorSteps.length <= previous.priorSteps.length + (previous.attempt ? 1 : 0) && previous.priorSteps.every((step, index) => ["by", "lines", "inputs"].every((key) => JSON.stringify(step[key]) === JSON.stringify(base.priorSteps[index][key]))) && (base.priorSteps.length === previous.priorSteps.length || base.priorSteps.at(-1).by === previous.by && previous.commandLines.every((line, index) => base.priorSteps.at(-1).lines[index] === line)) && previous.priorResult.found.every((finding, index) => JSON.stringify(finding) === JSON.stringify(base.priorResult.found[index])) && previous.priorResult.failures.every((failure, index) => JSON.stringify(failure) === JSON.stringify(base.priorResult.failures[index])), "previous attempt prefix");
      require(openingPrefix(previous.priorResult, base.priorResult), "previous opening prefix");
    }
    require(integer(current.candidate) && ["setup", "unarmed", "active", "idle"].includes(current.state) && ["setup", "proposal", "lines", "block", "idle"].includes(current.mode) && text(current.phase) && typeof current.candidateCommitted === "boolean" && inputs(current.inputs) && Array.isArray(current.batchEnds) && object(current.counts) && integer(current.counts.operations), "candidate shape");
    const lines = current.inputs.flat();
    if (current.mode === "proposal") {
      require(current.state === "active" && current.inputs.length === 1 && Array.isArray(current.inputs[0]) && current.batchEnds.length > 0 && current.batchEnds.every((end, index) => integer(end, 1) && end <= lines.length && (!index || end > current.batchEnds[index - 1])) && current.batchEnds[0] === base.commandLines.length && current.batchEnds.at(-1) === lines.length && base.commandLines.every((line, index) => lines[index] === line), "proposal batches");
    } else {
      require(current.batchEnds.length === 0, "non-proposal batches");
      if (current.mode === "lines") require(current.state === "active" && current.inputs.length > 0 && current.inputs.every(text), "separate lines");
      if (current.mode === "block") require(current.state === "active" && current.inputs.length === 1 && Array.isArray(current.inputs[0]), "block inputs");
      if (["idle", "setup"].includes(current.mode)) require(current.inputs.length === 0 && (current.mode === "idle" ? current.state === "idle" : ["setup", "unarmed", "active"].includes(current.state)), "empty candidate");
    }
    require(current.candidate >= (lines.length ? 1 : 0), "candidate ordinal");
    const lineIndex = (index) => integer(index) && index < lines.length;
    const line = (value) => object(value) && lineIndex(value.index) && text(value.text) && (value.text === lines[value.index] || lines[value.index].startsWith("?") && value.text === lines[value.index].slice(1));
    require(Array.isArray(current.completedLines) && current.completedLines.every(line) && new Set(current.completedLines.map((entry) => entry.index)).size === current.completedLines.length && (current.pendingLine === null || line(current.pendingLine) && !current.completedLines.some((entry) => entry.index === current.pendingLine.index)), "line references");
    const observedLine = (index) => index === null || lineIndex(index) && (current.pendingLine?.index === index || current.completedLines.some((entry) => entry.index === index));
    const operation = (value) => object(value) && integer(value.ordinal, 1) && value.ordinal <= current.counts.operations && text(value.kind) && typeof value.automatic === "boolean" && observedLine(value.lineIndex);
    require(Array.isArray(current.acceptedOperations) && current.acceptedOperations.every((entry, index) => operation(entry) && ["settled", "needsHoles"].includes(entry.tag) && (!index || entry.ordinal > current.acceptedOperations[index - 1].ordinal)), "accepted operations");
    require(current.pendingOperation === null || operation(current.pendingOperation) && current.pendingOperation.ordinal === current.counts.operations && !current.acceptedOperations.some((entry) => entry.ordinal === current.pendingOperation.ordinal) && current.pendingOperation.tag === undefined, "pending operation");
    require(object(current.snapshot) && steps(current.snapshot.steps) && result(current.snapshot.result) && current.snapshot.result.seed === base.seed && current.snapshot.steps.length >= base.priorSteps.length && current.snapshot.steps.length <= base.priorSteps.length + (base.attempt ? 1 : 0) && base.priorSteps.every((step, index) => ["by", "lines", "inputs"].every((key) => JSON.stringify(step[key]) === JSON.stringify(current.snapshot.steps[index][key]))) && base.priorResult.found.every((finding, index) => JSON.stringify(finding) === JSON.stringify(current.snapshot.result.found[index])) && base.priorResult.failures.every((failure, index) => JSON.stringify(failure) === JSON.stringify(current.snapshot.result.failures[index])), "committed snapshot");
    require(openingPrefix(base.priorResult, current.snapshot.result), "snapshot opening prefix");
    if (current.snapshot.result.admission !== null) require(JSON.stringify(base.setup) === JSON.stringify(current.snapshot.result.openingAttempts[current.snapshot.result.admission - 1].setup), "snapshot admitted setup");
    if (current.state !== "active") require(!current.candidateCommitted && current.pendingLine === null && current.pendingOperation === null && current.completedLines.length === 0 && current.acceptedOperations.length === 0 && current.counts.operations === 0, "inactive command");
    if (current.state === "unarmed") require(current.attempt > 0 && current.candidate === 0 && current.mode === "setup" && ["setup", "begin"].includes(current.phase) && current.snapshot.steps.length === base.priorSteps.length && JSON.stringify(current.snapshot.result) === JSON.stringify(base.priorResult), "unarmed publication");
    if (adjacent) require(current.state === "unarmed", "adjacent unarmed attempt");
    if (current.candidateCommitted) require(current.state === "active" && current.snapshot.steps.length === base.priorSteps.length + 1 && JSON.stringify(current.snapshot.steps.at(-1).inputs) === JSON.stringify(current.inputs) && current.pendingLine === null && current.pendingOperation === null, "committed candidate");
    else if (current.state === "active") require(current.snapshot.steps.length === base.priorSteps.length, "uncommitted candidate");
    return { base, current };
  } catch (error) { throw Error(`checkpoint error for ${id}: ${error.message}`); }
}
