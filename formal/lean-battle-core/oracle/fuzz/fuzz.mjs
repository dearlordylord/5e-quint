// Random battles in both engines. `oracle/fuzz/run.sh` starts it, see README.md.
//   fuzz.mjs <first seed> <last seed>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findingOf } from "./known.mjs";
import { Checkpoint, atomic, readCheckpoint, seedResult } from "./checkpoint.mjs";
import { crew } from "./supervisor.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), work = path.join(here, ".work");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const JOBS = Number(process.env.FUZZ_JOBS ?? 3), BATTLE_SECONDS = 90, SHRINK_SECONDS = Number(process.env.FUZZ_SHRINK_SECONDS ?? 60);
/** The share of the battles that has to reach the last step. Seeds 1 to 300 have 298, and 5001 to 6000 have 993. */
const REACHED = 0.95;
// Engineering budgets, not SRD rules; qualification is recorded with the run evidence.
const STARTUP_MILLISECONDS = 20_000, COMMAND_MILLISECONDS = 15_000;

/** One opening owns its exact roster and empty-prefix evidence, even if a later roster wins. */
function recordOpening(job, out, setup, outcome, { finding, failure, interrupted = false, ...diagnostics } = {}) {
  const index = out.openingAttempts.length + 1;
  const stem = `opening-${index}${interrupted ? "-interrupted" : ""}`;
  const replayPath = path.join(job.checkpointDir, `${stem}-replay.json`);
  const diagnosticsPath = path.join(job.checkpointDir, `${stem}-diagnostics.json`);
  const probe = { index, outcome, setup, replayPath, diagnosticsPath, ...(finding && { finding }), ...(failure && { failure }) };
  atomic(replayPath, { ...setup, inputs: [] });
  atomic(diagnosticsPath, { id: job.id, seed: out.seed, ...probe, ...diagnostics });
  out.openingAttempts.push(probe);
  if (outcome === "admitted") out.admission = index;
  return probe;
}

// ---------------------------------------------------------------- one battle, in a process of its own

async function worker() {
  const { Duel, Lean } = await import("./duel.mjs"), { Dice, Player, roster } = await import("./generate.mjs"), { shrink } = await import("./shrink.mjs"), { REACTIONS, Rejected, Unsupported } = await import("../adapters/ts.mjs"), { LawViolation } = await import("./laws.mjs");
  const pool = read(path.join(work, "pool.json")), lean = process.env.FUZZ_ENGINE_ONLY === "1" ? null : new Lean(process.env.FUZZ_LEAN, path.join(work, "sheets.json"));

  let job, checkpoint, waiting = null, inCommand = false;
  function boundary(type, detail) {
    if (!inCommand && type !== "begin") return;
    if (type === "begin") {
      inCommand = true;
      checkpoint.attempt++;
      checkpoint.begin({ setup: currentDuel.setup, priorSteps: currentDuel.steps.map(packed), priorResult: currentOut, ...detail });
    }
    checkpoint.phase(type === "pause" ? "lean-comparison" : type === "resume" ? "typescript-resume" : type);
    return new Promise((resolve) => {
      waiting = { type, resolve };
      process.send({ type, id: job.id, attempt: checkpoint.attempt });
    }).then(() => { if (type === "begin") checkpoint.armed(); if (type === "end") inCommand = false; });
  }
  let currentDuel, currentOut;
  async function replay({ base, current }) {
    const duel = new Duel(lean, base.setup, pool.levels);
    currentDuel = duel;
    currentOut = seedResult(job.seed);
    checkpoint.begin({ setup: base.setup, priorResult: currentOut });
    Object.assign(duel, { evidence: checkpoint, commandBoundary: boundary, operationEvidence: (event, detail) => checkpoint.operation(event, detail) });
    if ((await duel.open()).status !== "ok") throw Error("replay opening did not agree");
    recordOpening(job, currentOut, base.setup, "admitted", { comparison: duel.lastComparison, ts: duel.log });
    checkpoint.output(currentOut);
    async function committed(by, inputs, lines) {
      await boundary("begin", { by, commandLines: lines });
      try { return await duel.commit(by, inputs, lines); }
      finally { await boundary("end"); }
    }
    for (const step of base.priorSteps) {
      const got = await committed(step.by, step.inputs, step.lines);
      if (got.status !== "ok" || !got.accepted) throw Error("replay committed prefix was refused");
    }
    let got;
    if (current.mode === "proposal") {
      let at = 1;
      const lines = current.inputs.flat();
      got = await duel.step(base.by, base.commandLines, () => {
        const start = current.batchEnds[at - 1], end = current.batchEnds[at++];
        if (end === undefined) throw Error("replay exhausted recorded answer batches");
        return lines.slice(start, end);
      });
    } else got = await committed(base.by, current.inputs, current.inputs.flat());
    return { ...currentOut, status: got.status, steps: duel.steps.length, got };
  }
  async function battle(seed, fixture) {
    const dice = new Dice(seed), out = seedResult(seed), has = new Set();
    currentOut = out;
    let duel, player, first;
    // Some rosters the engine does not take. The next one is of the same stream.
    for (let i = 0; !duel && i < 8; i++) {
      const creatures = fixture ? [] : roster(dice, pool), setup = fixture ?? { about: `seed ${seed}`, leanDeclines: [...new Set([...pool.unasked, ...creatures.flatMap((c) => c.kit.leaves ?? [])])], roster: creatures.map((c) => c.entry) };
      checkpoint.begin({ setup, priorResult: out });
      const trial = new Duel(lean, setup, pool.levels);
      currentDuel = trial;
      trial.evidence = checkpoint;
      trial.commandBoundary = boundary;
      trial.operationEvidence = (event, detail) => checkpoint.operation(event, detail);
      try { first = await trial.open(); } catch (e) {
        if (e instanceof LawViolation) {
          const probe = recordOpening(job, out, setup, "opening-law", { finding: { independentLaw: true, sig: `${e.law}: opening`, text: e.message, setup, steps: [] }, ts: trial.log, error: e.stack });
          checkpoint.output(out);
          return { ...out, end: "opening-law", steps: 0, wanted: 0, words: [], replayPath: probe.replayPath };
        }
        if (!(e instanceof Unsupported || e instanceof Rejected)) throw e;
        recordOpening(job, out, setup, "roster-rejected", { failure: { kind: "roster", text: e.message }, error: e.stack, ts: trial.log });
        checkpoint.output(out);
        continue;
      }
      if (first.status !== "ok") {
        recordOpening(job, out, setup, first.infrastructure ? "infrastructure-failure" : "opening-difference", {
          ...(first.infrastructure ? { failure: { kind: "comparison", text: first.text } } : { finding: { ...first, setup, steps: [] } }), comparison: trial.lastComparison, ts: trial.log });
        checkpoint.output(out);
        continue;
      }
      recordOpening(job, out, setup, "admitted", { comparison: trial.lastComparison, ts: trial.log });
      checkpoint.output(out);
      duel = trial;
      player = new Player(dice, creatures, pool);
      for (const { entry, kit } of creatures) {
        has.add(entry.sheet.startsWith("srd-") ? "stat block" : kit.tags?.includes("hand-written") ? "hand-written sheet" : "character");
        for (const t of kit.tags ?? []) has.add(t.split(":")[0]);
      }
      out.roster = setup.roster.map((c) => `${c.id}/${c.team?.[0] ?? "-"}`).join(" ");
    }
    if (!duel) return { ...out, end: "no roster", steps: 0, wanted: 0 };
    const wanted = fixture ? fixture.inputs.length : 5 + dice.below(11);
    out.wanted = wanted;
    let misses = 0, tried = 0, finished = false;
    checkpoint.idle(duel.steps.map(packed), out);
    while (duel.steps.length < wanted && !finished && misses < 12) {
      checkpoint.phase("command-selection");
      const state = duel.battle.observe(), by = String(state.actor);
      const fixtureInput = fixture?.inputs[duel.steps.length], command = fixture ? [[fixtureInput].flat()[0]] : misses > 9 ? ["end"] : player.command(duel.battle, state);
      const steps = duel.steps.map(packed), got = await duel.step(by, command, fixture?.generatedAnswers ? (battle) => battle.propose(() => 1) : fixture ? () => [fixtureInput].flat().slice(1) : player.answers(state));
      tried++;
      out.tried = tried;
      for (const d of got.diffs) {
        out.found.push({ sig: d.sig, text: d.text, raw: d.raw, independentLaw: d.independentLaw, context: d.context, facts: d.facts, setup: duel.setup, steps: [...steps, { by, commands: command.length, lines: d.lines, inputs: d.inputs, block: d.block }] });
        checkpoint.output(out);
        if (d.independentLaw) preserve(job, "returned-law", checkpoint.attempt);
      }
      if (got.status === "ok") {
        misses = 0; finished = got.finished; duel.steps.at(-1).commands = command.length;
        checkpoint.idle(duel.steps.map(packed), { ...out, contents: [...has] });
        note(has, duel, command[0], state);
        checkpoint.idle(duel.steps.map(packed), { ...out, contents: [...has] });
        continue;
      }
      misses++;
      if (got.status === "refused") { out.refused = (out.refused ?? 0) + 1; checkpoint.idle(duel.steps.map(packed), { ...out, contents: [...has] }); continue; }
      out.failures.push({ kind: got.status, text: got.text });
      checkpoint.idle(duel.steps.map(packed), { ...out, contents: [...has] });
      if (got.infrastructure) break;
    }
    out.words = [...new Set(duel.steps.map((s) => s.lines[0].split(" ")[0]))];
    return { ...out, end: finished ? "won" : duel.steps.length >= wanted ? "last step" : "no way on", steps: duel.steps.length, wanted, tried, contents: [...has], case: { ...duel.testCase() } };
  }
  const packed = (s) => ({ by: s.by, commands: s.commands, lines: s.lines, inputs: s.inputs, block: s.inputs.some(Array.isArray) });

  /** What a battle has had in it, for the honest count. */
  function note(has, duel, command, before) {
    const { lines } = duel.steps.at(-1), after = duel.battle.observe(), word = command.split(" ")[0];
    const uses = lines.slice(duel.steps.at(-1).commands).filter((l) => !/^\??(d20|dice|decline)/.test(l));
    if (uses.some((l) => ["shield", "counterspell", "hellish-rebuke", "opportunity-attack", "uncanny-dodge", "deflect-attacks", "cutting-words", "retaliation"].includes(l.split(" ")[0]))) has.add("Reaction taken");
    if (uses.length) has.add("optional use taken");
    if (uses.length > 1) has.add("two uses in one step");
    if (lines.some((l) => l.startsWith("decline"))) has.add("use declined");
    if (lines.some((l) => /^d20 \d+ \d+/.test(l))) has.add("two d20");
    if (/\./.test(word) && !/^(srd|cunning)/.test(word) || /^(potion|wand|staff)/.test(word)) has.add("item used");
    if (word === "end") has.add("turn ended");
    for (const [id, c] of Object.entries(after.creatures)) {
      const b = before.creatures[id];
      if (c.effects.includes("concentrating")) has.add("Concentration");
      if (b.effects.includes("concentrating") && !c.effects.includes("concentrating")) has.add("Concentration ended");
      if (c.effects.some((e) => ["prone", "grappled", "restrained", "poisoned", "frightened", "charmed", "paralyzed", "stunned", "blinded", "deafened", "incapacitated", "invisible"].includes(e))) has.add("condition");
      if (b.life === "alive" && c.life !== "alive") has.add("creature drops");
    }
  }

  process.on("message", async (message) => {
    if (message?.type === "armed") {
      if (waiting && message.id === job.id && message.attempt === checkpoint.attempt && message.boundary === waiting.type) { const { resolve } = waiting; waiting = null; resolve(); }
      return;
    }
    if (message?.type !== "job" || waiting) return;
    job = message;
    checkpoint = new Checkpoint(job.checkpointDir, job.id, job.seed);
    inCommand = false;
    try {
      const value = job.replay ? await replay(job.replay) : job.shrink ? { shrunk: await shrink(lean, job.shrink, pool.levels, { tries: 600, seconds: SHRINK_SECONDS }) } : await battle(job.seed, job.fixture);
      process.send({ type: "result", id: job.id, value });
    } catch (e) { process.send({ type: "result", id: job.id, value: { seed: job.seed, broken: e.stack } }); }
  });
  process.on("disconnect", () => { lean?.stop(); process.exit(); });
  process.send({ type: "ready" });
}

// ---------------------------------------------------------------- all battles

/** Keeps what the checkpoint of an attempt holds: the case to replay, and the diagnostics. */
export function preserve(job, cause, attempt) {
  const unarmedAfter = job.active === null && cause !== "command-timeout" ? attempt : undefined;
  const evidence = readCheckpoint(job.checkpointDir, job.id, attempt, { unarmedAfter }), { base, current } = evidence;
  const pendingInputs = current.state === "active" && !current.candidateCommitted ? current.inputs : [];
  const replay = { ...base.setup, inputs: [...current.snapshot.steps.flatMap((step) => step.inputs), ...pendingInputs] };
  const stem = `${cause}-${base.attempt}-${current.candidate}`;
  const replayPath = path.join(job.checkpointDir, `${stem}-replay.json`);
  atomic(replayPath, replay);
  atomic(path.join(job.checkpointDir, `${stem}-diagnostics.json`), { cause, ...evidence, replayPath });
  return { ...evidence, replayPath };
}

/** The result of a battle that gave none: `failure` is what the parent knows, `broken` the stack of a worker that caught its own exception. */
export function failedBattle(job, failure, broken) {
  // The cause names files, so it has no part of an exception in it.
  if (broken) failure = { ...failure, cause: "worker-error" };
  const said = broken ?? failure.message, detail = said ? `${said}\n` : "";
  const timedOut = ["startup-timeout", "seed-timeout", "command-timeout"].includes(failure.cause);
  const out = { ...seedResult(job.seed), words: [], end: failure.cause, steps: 0, wanted: 0, timedOut };
  try {
    const { base, current, replayPath } = preserve({ ...job, ...failure }, failure.cause, failure.attempt);
    const steps = current.snapshot.steps;
    Object.assign(out, current.snapshot.result, { steps: steps.length, end: failure.cause, timedOut, words: [...new Set(steps.map((step) => step.lines[0].split(" ")[0]))], replayPath });
    if (base.attempt === 0 && out.admission === null && out.openingAttempts.length === base.priorResult.openingAttempts.length) recordOpening({ ...job, ...failure }, out, base.setup, "infrastructure-failure", { interrupted: true, failure: { kind: failure.cause, text: said ?? failure.cause }, evidence: { base, current } });
    if (failure.cause === "command-timeout") {
      const text = `command exceeded its TypeScript allowance; last phase ${current.phase} (${current.mode}, candidate ${current.candidate})`;
      const attempted = current.state === "active" && current.inputs.length > 0 && !current.candidateCommitted;
      out.found.push({ independentLaw: true, sig: "termination: command-timeout", text, setup: base.setup, steps: attempted ? [...steps, { by: base.by, lines: current.inputs.flat(), inputs: current.inputs, block: current.mode !== "lines" }] : steps });
    }
    out.failures.push({ kind: failure.cause, text: `${detail}replay ${replayPath}` });
  } catch (error) { out.failures.push({ kind: "checkpoint-error", text: `${detail}${failure.cause}, ${error.message}` }); }
  return out;
}

async function main(first, last) {
  // FUZZ_AGAIN="F74 F75": a small case for each of these too, though they are on record.
  const engineOnly = process.env.FUZZ_ENGINE_ONLY === "1";
  console.log(engineOnly ? "Engine-only independent law run. No Lean comparison." : "Differential TS/Lean run with independent engine laws.");
  const started = Date.now(), again = new Set((process.env.FUZZ_AGAIN ?? "").split(/[ ,]+/).filter(Boolean));
  const total = { requestedSeeds: last - first + 1, seedResults: 0, openingProbes: 0, openingOutcomes: {}, battles: 0, nativeWinners: 0, engineWinners: 0, reached: 0, agreed: 0, byFinding: {}, openingByFinding: {}, newBattles: 0, newOpenings: 0, infrastructureSeeds: 0, stuck: 0, timedOut: 0, refused: 0, steps: 0, unsupported: {} }, news = new Map(), contents = {}, words = {}, ends = {}, all = [];
  const seeds = Array.from({ length: last - first + 1 }, (_, i) => ({ seed: first + i }));
  const checkpointRoot = fs.mkdtempSync(path.join(work, "checkpoints-")), measurements = [];
  const options = { workerURL: fileURLToPath(import.meta.url), parallel: JOBS, startupMilliseconds: STARTUP_MILLISECONDS, commandMilliseconds: COMMAND_MILLISECONDS, checkpointRoot, measurements };
  await crew(seeds, { ...options, seedMilliseconds: BATTLE_SECONDS * 1000, done: (job, r, failure) => {
    total.seedResults++;
    if (!r || r.broken) r = failedBattle(job, failure, r?.broken);
    if (r.timedOut) { total.timedOut++; console.log(`${String(job.seed).padStart(6)}  ${r.end}; ${r.failures.map((f) => f.text).join("; ")}`); }
    all.push(r);
    ends[r.end] = (ends[r.end] ?? 0) + 1;
    // Who can only end the turn reaches the last step too, and compares next to nothing.
    const admitted = r.admission !== null;
    if (admitted) total.battles++;
    if (admitted && r.end === "won") total[engineOnly ? "engineWinners" : "nativeWinners"]++;
    const reached = admitted && ["won", "last step"].includes(r.end) && r.words?.some((w) => w !== "end"), marks = [], fresh = new Set(), old = new Set(), openingFresh = new Set(), openingOld = new Set();
    for (const probe of r.openingAttempts) {
      total.openingProbes++;
      total.openingOutcomes[probe.outcome] = (total.openingOutcomes[probe.outcome] ?? 0) + 1;
      if (probe.outcome === "roster-rejected") { const k = `roster ${probe.failure.text.replace(/\d+/g, "N").slice(0, 110)}`; total.unsupported[k] = (total.unsupported[k] ?? 0) + 1; }
    }
    if (r.openingAttempts.some((probe) => probe.outcome === "infrastructure-failure") || r.failures.some((f) => ["infrastructure", "worker-error", "checkpoint-error", "startup-timeout", "seed-timeout"].includes(f.kind))) total.infrastructureSeeds++;
    const observations = [...r.found.map((f) => ({ ...f, phase: "history" })), ...r.openingAttempts.filter((probe) => probe.finding).map((probe) => ({ ...probe.finding, phase: "opening", probe: { seed: r.seed, index: probe.index, replayPath: probe.replayPath, diagnosticsPath: probe.diagnosticsPath } }))];
    for (const f of observations) {
      const ownFresh = f.phase === "opening" ? openingFresh : fresh, ownOld = f.phase === "opening" ? openingOld : old;
      const finding = engineOnly || f.independentLaw ? null : findingOf(f);
      if (finding) {
        ownOld.add(finding);
        if (f.phase === "opening") total.openingByFinding[finding] = (total.openingByFinding[finding] ?? 0) + 1;
        if (!again.has(finding)) continue;
      }
      const key = `${f.phase}: ${finding ?? f.sig}`;
      if (!finding) { ownFresh.add(key); if (f.phase === "opening") total.newOpenings++; }
      const n = news.get(key);
      if (!n) news.set(key, { ...f, finding, seeds: [r.seed], probes: f.probe ? [f.probe] : [] });
      else { if (!n.seeds.includes(r.seed)) n.seeds.push(r.seed); if (f.probe) n.probes.push(f.probe); if (f.steps.length < n.steps.length) Object.assign(n, { sig: f.sig, setup: f.setup, steps: f.steps, text: f.text, raw: f.raw, context: f.context }); }
    }
    for (const f of r.failures) if (["unsupported", "roster", "endless"].includes(f.kind)) { const k = `${f.kind} ${f.text.replace(/\d+/g, "N").slice(0, 110)}`; total.unsupported[k] = (total.unsupported[k] ?? 0) + 1; }
    for (const k of old) total.byFinding[k] = (total.byFinding[k] ?? 0) + 1;
    total.steps += r.steps;
    total.refused += r.refused ?? 0;
    if (reached) total.reached++; else total.stuck++;
    if (reached && !r.found.length) total.agreed++;
    if (fresh.size) total.newBattles++;
    for (const c of r.contents) contents[c] = (contents[c] ?? 0) + 1;
    for (const w of r.words ?? []) words[w] = (words[w] ?? 0) + 1;
    if (old.size) marks.push(`known ${[...old].join(" ")}`);
    if (fresh.size) marks.push(`NEW ${fresh.size}`);
    if (openingOld.size) marks.push(`opening known ${[...openingOld].join(" ")}`);
    if (openingFresh.size) marks.push(`opening NEW ${openingFresh.size}`);
    if (r.openingAttempts.some((probe) => probe.outcome === "infrastructure-failure")) marks.push("opening infrastructure");
    console.log(`${String(r.seed).padStart(6)}  ${`${r.steps}/${r.wanted}`.padEnd(6)} ${r.end.padEnd(10)} ${(r.roster ?? "-").padEnd(60)} ${marks.join(", ") || "ok"}`);
  } });
  const fought = Math.round((Date.now() - started) / 1000);

  // The new ones as small cases.
  const out = process.env.FUZZ_KEEP ? path.join(here, "found") : path.join(work, "new");
  if (!process.env.FUZZ_KEEP) fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const list = [...news].sort((a, b) => b[1].seeds.length - a[1].seeds.length), small = new Map(), shrinks = list.filter(([, f]) => f.phase !== "opening" && !f.independentLaw).slice(0, Number(process.env.FUZZ_SHRINK ?? 60)).map(([key, f]) => ({ key, shrink: { sig: f.sig, setup: f.setup, steps: f.steps, text: f.text, raw: f.raw, context: f.context } }));
  await crew(shrinks, { ...options, seedMilliseconds: (SHRINK_SECONDS + 60) * 1000, done: (job, r) => { if (r?.shrunk) small.set(job.key, r.shrunk); } });
  const used = {};
  for (const [key, f] of list) {
    const s = small.get(key) ?? f, base = f.finding ? `${f.finding}-${f.sig.split(/[:,]/)[0].replace(/[^a-z0-9-]+/g, "-")}` : `seed-${Math.min(...f.seeds)}-${f.sig.split(/[:,]/)[0].replace(/[^a-z0-9-]+/g, "-")}`;
    used[base] = (used[base] ?? 0) + 1;
    const name = base + (used[base] > 1 ? `-${used[base]}` : "");
    const inputs = s.steps.flatMap((x) => x.inputs ?? (x.block ? [x.lines] : x.lines));
    const about = f.phase === "opening" ? `Found during opening probes ${f.probes.slice(0, 8).map((probe) => `seed ${probe.seed} attempt ${probe.index}`).join(", ")}; no admitted battle.` : `Found by the fuzzer at seed ${f.seeds.slice(0, 8).join(", ")}.`;
    fs.writeFileSync(path.join(out, `${name}.json`), `${JSON.stringify({ ...s.setup, about, inputs, ...(f.finding && { known: { finding: f.finding, says: s.text } }) }, null, 1)}\n`);
    console.log(`\n${f.finding ?? "NEW"}   ${path.relative(process.cwd(), path.join(out, name))}.json  ${f.phase === "opening" ? `${f.probes.length} opening probes` : `${f.seeds.length} battles`}, ${s.steps.length} steps${small.get(key)?.shrunk ? "" : ", NOT SHRUNK"}\n      ${key}\n      ${s.text}\n      TS says: ${s.raw?.[0] || "-"}  Lean says: ${s.raw?.[1] || "-"}\n      On the table: ${s.context ?? "-"}`);
  }
  const fresh = list.filter(([, f]) => !f.finding).length;
  const lines = (o, n = 60) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v} ${k}`);
  console.log(`\nWhat the battles had: ${lines(contents, 200).join(", ")}`);
  console.log(`Commands that ${engineOnly ? "the engine" : "both engines"} carried out: ${Object.keys(words).length} different: ${lines(words, 40).join(", ")} …`);
  console.log(`Not played, by the adapter:\n  ${lines(total.unsupported, 25).join("\n  ")}`);
  fs.writeFileSync(path.join(work, "last.json"), JSON.stringify({ mode: engineOnly ? "engine-only" : "differential", total, contents, words, ends, all }));
  atomic(path.join(checkpointRoot, "timings.json"), measurements);
  console.log(`Ends: ${lines(ends).join(", ")}. ${total.steps} steps carried out, ${total.refused} commands refused by ${engineOnly ? "the engine" : "both"}`);
  const findings = Object.entries(total.byFinding).map(([k, v]) => `${k} ${v}`).join(", ");
  const share = total.requestedSeeds > 0 ? total.reached / total.requestedSeeds : 0, few = share >= REACHED ? "" : `. FAIL: fewer than ${100 * REACHED}% of requested seeds reached the last step, so the engine, its helpers or the adapter do not work, see "Not played"`;
  console.log(`requested seeds: ${total.requestedSeeds}, seed results ${total.seedResults}, opening probes ${total.openingProbes} (${lines(total.openingOutcomes).join(", ")}), admitted battles: ${total.battles}, native winners ${total.nativeWinners}, engine-only winners ${total.engineWinners}, reached the last step ${total.reached}, ${engineOnly ? "law-clean" : "agreed throughout"} ${total.agreed}, known by finding ${Object.values(total.byFinding).reduce((a, b) => a + b, 0)} (${findings || "none"}), new ${fresh} (in ${total.newBattles} battles and ${total.newOpenings} opening probes), infrastructure in ${total.infrastructureSeeds} seeds, stuck ${total.stuck}, timed out ${total.timedOut}, ${fought} s for the battles, ${Math.round((Date.now() - started) / 1000)} s in all${few}`);
  process.exitCode = fresh || total.infrastructureSeeds || total.timedOut || few ? 1 : 0;
}

if (process.argv.includes("--worker")) await worker();
else if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) await main(Number(process.argv[2]), Number(process.argv[3] ?? process.argv[2]));
