// Random battles in both engines. `oracle/fuzz/run.sh` starts it, see README.md.
//   fuzz.mjs <first seed> <last seed>
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findingOf } from "./known.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), work = path.join(here, ".work");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const JOBS = Number(process.env.FUZZ_JOBS ?? 3), BATTLE_SECONDS = 90, SHRINK_SECONDS = Number(process.env.FUZZ_SHRINK_SECONDS ?? 60);
/** The share of the battles that has to reach the last step. Seeds 1 to 300 have 298, and 5001 to 6000 have 993. */
const REACHED = 0.95;

// ---------------------------------------------------------------- one battle, in a process of its own

async function worker() {
  const { Duel, Lean } = await import("./duel.mjs"), { Dice, Player, roster } = await import("./generate.mjs"), { shrink } = await import("./shrink.mjs"), { REACTIONS } = await import("../adapters/ts.mjs");
  const pool = read(path.join(work, "pool.json")), lean = process.env.FUZZ_ENGINE_ONLY === "1" ? null : new Lean(process.env.FUZZ_LEAN, path.join(work, "sheets.json"));

  async function battle(seed) {
    const dice = new Dice(seed), out = { seed, failures: [], found: [], contents: [] }, has = new Set();
    let duel, player, first;
    // Some rosters the engine does not take. The next one is of the same stream.
    for (let i = 0; !duel && i < 8; i++) {
      const creatures = roster(dice, pool), setup = { about: `seed ${seed}`, leanDeclines: [...new Set([...pool.unasked, ...creatures.flatMap((c) => c.kit.leaves ?? [])])], roster: creatures.map((c) => c.entry) };
      const trial = new Duel(lean, setup, pool.levels);
      trial.progress = (testCase) => fs.writeFileSync(path.join(work, `progress-${seed}.json`), `${JSON.stringify(testCase, null, 1)}\n`);
      trial.progress(trial.testCase());
      try { first = await trial.open(); } catch (e) { out.failures.push({ kind: "roster", text: e.message.slice(0, 300) }); continue; }
      if (first.status !== "ok") { out.found.push({ ...first, setup, steps: [] }); out.failures.push({ kind: "start", text: first.text, sig: first.sig }); continue; }
      duel = trial;
      player = new Player(dice, creatures, pool);
      for (const { entry, kit } of creatures) {
        has.add(entry.sheet.startsWith("srd-") ? "stat block" : kit.tags?.includes("hand-written") ? "hand-written sheet" : "character");
        for (const t of kit.tags ?? []) has.add(t.split(":")[0]);
      }
      out.roster = creatures.map((c) => `${c.entry.id}/${c.entry.team[0]}`).join(" ");
    }
    if (!duel) return { ...out, end: "no roster", steps: 0, wanted: 0 };
    const wanted = 5 + dice.below(11);
    let misses = 0, tried = 0, finished = false;
    while (duel.steps.length < wanted && !finished && misses < 12) {
      const state = duel.battle.observe(), by = String(state.actor);
      const command = misses > 9 ? ["end"] : player.command(duel.battle, state);
      const steps = duel.steps.map(packed), got = await duel.step(by, command, player.answers(state));
      tried++;
      for (const d of got.diffs) out.found.push({ sig: d.sig, text: d.text, raw: d.raw, independentLaw: d.independentLaw, context: d.context, facts: d.facts, setup: duel.setup, steps: [...steps, { by, commands: command.length, lines: d.lines, block: d.block }] });
      if (got.status === "ok") { misses = 0; finished = got.finished; duel.steps.at(-1).commands = command.length; note(has, duel, command[0], state); continue; }
      misses++;
      if (got.status === "refused") { out.refused = (out.refused ?? 0) + 1; continue; }
      out.failures.push({ kind: got.status, text: got.text });
    }
    out.words = [...new Set(duel.steps.map((s) => s.lines[0].split(" ")[0]))];
    return { ...out, end: finished ? "won" : duel.steps.length >= wanted ? "last step" : "no way on", steps: duel.steps.length, wanted, tried, contents: [...has], case: { ...duel.testCase() } };
  }
  const packed = (s) => ({ by: s.by, commands: s.commands, lines: s.lines, block: s.inputs.some(Array.isArray) });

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

  process.on("message", async (job) => {
    try {
      process.send(job.shrink ? { shrunk: await shrink(lean, job.shrink, pool.levels, { tries: 600, seconds: SHRINK_SECONDS }) } : await battle(job.seed));
    } catch (e) { process.send({ seed: job.seed, broken: e.stack }); }
  });
  process.send("ready");
}

// ---------------------------------------------------------------- all battles

/** Gives the jobs to `JOBS` processes. One that is silent for too long is killed, and its job counts as timed out. */
function crew(jobs, seconds, done) {
  return Promise.all(Array.from({ length: Math.min(JOBS, jobs.length) }, async () => {
    while (jobs.length) {
      const child = fork(fileURLToPath(import.meta.url), ["--worker"], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
      let job = null, clock;
      await new Promise((over) => {
        const next = () => {
          clearTimeout(clock);
          job = jobs.shift();
          if (!job) { child.kill(); return over(); }
          clock = setTimeout(() => { child.kill("SIGKILL"); }, seconds * 1000);
          child.send(job);
        };
        child.on("message", (m) => { if (m !== "ready") { done(job, m); job = null; } next(); });
        child.on("exit", () => { clearTimeout(clock); if (job) done(job, null); over(); });
      });
    }
  }));
}

async function main(first, last) {
  // FUZZ_AGAIN="F74 F75": a small case for each of these too, though they are on record.
  const engineOnly = process.env.FUZZ_ENGINE_ONLY === "1";
  console.log(engineOnly ? "Engine-only independent law run. No Lean comparison." : "Differential TS/Lean run with independent engine laws.");
  const started = Date.now(), again = new Set((process.env.FUZZ_AGAIN ?? "").split(/[ ,]+/).filter(Boolean));
  const total = { battles: 0, reached: 0, agreed: 0, byFinding: {}, newBattles: 0, stuck: 0, timedOut: 0, refused: 0, steps: 0, unsupported: {} }, news = new Map(), contents = {}, words = {}, ends = {}, all = [];
  const seeds = Array.from({ length: last - first + 1 }, (_, i) => ({ seed: first + i }));
  await crew(seeds, BATTLE_SECONDS, (job, r) => {
    total.battles++;
    if (!r || r.broken) { total.timedOut++; console.log(`${String(job.seed).padStart(6)}  ${r ? `BROKEN ${r.broken}` : `TIMED OUT; replay ${path.join(work, `progress-${job.seed}.json`)}`}`); return; }
    all.push(r);
    ends[r.end] = (ends[r.end] ?? 0) + 1;
    // Who can only end the turn reaches the last step too, and compares next to nothing.
    const reached = ["won", "last step"].includes(r.end) && r.words.some((w) => w !== "end"), marks = [], fresh = new Set(), old = new Set();
    for (const f of r.found) {
      const finding = engineOnly || f.independentLaw ? null : findingOf(f);
      if (finding) { old.add(finding); if (!again.has(finding)) continue; }
      const key = finding ?? f.sig;
      if (!finding) fresh.add(key);
      const n = news.get(key);
      if (!n) news.set(key, { ...f, finding, seeds: [r.seed] });
      else { if (!n.seeds.includes(r.seed)) n.seeds.push(r.seed); if (f.steps.length < n.steps.length) Object.assign(n, { sig: f.sig, setup: f.setup, steps: f.steps, text: f.text, raw: f.raw, context: f.context }); }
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
    console.log(`${String(r.seed).padStart(6)}  ${`${r.steps}/${r.wanted}`.padEnd(6)} ${r.end.padEnd(10)} ${(r.roster ?? "-").padEnd(60)} ${marks.join(", ") || "ok"}`);
  });
  const fought = Math.round((Date.now() - started) / 1000);

  // The new ones as small cases.
  const out = process.env.FUZZ_KEEP ? path.join(here, "found") : path.join(work, "new");
  if (!process.env.FUZZ_KEEP) fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const list = [...news].sort((a, b) => b[1].seeds.length - a[1].seeds.length), small = new Map(), shrinks = list.filter(([, f]) => !f.independentLaw).slice(0, Number(process.env.FUZZ_SHRINK ?? 60)).map(([key, f]) => ({ key, shrink: { sig: f.sig, setup: f.setup, steps: f.steps, text: f.text, raw: f.raw, context: f.context } }));
  await crew(shrinks, SHRINK_SECONDS + 60, (job, r) => { if (r?.shrunk) small.set(job.key, r.shrunk); });
  const used = {};
  for (const [key, f] of list) {
    const s = small.get(key) ?? f, base = f.finding ? `${f.finding}-${f.sig.split(/[:,]/)[0].replace(/[^a-z0-9-]+/g, "-")}` : `seed-${Math.min(...f.seeds)}-${f.sig.split(/[:,]/)[0].replace(/[^a-z0-9-]+/g, "-")}`;
    used[base] = (used[base] ?? 0) + 1;
    const name = base + (used[base] > 1 ? `-${used[base]}` : "");
    const inputs = s.steps.flatMap((x) => x.block && x.lines.length > 1 ? [x.lines] : x.lines);
    fs.writeFileSync(path.join(out, `${name}.json`), `${JSON.stringify({ ...s.setup, ...{ about: `Found by the fuzzer at seed ${f.seeds.slice(0, 8).join(", ")}.` }, inputs, ...(f.finding && { known: { finding: f.finding, says: s.text } }) }, null, 1)}\n`);
    console.log(`\n${f.finding ?? "NEW"}   ${path.relative(process.cwd(), path.join(out, name))}.json  ${f.seeds.length} battles, ${s.steps.length} steps${small.get(key)?.shrunk ? "" : ", NOT SHRUNK"}\n      ${key}\n      ${s.text}\n      TS says: ${s.raw?.[0] || "-"}  Lean says: ${s.raw?.[1] || "-"}\n      On the table: ${s.context ?? "-"}`);
  }
  const fresh = list.filter(([, f]) => !f.finding).length;
  const lines = (o, n = 60) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v} ${k}`);
  console.log(`\nWhat the battles had: ${lines(contents, 200).join(", ")}`);
  console.log(`Commands that ${engineOnly ? "the engine" : "both engines"} carried out: ${Object.keys(words).length} different: ${lines(words, 40).join(", ")} …`);
  console.log(`Not played, by the adapter:\n  ${lines(total.unsupported, 25).join("\n  ")}`);
  fs.writeFileSync(path.join(work, "last.json"), JSON.stringify({ mode: engineOnly ? "engine-only" : "differential", total, contents, words, ends, all }));
  console.log(`Ends: ${lines(ends).join(", ")}. ${total.steps} steps carried out, ${total.refused} commands refused by ${engineOnly ? "the engine" : "both"}`);
  const findings = Object.entries(total.byFinding).map(([k, v]) => `${k} ${v}`).join(", ");
  const share = total.reached / total.battles, few = share >= REACHED ? "" : `. FAIL: fewer than ${100 * REACHED}% reached the last step, so the engine, its helpers or the adapter do not work, see "Not played"`;
  console.log(`battles: ${total.battles}, reached the last step ${total.reached}, ${engineOnly ? "law-clean" : "agreed throughout"} ${total.agreed}, known by finding ${Object.values(total.byFinding).reduce((a, b) => a + b, 0)} (${findings || "none"}), new ${fresh} (in ${total.newBattles} battles), stuck ${total.stuck}, timed out ${total.timedOut}, ${fought} s for the battles, ${Math.round((Date.now() - started) / 1000)} s in all${few}`);
  process.exitCode = fresh || total.timedOut || few ? 1 : 0;
}

if (process.argv.includes("--worker")) await worker();
else await main(Number(process.argv[2]), Number(process.argv[3] ?? process.argv[2]));
