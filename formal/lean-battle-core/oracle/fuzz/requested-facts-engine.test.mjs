import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

assert.ok(process.env.ORACLE_ENGINE, "build the real ORACLE_ENGINE before running this regression");
process.env.ORACLE_REAL_ENGINE = process.env.ORACLE_ENGINE;
process.env.ORACLE_ENGINE = fileURLToPath(new URL("./test-support/downed-source-engine-facade.mjs", import.meta.url));
const { transactions } = await import("./test-support/downed-source-engine-facade.mjs");
const adapter = process.env.REQUESTED_FACTS_ADAPTER
  ? pathToFileURL(path.resolve(process.env.REQUESTED_FACTS_ADAPTER)).href
  : new URL("../adapters/ts.mjs", import.meta.url).href;
const { Battle, play } = await import(adapter);
const read = (url) => JSON.parse(fs.readFileSync(url, "utf8"));
const saved = read(new URL("./test-support/requested-facts-cases.json", import.meta.url));
const named = (name) => read(new URL(`../cases/${name}.json`, import.meta.url));
const evidence = [];

function run(name, fixture, inputs = fixture.inputs) {
  transactions.length = 0;
  const battle = new Battle(fixture);
  const lines = inputs.map((input) => play(battle, input));
  const events = [...transactions];
  evidence.push({ name, lines, transactions: events.map(({ input, result }) => ({
    operation: input.operation, tag: result.tag,
    ...(result.tag === "needsHoles" && { frontier: result.resolution.envelope.frontier }),
    ...(result.tag === "invalid" && { resolution: result.resolution }),
  })) });
  return { battle, lines, events };
}

function targetAnswers(events) {
  return events.flatMap(({ input, result }) => (input.operation.fills ?? [])
    .filter((fill) => ["targetChoice", "spellTargetList"].includes(fill.kind))
    .map((fill) => ({ fill, result })));
}

function acceptedFirst(run) {
  assert.equal(run.lines[0].result, "accepted", run.lines[0].raw);
  const answers = targetAnswers(run.events);
  assert.ok(answers.length > 0, "the real engine received a target answer");
  assert.ok(answers.every(({ result }) => result.tag !== "invalid"), "target answers were admitted");
  return answers;
}

function spellFact(answers) {
  const fact = answers.flatMap(({ fill }) => fill.spatialFacts).find(({ kind }) => kind === "spellTarget");
  assert.ok(fact, "an individual spell target fact remains present");
  return fact;
}

test("Touch Cure Wounds answers cover without volunteering exact distance or attacker cover", () => {
  const result = run("cure-wounds", saved["seed-7-cure-wounds"]);
  const fact = spellFact(acceptedFirst(result));
  assert.equal(fact.cover, "none");
  assert.equal(Object.hasOwn(fact, "distanceFeet"), false);
  assert.equal(Object.hasOwn(fact, "attackerCover"), false);
  assert.equal(result.battle.ask().kind, "dice", "healing reaches its actual roll");
});

for (const [label, fixture] of [
  ["Poison Spray", saved["seed-16-poison-spray"]],
  ["Eldritch Blast", named("ask-eldritch-blast")],
]) test(`${label} retains requested ranged distance and cover without unasked attacker cover`, () => {
  const result = run(label, fixture, [fixture.inputs[0]]);
  const fact = spellFact(acceptedFirst(result));
  assert.equal(fact.distanceFeet, 30);
  assert.equal(fact.cover, "none");
  assert.equal(Object.hasOwn(fact, "attackerCover"), false);
  assert.equal(result.battle.ask().kind, "attack-roll");
});

for (const name of ["seed-31-healing-word", "seed-2-pass-without-trace"])
  test(`${name} does not volunteer willingness even for an explicit-team self target`, () => {
    const result = run(name, saved[name]);
    const answers = acceptedFirst(result);
    assert.ok(answers.every(({ fill }) => fill.spatialFacts.every(({ kind }) => kind !== "spellTargetKnownWilling")));
    assert.equal(spellFact(answers).cover, "none");
  });

test("Death Ward's Touch target is admitted and the spell actually installs its protection", () => {
  const fixture = named("ask-dispel-death-ward");
  const result = run("death-ward", fixture, [fixture.inputs[0]]);
  const fact = spellFact(acceptedFirst(result));
  assert.equal(Object.hasOwn(fact, "distanceFeet"), false);
  assert.ok(result.battle.effects().some((effect) => effect.kind === "spellDamageZeroHitPointProtection"), "Death Ward was applied");
});

test("Hellish Rebuke uses requested range while available and omits it after its slot is exhausted", () => {
  const result = run("hellish-rebuke", named("hellish-rebuke-reject"));
  const answers = targetAnswers(result.events);
  assert.ok(answers.length >= 3, "all three real weapon targets were answered");
  assert.ok(answers.every(({ result }) => result.tag !== "invalid"));
  const ranges = answers.map(({ fill }) => fill.spatialFacts.filter(({ kind }) => kind === "damageSourceWithinReactionRange"));
  assert.ok(ranges.some((facts) => facts.some((fact) => fact.rangeFeet === 60 && fact.reactorId === "warlock")), "available Hellish Rebuke retains its requested range fact");
  assert.deepEqual(ranges.at(-1), [], "the exhausted caster contributes no unrequested reaction fact");
  assert.equal(result.lines[13].result, "accepted", result.lines[13].raw);
  assert.equal(result.lines.at(-1).result, "rejected");
  assert.match(result.lines.at(-1).raw, /no reaction is offered/);
});

test("Mass Cure Wounds answers the sphere request without individual target or willingness facts", () => {
  const fixture = named("port-mass-cure-wounds");
  const result = run("mass-cure-wounds", fixture, [fixture.inputs[0][0]]);
  const answers = acceptedFirst(result);
  assert.deepEqual(answers[0].fill.spatialFacts.map(({ kind }) => kind), ["spellTargetsInPointOriginSphere"]);
  const sphere = answers[0].fill.spatialFacts[0];
  assert.equal(sphere.radiusFeet, 30);
  assert.deepEqual(sphere.targetIds, ["cleric", "a"]);
  assert.equal(result.battle.ask().kind, "dice", "the sphere selection reaches healing dice");
});

test("a genuinely requested willing ally still receives a willingness fact", () => {
  const fixture = named("port-fly");
  const result = run("fly-willing-ally", fixture, [fixture.inputs[0]]);
  const answers = acceptedFirst(result);
  assert.ok(answers.some(({ fill }) => fill.spatialFacts.some((fact) => fact.kind === "spellTargetKnownWilling" && fact.targetId === "fighter")));
});

test("a spell attack retains attacker cover when the current question independently requests it", () => {
  const fixture = named("ask-eldritch-blast");
  fixture.roster[2] = { id: "giant", sheet: "fighter5", init: 8, team: "foes" };
  const result = run("eldritch-requested-attacker-cover", fixture, ["eldritch-blast giant giant giant giant"]);
  const fact = spellFact(acceptedFirst(result));
  assert.ok(result.events.some(({ result }) => result.tag === "needsHoles"
    && result.resolution.envelope.frontier.holes?.some((hole) => hole.spellAttackFactRequests?.some((request) => request.kind === "spellTarget" && request.field === "attackerCover"))), "the actual question requests attacker cover");
  assert.equal(fact.attackerCover, "none");
  assert.equal(fact.distanceFeet, 30);
  assert.equal(fact.cover, "none");
});

test("missing teams do not invent willingness for a nonself Fly target", () => {
  const fixture = named("port-fly");
  fixture.roster = fixture.roster.map(({ team, ...member }) => member);
  const result = run("fly-unknown-willingness", fixture, [fixture.inputs[0]]);
  assert.equal(result.lines[0].result, "rejected");
  assert.match(result.lines[0].raw, /must be willing/);
  assert.ok(targetAnswers(result.events).every(({ fill }) => fill.spatialFacts.every(({ kind }) => kind !== "spellTargetKnownWilling")));
});

test.after(() => {
  if (process.env.REQUESTED_FACTS_EVIDENCE)
    fs.writeFileSync(process.env.REQUESTED_FACTS_EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
});
