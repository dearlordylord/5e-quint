// Two raw logs -> the same normalized lines -> the first disagreement.
// Usage: node compare.mjs <ts.ndjson> <lean.ndjson> <cases dir> [--verbose] [--logs <dir>]
// Every rule that hides a difference has a number, N1.., and is explained in README.md.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const table = (name) => JSON.parse(fs.readFileSync(path.join(here, name), "utf8"));
const vocabulary = table("vocabulary.json");
// The translator leaves the name empty where it has none. A name in vocabulary.json counts.
vocabulary.leanEffects = { ...table("vocabulary.generated.json"), ...vocabulary.leanEffects };

// N2: one class per family of reasons. The engines do not share finer ones.
const LEAN_REASONS = {
  unexpectedInput: "unexpected-input", battleFinished: "battle-finished",
  diceOutOfBounds: "bad-dice", wrongD20Count: "bad-roll-shape",
  unknownCreature: "bad-target", targetNotAlive: "bad-target", wrongTargets: "bad-target",
};
const reasonOf = (line) => line.reason ?? LEAN_REASONS[line.raw] ?? "not-available";

/** What a creature is under, by name. */
function effectsOf(c) {
  const names = c.effects.flatMap((e) => (typeof e === "number" ? vocabulary.leanEffects[e] ?? [`lean-effect-${e}`] : [e]));
  if (c.concentrating) names.push("concentrating");
  // N3: at 0 Hit Points the engine lists the conditions that `life` already says.
  const implied = c.life === "alive" ? [] : ["unconscious", "incapacitated", "prone"];
  // N11: a creature that cannot benefit from being Invisible still has the condition in the engine. Lean treats it as immune.
  if (names.some((n) => ["faerie-fire", "starry-wisp", "shining-smite"].includes(n))) implied.push("invisible");
  return [...new Set(names)].filter((n) => !implied.includes(n)).sort();
}

/** `state` as a flat list of facts, or none while a command is unfinished (N1): the engine commits
a command as a whole, Lean step by step. The verdict, the turn and what is asked are always compared. */
function facts(state, uses, barred) {
  if (state.ask.kind !== "command" && state.ask.kind !== "finished") return null;
  const out = {};
  for (const [id, c] of Object.entries(state.creatures)) {
    // N10: a maximum of 0 is death. Lean then leaves the number on the sheet above 0.
    if (c.life !== "dead") out[`${id}.maxHp`] = c.maxHp;
    // N14: of a dead creature no Armor Class, Reaction or effects. Lean gives it a new Reaction when its turn is passed by, and each engine leaves other effects on it.
    for (const key of ["hp", "tempHp", "life", ...(c.life === "dead" ? [] : ["ac", "reaction"])]) out[`${id}.${key}`] = c[key];
    for (const e of c.life === "dead" ? [] : effectsOf(c)) out[`${id} has ${e}`] = true;
    c.slots.forEach((n, i) => { out[`${id}.slot${i + 1}`] = n; });
    // N4: only the resources that the sheet of the case names.
    for (const word of uses[id]) out[`${id}.${word}`] = c.uses[word];
  }
  for (const key of ["action", "attacks", "bonusAction", "movement"]) out[`turn.${key}`] = barred.includes(key) ? "barred" : state[key];
  return out;
}

const askText = ({ kind, by, against, ability, mode, extra, dice, options }) => [
  kind, by && `by ${by}`, against && `against ${against}`, ability, dice, mode && mode !== "normal" && mode,
  extra && (extra[0] || extra[1]) && `extra ${extra[0]}..${extra[1]}`,
  // Lean has one rule per case of a text, the engine one procedure.
  options && options.map((o) => vocabulary.leanWords[o] ?? o).join("|"),
].filter(Boolean).join(" ");

/** N8: the engine asks for what is rolled at the start of a turn before it commits the end of the last one. */
const turnText = ({ actor, round, ask }) =>
  ["death-save", "recharge", "die"].includes(ask.kind) ? `turn: ${ask.by} starts` : `turn: ${actor}, round ${round}`;

/** What is another fact than before, one line for each. */
const changed = (before, now) => [...new Set([...Object.keys(before), ...Object.keys(now)])].sort().flatMap((k) => {
  if (before[k] === now[k]) return [];
  if (k.includes(" has ")) return [now[k] ? `+ ${k}` : `- ${k}`];
  return [before[k] === undefined ? `${k} = ${now[k]}` : `${k}: ${before[k]} -> ${now[k]}`];
});

/** One text block per input: the verdict, what changed since the last block, what is asked next. */
function normalize(log, uses, lean, ts) {
  let before = {};
  return log.map((line, i) => {
    // N12: what an order or an effect bars has no number. An attempt to use it is compared.
    // N13: whoever hangs on somebody has a movement of 0 in the engine, and Lean leaves the number. An attempt to move is compared.
    const own = facts(line.state, uses, [...(lean[i]?.state.barred ?? []), ...(ts[i]?.state.hangs ? ["movement"] : [])]);
    const prior = before, now = own ?? before, changes = changed(prior, now);
    before = now;
    return {
      prior, now, committed: own !== null,
      input: line.input ?? "start",
      lines: [
        line.result === "rejected" ? `rejected: ${reasonOf(line)}` : line.result,
        ...changes, turnText(line.state), `asks: ${askText(line.state.ask)}`,
      ],
      raw: [line.raw, ...(line.tableFacts ?? [])].filter(Boolean).join("; "),
      finished: line.state.ask.kind === "finished",
    };
  });
}

const sheets = { ...table("sheets.generated.json"), ...table("sheets.json") };

/** The verdict about one case from the documents of both sides: `t` of the engine, `l` of Lean or undefined. `oracle/fuzz` asks this too. */
export function compareCase(testCase, t, l) {
  const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const number = (value) => typeof value === "number" && Number.isFinite(value);
  const inputs = testCase.inputs.map((input) => [input].flat().join(" & "));
  const creatureIds = testCase.roster.map((entry) => entry.id).sort();
  const incomplete = (record, engine) => {
    if (!record) return `${engine} printed nothing`;
    if (!Array.isArray(record.log)) return `${engine} printed no replay log`;
    if (record.error !== undefined && typeof record.error !== "string") return `${engine} printed a malformed error`;
    if (record.log.length > inputs.length + 1) return `${engine} printed more rows than requested`;
    for (const [index, line] of record.log.entries()) {
      if (!object(line) || !object(line.state)) return `${engine} printed a malformed row at ${index}`;
      if (index === 0 ? line.input !== null || line.result !== "start"
        : line.input !== inputs[index - 1] || !["accepted", "rejected"].includes(line.result))
        return `${engine} row ${index} does not match the requested input`;
      const state = line.state;
      if (!object(state.ask) || typeof state.ask.kind !== "string" || !object(state.creatures)
        || typeof state.actor !== "string" || !["round", "action", "attacks", "bonusAction", "movement"].every((key) => number(state[key]))
        || state.ask.options !== undefined && (!Array.isArray(state.ask.options) || !state.ask.options.every((option) => typeof option === "string")))
        return `${engine} printed a malformed state at ${index}`;
      if (JSON.stringify(Object.keys(state.creatures).sort()) !== JSON.stringify(creatureIds))
        return `${engine} row ${index} does not report the requested roster`;
      for (const creature of Object.values(state.creatures)) {
        if (!object(creature) || !["hp", "maxHp", "tempHp", "ac"].every((key) => number(creature[key]))
          || !["alive", "dying", "stable", "dead"].includes(creature.life) || typeof creature.reaction !== "boolean"
          || !Array.isArray(creature.effects) || !creature.effects.every((effect) => typeof effect === "string" || number(effect))
          || engine === "Lean" && typeof creature.concentrating !== "boolean"
          || !Array.isArray(creature.slots) || !creature.slots.every(number) || !object(creature.uses) || !Object.values(creature.uses).every(number))
          return `${engine} printed a malformed creature at ${index}`;
      }
    }
    if (record.error) return null;
    if (!record.log.length) return `${engine} printed no opening state`;
    const finished = record.log.some((line) => line.state.ask.kind === "finished");
    if (record.log.length < inputs.length + 1 && !finished)
      return `${engine} replay stopped after ${record.log.length - 1} of ${inputs.length} inputs`;
    return null;
  };
  let infrastructure = incomplete(t, "TS") ?? incomplete(l, "Lean");
  const uses = Object.fromEntries(testCase.roster.map((e) => [e.id, Object.keys(({ ...sheets[e.sheet], ...e.with }).uses ?? {})]));
  if (!infrastructure) for (let index = 0; index < Math.min(t.log.length, l.log.length); index++) {
    for (const [id, words] of Object.entries(uses)) for (const word of words) {
      if (!Object.hasOwn(t.log[index].state.creatures[id].uses, word) && !Object.hasOwn(l.log[index].state.creatures[id].uses, word))
        infrastructure = `both engines omitted declared resource ${id}.${word} at row ${index}`;
    }
  }
  if (infrastructure) return { status: "SKIP", verdict: null, text: null, error: infrastructure,
    infrastructure: true, blocks: { ts: [], lean: [] } };
  const a = normalize(t.log, uses, l?.log ?? [], t.log), b = normalize(l?.log ?? [], uses, l?.log ?? [], t.log);
  let verdict = null;
  for (let i = 0; i < Math.max(a.length, b.length) && !verdict; i++) {
    if (!a[i] || !b[i]) break;
    const differ = (x, y, at = i) => { if (x.join("\n") !== y.join("\n")) verdict = { at: i, input: a[i].input, ts: x.filter((s) => !y.includes(s)), lean: y.filter((s) => !x.includes(s)), raw: [a[at].raw, b[i].raw] }; };
    if (!b[i].finished) { differ(a[i].lines, b[i].lines); continue; }
    // N5: the engine has no end of battle, so the comparison stops where Lean declares it. The engine first gets the answers that it still asks for,
    // of the same block or of the lines after it, until it has carried out the command.
    const over = b[i].lines[0].startsWith("rejected: ") && Array.isArray(testCase.inputs[i - 1]);
    let end = i;
    while (!a[end].committed && end < a.length - 1) end++;
    if (over || end > i) {
      const down = (facts) => changed(a[i].prior, facts).filter((y) => /\.(hp|life)\b/.test(y));
      if (a[end].committed) differ(down(a[end].now), down(b[i].now), end);
      else verdict = { at: end, input: a[end].input, ts: [a[end].lines.at(-1)], lean: ["the battle is over"], raw: [a[end].raw, b[i].raw] };
    } else {
      const drop = (x) => x.lines.filter((y) => !/^(turn|asks): /.test(y) && !y.startsWith("turn.") && !/\.(reaction|tempHp): | has /.test(y));
      differ(drop(a[i]), drop(b[i]));
    }
    break;
  }
  // A command that both refuse because an answer is awaited is a mistake in the case, and what comes after it compares nothing.
  const stuck = verdict ? -1 : a.findIndex((x, i) => x.raw.startsWith("adapter: an answer is awaited") && b[i]?.lines[0] === "rejected: unexpected-input");
  // The same for an answer of a block that neither side has asked for: the rest of the block is lost.
  const spare = verdict || stuck >= 0 ? -1 : a.findIndex((x, i) => Array.isArray(testCase.inputs[i - 1]) && x.lines[0] === "rejected: unexpected-input" && b[i]?.lines[0] === x.lines[0]);
  if (spare >= 0) verdict = { at: spare, input: a[spare].input, ts: ["an answer of the block is not asked for"], lean: ["neither side asks"], raw: [a[spare].raw, b[spare].raw] };
  if (stuck >= 0) verdict = { at: stuck, input: a[stuck].input, ts: ["the case is stuck"], lean: ["both wait for an answer"], raw: [a[stuck].raw, b[stuck].raw] };
  // So is a case that ends at a question: what the answer does was never compared.
  const open = verdict || b.at(-1)?.finished ? undefined : [t.log, l?.log ?? []].every((log) => log.at(-1) && !["command", "finished"].includes(log.at(-1).state.ask.kind)) && b.at(-1);
  if (open && !t.error && !l?.error) verdict = { at: b.length - 1, input: open.input, ts: ["the case ends at a question"], lean: [open.lines.at(-1)], raw: [a.at(-1).raw, open.raw] };
  const error = t.error ? `TS ${t.error}` : l?.error ? `Lean ${l.error}` : !l ? "Lean printed nothing" : null;
  const text = verdict && `at input ${verdict.at} "${verdict.input}": TS [${verdict.ts.join("; ")}] Lean [${verdict.lean.join("; ")}]`;
  // A word that Lean does not know is a rule that was lost, for example by the translator. It is not a gap of the engine.
  const lost = !t.error && l?.error?.includes("Lean has no word");
  return { status: verdict || lost ? "DIFF" : error ? "SKIP" : "ok", verdict, text, error, blocks: { ts: a, lean: b } };
}

function main([tsFile, leanFile, casesDir, ...flags]) {
  const verbose = flags.includes("--verbose");
  const logs = flags.includes("--logs") ? flags[flags.indexOf("--logs") + 1] : null;
  const option = (flag) => flags.includes(flag) ? flags[flags.indexOf(flag) + 1] : null;
  const read = (file) => {
    const records = new Map(), duplicates = new Set(), errors = [];
    for (const [index, line] of fs.readFileSync(file, "utf8").split("\n").entries()) {
      if (!line.trim()) continue;
      try {
        const record = JSON.parse(line);
        if (typeof record.case !== "string" || !Array.isArray(record.log)) throw Error("expected case and log");
        if (records.has(record.case)) duplicates.add(record.case);
        records.set(record.case, record);
      } catch (error) { errors.push(`line ${index + 1}: ${error.message}`); }
    }
    return { records, duplicates, errors };
  };
  const ts = read(tsFile), lean = read(leanFile);
  const manifest = option("--manifest");
  const files = manifest ? JSON.parse(fs.readFileSync(manifest, "utf8"))
    : fs.readdirSync(casesDir).filter((name) => name.endsWith(".json")).sort().map((name) => path.join(casesDir, name));
  const names = new Set(), rows = [];
  const counts = { ok: 0, DIFF: 0, SKIP: 0 }, recorded = { DIFF: 0, SKIP: 0 };
  for (const file of files) {
    const name = path.basename(file, ".json");
    const testCase = JSON.parse(fs.readFileSync(file, "utf8"));
    const t = ts.records.get(name), l = lean.records.get(name);
    const faults = [names.has(name) && "duplicate manifest case", ts.duplicates.has(name) && "duplicate TS output",
      lean.duplicates.has(name) && "duplicate Lean output", ...ts.errors.map((error) => `TS ${error}`),
      ...lean.errors.map((error) => `Lean ${error}`), !t && "TS printed nothing", !l && "Lean printed nothing"].filter(Boolean);
    names.add(name);
    let result;
    try {
      result = faults.length ? { status: "SKIP", error: faults.join("; "), infrastructure: true, blocks: { ts: [], lean: [] } }
        : compareCase(testCase, t, l);
    } catch (error) {
      result = { status: "SKIP", error: `comparison failed: ${error.message}`, infrastructure: true, blocks: { ts: [], lean: [] } };
    }
    let { status, verdict, text, error, blocks } = result, note = text ?? error ?? "";
    const actualStatus = status;
    const infrastructure = result.infrastructure || Boolean(t?.error?.startsWith("crash:") || l?.error?.startsWith("crash:"));
    const historical = testCase.known;
    const matchesKnown = Boolean(historical && note === historical.says && !infrastructure);
    const staleKnown = Boolean(historical && !matchesKnown);
    const classification = infrastructure ? "infrastructure-failure" : actualStatus === "ok" ? "actual-agreement"
      : actualStatus === "SKIP" ? "skip" : matchesKnown ? "known-divergence" : "new-divergence";
    rows.push({ case: name, path: file, revision: option("--revision") ?? null, classification, actualStatus,
      staleKnown, known: historical ?? null, reason: note || null });
    if (logs) for (const [engine, own] of Object.entries(blocks))
      fs.writeFileSync(path.join(logs, `${name}.${engine}.log`), own.map((x) => `> ${x.input}\n${x.lines.map((y) => `  ${y}`).join("\n")}\n`).join(""));
    const ms = `ts ${t?.ms ?? "-"} ms, lean ${l?.ms ?? "-"} ms`;
    if (historical) {
      if (matchesKnown) { note = `[${historical.finding}, on record] ${note}`; recorded[status]++; }
      else { if (status === "ok") status = "DIFF"; note = `[${historical.finding} is on record with another text] ${note || "the engines agree now"}`; }
    }
    counts[status]++;
    console.log(`${status.padEnd(5)} ${name.padEnd(28)} ${ms.padEnd(24)} ${note.slice(0, verbose ? undefined : 330)}`);
    if (verbose && verdict) console.log(`        TS says: ${verdict.raw[0] || "-"}\n        Lean says: ${verdict.raw[1] || "-"}`);
  }
  for (const name of new Set([...ts.records.keys(), ...lean.records.keys()])) if (!names.has(name)) {
    counts.SKIP++;
    rows.push({ case: name, path: null, revision: option("--revision") ?? null,
      classification: "infrastructure-failure", actualStatus: "SKIP", staleKnown: false, known: null, reason: "output outside requested manifest" });
    console.log(`SKIP  ${name} output outside requested manifest`);
  }
  const classifications = Object.fromEntries(["actual-agreement", "known-divergence", "new-divergence", "skip", "infrastructure-failure"]
    .map((kind) => [kind, rows.filter((row) => row.classification === kind).length]));
  console.log(`replays: ${JSON.stringify(classifications)}; stale known text: ${rows.filter((row) => row.staleKnown).length}`);
  const ledger = option("--ledger") ?? (logs && path.join(logs, "ledger.ndjson"));
  if (ledger) fs.writeFileSync(ledger, rows.map((row) => JSON.stringify(row)).join("\n") + "\n");
  const news = counts.DIFF - recorded.DIFF, skips = counts.SKIP - recorded.SKIP;
  console.log(`rules: ${counts.ok} ok, ${counts.DIFF} DIFF (${recorded.DIFF} on record, ${news} new), ${counts.SKIP} SKIP (${recorded.SKIP} on record, ${skips} new)`);
  // A case that was not played compares nothing.
  process.exitCode = news || skips || !names.size ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
