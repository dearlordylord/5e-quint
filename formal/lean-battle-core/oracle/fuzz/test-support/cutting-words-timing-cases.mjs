import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Battle, opening, play } from "../../adapters/ts.mjs";
import { cuttingWordsTimingFailures } from "../cutting-words-timing.mjs";

const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
const evidence = { revision: process.env.CUTTING_WORDS_REVISION, scenarios: [], executionFailures: [], faultHits: 0 };
const planted = process.argv.includes("--planted");
const base = JSON.parse(fs.readFileSync(new URL("../found/F77-uncanny-dodge.json", import.meta.url), "utf8"));

function fixture(defense) {
  const testCase = structuredClone(base);
  delete testCase.known;
  testCase.about = "Cutting Words rechecks the reduced hit before Shield or Uncanny Dodge.";
  testCase.inputs = [];
  testCase.roster[0].with = { ...testCase.roster[0].with, level: 5, maxHp: 38, slots: [4, 3, 2] };
  testCase.roster[2] = { id: "defender", sheet: defense === "shield" ? "wizard5" : "rogue5", init: 20, team: "party",
    with: defense === "shield" ? { spells: ["shield"], features: [], cantrips: [] } : {} };
  return testCase;
}

function run(scenario) {
  const faultHitsBefore = engine.cuttingWordsFaultHits ?? 0;
  const testCase = fixture(scenario.defense);
  const battle = new Battle(testCase);
  assert.deepEqual(battle.lacking, {}, "fixture must not discard an unsupported monster action");
  const observation = { scenario, fixture: testCase, before: opening(battle).state, rows: [], failures: [], faultHitsBefore };
  assert.equal(observation.before.creatures.bard.maxHp, testCase.roster[0].with.maxHp,
    "the exported sheet's explicit maximum must match the Bard's derived maximum");
  assert.equal(observation.before.creatures.bard.hp, testCase.roster[0].with.maxHp);
  evidence.scenarios.push(observation);
  const input = (text) => {
    testCase.inputs.push(text);
    const row = play(battle, text);
    observation.rows.push(row);
    assert.equal(row.result, "accepted", `${scenario.name}: ${text}: ${JSON.stringify(row)}`);
    return row.state;
  };
  input("greatclub defender");
  input(`d20 ${scenario.convertedMiss ? 8 : 15}`);
  const checkpoint = () => battle.session.state.interruptStack.findLast((frame) => frame.kind === "interruptCheckpoint")?.frame;
  const beforeCutFrame = checkpoint();
  observation.roll = { naturalD20: scenario.convertedMiss ? 8 : 15, cutDie: 8,
    attackTotal: beforeCutFrame?.attackRoll?.total, defenderArmorClass: battle.observe().creatures.defender.ac };
  assert.ok(observation.roll.attackTotal >= observation.roll.defenderArmorClass, "the unmodified actual attack must hit");
  input("cutting-words");
  observation.afterCut = input("dice 8");
  observation.roll.reducedFrameTotal = checkpoint()?.attackRoll?.total ?? null;
  if (!scenario.convertedMiss || battle.ask().options?.includes(scenario.defense)) {
    observation.afterDefense = input(scenario.choice === "resolve" ? scenario.defense : `decline ${scenario.defense}`);
    if (battle.ask().kind === "dice") input("dice 4 4");
  }
  observation.final = battle.observe();
  observation.faultHitsAfter = engine.cuttingWordsFaultHits ?? 0;
  observation.faultHitDelta = observation.faultHitsAfter - faultHitsBefore;
  observation.faultObservations = (engine.cuttingWordsFaultObservations ?? []).slice(faultHitsBefore, observation.faultHitsAfter);
  observation.failures = cuttingWordsTimingFailures(observation);
  testCase.inputs = [testCase.inputs.slice(0, 4), ...testCase.inputs.slice(4)];
  if (!planted) {
    const replay = new Battle(testCase);
    assert.deepEqual(opening(replay).state, observation.before);
    const rows = testCase.inputs.map((input) => play(replay, input));
    assert.ok(rows.every((row) => row.result === "accepted"), "the exported grouped history must replay all accepted inputs");
    assert.deepEqual(rows[0].state, observation.afterCut, "grouping must preserve the actual after-Cutting-Words checkpoint");
    assert.deepEqual(replay.observe(), observation.final, "grouping must preserve the actual final resources and damage");
    observation.exportReplay = { rows, matchesAfterCut: true, matchesFinal: true };
  }
  return observation;
}

try {
  for (const defense of ["shield", "uncanny-dodge"]) {
    const names = planted ? [[true, "resolve"]] : [[true, "resolve"], [false, "resolve"], [false, "decline"]];
    for (const [convertedMiss, choice] of names) {
      const name = `${defense}-${convertedMiss ? "converted-miss" : `hit-${choice}`}`;
      try {
        const observation = run({ name, defense, convertedMiss, choice });
        if (planted) {
          assert.ok(observation.faultHitDelta > 0, "each history must reach the real bundle fault after the accepted reduction");
          assert.equal(observation.faultObservations.length, observation.faultHitDelta);
          assert.ok(observation.faultObservations.every((event) => event.targetId === "defender" && event.total < observation.roll.defenderArmorClass),
            "every actual planted debit must occur on a reduced miss against the real defender AC");
          assert.ok(observation.roll.reducedFrameTotal === null || observation.roll.reducedFrameTotal < observation.roll.defenderArmorClass,
            "the planted spend must occur after the actual reduced miss");
          assert.ok(observation.failures.includes("an offer alone must not spend the defender's Reaction"),
            "the checker must detect the actual invalid defender Reaction spend");
        }
      } catch (error) {
        evidence.executionFailures.push({ name, error: error.message });
      }
    }
  }
  evidence.faultHits = engine.cuttingWordsFaultHits ?? 0;
  console.log(JSON.stringify(evidence));
  assert.deepEqual(evidence.executionFailures, [], "every requested history must reach its disputed decision");
  if (!planted) assert.deepEqual(evidence.scenarios.flatMap((row) => row.failures.map((failure) => `${row.scenario.name}: ${failure}`)), [],
    "F77: hit-triggered defenses must follow the roll after Cutting Words");
} catch (error) {
  console.error(JSON.stringify(evidence));
  throw error;
}
