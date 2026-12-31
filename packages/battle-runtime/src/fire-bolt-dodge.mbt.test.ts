// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  defineDriver,
  stateCheck,
  numberFromQuintInt,
  quintStateRecord,
  quintRecordField,
  booleanField,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { restoredAttackDamageCheckpointForTest } from "./attack-damage-checkpoint.test-support.ts";
import { classLevel, movementFeet, proficiencyBonus } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  damageRollFillWithGroups,
  interruptDecisionFill,
  reactionModifierChoice,
  resolveBattleInterrupt,
  testCharacterD20Statistics,
  uncannyDodgeUnit,
  reactionModifierUnitRef,
} from "./battle-runtime.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  attackRollFill,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

function fireBolt(useDodge: boolean, restore: boolean) {
  const session = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 1 }],
    casterProficiencyBonus: proficiencyBonus(2),
    casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [],
    spellSlots: [],
    targetClassLevels: [{ className: "rogue", level: 5 }],
    targetUnitFeatures: [
      characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
        { className: "rogue", level: classLevel(5) },
      ]),
    ],
    targetUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
    targetHp: 60,
    targetMaxHp: 60,
  });
  let state = session.state;
  expect(state.currentTurnResources.actionTakenThisTurn).toBe(false);
  const act = spellAct({ session, spellId: "fire_bolt" });
  const fills: BattleFill[] = [];
  const run = () =>
    resolveBattleSubject({ state, subject: act.subject, fills });
  const target = spellTargetFill(
    requireResultHole(run(), "targetChoice"),
    "fire_bolt",
    spellCasterId,
    spellTargetId,
  );
  fills.push({
    ...target,
    spatialFacts: (target.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget"
        ? { ...fact, distanceFeet: movementFeet(10) }
        : fact,
    ),
  });
  const attack = requireResultHole(run(), "attackRoll");
  fills.push(
    attackRollFill(attack, {
      naturalD20: 12,
      total: 12 + Number(attack.attackBonus),
      rollMode: "normal",
    }),
  );
  const hit = run();
  if (hit.tag !== "needsHoles")
    throw new Error(`Expected hit window: ${hit.tag}`);
  const decision = battleFrontierInterruptDecisionForState(hit.state);
  if (!decision)
    throw new Error("The visible Rogue was not offered a Reaction.");
  const choice = reactionModifierChoice(
    decision.choices,
    "rogue_uncanny_dodge",
    "attackDamageReduction",
  );
  expect(choice.responderId).toBe(spellTargetId);
  expect(choice.modifier.reduction.kind).toBe("halfDamage");
  expect(requireCombatant(hit.state, spellTargetId).reactionAvailable).toBe(
    true,
  );
  const answered = resolveBattleInterrupt({
    state: hit.state,
    fill: interruptDecisionFill(
      decision.decisionHole,
      useDodge
        ? {
            kind: "resolve",
            responderId: spellTargetId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: choice.modifier.procedureRef,
              modifierKind: "attackDamageReduction",
              fills: [],
            },
          }
        : { kind: "decline", responderId: spellTargetId },
    ),
  });
  if (answered.tag !== "needsHoles")
    throw new Error(`Expected damage question: ${answered.tag}`);
  state = restore
    ? restoredAttackDamageCheckpointForTest(session, answered.state)
    : answered.state;
  expect(state).toEqual(answered.state);
  expect(requireCombatant(state, spellTargetId).reactionAvailable).toBe(
    !useDodge,
  );
  const damage = requireResultHole(answered, "rolledDice");
  fills.push(damageRollFillWithGroups(damage, [[9]]));
  const result = run();
  if (result.tag !== "resolved")
    throw new Error(`Expected completed hit: ${result.tag}`);
  expect(result.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  const caster = requireCombatant(result.state, spellCasterId);
  if (caster.origin.kind !== "character") throw new Error("Expected a Wizard.");
  expect(caster.origin.spellcasting?.spellSlots).toEqual([]);
  const observed = {
    useDodge,
    naturalD20: 12,
    attackBonus: Number(attack.attackBonus),
    damageDie: 9,
    damage: 60 - Number(requireCombatant(result.state, spellTargetId).hp),
    reactionAvailable: requireCombatant(result.state, spellTargetId)
      .reactionAvailable,
    actionTaken: result.state.currentTurnResources.actionTakenThisTurn,
  };
  expect(observed.reactionAvailable).toBe(!useDodge);
  console.info("AK_FIRE_BOLT", JSON.stringify(observed));
  return observed;
}

for (const restore of [false, true]) {
  const driver = defineDriver({ init: {}, doDecline: {}, doDodge: {} }, () => {
    let observed = { damage: 0, reaction: true, actionSpent: false };
    const play = (useDodge: boolean) => {
      const result = fireBolt(useDodge, restore);
      observed = {
        damage: result.damage,
        reaction: result.reactionAvailable,
        actionSpent: result.actionTaken,
      };
    };
    return {
      init: () => {
        observed = { damage: 0, reaction: true, actionSpent: false };
      },
      doDecline: () => play(false),
      doDodge: () => play(true),
      getState: () => observed,
    };
  });
  const check = stateCheck(
    (raw) => {
      const s = quintRecordField(quintStateRecord(raw), "s");
      return {
        damage: numberFromQuintInt(s["damage"], "damage"),
        reaction: booleanField(s, "reaction"),
        actionSpent: booleanField(s, "actionSpent"),
      };
    },
    (expected, actual) => {
      expect(actual).toEqual(expected);
      return true;
    },
  );
  test(
    `Fire Bolt accepted Dodge through shared damage (${restore ? "restored" : "live"})`,
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-fire-bolt-dodge.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver,
        stateCheck: check,
        maxSteps: 2,
        needsAllSteps: true,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
}
