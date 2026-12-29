import assert from "node:assert/strict";
import fs from "node:fs";
import { Duel } from "./fuzz/duel.mjs";
import { play } from "./adapters/ts.mjs";

const read = (name) => JSON.parse(fs.readFileSync(new URL(`./cases/${name}.json`, import.meta.url)));
const scenarios = [
  { name: "horde", fixture: "port-horde-breaker", setup: ["attack ogre", "d20 15", "dice 2"], offer: "hunters-prey.horde", wrong: "hunters-prey" },
  { name: "slayer", fixture: "port-colossus-slayer", setup: ["attack ogre", "d20 15", "dice 1", "attack-again ogre", "d20 15"], offer: "hunters-prey", wrong: "hunters-prey.horde" },
  { name: "counterspell", fixture: "counterspell-stops", setup: ["sacred-flame wizard"], offer: "counterspell", wrong: "shield" },
];
const reports = [];
async function open(fixture) {
  const duel = new Duel(null, fixture, {});
  assert.equal((await duel.open()).status, "ok");
  return duel.battle;
}
function snapshot(battle) {
  return { session: battle.session, pending: battle.pending, fold: battle.acceptedFold,
    state: battle.observe(), ask: battle.ask() };
}
function unchanged(battle, before) {
  assert.equal(battle.session, before.session, "refusal retains the actual session");
  assert.equal(battle.pending, before.pending, "refusal retains the pending decision");
  assert.equal(battle.acceptedFold, before.fold, "refusal retains the accepted ledgers");
  assert.deepEqual(battle.observe(), before.state);
}
for (const scenario of scenarios) {
  for (const placement of ["standalone", "first-in-block", "later-in-block"]) {
    for (const recovery of [`decline ${scenario.offer}`, "decline", `  decline  ${scenario.offer}  `]) {
      const row = { scenario: scenario.name, placement, recovery, setup: scenario.setup };
      try {
        const battle = await open(read(scenario.fixture));
        let before;
        const bad = `decline ${scenario.wrong}`;
        if (placement === "later-in-block") {
          battle.onLine = (phase, index) => { if (phase === "end" && index === scenario.setup.length - 1) before = snapshot(battle); };
          row.refused = play(battle, [...scenario.setup, bad]);
        } else {
          for (const line of scenario.setup) assert.equal(play(battle, line).result, "accepted", line);
          before = snapshot(battle);
          row.refused = play(battle, placement === "standalone" ? bad : [bad]);
        }
        delete battle.onLine;
        assert.deepEqual(before.ask.options, [scenario.offer], "the real named offer was reached");
        row.before = before.state;
        assert.equal(row.refused.result, "rejected");
        assert.equal(row.refused.reason, "unexpected-input");
        unchanged(battle, before);
        row.recovered = play(battle, recovery);
        assert.equal(row.recovered.result, "accepted");
        assert.notDeepEqual(battle.ask(), before.ask, "valid decline advances the offered choice");
        row.status = "pass";
      } catch (error) { row.status = "fail"; row.error = error.stack; process.exitCode = 1; }
      reports.push(row);
    }
  }
  // Correct suffixes remain exact names; an unknown word must not consume the offer.
  for (const bad of [`decline ${scenario.offer}.unknown`, "decline not-an-offer"]) {
    const row = { scenario: scenario.name, input: bad };
    try {
      const battle = await open(read(scenario.fixture));
      for (const line of scenario.setup) assert.equal(play(battle, line).result, "accepted");
      const before = snapshot(battle);
      row.refused = play(battle, bad);
      assert.equal(row.refused.result, "rejected");
      unchanged(battle, before);
      assert.equal(play(battle, `decline ${scenario.offer}`).result, "accepted");
      row.status = "pass";
    } catch (error) { row.status = "fail"; row.error = error.stack; process.exitCode = 1; }
    reports.push(row);
  }
}
for (const wrongPhase of ["command", "attack-roll"]) {
  for (const input of ["decline", "decline counterspell", "decline not-an-offer"]) {
    const row = { scenario: `absent-offer-${wrongPhase}`, input };
    try {
      const battle = await open(read("counterspell-stops"));
      if (wrongPhase === "attack-roll") assert.equal(play(battle, "attack wizard").result, "accepted");
      const before = snapshot(battle);
      row.refused = play(battle, input);
      assert.equal(row.refused.result, "rejected");
      assert.equal(row.refused.reason, "unexpected-input");
      unchanged(battle, before);
      assert.equal(play(battle, wrongPhase === "command" ? "sacred-flame wizard" : "d20 3").result, "accepted");
      row.status = "pass";
    } catch (error) { row.status = "fail"; row.error = error.stack; process.exitCode = 1; }
    reports.push(row);
  }
}
console.log(JSON.stringify({ reports }, null, 2));
assert.equal(reports.filter((row) => row.status === "fail").length, 0, "all real named-decline controls pass");
