import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Duel, Lean } from "../duel.mjs";
import { play } from "../../adapters/ts.mjs";
import { findingOf, known } from "../known.mjs";

const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
const planted = process.argv.includes("--planted");
const base = JSON.parse(fs.readFileSync(new URL("../found/F109-magic-missile.json", import.meta.url), "utf8"));
// Original 1-based indices in the 109-predicate audit. Keep the witnesses after retirement.
const predicates = [
  { initialIndex: 96, match: /magic-missile\S*: the engine alone asks about (counterspell\|)?shield$/ },
  { initialIndex: 97, match: /magic-missile\S*: TS \[\+ X has shield; X.ac: N -> N; X.reaction: true -> false; X.slot: N -> N\] Lean \[\]$/, on: /said shield/ },
];
const currentF109 = known.filter((entry) => entry.finding === "F109");
assert.ok([0, 2].includes(currentF109.length), "retire the two classifiers together or preserve both exact predicates");
if (currentF109.length) for (const [index, entry] of currentF109.entries()) {
  assert.equal(entry.match.source, predicates[index].match.source);
  assert.equal(entry.on?.source, predicates[index].on?.source);
  assert.equal(entry.test, undefined);
}
const lean = new Lean(process.env.ORACLE_LEAN, process.env.ORACLE_SHEETS);
const evidence = { planted, scenarios: [], executionFailures: [] };
const checkpoint = (battle) => battle.session.state.interruptStack.findLast((entry) => entry.kind === "interruptCheckpoint")?.frame;

async function run(targeted) {
  const fixture = structuredClone(base);
  delete fixture.known;
  fixture.inputs = [];
  const command = `magic-missile ${Array(3).fill(targeted ? "b" : "ogre").join(" ")}`;
  const observation = { name: targeted ? "targeted-shield" : "bystander-counterspell", fixture,
    faultBefore: engine.magicMissileFaultObservations?.length ?? 0, operations: [] };
  evidence.scenarios.push(observation);
  const duel = new Duel(lean, fixture, {});
  observation.start = await duel.open();
  assert.equal(observation.start.status, "ok", "both engines must start equivalent");
  observation.before = duel.log[0].state;
  const accepted = duel.battle.onAccepted;
  duel.battle.onAccepted = function (...args) {
    observation.operations.push({ operation: args[2], before: args[3], after: args[4] });
    accepted(...args);
  };
  let actualTrial;
  const generated = [command], asked = [null];
  let result = await duel.step("a", command, (battle) => {
    actualTrial = battle;
    if (!observation.checkpoint) {
      const frame = checkpoint(battle);
      assert.equal(frame?.trigger, "spellCast", "the actual spell-cast Reaction frame must be reached");
      assert.equal(frame.targetIds.includes("b"), targeted);
      const choices = battle.reactionChoices().map(({ responder, word, choice }) => ({ responder, word, choice }));
      observation.checkpoint = { frame, ask: battle.ask(), choices, state: battle.observe() };
      assert.ok(choices.some((choice) => choice.responder === "b" && choice.word === "counterspell"));
      const shield = choices.some((choice) => choice.responder === "b" && choice.word === "shield");
      observation.wrongTargetOffered = !targeted && shield;
      assert.equal(shield, targeted || planted, "Shield must require being a Magic Missile target");
      if (!targeted && !planted) {
        const fork = battle.fork(), session = fork.session, pending = fork.pending, fold = fork.acceptedFold;
        const before = fork.observe(), refused = play(fork, "shield");
        observation.refusal = { row: refused, sessionSame: fork.session === session, pendingSame: fork.pending === pending,
          ledgerSame: fork.acceptedFold === fold, resourcesSame: JSON.stringify(fork.observe()) === JSON.stringify(before) };
        assert.equal(refused.result, "rejected");
        assert.equal(observation.refusal.sessionSame, true);
        assert.equal(observation.refusal.pendingSame, true);
        assert.equal(observation.refusal.ledgerSame, true);
        assert.deepEqual(fork.observe(), before, "wrong-target Shield refusal must preserve the issued question and all resources");
      }
    }
    const lines = battle.propose(() => 1, (options) => (targeted || planted) && options.includes("shield") ? "shield" : "decline");
    generated.push(...lines);
    asked.push(...lines.map(() => battle.ask()));
    return lines;
  });
  if (targeted && result.status === "DIFF") {
    observation.requiredDiceSettlement = result;
    // All three darts hit b. One optional dice answer preserves their faces in TS;
    // Lean skips it after Shield, as the existing block contract permits.
    const dice = generated.flatMap((line) => line.startsWith("dice ") ? line.split(" ").slice(1).filter((word) => !word.startsWith("for=")) : []);
    assert.deepEqual(dice, ["1", "1", "1"]);
    const lines = generated.filter((line) => !line.startsWith("dice "));
    lines.push(`?dice ${dice.join(" ")}`);
    result = await duel.settle("a", lines, [asked[0], asked[1], asked[2]], 1);
  }
  observation.result = result;
  observation.after = actualTrial?.observe();
  observation.finalLean = duel.leanState;
  observation.faultAfter = engine.magicMissileFaultObservations?.length ?? 0;
  observation.faultDelta = observation.faultAfter - observation.faultBefore;
  observation.faultEvents = (engine.magicMissileFaultObservations ?? []).slice(observation.faultBefore, observation.faultAfter);
  observation.witnesses = (result.diffs ?? []).map((diff) => ({ ...diff, finding: findingOf(diff),
    matchingF109Predicates: predicates.flatMap((entry) => entry.match.test(diff.sig) && (!entry.on || entry.on.test(diff.context ?? "")) ? [entry.initialIndex] : []) }));
  assert.equal(observation.after.ask.kind, "command", "the actual generated cast must finish");
  assert.equal(observation.finalLean.ask.kind, "command", "the native Lean cast must finish");
  const before = observation.before.creatures, after = observation.after.creatures;
  assert.equal(after.a.slots[0], before.a.slots[0] - 1, "the completed caster must pay its first-level slot");
  if (!targeted) assert.equal(after.ogre.hp, before.ogre.hp - 6);
  if (targeted || planted) {
    assert.equal(after.b.reaction, false);
    assert.equal(after.b.slots[0], before.b.slots[0] - 1);
    assert.equal(after.b.ac, before.b.ac + 5);
    assert.equal(after.b.hp, before.b.hp);
  } else assert.deepEqual(after.b, before.b, "declining Counterspell must preserve the bystander's entire observed state");
  if (planted) {
    assert.ok(observation.wrongTargetOffered, "the clean target eligibility assertion must fail in the reached fault");
    assert.ok(observation.faultDelta > 0, "this history must reach the actual transformed guard");
    assert.ok(observation.faultEvents.every((event) => event.trigger === "spellCast" && !event.targetIds.includes(event.reactorId)));
    for (const [key, value] of Object.entries(before.b))
      assert.deepEqual(observation.finalLean.creatures.b[key], value, `Lean must preserve the bystander's ${key}`);
    assert.deepEqual([...new Set(observation.witnesses.flatMap((row) => row.matchingF109Predicates))].sort(), [96, 97],
      "both original F109 predicates need an actual Duel signature and context witness");
    assert.ok(observation.witnesses.filter((row) => row.matchingF109Predicates.length)
      .every((row) => row.finding === (currentF109.length ? "F109" : undefined)),
    "the real classifier must recognize the live witnesses before retirement and expose them after it");
  } else {
    assert.equal(result.status, "ok", JSON.stringify(result));
    assert.ok(observation.witnesses.every((row) => row.finding !== "F109"));
    observation.fixture = duel.testCase();
    assert.deepEqual(observation.after, duel.log.at(-1).state);
  }
}

try {
  for (const targeted of planted ? [false] : [false, true]) {
    try { await run(targeted); }
    catch (error) { evidence.executionFailures.push({ name: targeted ? "targeted-shield" : "bystander-counterspell", message: error.message, stack: error.stack }); }
  }
} finally {
  lean.stop();
  fs.writeFileSync(process.env.F109_EVIDENCE, JSON.stringify(evidence, (_key, value) => value instanceof Map ? { entries: [...value] } : value instanceof Set ? [...value] : value, 2) + "\n");
}
assert.deepEqual(evidence.executionFailures, [], "every requested history must reach and qualify its intended branch");
console.log(JSON.stringify({ histories: evidence.scenarios.length, completed: evidence.scenarios.filter((row) => row.after?.ask.kind === "command").length,
  witnesses: evidence.scenarios.flatMap((row) => row.witnesses ?? []).flatMap((row) => row.matchingF109Predicates), planted }));
