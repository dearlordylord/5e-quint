import assert from "node:assert/strict";

export const scenarios = [
  { name: "bane-to-bane", old: "bane", next: "bane" },
  { name: "bless-to-bane", old: "bless", next: "bane" },
  { name: "bane-to-hold-person", old: "bane", next: "hold-person" },
  { name: "bane-to-bane-declined-counterspell", old: "bane", next: "bane", reaction: "decline" },
  { name: "bless-to-bane-declined-counterspell", old: "bless", next: "bane", reaction: "decline" },
  { name: "bane-to-bane-countered", old: "bane", next: "bane", reaction: "counterspell" },
  { name: "bane-to-bane-survives-counterspell", old: "bane", next: "bane", reaction: "counterspell-fails" },
  { name: "bane-to-non-concentration", old: "bane", next: "sacred-flame", preserve: true },
  { name: "other-caster-bane", old: "bane", next: "bane", otherCaster: true, preserve: true },
];

export function rosterFor(scenario) {
  return [
    { id: "caster", sheet: "cleric3", init: 30, team: "party", with: {
      spells: ["bane", "bless", "hold-person"], slots: [4, 2],
    } },
    { id: "target", sheet: "fighter1", init: 20, team: "party" },
    ...(scenario.otherCaster ? [{ id: "other", sheet: "cleric3", init: 10, team: "party", with: {
      spells: ["bane"], slots: [4, 2],
    } }] : []),
    ...(scenario.reaction ? [{ id: "reactor", sheet: "wizard5", init: 5, team: "foes", with: {
      spells: ["counterspell"], slots: [4, 3, 2],
    } }] : [{ id: "passive", sheet: "skeleton", init: 0, team: "foes" }]),
  ];
}

export function expectedFirstSave(scenario) {
  return { kind: "save", by: "target", ability: scenario.next === "hold-person" ? "wis" : scenario.next === "sacred-flame" ? "dex" : "cha",
    mode: "normal", extra: scenario.preserve ? [-4, -1] : [0, 0] };
}

export function assertFirstSave(actual, scenario) {
  assert.deepEqual(actual, expectedFirstSave(scenario),
    "SRD rules-glossary.md:455: old same-caster Concentration must not modify the first save of its replacement");
}

const spellEffects = (battle, spell, caster) => [...battle.session.state.combatants.values()]
  .flatMap((combatant) => combatant.activeEffects)
  .filter((effect) => battle.effectName(effect) === spell && (!caster || String(effect.sourceCombatantId) === caster));

const snapshot = (battle) => ({ state: battle.observe(), combatants: [...battle.session.state.combatants]
  .map(([id, combatant]) => ({ id, concentration: combatant.concentration, effects: combatant.activeEffects })) });

export function assertFinalEffects({ oldRefs, currentRefs, newCasterRefs, oldSpellPresent, newSpellPresent, concentrating, oldConcentrating }, scenario) {
  if (scenario.preserve) {
    assert.ok(oldRefs.length > 0 && oldRefs.every((ref) => currentRefs.includes(ref)),
      "a non-Concentration spell or another caster's Concentration must preserve the old effect occurrence");
    assert.equal(oldConcentrating, true, "the unchanged effect's caster must keep Concentration");
    if (scenario.otherCaster) {
      assert.equal(concentrating, true, "the new caster must start its own Concentration");
      assert.ok(newCasterRefs.length > 0 && newCasterRefs.every((ref) => currentRefs.includes(ref) && !oldRefs.includes(ref)),
        "the new caster's effect must exist separately from the other caster's surviving effect");
    }
    return;
  }
  assert.ok(oldRefs.length > 0 && oldRefs.every((ref) => !currentRefs.includes(ref)),
    "replacement must remove every prior Concentration effect occurrence");
  if (scenario.old !== scenario.next) assert.equal(oldSpellPresent, false, "the replaced spell must end");
  const countered = scenario.reaction === "counterspell";
  assert.equal(newSpellPresent, !countered, "only an uncountered replacement installs its effect");
  assert.equal(concentrating, !countered, "a countered replacement does not restore the prior Concentration");
}

export function exercise(Battle, play, scenario, faultHits = () => 0) {
  const report = { name: scenario.name, status: "infrastructure-failure", reachedReplacement: false, reachedFirstSave: false,
    reachedCompletion: false, faultHits: 0, steps: [], checks: [], violations: [] };
  let battle;
  const initialFaultHits = faultHits();
  const check = (name, body) => {
    try { body(); report.checks.push(name); }
    catch (error) { report.violations.push({ check: name, message: error.message, actual: error.actual, expected: error.expected }); }
  };
  const step = (input, requireAccepted = true) => {
    const line = play(battle, input);
    report.replay.inputs.push(input);
    report.steps.push({ input, ...line, live: snapshot(battle).combatants });
    if (requireAccepted && line.result !== "accepted") throw Error(`setup/continuation refused ${JSON.stringify(input)}: ${line.reason}: ${line.raw}`);
    return line;
  };
  const finishSave = (face) => {
    const ask = battle.ask();
    assert.equal(ask.kind, "save", "actual continuation must reach a saving throw");
    const extra = ask.extra[0] < 0 ? " -1" : ask.extra[1] > 0 ? " +1" : "";
    step(`d20 ${face}${ask.mode === "normal" ? "" : ` ${face}`}${extra}`);
    if (battle.ask().kind === "dice") step("dice 1");
    assert.equal(battle.ask().kind, "command", "the answered cast must return to a command");
  };
  const declineReactions = () => {
    if (battle.ask().kind === "reaction") {
      assert.ok(battle.ask().options.includes("counterspell"), "only the declared Counterspell window may intervene");
      step("decline counterspell");
    }
  };
  try {
    const roster = rosterFor(scenario);
    report.replay = { roster, inputs: [] };
    battle = new Battle({ roster });
    report.steps.push({ input: null, ...snapshot(battle) });
    assert.equal(battle.ask().kind, "command");
    if (scenario.otherCaster) for (let i = 0; i < 2; i++) step("end");
    const oldCaster = scenario.otherCaster ? "other" : "caster";
    assert.equal(battle.actor, oldCaster);
    step(`${scenario.old} target`);
    declineReactions();
    if (scenario.old !== "bless") finishSave(1);
    assert.equal(battle.ask().kind, "command");
    assert.ok(battle.observe().creatures.target.effects.includes(scenario.old), "setup must install the old spell on target");
    const oldRefs = spellEffects(battle, scenario.old, oldCaster).map((effect) => effect.effectRef);
    assert.ok(oldRefs.length > 0 && oldRefs.every(Boolean), "old effects need real occurrence identities");
    if (scenario.otherCaster) for (let i = 0; i < roster.length && battle.actor !== "caster"; i++) step("end");
    else for (let i = 0; i < roster.length; i++) step("end");
    assert.equal(battle.actor, "caster");
    assert.ok(battle.observe().creatures.target.effects.includes(scenario.old), "old spell must survive until replacement begins");
    step(`${scenario.next} target`);
    report.reachedReplacement = true;
    if (scenario.reaction) {
      check("Counterspell offered before replacement save", () => {
        assert.equal(battle.ask().kind, "reaction");
        assert.ok(battle.ask().options.includes("counterspell"));
      });
      if (scenario.reaction.startsWith("counterspell") && battle.ask().kind === "reaction") {
        step("counterspell");
        assert.equal(battle.ask().kind, "save");
        assert.equal(battle.ask().by, "caster");
        step(scenario.reaction === "counterspell" ? "d20 1" : "d20 20");
        if (scenario.reaction === "counterspell")
          assert.equal(battle.ask().kind, "command", "successful Counterspell must finish the cast");
      } else declineReactions();
    }
    if (scenario.reaction !== "counterspell") {
      report.reachedFirstSave = battle.ask().kind === "save" && battle.ask().by === "target";
      assert.ok(report.reachedFirstSave, "replacement must reach target's first actual save");
      report.firstSave = { question: battle.ask(), frontier: battle.pending?.frontier };
      check("first save uses only surviving effects", () => assertFirstSave(battle.ask(), scenario));
      if (!scenario.preserve) {
        const stale = battle.fork(), beforeSession = stale.session, beforePending = stale.pending;
        const refused = play(stale, `d20 10 ${scenario.old === "bless" ? "+1" : "-1"}`);
        report.steps.push({ control: "stale-old-concentration-die", refusalOwner: refused.result !== "rejected" ? "none"
          : refused.raw?.startsWith("adapter:") ? "adapter" : "unresolved", ...refused });
        check("adapter refuses stale old die without changing continuation", () => {
          assert.equal(refused.result, "rejected");
          assert.equal(refused.reason, "bad-dice");
          assert.match(refused.raw, /^adapter:/);
          assert.equal(stale.session, beforeSession);
          assert.equal(stale.pending, beforePending);
        });
        const plain = step("d20 10", false);
        check("plain d20 completes replacement save", () => assert.equal(plain.result, "accepted"));
        if (plain.result !== "accepted") finishSave(10);
      } else finishSave(10);
      if (battle.ask().kind === "dice") step("dice 1");
    }
    assert.equal(battle.ask().kind, "command", "all replacement consequences must finish");
    report.reachedCompletion = true;
    const currentRefs = battle.effects().map((effect) => effect.effectRef), observed = battle.observe();
    report.final = { oldRefs, currentRefs, newCasterRefs: spellEffects(battle, scenario.next, "caster").map((effect) => effect.effectRef),
      oldSpellPresent: observed.creatures.target.effects.includes(scenario.old),
      newSpellPresent: observed.creatures.target.effects.includes(scenario.next),
      concentrating: observed.creatures.caster.effects.includes("concentrating"),
      oldConcentrating: observed.creatures[oldCaster].effects.includes("concentrating") };
    check("final effects reflect Concentration replacement", () => assertFinalEffects(report.final, scenario));
    report.status = report.violations.length ? "rule-violation" : "pass";
  } catch (error) {
    report.error = { name: error.constructor.name, message: error.message };
    report.status = report.violations.length ? "rule-violation" : report.reachedReplacement ? "continuation-failure" : "setup-failure";
  }
  report.faultHits = faultHits() - initialFaultHits;
  return report;
}
