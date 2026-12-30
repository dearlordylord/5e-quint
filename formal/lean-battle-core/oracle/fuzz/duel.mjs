// One battle in both engines, step by step, and the first disagreement of each step.
import fs from "node:fs";
import { checkTransition, checkRoll, checkQuestionCount, checkAutomaticWork, checkCommand, checkAttackAction, LawViolation } from "./laws.mjs";
import { spawn } from "node:child_process";
import readline from "node:readline";
import { compareCase } from "../compare.mjs";
import { Battle, Rejected, Unsupported, answerAll, apply, modifier, opening, play } from "../adapters/ts.mjs";
import { initialAcceptedLedgers, advanceAcceptedLedgers, assertAcceptedLedgers } from "./accepted-ledgers.mjs";

/** `oracle-lean --serve`: a case goes in as one line, its log comes out as one. */
export class Lean {
  constructor(binary, sheets, seconds = 20) { Object.assign(this, { binary, sheets, seconds, child: null, asked: 0 }); }

  start() {
    this.child = spawn(this.binary, ["--serve", this.sheets], { stdio: ["pipe", "pipe", "inherit"] });
    this.waiting = null;
    readline.createInterface({ input: this.child.stdout }).on("line", (line) => this.waiting?.(line));
    this.child.on("exit", () => { this.child = null; this.waiting?.(null); });
    this.child.stdin.on("error", () => {});
  }

  async ask(testCase) {
    if (!this.child) this.start();
    this.asked++;
    const line = await new Promise((resolve) => {
      const child = this.child, clock = setTimeout(() => { child.kill("SIGKILL"); this.child = null; resolve("timeout"); }, this.seconds * 1000);
      this.waiting = (x) => { clearTimeout(clock); this.waiting = null; resolve(x); };
      child.stdin.write(`${JSON.stringify(testCase)}\n`);
    });
    if (line === "timeout") return { log: [], error: "timed out" };
    return line === null ? { log: [], error: "crashed" } : JSON.parse(line);
  }

  stop() { this.child?.kill(); }
}

const vocabulary = JSON.parse(fs.readFileSync(new URL("../vocabulary.json", import.meta.url), "utf8"));

/** Lean's word for what the engine never asks. Blessed Healer has one for each slot. */
function automatic(option, command, levels = {}) {
  if (!vocabulary.automatic.includes(option)) return null;
  const word = command.split(" ")[0];
  return option === "blessed-healer" ? `${option}/${/\/(\d)$/.exec(word)?.[1] ?? levels[word] ?? 1}` : option;
}

const escaped = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What a disagreement is, whoever is in it and whatever was rolled: the command and the changed facts without names and numbers. */
export function signature(roster, command, { ts, lean }) {
  const names = new RegExp(`(?<![\\w-])(${roster.map((e) => escaped(e.id)).join("|")})(?![\\w-])`, "g");
  // Which slot or which other number does not matter, that a fact is there does.
  const plain = (lines) => [...new Set(lines.filter((l) => !l.startsWith("turn: ")).map((l) => l.replace(names, "X").replace(/-?\d+/g, "N").replace(/slotN/g, "slot")))].sort().join("; ");
  return `${command.split(" ")[0]}: TS [${plain(ts)}] Lean [${plain(lean)}]`;
}

export class Duel {
  constructor(lean, setup, levels) {
    this.lean = lean;
    this.engineOnly = lean === null;
    this.levels = levels; // of the spells
    this.setup = setup; // {roster, leanDeclines}
    this.steps = [];
    this.log = [];
    this.asks = 0;
  }

  get inputs() { return this.steps.flatMap((s) => s.inputs); }
  testCase(inputs = this.inputs) { return { ...this.setup, inputs }; }

  /** The first line of both logs. */
  async open() {
    this.battle = new Battle(this.setup);
    this.battle.onOperation = this.operationEvidence;
    this.battle.onLine = (...args) => this.evidence?.line(...args);
    // `this.battle` is the battle before the command: a command is tried on a fork of it.
    this.battle.onAccepted = (...args) => checkTransition(...args, this.battle.session.state);
    this.battle.onRoll = checkRoll;
    this.battle.onQuestionCount = checkQuestionCount;
    this.battle.onAutomaticWork = checkAutomaticWork;
    this.log = [opening(this.battle)];
    this.battle.acceptedFold = { advance: advanceAcceptedLedgers,
      value: initialAcceptedLedgers(this.setup.roster, this.battle.sheets, this.battle.session.state, this.log[0].state,
        this.battle.reactionAdmissions(), this.battle.resourceOpening()) };
    assertAcceptedLedgers(this.battle.acceptedFold.value);
    return this.judge([], "start", this.log);
  }

  async judge(inputs, command, log) {
    if (this.engineOnly) {
      this.leanState = log.at(-1).state;
      return { status: "ok", finished: this.leanState.ask.kind === "finished" };
    }
    const testCase = this.testCase(inputs);
    await this.commandBoundary?.("pause");
    let l;
    try { l = await this.lean.ask(testCase); }
    finally { await this.commandBoundary?.("resume"); }
    const found = compareCase(testCase, { log }, l);
    this.lastComparison = { ts: { log }, lean: l, result: found };
    this.leanState = Array.isArray(l?.log) ? l.log.at(-1)?.state : undefined;
    if (found.status === "ok") return { status: "ok", finished: l.log.at(-1).state.ask.kind === "finished" };
    if (found.infrastructure || found.status === "SKIP") return { status: "infrastructure", infrastructure: true, comparisonStatus: found.status, text: found.error };
    const sides = found.verdict ?? { ts: ["runs"], lean: [l.error ?? "?"], raw: [] };
    return { status: "DIFF", text: found.text ?? `at input ${log.length - 1} "${command}": ${found.error}`, sig: signature(this.setup.roster, command, sides), raw: sides.raw, refused: sides.lean.some((x) => x.startsWith("rejected")) };
  }

  /** What there is on the table when a step is made: effects, who is down, what the actor is. Known disagreements may ask for it. */
  context(by, log = this.log, lines = []) {
    const words = new Set([this.battle.sheets[by]?.monster ? "by stat block" : `by ${this.battle.sheets[by]?.class}`]);
    for (const e of this.setup.roster) words.add(`sheet ${e.sheet}`);
    for (const step of this.steps) words.add(`before ${step.lines[0].split(" ")[0]}`);
    for (const line of lines.slice(1)) if (!/^\??(d20|dice|decline)/.test(line)) words.add(`said ${line.split(" ")[0].replace("?", "")}`);
    for (const line of [...this.log.slice(-1), ...log.slice(-1)]) for (const [id, c] of Object.entries(line.state.creatures)) {
      if (c.life !== "alive") words.add(c.life);
      for (const e of c.effects) { words.add(e); if (id === by) words.add(`actor ${e}`); }
    }
    return [...words].sort().join(", ");
  }

  /** Who loses how much in each engine, for the conditions of `known.mjs`. */
  facts(by, log, lines) {
    const sheets = this.battle.sheets, was = this.log.at(-1).state.creatures, ts = log.at(-1).state.creatures, lean = this.leanState?.creatures ?? {}, all = ({ hp, tempHp }) => hp + tempHp;
    const hp = this.setup.roster.flatMap(({ id, sheet, team }) => lean[id] && (ts[id].hp !== lean[id].hp || ts[id].tempHp !== lean[id].tempHp)
      ? [{ id, sheet, team, ts: all(was[id]) - all(ts[id]), lean: all(was[id]) - all(lean[id]), down: !ts[id].hp || !lean[id].hp, named: new RegExp(`[ @]${escaped(id)}(?![\\w-])`).test(lines[0]) }] : []);
    return {
      by, hp, command: lines[0], agreed: false, features: sheets[by]?.features ?? [],
      modifiers: Object.fromEntries(["int", "cha"].map((a) => [a, modifier(sheets[by], a)])),
      enlarged: Object.keys(was).filter((id) => sheets[id].monster && was[id].effects.some((e) => ["enlarge-reduce", "potion-of-growth"].includes(e))),
      healer: Math.max(0, ...lines.flatMap((x) => /^blessed-healer\/(\d)$/.exec(x)?.[1] ?? []).map(Number)),
      saves: lines.some((x) => /^\??d20 .*for=\S+\.(str|dex|con|int|wis|cha)$/.test(x)),
      attackRoll: lines.some((x) => /^\??d20 /.test(x) && !x.includes("for=")),
      critical: lines.some((x) => /^\??d20 (.* )?20\b/.test(x)) || Object.values(was).some((c) => c.effects.some((e) => ["paralyzed", "unconscious"].includes(e))),
      before: this.steps.map((s) => s.lines[0].split(" ")[0]),
      reaction: lines.some((x) => /^(opportunity-attack|retaliation)\b/.test(x)),
      winner: this.leanState?.ask.kind === "finished" ? { party: "party", foes: "foes" }[this.leanState.ask.winner] : null,
    };
  }

  /** Plays a command with the answers that `answers(battle)` gives, in both engines. The battle goes on only if they agree in the end.
  `status`: `ok`, `DIFF`, `crash`, `refused` by both, or `unsupported` by the adapter. `diffs`: what they disagree about, also where the battle can go on: another
  order of the questions, or a question that one of them alone asks. */
  async step(by, command, answers) {
    await this.commandBoundary?.("begin", { by, commandLines: [command].flat() });
    try { return await this.tryStep(by, command, answers); }
    finally { await this.commandBoundary?.("end"); }
  }

  async tryStep(by, command, answers) {
    const batches = [[command].flat().length];
    this.evidence?.candidate("proposal", [[command].flat()], batches);
    const trial = this.battle.fork(), lines = [command].flat(), asked = lines.map(() => null), fail = (status, text, more) => ({ status, text: `${lines[0]}: ${text}`, diffs: [], ...more });
    try {
      trial.brutal = lines.some((x) => x.startsWith("brutal-strike/"));
      Object.assign(trial, { moreDice: false, radiant: false });
      this.evidence?.proposal(lines, batches);
      for (const [index, line] of lines.entries()) apply(trial, line, index);
      for (let i = 0; trial.pending; i++) {
        checkQuestionCount(i + 1);
        this.evidence?.phase("answer-generation");
        const ask = trial.ask(), more = answers(trial), offset = lines.length;
        lines.push(...more);
        batches.push(lines.length);
        asked.push(...more.map(() => ask));
        this.evidence?.proposal(lines, batches);
        answerAll(trial, more, offset);
      }
    } catch (e) {
      if (e instanceof Unsupported) return fail("unsupported", e.message.slice(0, 200));
      if (!(e instanceof Rejected)) return this.crash(by, lines, e);
      // An answer that the adapter has made itself and the engine does not take is a fault of the adapter.
      if (lines.length > [command].flat().length) return fail("unsupported", `${lines.at(-1)} refused: ${e.raw.slice(0, 200)}`);
      const got = await this.settle(by, lines, asked, [command].flat().length);
      return { ...got, status: got.status === "ok" ? "refused" : got.status };
    }
    return this.settle(by, lines, asked, [command].flat().length);
  }

  crash(by, lines, e) {
    const text = `${lines[0]}: ${e.message.slice(0, 300)}`;
    return { status: "crash", text, diffs: [{ sig: crashed(lines[0], e), independentLaw: e instanceof LawViolation, text, lines, inputs: structuredClone(this.evidence?.record.inputs ?? [lines]), block: true, context: this.context(by, this.log, lines) }] };
  }

  /** One line after the other compares every question. A block compares what came of it. What one side alone asks is left to it by a `?`. */
  async settle(by, lines, asked, commands) {
    const word = lines[0].split(" ")[0], diffs = [], differs = (got, own, block, sig = got.sig) => diffs.push({ sig, text: got.text, raw: got.raw, lines: own, block, context: got.context, facts: got.facts });
    const alone = await this.commit(by, lines, lines);
    if (alone.error) return this.crash(by, lines, alone.error);
    if (alone.infrastructure) return { ...alone, diffs };
    if (this.engineOnly) {
      // Nothing to compare. But the engine may take the rolls for several targets only as one block, as they were given.
      const got = alone.accepted ? alone : await this.commit(by, [lines], lines);
      if (got.error) return this.crash(by, lines, got.error);
      return { ...got, status: got.accepted ? "ok" : "refused", diffs };
    }
    if (alone.status === "ok") return { ...alone, diffs };
    if (lines.length === 1 && this.leanState?.ask.kind !== "reaction") { differs(alone, lines, false); return { ...alone, diffs }; }
    let now = [...lines], block, last = null, renamed = false;
    for (let i = 0; i < 12; i++) {
      block = await this.commit(by, [now], now);
      if (block.error) return this.crash(by, now, block.error);
      if (block.infrastructure) return { ...block, diffs };
      if (block.status === "ok") break;
      last = { block, lines: [...now] };
      const open = this.leanState?.ask;
      if (open?.kind === "reaction") {
        const option = open.options[0], base = option.replace(/-undead$/, ""), said = now.indexOf(base);
        // Lean has a word of its own for a smite at an Undead or a Fiend.
        if (base !== option && said > 0) { now[said] = option; renamed = true; continue; }
        const own = automatic(option, lines[0], this.levels);
        if (now.filter((x) => x.endsWith(own ?? `decline ${option}`)).length > 3) break;
        if (!own) differs(block, last.lines, true, `${word}: Lean alone asks about ${option}${asked.some((a) => a?.options?.includes(option)) ? " once more" : ""}`);
        now.push(own ?? `?decline ${option}`);
        continue;
      }
      // The damage of a spell from which everybody is safe: Lean rolls it before the saves.
      if (open?.kind === "dice" && !now.at(-1).startsWith("?dice")) {
        differs(block, last.lines, true, `${word}: Lean alone asks for dice`);
        now.push(`?dice ${Array(Number(open.dice.split("d")[0]) + Number(open.extra?.[0] ?? 0)).fill(1).join(" ")}`);
        continue;
      }
      let found = false;
      for (let k = now.length - 1; k >= commands && !found && block.refused; k--) {
        if (now[k].startsWith("?") || k >= asked.length) continue;
        const less = now.map((x, n) => (n === k ? `?${x}` : x)), got = await this.commit(by, [less], less);
        if (got.infrastructure) return { ...got, diffs };
        if (got.error instanceof LawViolation) return this.crash(by, less, got.error);
        if (got.status !== "ok" && (got.status !== "DIFF" || got.refused || this.leanState?.ask.kind !== "command")) continue;
        const ask = asked[k];
        differs(last.block, last.lines, true, `${word}: the engine alone asks ${ask?.kind === "reaction" ? `about ${ask.options.join("|")}` : `for ${ask?.kind} ${ask?.concentration ? "concentration" : ask?.ability ?? ""}${this.lifeOf(ask?.by, got.life)}`}`.trim());
        now = less;
        block = got;
        found = true;
      }
      // The dice of darts that a Shield has stopped, or of all.
      const names = [...new Set(now.flatMap((x) => /^dice .*(for=\S+)/.exec(x)?.[1] ?? []))];
      for (const name of found || !block.refused || !names.length ? [] : [...names, ""]) {
        const spare = now.map((x) => (x.startsWith("dice") && x.endsWith(name) ? `?${x}` : x)), got = await this.commit(by, [spare], spare);
        if (got.infrastructure) return { ...got, diffs };
        if (got.error instanceof LawViolation) return this.crash(by, spare, got.error);
        if (got.status !== "ok") continue;
        differs(block, now, true, `${word}: the engine alone asks for dice`);
        block = got;
        now = spare;
        break;
      }
      break;
    }
    if (block.status === "ok") {
      for (const d of diffs) d.facts = { ...d.facts, agreed: true };
      if (!diffs.length && !renamed && commands === 1 && !now.some((x) => vocabulary.automatic.includes(x.split("/")[0]))) differs(alone, lines, false, alone.sig.replace(/^(\S+): /, "$1, order only: "));
      return { ...block, diffs };
    }
    if (block.status === "DIFF" && !block.refused) last = { block, lines: now };
    differs(last.block, last.lines, true);
    return { ...last.block, diffs };
  }

  /** Down before the step, or after it. */
  lifeOf(id, after) { return id && [this.log.at(-1)?.state.creatures[id]?.life, after?.[id]].some((life) => life && life !== "alive") ? " of who is down" : ""; }

  async commit(by, inputs, lines) {
    this.evidence?.candidate(Array.isArray(inputs[0]) ? "block" : "lines", inputs);
    const battle = this.battle.fork();
    let log;
    try {
      let offset = 0;
      log = [...this.log, ...inputs.map((input) => { const result = play(battle, input, offset); offset += [input].flat().length; return result; })];
      if (battle.acceptedFold) assertAcceptedLedgers(battle.acceptedFold.value);
      if (!battle.pending && log.at(-1).result === "accepted") {
        checkAttackAction(this.battle.session.state, battle.session.state, this.log.at(-1).state, log.at(-1).state, lines[0], this.battle.sheets[by]);
        checkCommand(this.battle.session.state, battle.session.state, { ...this.log.at(-1).state, currentActorId: this.log.at(-1).state.actor }, { ...log.at(-1).state, currentActorId: log.at(-1).state.actor }, lines[0]);
      }
    } catch (error) { return { status: "crash", error }; }
    const context = this.context(by, log, lines), found = { ...await this.judge([...this.inputs, ...inputs], lines[0], log), inputs, context, facts: this.facts(by, log, lines), accepted: log.at(-1).result === "accepted",
      life: Object.fromEntries(Object.entries(log.at(-1).state.creatures).map(([id, c]) => [id, c.life])) };
    if (found.status === "ok" && log.at(-1).result === "accepted") {
      Object.assign(this, { battle, log });
      this.steps.push({ by, lines: [...lines], inputs });
      this.evidence?.committed(this.steps);
    }
    return found;
  }
}

export const crashed = (line, e) => `${line.split(" ")[0]}: crash ${e.message.slice(0, 60)}`;
