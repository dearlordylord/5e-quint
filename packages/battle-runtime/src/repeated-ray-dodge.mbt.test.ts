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

import { movementFeet, proficiencyBonus, classLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  damageRollFillWithGroups,
  testCharacterD20Statistics,
  characterBattleFeatureInitForTest,
  uncannyDodgeUnit,
  reactionModifierUnitRef,
  battleFrontierInterruptDecisionForState,
  reactionModifierChoice,
  interruptDecisionFill,
  wizardSpellcasting,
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
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";

import { Result } from "effect";
import {
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  battlePendingTransactionEnvelopeForSession,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleHole } from "./battle-state-execution.ts";

function rays(useDodge: boolean, restore: boolean) {
  const session = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 3 }],
    casterProficiencyBonus: proficiencyBonus(2),
    casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
    preparedSpells: [spellRecord("scorching_ray")],
    spellSlots: [{ spellLevel: 2, count: 1 }],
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
    value: "fire",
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
  let live = battleRuntimeSessionForTest({ ...session, state });
  let owner: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  const act = spellAct({
    session: live,
    spellId: "scorching_ray",
    slotLevel: 2,
  });
  type Operation = Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["operation"];
  const send = (operation: Operation) => {
    const result = settleBattleRuntimeTransaction({
      session: live,
      transaction: owner,
      operation,
    });
    if (result.tag === "needsHoles") {
      live = result.resolution.session;
      owner = result.transaction;
    } else if (result.tag === "settled") {
      live = result.session;
      owner = null;
    } else
      throw new Error(
        `Transaction ${result.tag}: ${JSON.stringify(result.resolution)}`,
      );
    return result;
  };
  const answer = (fill: BattleFill) =>
    send({ kind: "ordinarySubject", subject: act.subject, fills: [fill] });
  const holes = (
    result: BattleRuntimeTransactionResult,
  ): readonly BattleHole[] => {
    if (result.tag !== "needsHoles")
      throw new Error(`Expected holes, got ${result.tag}`);
    const frontier = result.resolution.envelope.frontier;
    if (frontier.kind !== "holes")
      throw new Error(`Expected holes, got ${frontier.kind}`);
    return frontier.holes;
  };
  const question = <K extends BattleHole["kind"]>(
    result: BattleRuntimeTransactionResult,
    kind: K,
  ) => {
    const hole = holes(result).find(
      (h): h is Extract<BattleHole, { kind: K }> => h.kind === kind,
    );
    if (!hole)
      throw new Error(`Missing ${kind}: ${JSON.stringify(holes(result))}`);
    return hole;
  };
  let result = send({
    kind: "ordinarySubject",
    subject: act.subject,
    fills: [],
  });
  let targetCount = 0;
  const answerOfferedTargets = () => {
    while (
      result.tag === "needsHoles" &&
      result.resolution.envelope.frontier.kind === "holes"
    ) {
      const target = result.resolution.envelope.frontier.holes.find(
        (h) => h.kind === "targetChoice",
      );
      if (!target) break;
      expect(targetCount).toBeLessThan(3);
      targetCount++;
      const fill = spellTargetFill(
        target,
        "scorching_ray",
        spellCasterId,
        spellTargetId,
      );
      result = answer({
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((f) =>
          f.kind === "spellTarget"
            ? { ...f, distanceFeet: movementFeet(10) }
            : f,
        ),
      });
    }
  };
  const damageTaken: number[] = [];
  const attackSlots: string[] = [];
  const wardSlots: string[] = [];
  const decisions: number[] = [];
  for (let part = 0; part < 3; part++) {
    answerOfferedTargets();
    const attack = question(result, "attackRoll");
    attackSlots.push(attack.holeId);
    const naturalD20 = part === 2 ? 1 : 12;
    result = answer(
      attackRollFill(attack, {
        naturalD20,
        total: naturalD20 + Number(attack.attackBonus),
        rollMode: "normal",
      }),
    );
    const decision = battleFrontierInterruptDecisionForState(live.state);
    if (decision) {
      decisions.push(part);
      const choice = reactionModifierChoice(
        decision.choices,
        "rogue_uncanny_dodge",
        "attackDamageReduction",
      );
      expect(choice.responderId).toBe(spellTargetId);
      result = send({
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          decision.decisionHole,
          useDodge && part === 0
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
    }
    if (part === 2) {
      expect(result.tag).toBe("settled");
      break;
    }
    const before = Number(requireCombatant(live.state, spellTargetId).hp);
    result = answer(
      damageRollFillWithGroups(question(result, "rolledDice"), [[4, 5]]),
    );
    if (part === 0) {
      const die = requireSpellDamageReductionHole(holes(result));
      expect(die).toMatchObject({
        spellDamageReduction: { targetId: spellTargetId },
      });
      wardSlots.push(die.holeId);
      if (restore) {
        const retained = retainBattleRuntimeContinuation(live, owner);
        if (Result.isFailure(retained)) throw new Error(retained.failure);
        const restored = restoreBattleRuntimeContinuation(
          structuredClone(retained.success),
        );
        if (Result.isFailure(restored)) throw new Error(restored.failure);
        live = restored.success.session;
        owner = restored.success.transaction;
        if (owner === null || result.tag !== "needsHoles")
          throw new Error("Lost ray owner on restore");
        expect(battlePendingTransactionEnvelopeForSession(owner, live)).toEqual(
          { tag: "valid", envelope: result.resolution.envelope },
        );
      }
      result = answer(damageRollFillWithGroups(die, [[3]]));
    }
    const save = question(result, "concentrationSavingThrow");
    expect(save.combatantId).toBe(spellTargetId);
    const saveDamage = Number(save.damageAmount);
    result = answer(concentrationSavingThrowFill(save, true));
    const after = Number(requireCombatant(live.state, spellTargetId).hp);
    expect(before - after).toBe(saveDamage);
    damageTaken.push(before - after);
    const ward = requireCombatant(
      live.state,
      spellTargetId,
    ).activeEffects.filter((e) => e.kind === "spellDamageReduction");
    expect(ward).toHaveLength(1);
    expect(ward[0]?.usedThisTurn).toBe(true);
  }
  expect(targetCount).toBe(3);
  expect(new Set(attackSlots).size).toBe(3);
  expect(wardSlots).toHaveLength(1);
  expect(decisions).toEqual(useDodge ? [0] : [0, 1]);
  expect(requireCombatant(live.state, spellTargetId).reactionAvailable).toBe(
    !useDodge,
  );
  expect(live.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  const caster = requireCombatant(live.state, spellCasterId);
  if (caster.origin.kind !== "character") throw new Error("Expected caster");
  expect(caster.origin.spellcasting?.spellSlots).toEqual([
    expect.objectContaining({ spellLevel: 2, expended: 1 }),
  ]);
  const observed = {
    useDodge,
    restore,
    damageTaken,
    attackSlots,
    wardSlots,
    decisions,
    hp: Number(requireCombatant(live.state, spellTargetId).hp),
  };
  console.info("AN_RAYS", JSON.stringify(observed));
  return {
    min: damageTaken[0] ?? -1,
    max: damageTaken[0] ?? -1,
    second: damageTaken[1] ?? -1,
    reaction: requireCombatant(live.state, spellTargetId).reactionAvailable,
  };
}

for (const restore of [false, true]) {
  const driver = defineDriver({ init: {}, doDecline: {}, doDodge: {} }, () => {
    let observed = { min: 0, max: 0, second: 0, reaction: true };
    return {
      init: () => {
        observed = { min: 0, max: 0, second: 0, reaction: true };
      },
      doDecline: () => {
        observed = rays(false, restore);
      },
      doDodge: () => {
        observed = rays(true, restore);
      },
      getState: () => observed,
    };
  });
  const check = stateCheck(
    (raw) => {
      const s = quintRecordField(quintStateRecord(raw), "s");
      return {
        min: numberFromQuintInt(s["min"], "min"),
        max: numberFromQuintInt(s["max"], "max"),
        second: numberFromQuintInt(s["second"], "second"),
        reaction: booleanField(s, "reaction"),
      };
    },
    (expected, actual) => {
      expect([expected.min, expected.max]).toContain(actual.min);
      expect(actual.max).toBe(actual.min);
      expect(actual.second).toBe(expected.second);
      expect(actual.reaction).toBe(expected.reaction);
      return true;
    },
  );
  test(
    `repeated Scorching Ray target and one Dodge (${restore ? "restored" : "live"})`,
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-repeated-ray-dodge.mbt.qnt",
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
