import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Battle, opening, play } from "../adapters/ts.mjs";
import { compareCase } from "../compare.mjs";
import { Lean } from "../fuzz/duel.mjs";

const [mode, directory] = process.argv.slice(2);
const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
const original = JSON.parse(fs.readFileSync(new URL("../cases/ask-spiritual-weapon-critical.json", import.meta.url), "utf8"));
const lean = new Lean(process.env.FUZZ_LEAN, process.env.FUZZ_SHEETS);
const evidence = { mode, checks: [], runs: [] };

async function replay(label, inputs, compareNative = true) {
  const { known, ...fixture } = original;
  fixture.inputs = inputs;
  const battle = new Battle(fixture), log = [opening(battle)], holes = [];
  for (const input of inputs) {
    log.push(play(battle, input));
    holes.push({ holeId: battle.hole?.holeId ?? null, ask: structuredClone(battle.ask()) });
  }
  const native = compareNative ? await lean.ask(fixture) : null;
  const verdict = compareNative ? compareCase(fixture, { log }, native) : null;
  const row = { label, scope: compareNative ? "TS/native comparison" : "TS invalid-fill control", fixture, ts: { log }, lean: native, holes, verdict };
  evidence.runs.push(row);
  fs.writeFileSync(path.join(directory, `${mode}-${label}.json`), `${JSON.stringify(row, null, 2)}\n`);
  if (compareNative) {
    assert.equal(native.error, undefined, `${label}: native setup must run`);
    assert.equal(native.log.length, log.length, `${label}: every requested input is observed`);
  }
  return row;
}

function damageHole(run, at, dice) {
  for (const [engineName, log] of [["TS", run.ts.log], ["Lean", run.lean.log]]) {
    assert.equal(log[at].state.ask.kind, "dice", `${run.label}: ${engineName} reaches damage dice`);
    assert.equal(log[at].state.ask.dice, dice, `${run.label}: ${engineName} requests ${dice}`);
  }
}

function resolved(run, damage) {
  assert.equal(run.ts.log[3].result, "accepted", "critical damage accepts two d8, or normal damage accepts one d8");
  for (const [engineName, log] of [["TS", run.ts.log], ["Lean", run.lean.log]]) {
    const state = log[3].state;
    assert.equal(state.creatures.ogre.hp, 68 - damage, `${engineName}: actual damage is ${damage}`);
    assert.equal(state.creatures.cleric.slots[1], 2, `${engineName}: one level-2 slot is spent`);
    assert.equal(state.bonusAction, 0, `${engineName}: Bonus Action is spent`);
    assert.equal(state.ask.kind, "command", `${engineName}: command resumes after damage`);
    assert.equal(log[4].result, "accepted", `${engineName}: end after the spell is accepted`);
    assert.equal(log[4].state.actor, "ogre", `${engineName}: next turn reached`);
  }
  assert.equal(run.verdict.status, "ok", JSON.stringify(run.verdict));
}

try {
  if (mode === "clean") {
    const critical = await replay("critical", ["spiritual-weapon ogre", "d20 20", "dice 8 8", "end"]);
    damageHole(critical, 2, "2d8");
    resolved(critical, 19);
    evidence.checks.push("two-d8 critical resolves 19 damage in both engines");
    const normal = await replay("normal", ["spiritual-weapon ogre", "d20 19", "dice 8", "end"]);
    damageHole(normal, 2, "1d8");
    resolved(normal, 11);
    evidence.checks.push("one-d8 normal hit resolves 11 damage in both engines");
    // The invalid-fill control checks TS face-count admission; valid paths compare both engines.
    const invalid = await replay("invalid-one-die", ["spiritual-weapon ogre", "d20 20", "dice 8", "dice 8 8", "end"], false);
    assert.equal(invalid.ts.log[2].state.ask.dice, "2d8");
    assert.equal(invalid.ts.log[3].state.ask.dice, "2d8");
    assert.notEqual(invalid.holes[1].holeId, null, "critical TS damage hole is concrete");
    assert.equal(invalid.holes[2].holeId, invalid.holes[1].holeId, "bad fill preserves the exact TS hole");
    assert.equal(invalid.ts.log[3].result, "rejected", "TS: one die cannot finish a two-die critical");
    assert.equal(invalid.ts.log[4].result, "accepted", "TS: correct retry is accepted");
    assert.equal(invalid.ts.log[4].state.creatures.ogre.hp, 49, "TS: correct retry deals damage once");
    assert.equal(invalid.ts.log[5].result, "accepted", "TS: turn can end after retry");
    evidence.checks.push("TS one-die critical rejected, same hole retained, valid retry applies damage once");
  } else {
    assert.equal(mode, "fault");
    const critical = await replay("critical", ["spiritual-weapon ogre", "d20 20", "dice 8 8"]);
    damageHole(critical, 2, "2d8");
    assert.ok(engine.spiritualWeaponCriticalFaultHits > 0, "the actual critical proxy validator branch was reached");
    assert.equal(critical.ts.log[3].result, "rejected", "historical fault refuses the two dice it requests");
    assert.equal(critical.ts.log[3].reason, "bad-dice");
    assert.match(critical.ts.log[3].raw, /filled dice count does not match current phase/);
    assert.equal(critical.ts.log[3].state.ask.dice, "2d8");
    assert.equal(critical.holes[2].holeId, critical.holes[1].holeId, "fault leaves the critical hole pending");
    assert.equal(critical.lean.log[3].result, "accepted");
    assert.equal(critical.lean.log[3].state.creatures.ogre.hp, 49);
    assert.equal(critical.verdict.status, "DIFF", "the real runtime fault remains an observable disagreement");
    assert.match(critical.verdict.text, /rejected: bad-dice/);
    const hits = engine.spiritualWeaponCriticalFaultHits;
    const normal = await replay("normal", ["spiritual-weapon ogre", "d20 19", "dice 8", "end"]);
    damageHole(normal, 2, "1d8");
    resolved(normal, 11);
    assert.equal(engine.spiritualWeaponCriticalFaultHits, hits, "normal hit does not enter critical-only faulty branch");
    evidence.faultHits = hits;
    evidence.checks.push("historical critical proxy validation fault reached and caught; normal sibling still agrees");
  }
  evidence.status = "PASS";
} finally {
  lean.stop();
  fs.writeFileSync(path.join(directory, `${mode}-receipt.json`), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify({ mode, status: evidence.status ?? "FAIL", checks: evidence.checks, faultHits: evidence.faultHits }));
}
