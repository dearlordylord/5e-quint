import {
  abilityModifier,
  armorClass,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { classLevel, movementFeet, proficiencyBonus } from "@dnd/shared/types";
import { expect } from "vitest";
import { Result } from "effect";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  battlePendingTransactionEnvelopeForSession,
} from "./battle-runtime-transaction.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  damageRollFillWithGroups,
  unitFeatureDecisionFill,
  savingThrowOutcomeFill,
  targetFill,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  testCharacterD20Statistics,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./index.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import {
  attackRollFill,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";

// SRD classes.md:5178,5180,5234. No state or pending continuation is injected.
export function fireBoltDeflect(
  mode: "decline" | "declineTarget" | "saved" | "failed",
  restore: boolean,
) {
  const thirdId = combatantId("ax-redirect-target");
  const unit = unitLibrary.requireUnit("monk_deflect_attacks");
  const classLevels = [{ className: "monk", level: classLevel(13) }] as const;
  let live = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 1 }],
    casterProficiencyBonus: proficiencyBonus(2),
    casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [],
    spellSlots: [],
    targetClassLevels: classLevels,
    targetD20Statistics: testCharacterD20Statistics({ dex: 16, wis: 16 }),
    targetArmorClass: {
      ...defaultArmorClassState(),
      abilityModifiers: {
        ...defaultArmorClassState().abilityModifiers,
        dex: abilityModifier(3),
        wis: abilityModifier(3),
      },
      base: {
        kind: "ability_sum",
        base: armorClass(10),
        abilityModifiers: ["dex", "wis"],
        source: "unarmored_defense",
        sourceUnitId: "monk_unarmored_defense",
      },
    },
    targetUnitFeatures: [characterBattleFeatureInitForTest(unit, classLevels)],
    targetUnitRefs: [
      reactionModifierUnitRefWithProfile(
        unit.id,
        ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
      ),
    ],
    targetResources: [monkDeflectAttacksFocusResource({ usesRemaining: 1 })],
    targetHp: 60,
    targetMaxHp: 60,
    extraTargetIds: [thirdId],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
  let owner: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  const act = spellAct({ session: live, spellId: "fire_bolt" });
  type Operation = Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["operation"];
  let finishedOwner: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  let finalOperation: Operation | undefined;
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
      finishedOwner = owner;
      finalOperation = operation;
      live = result.session;
      owner = null;
    } else
      throw new Error(`Transaction ${result.tag}: ${JSON.stringify(result)}`);
    if (restore && owner !== null) {
      const expected = battlePendingTransactionEnvelopeForSession(owner, live);
      const saved = Result.getOrThrow(
        retainBattleRuntimeContinuation(live, owner),
      );
      const restored = Result.getOrThrow(
        restoreBattleRuntimeContinuation(structuredClone(saved)),
      );
      live = restored.session;
      owner = restored.transaction;
      if (owner === null) throw new Error("Restore dropped the attack owner.");
      expect(battlePendingTransactionEnvelopeForSession(owner, live)).toEqual(
        expected,
      );
    }
    return result;
  };
  const answer = (fill: BattleFill) =>
    send({ kind: "ordinarySubject", subject: act.subject, fills: [fill] });
  const holes = (
    result: BattleRuntimeTransactionResult,
  ): readonly BattleHole[] => {
    if (result.tag !== "needsHoles") return [];
    const frontier = result.resolution.envelope.frontier;
    return frontier.kind === "holes" ? frontier.holes : [];
  };
  const question = <K extends BattleHole["kind"]>(
    result: BattleRuntimeTransactionResult,
    kind: K,
  ) => {
    const hole = holes(result).find(
      (h): h is Extract<BattleHole, { kind: K }> => h.kind === kind,
    );
    if (!hole) throw new Error(`Missing ${kind}: ${JSON.stringify(result)}`);
    return hole;
  };
  let result = send({
    kind: "ordinarySubject",
    subject: act.subject,
    fills: [],
  });
  const target = spellTargetFill(
    question(result, "targetChoice"),
    "fire_bolt",
    spellCasterId,
    spellTargetId,
  );
  result = answer({
    ...target,
    spatialFacts: (target.spatialFacts ?? []).map((f) =>
      f.kind === "spellTarget" ? { ...f, distanceFeet: movementFeet(30) } : f,
    ),
  });
  const attack = question(result, "attackRoll");
  result = answer(
    attackRollFill(attack, {
      naturalD20: 12,
      total: 12 + Number(attack.attackBonus),
      rollMode: "normal",
    }),
  );
  const decision = battleFrontierInterruptDecisionForState(live.state);
  if (!decision)
    throw new Error("Deflect Energy was not offered for the Fire hit.");
  const choice = reactionModifierChoice(
    decision.choices,
    unit.id,
    "attackDamageReduction",
  );
  expect(choice.responderId).toBe(spellTargetId);
  expect(choice.modifier.reduction.kind).toBe("rolled");
  if (
    choice.modifier.kind !== "attackDamageReduction" ||
    !choice.modifier.zeroDamageRedirect
  )
    throw new Error("Supported Deflect redirect payload missing.");
  const redirect = choice.modifier.zeroDamageRedirect;
  if (choice.modifier.reduction.kind !== "rolled")
    throw new Error("Expected d10.");
  expect(choice.modifier.reduction.flatModifier).toBe(16);
  expect(redirect.saveDc).toBe(16);
  expect(redirect.damageAbilityModifier).toBe(3);
  expect(redirect.attackKind).toBe("ranged");
  expect(redirect.targetGate.ranged).toBe(
    "visibleWithin60FeetWithoutTotalCover",
  );
  const focus = () => {
    const monk = requireCombatant(live.state, spellTargetId);
    if (monk.origin.kind !== "character") throw new Error("Expected Monk.");
    return monk.origin.resources.find(
      (r) => r.resourcePoolRef === redirect.spends.resourcePoolRef,
    )?.usesRemaining;
  };
  expect(focus()).toBe(1);
  expect(requireCombatant(live.state, spellTargetId).reactionAvailable).toBe(
    true,
  );
  expect(requireCombatant(live.state, thirdId).hp).toBe(60);
  result = send({
    kind: "interruptDecision",
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "resolve",
      responderId: spellTargetId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: "attackDamageReduction",
        fills: [reactionModifierReductionRollFill(choice, 10)],
      },
    }),
  });
  expect(requireCombatant(live.state, spellTargetId).reactionAvailable).toBe(
    false,
  );
  const damage = question(result, "rolledDice");
  result = answer(damageRollFillWithGroups(damage, [[9]]));
  const redirectDecision = question(result, "unitFeatureDecision");
  expect(owner).not.toBeNull();
  expect(focus()).toBe(1);
  expect(requireCombatant(live.state, spellTargetId).hp).toBe(60);
  const decline = unitFeatureDecisionFill(redirectDecision, "decline");
  if (mode === "decline") {
    result = answer(decline);
  } else {
    const use = unitFeatureDecisionFill(redirectDecision, "use");
    result = answer(use);
    const redirectTarget = question(result, "targetChoice");
    expect(redirectTarget.targetSpatialFactRequest).toMatchObject({
      sourceId: spellTargetId,
    });
    expect(focus()).toBe(1);
    if (mode === "declineTarget") {
      result = answer({
        kind: "unitFeatureDecision",
        holeId: redirectTarget.holeId,
        value: "decline",
      });
    } else {
      result = answer(
        targetFill(redirectTarget, thirdId, [
          {
            kind: "rangedRedirectTargetWithin60FeetWithoutTotalCover",
            sourceId: spellTargetId,
            targetId: thirdId,
          },
        ]),
      );
      const save = question(result, "savingThrowOutcome");
      expect(save).toMatchObject({ targetIds: [thirdId] });
      expect(save.ability).toBe("dex");
      expect(save.dc).toEqual({ kind: "fixed", dc: 16 });
      expect(focus()).toBe(1);
      if (owner === null) throw new Error("Save lost its owner.");
      const prefixView = battlePendingTransactionEnvelopeForSession(
        owner,
        live,
      );
      const before = live;
      const reject = settleBattleRuntimeTransaction({
        session: live,
        transaction: owner,
        operation: {
          kind: "ordinarySubject",
          subject: act.subject,
          fills: [
            savingThrowOutcomeFill(save, [
              { targetId: spellCasterId, succeeded: true, withoutRoll: true },
            ]),
          ],
        },
      });
      expect(reject.tag).toBe("invalid");
      if (reject.tag !== "invalid")
        throw new Error("Foreign save was accepted.");
      expect(reject.transaction).not.toBeNull();
      if (reject.transaction === null)
        throw new Error("Rejected save lost its owner.");
      expect(
        battlePendingTransactionEnvelopeForSession(
          reject.transaction,
          reject.resolution.session,
        ),
      ).toEqual(prefixView);
      expect(reject.resolution.session.state).toEqual(before.state);
      live = reject.resolution.session;
      owner = reject.transaction;
      result = answer(
        savingThrowOutcomeFill(save, [
          { targetId: thirdId, succeeded: mode === "saved", withoutRoll: true },
        ]),
      );
      if (mode === "failed") {
        const redirectedDamage = question(result, "rolledDice");
        expect(focus()).toBe(1);
        result = answer(damageRollFillWithGroups(redirectedDamage, [[5, 5]]));
      }
    }
  }
  expect(result.tag).toBe("settled");
  expect(owner).toBeNull();
  expect(requireCombatant(live.state, spellTargetId).hp).toBe(60);
  expect(requireCombatant(live.state, thirdId).hp).toBe(
    mode === "failed" ? 47 : 60,
  );
  expect(focus()).toBe(mode === "decline" || mode === "declineTarget" ? 1 : 0);
  expect(requireCombatant(live.state, spellTargetId).reactionAvailable).toBe(
    false,
  );
  expect(live.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  if (finishedOwner === null || finalOperation === undefined)
    throw new Error("Missing completed owner.");
  const repeated = settleBattleRuntimeTransaction({
    session: live,
    transaction: finishedOwner,
    operation: finalOperation,
  });
  expect(repeated).toMatchObject({
    tag: "defect",
    issue: { tag: "transactionSessionMismatch" },
  });
  if (repeated.tag !== "defect")
    throw new Error("Completed continuation accepted a repeat.");
  expect(repeated.resolution.session.state).toEqual(live.state);
  console.info(
    "AX_DEFLECT",
    JSON.stringify({
      mode,
      restore,
      monkHp: Number(requireCombatant(live.state, spellTargetId).hp),
      thirdHp: Number(requireCombatant(live.state, thirdId).hp),
      focus: focus(),
      reaction: false,
    }),
  );
  return {
    monkHp: Number(requireCombatant(live.state, spellTargetId).hp),
    thirdHp: Number(requireCombatant(live.state, thirdId).hp),
    focus: focus() ?? -1,
    reaction: requireCombatant(live.state, spellTargetId).reactionAvailable,
  };
}
