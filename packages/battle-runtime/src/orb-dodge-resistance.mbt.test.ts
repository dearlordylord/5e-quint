import { restoredAttackDamageCheckpointForTest } from "./attack-damage-checkpoint.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE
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

import { movementFeet, proficiencyBonus, classLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleResolutionHolesForTest,
  combatantId,
  damageRollFillWithGroups,
  testCharacterD20Statistics,
  characterBattleFeatureInitForTest,
  uncannyDodgeUnit,
  reactionModifierUnitRef,
  battleFrontierInterruptDecisionForState,
  reactionModifierChoice,
  resolveBattleInterrupt,
  interruptDecisionFill,
  wizardSpellcasting,
  battleProcedureExecutionRefForSpellHoleForTest,
  concentrationSavingThrowFill,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  attackRollFill,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
  knownWillingSpellTargetFill,
  requireSpellDamageReductionHole,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  chromaticOrbUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleFill,
  BattleState,
  BattleResolutionResult,
} from "./battle-state-execution.ts";

// SRD classes.md:7087 and spells.md:4632. These are two adjustments;
// playing-the-game.md:1191 does not order them relative to one another.
// For damage 13 and d4=3, either order yields 3 or 5; omitting either
// yields 10 or 6. The model accepts both orders without inventing a ruling.
function hit(useDodge: boolean, restore: boolean) {
  const groups = [[4, 4, 5]];
  const session = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 1 }],
    casterProficiencyBonus: proficiencyBonus(2),
    casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
    preparedSpells: [spellRecord(chromaticOrbUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetClassLevels: [
      { className: "rogue", level: 5 },
      { className: "cleric", level: 1 },
    ],
    targetD20Statistics: testCharacterD20Statistics({ dex: 16, wis: 16 }),
    targetSpellcasting: {
      ...wizardSpellcasting({
        className: "cleric",
        cantrips: [spellRecord("resistance")],
        preparedSpells: [],
        spellSlots: [],
      }),
      proficiencyBonus: proficiencyBonus(3),
    },
    targetUnitFeatures: [
      characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
        { className: "rogue", level: classLevel(5) },
      ]),
    ],
    targetUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
    targetHp: 60,
    targetMaxHp: 60,
    extraTargetIds: [combatantId("orb-dodge-resistance-next-target")],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
  let state = session.state;
  const advance = () => {
    const ended = endTurn({ state, actorId: currentActorId(state) });
    if (ended.tag !== "resolved") throw new Error(`End Turn: ${ended.tag}`);
    state = ended.state;
  };
  advance();
  expect(currentActorId(state)).toBe(spellTargetId);
  const ward = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: "resistance",
  });
  const wardTarget = requireResultHole(
    resolveBattleSubject({ state, subject: ward.subject, fills: [] }),
    "targetChoice",
  );
  const wardFills: BattleFill[] = [
    knownWillingSpellTargetFill(
      wardTarget,
      "resistance",
      spellTargetId,
      spellTargetId,
    ),
  ];
  const type = requireResultHole(
    resolveBattleSubject({ state, subject: ward.subject, fills: wardFills }),
    "damageTypeChoice",
  );
  wardFills.push({
    kind: "damageTypeChoice",
    holeId: type.holeId,
    value: "cold",
  });
  const cast = resolveBattleSubject({
    state,
    subject: ward.subject,
    fills: wardFills,
  });
  if (cast.tag !== "resolved") throw new Error(`Resistance cast: ${cast.tag}`);
  state = cast.state;
  expect(requireCombatant(state, spellTargetId).concentration).not.toBeNull();
  do {
    advance();
  } while (currentActorId(state) !== spellCasterId);
  const wardUsed = (state: BattleState) => {
    const effects = requireCombatant(state, spellTargetId).activeEffects.filter(
      (effect) => effect.kind === "spellDamageReduction",
    );
    expect(effects).toHaveLength(1);
    return effects[0]?.usedThisTurn === true;
  };
  const orb = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: chromaticOrbUnitId,
    slotLevel: 1,
  });
  const fills: BattleFill[] = [];
  const run = () =>
    resolveBattleSubject({ state, subject: orb.subject, fills });
  const chooseCold = (result: BattleResolutionResult) => {
    const choice = requireResultHole(result, "damageTypeChoice");
    fills.push({
      kind: "damageTypeChoice",
      holeId: choice.holeId,
      value: "cold",
    });
  };
  chooseCold(run());
  const target = spellTargetFill(
    requireResultHole(run(), "targetChoice"),
    chromaticOrbUnitId,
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
  let frontier = run();
  const answerExtraChoice = () => {
    if (
      frontier.tag === "needsHoles" &&
      battleResolutionHolesForTest(frontier).some(
        ({ kind }) => kind === "damageTypeChoice",
      )
    ) {
      chooseCold(frontier);
      frontier = run();
    }
  };
  answerExtraChoice();
  const attack = requireResultHole(frontier, "attackRoll");
  const natural = 12;
  fills.push(
    attackRollFill(attack, {
      naturalD20: natural,
      total: natural + Number(attack.attackBonus),
      rollMode: "normal",
    }),
  );
  frontier = run();
  answerExtraChoice();
  if (frontier.tag !== "needsHoles")
    throw new Error("Expected visible Rogue's hit window.");
  const decision = battleFrontierInterruptDecisionForState(frontier.state);
  if (!decision)
    throw new Error("Uncanny Dodge must be offered to the seeing Rogue.");
  const choice = reactionModifierChoice(
    decision.choices,
    "rogue_uncanny_dodge",
    "attackDamageReduction",
  );
  expect(choice.responderId).toBe(spellTargetId);
  expect(
    requireCombatant(frontier.state, spellTargetId).reactionAvailable,
  ).toBe(true);
  console.info("L offered hit window", {
    useDodge,
    actor: currentActorId(frontier.state),
    choice,
  });
  frontier = resolveBattleInterrupt({
    state: frontier.state,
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
  if (frontier.tag !== "needsHoles")
    throw new Error(`Expected damage after Dodge choice: ${frontier.tag}`);
  state = restore
    ? restoredAttackDamageCheckpointForTest(session, frontier.state)
    : frontier.state;
  expect(state).toEqual(frontier.state);
  expect(requireCombatant(state, spellTargetId).reactionAvailable).toBe(
    !useDodge,
  );
  answerExtraChoice();
  if (frontier.tag !== "needsHoles")
    throw new Error("Expected the hit damage question.");
  const damage = requireResultHole(frontier, "rolledDice");
  expect(
    "spellTargetDamageRiders" in damage ? damage.spellTargetDamageRiders : [],
  ).toHaveLength(0);
  fills.push(damageRollFillWithGroups(damage, groups));
  const awaitingDie = run();
  if (awaitingDie.tag !== "needsHoles")
    throw new Error(`Expected Resistance die: ${awaitingDie.tag}`);
  const die = requireSpellDamageReductionHole(
    battleResolutionHolesForTest(awaitingDie),
  );
  expect(die).toMatchObject({
    spellDamageReduction: { targetId: spellTargetId },
  });
  expect(wardUsed(state)).toBe(false);
  const bad = resolveBattleSubject({
    state,
    subject: orb.subject,
    fills: [...fills, damageRollFillWithGroups(die, [[5]])],
  });
  expect(bad.tag).toBe("invalid");
  expect(wardUsed(state)).toBe(false);
  expect(requireCombatant(state, spellTargetId).reactionAvailable).toBe(
    !useDodge,
  );
  const dieFill = damageRollFillWithGroups(die, [[3]]);
  const duplicate = resolveBattleSubject({
    state,
    subject: orb.subject,
    fills: [...fills, dieFill, dieFill],
  });
  expect(duplicate.tag).toBe("needsHoles");
  fills.push(dieFill);
  const awaitingSave = run();
  const save = requireResultHole(awaitingSave, "concentrationSavingThrow");
  expect(save.combatantId).toBe(spellTargetId);
  expect(requireResultHole(duplicate, "concentrationSavingThrow")).toEqual(
    save,
  );
  console.info("L concentration question", {
    useDodge,
    damage: save.damageAmount,
  });
  fills.push(concentrationSavingThrowFill(save, true));
  const result = run();
  if (result.tag !== "needsHoles")
    throw new Error(`Expected leap: ${result.tag}`);
  const leap = requireResultHole(result, "targetChoice");
  expect(currentActorId(result.state)).toBe(spellCasterId);
  expect(leap.choices).toContain(
    combatantId("orb-dodge-resistance-next-target"),
  );
  expect(leap.choices).not.toContain(spellTargetId);
  const nextId = combatantId("orb-dodge-resistance-next-target");
  const nextTarget = spellTargetFill(
    leap,
    chromaticOrbUnitId,
    spellCasterId,
    nextId,
  );
  fills.push({
    ...nextTarget,
    spatialFacts: [
      ...(nextTarget.spatialFacts ?? []),
      {
        kind: "spellLeapTargetWithinRange",
        previousTargetId: spellTargetId,
        targetId: nextId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(leap),
        rangeFeet: movementFeet(30),
      },
    ],
  });
  const nextAttack = requireResultHole(run(), "attackRoll");
  fills.push(
    attackRollFill(nextAttack, {
      naturalD20: 12,
      total: 12 + Number(nextAttack.attackBonus),
      rollMode: "normal",
    }),
  );
  const nextDamage = requireResultHole(run(), "rolledDice");
  fills.push(damageRollFillWithGroups(nextDamage, [[4, 4, 5]]));
  const complete = run();
  if (complete.tag !== "resolved")
    throw new Error(`Expected completed leap: ${complete.tag}`);
  expect(wardUsed(complete.state)).toBe(true);
  const caster = requireCombatant(complete.state, spellCasterId);
  if (caster.origin.kind !== "character")
    throw new Error("Expected character caster.");
  expect(caster.origin.spellcasting?.spellSlots).toEqual([
    expect.objectContaining({ spellLevel: 1, expended: 1 }),
  ]);
  expect(
    requireCombatant(complete.state, spellTargetId).concentration,
  ).not.toBeNull();
  const observed = {
    damage: 60 - Number(requireCombatant(complete.state, spellTargetId).hp),
    nextDamage: 60 - Number(requireCombatant(complete.state, nextId).hp),
    reaction: requireCombatant(complete.state, spellTargetId).reactionAvailable,
    leap: true,
  };
  console.info("L_OBSERVED", JSON.stringify({ useDodge, ...observed }));
  return observed;
}

for (const restore of [false, true]) {
  const driver = defineDriver({ init: {}, doDecline: {}, doDodge: {} }, () => {
    let observed = { damage: 0, nextDamage: 0, reaction: true, leap: false };
    return {
      init: () => {
        observed = { damage: 0, nextDamage: 0, reaction: true, leap: false };
      },
      doDecline: () => {
        observed = hit(false, restore);
      },
      doDodge: () => {
        observed = hit(true, restore);
      },
      getState: () => ({
        minDamage: observed.damage,
        nextDamage: observed.nextDamage,
        maxDamage: observed.damage,
        reaction: observed.reaction,
        leap: observed.leap,
      }),
    };
  });
  const check = stateCheck(
    (raw) => {
      const s = quintRecordField(quintStateRecord(raw), "s");
      return {
        minDamage: numberFromQuintInt(s["minDamage"], "minDamage"),
        nextDamage: numberFromQuintInt(s["nextDamage"], "nextDamage"),
        maxDamage: numberFromQuintInt(s["maxDamage"], "maxDamage"),
        reaction: booleanField(s, "reaction"),
        leap: booleanField(s, "leap"),
      };
    },
    (expected, actual) => {
      console.info("L Quint / runtime", { expected, actual });
      expect([expected.minDamage, expected.maxDamage]).toContain(
        actual.minDamage,
      );
      expect(actual.nextDamage).toBe(expected.nextDamage);
      expect(actual.reaction).toBe(expected.reaction);
      expect(actual.leap).toBe(expected.leap);
      return true;
    },
  );
  test(
    `M the next Orb hit does not inherit the first recipient defense (${restore ? "restored" : "live"})`,
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-orb-dodge-resistance.mbt.qnt",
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
