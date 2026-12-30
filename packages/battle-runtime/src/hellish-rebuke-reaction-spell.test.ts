import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { isSaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { withDamageCurse } from "./bestow-curse.test-support.ts";
import { STRAY_REACTION_ANSWER_MESSAGE } from "./battle-runtime-stray-reaction-answer.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV69B hellish_rebuke
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.reaction-hellish-rebuke spell.invocation-damage-save-or-attack
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME
import { Result } from "effect";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  BattleInterruptProcedureChoiceSchema,
  BattleHoleIdSchema,
  BattleSnapshotSchema,
} from "./index.ts";

import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  attackBonus,
  damageAmount,
  DieRollResult,
  Hp,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";

import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { openAfterDamageSequenceInterruptWindow } from "./battle-reducer/interrupt-execution.ts";
import {
  battleProcedureExecutionRefForTest,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleStateWithAllocatedEffectForTest,
  battleFrontierInterruptDecisionForState,
  characterSpellInvocationRefForProcedureRefForTest,
  concentrationSavingThrowFill,
  requireCharacterSpellProcedureRefForTest,
  resolveBattleSubject,
  snapshotBattle,
} from "./battle-runtime.test-support.ts";
import type { BattleInterruptSubject } from "./battle-subjects.ts";
import { infernalTiefling } from "./infernal-tiefling.test-support.ts";
import { saveGatedConditionWithRepeatDurationTicks } from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { decodeSpellRecordForTest } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  requireSpellDamageReductionHole,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleId,
  characterId,
  combatantId,
  discoverBattleActs,
  endTurn,
  initiativeScore,
  resolveBattleInterrupt,
  spellSlotInvocationRef,
  startBattle,
  type AvailableBattleAct,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleCreatureState,
  type BattleFill,
  type BattleHole,
  type BattleInterruptCheckpoint,
  type BattleInterruptProcedureChoice,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Hellish Rebuke Reaction spell test Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;
const hellishRebukeUnitId = "hellish_rebuke";
const saveGatedConditionWithRepeatUnitId = "hideous_laughter";
const magicMissileUnitId = "magic_missile";
const acidArrowUnitId = "acid_arrow";
const spellCasterId = combatantId("hellish-rebuke-caster");
const laughterCasterId = combatantId("hideous-laughter-caster");
const damagerId = combatantId("hellish-rebuke-damager");

type NestedProcedureChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
>;
type TriggeredReactionSpellChoice = NestedProcedureChoice & {
  readonly subject: Extract<
    BattleInterruptSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "castTriggeredReactionSpell";
    }
  >;
};

function isTriggeredReactionSpellChoice(
  choice: BattleInterruptProcedureChoice,
): choice is TriggeredReactionSpellChoice {
  return (
    choice.kind === "nestedProcedure" &&
    choice.subject.tag === "runtimeCommand" &&
    choice.subject.command === "castTriggeredReactionSpell"
  );
}

type AttackAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
};

/**
 * A Hellish Rebuke Reaction, up to its damage roll. The creature it hits fails
 * the save.
 */
function hellishRebukeDamageRoll(state: BattleRuntimeSession) {
  const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
    state,
    includeHellishRebukeTriggerFact: true,
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
  }
  const choice = requireHellishRebukeChoice(
    awaitingReaction,
    spellCasterId,
    state,
  );
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const damage = requireHole(choice.initialHoles, "rolledDice");
  const resolve = (
    damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  ) =>
    resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRoll,
            ],
          },
        },
      ),
    });
  return { damage, resolve };
}

/** The window for Hellish Rebuke in a transaction, which keeps its answers. */
function hellishRebukeAtTheTable() {
  const session = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
  const strike = unarmedStrikeAgainstCaster({
    state: session,
    includeHellishRebukeTriggerFact: true,
  });
  const awaiting = resolveBattleSubject({
    state: session.state,
    ...strike,
  });
  if (awaiting.tag !== "needsHoles") throw new Error("No Reaction window.");
  const choice = requireHellishRebukeChoice(awaiting, spellCasterId, session);
  const table = battleTable(session);
  const window = table.answer(strike.subject, ...strike.fills);
  if (window.kind !== "interruptDecision")
    throw new Error("No Reaction window.");
  return {
    table,
    damage: requireHole(choice.initialHoles, "rolledDice"),
    rebuke: (...fills: readonly BattleFill[]) =>
      interruptDecisionFill(window.decisionHole, {
        kind: "resolve",
        responderId: spellCasterId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills,
        },
      }),
  };
}

/**
 * A Fire Elemental Affinity caster's Hellish Rebuke Reaction, up to its damage
 * roll, with the one modifier it offers.
 */
function hellishRebukeAffinityDamageRoll() {
  const affinity = elementalAffinityUnitRef("fire");
  const { damage, resolve } = hellishRebukeDamageRoll(
    battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId), {
      casterFeatures: {
        classLevels: [
          { className: "wizard", level: 3 },
          { className: "sorcerer", level: 6 },
        ],
        characterUnitRefs: [affinity],
        d20Statistics: testCharacterD20Statistics({ cha: 16 }),
      },
    }),
  );
  const [option, ...others] =
    "spellDamageRollAbilityModifiers" in damage
      ? (damage.spellDamageRollAbilityModifiers ?? [])
      : [];
  if (option === undefined) throw new Error("Expected the Fire modifier.");
  expect(others).toEqual([]);
  expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
  return { option, damage, resolve };
}

/**
 * An Acid-affinity Sorcerer's Acid Arrow hitting the Hellish Rebuke caster,
 * with Elemental Affinity's modifier on the hit's damage roll, up to the
 * after-damage Reaction window it opens.
 */
function acidArrowTakingAffinityBeforeHellishRebuke() {
  const session = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId), {
    damagerSpellcasting: {
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "sorcerer",
        abilityModifier: abilityModifier(3),
      },
      proficiencyBonus: proficiencyBonus(3),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [srdSpellRecord(acidArrowUnitId)],
      featurePreparedSpells: [],
      spellAccesses: [],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    },
    damagerFeatures: {
      classLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
      characterUnitRefs: [elementalAffinityUnitRef("acid")],
      d20Statistics: testCharacterD20Statistics({ cha: 16 }),
    },
  });
  const act = spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 });
  const targetQuestion = requireHole(act.initialHoles, "targetChoice");
  const plainTargetFill = spellTargetFill(
    targetQuestion,
    acidArrowUnitId,
    damagerId,
    spellCasterId,
  );
  const targetFill: typeof plainTargetFill = {
    ...plainTargetFill,
    spatialFacts: [
      ...(plainTargetFill.spatialFacts ?? []),
      ...damageSourceFactsAsAsked(targetQuestion, {
        nearSourceId: damagerId,
        reactorIds: [spellCasterId],
        reactorSeesSource: true,
      }),
    ],
  };
  const resolveCast = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, ...fills],
    });
  const attackRollHole = requireResultHole(resolveCast([]), "attackRoll");
  const attackRoll: BattleFill = {
    kind: "attackRoll",
    holeId: attackRollHole.holeId,
    value: {
      total: 25,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
    },
  };
  const damageHole = requireResultHole(resolveCast([attackRoll]), "rolledDice");
  const [option] =
    "spellDamageRollAbilityModifiers" in damageHole
      ? (damageHole.spellDamageRollAbilityModifiers ?? [])
      : [];
  if (option === undefined) throw new Error("Expected the Acid modifier.");
  const awaitingReaction = resolveCast([
    attackRoll,
    {
      ...damageRollFillWithGroups(damageHole, [[1, 1, 1, 1]]),
      spellDamageRollAbilityModifiers: [
        { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
      ],
    },
  ]);
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Acid Arrow's damage to offer Hellish Rebuke.");
  }
  return { awaitingReaction, featureProcedureRef: option.procedureRef };
}

describe("Hellish Rebuke Reaction spell", () => {
  test("refuses a roll that answers no question of it, and stays answerable", () => {
    const { damage, table, rebuke } = hellishRebukeAtTheTable();
    const roll = damageRollFillWithGroups(damage, [[1, 1, 1]]);
    const stray = {
      ...roll,
      holeId: BattleHoleIdSchema.make(
        "battle:spell-damage-reduction-roll:stray",
      ),
    };
    // A Resistance die that nobody asked for, sent before the save.
    expect(table.refusal(rebuke(stray))).toBe(STRAY_REACTION_ANSWER_MESSAGE);
    // The right roll may come before the save.
    expect(
      table.hole(table.decide(rebuke(roll)), "savingThrowOutcome"),
    ).toMatchObject({ ability: "dex" });
  });

  test("refuses a wrong damage roll that comes before the save", () => {
    const { damage, table, rebuke } = hellishRebukeAtTheTable();
    const wrong = damageRollFillWithGroups(damage, [[11, 1, 1]]);
    expect(table.refusal(rebuke(wrong))).toBe(
      "filled die roll 11 is outside d10",
    );
  });

  test("is offered after damage from a visible creature within 60 feet and resolves Dexterity save, Fire damage, Reaction, and slot spend", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    expect(awaitingReaction).toMatchObject({
      tag: "needsHoles",
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      state,
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(choice.initialHoles, "rolledDice");
    expect(save).toMatchObject({ ability: "dex" });
    expect(damage).toMatchObject({ kind: "rolledDice" });

    const resolved = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[1, 1, 1]]),
            ],
          },
        },
      ),
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hellish Rebuke Reaction to resolve.");
    }
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellCasterId,
          hp: 11,
          reactionAvailable: false,
          origin: expect.objectContaining({
            spellcasting: expect.objectContaining({
              spellSlots: expect.arrayContaining([
                expect.objectContaining({ spellLevel: 2, expended: 1 }),
              ]),
            }),
          }),
        }),
        expect.objectContaining({
          combatantId: damagerId,
          hp: 9,
        }),
      ]),
    );
  });

  test("spends an Infernal Tiefling's free cast, and no Spell Slot, for 2d10 damage", () => {
    const session = battleWithInfernalTiefling();
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    )
      ?.choices.filter(isTriggeredReactionSpellChoice)
      .find(
        ({ subject }) =>
          characterSpellInvocationRefForProcedureRefForTest(
            session,
            spellCasterId,
            subject.procedureRef,
          ).tag === "spellAccessFreeCast",
      );
    if (choice === undefined) {
      throw new Error("Expected the free Hellish Rebuke to be offered.");
    }
    const resolved = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(
                requireHole(choice.initialHoles, "savingThrowOutcome"),
                [
                  {
                    targetId: damagerId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
              ),
              // 2d10: a free cast is at the spell's own level, not the slot's.
              damageRollFillWithGroups(
                requireHole(choice.initialHoles, "rolledDice"),
                [[2, 3]],
              ),
            ],
          },
        },
      ),
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected the free Hellish Rebuke to resolve.");
    }
    expect(requireCombatant(resolved.state, damagerId).hp).toBe(12 - 5);
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(caster.reactionAvailable).toBe(false);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected the Hellish Rebuke caster.");
    }
    expect(
      caster.origin.resources.map(({ usesRemaining }) => usesRemaining),
    ).toEqual([0]);
    expect(
      caster.origin.spellcasting?.spellSlots.map(({ expended }) => expended),
    ).toEqual([0]);
    expect(resolved.state.currentTurnResources.spellSlotUsesThisTurn).toEqual(
      awaitingReaction.state.currentTurnResources.spellSlotUsesThisTurn,
    );
  });

  test("adds a Fire Elemental Affinity caster's Charisma modifier to its damage roll", () => {
    const { option, damage, resolve } = hellishRebukeAffinityDamageRoll();
    const chosen = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    const resolved = resolve({
      ...damageRollFillWithGroups(damage, [[1, 1, 1]]),
      spellDamageRollAbilityModifiers: [chosen],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hellish Rebuke Reaction to resolve.");
    }
    // 3d10 rolled as 1s, plus Charisma +3.
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: damagerId, hp: 6 }),
      ]),
    );
  });

  test("rejects the Elemental Affinity modifier added twice to its damage roll", () => {
    const { option, damage, resolve } = hellishRebukeAffinityDamageRoll();
    const chosen = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    expect(
      resolve({
        ...damageRollFillWithGroups(damage, [[1, 1, 1]]),
        spellDamageRollAbilityModifiers: [chosen, chosen],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("adds the caster's Bestow Curse damage to its damage roll", () => {
    const battle = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const { damage, resolve } = hellishRebukeDamageRoll(
      battleRuntimeSessionForTest({
        ...battle,
        state: withDamageCurse(battle.state, {
          casterId: spellCasterId,
          targetId: damagerId,
          sourceProcedureRef: hellishRebukeProcedureRef(
            battle.state,
            spellCasterId,
          ),
        }),
      }),
    );
    expect(damage).toMatchObject({
      spellTargetDamageRiders: [
        {
          kind: "spellCurseDamageRider",
          targetCombatantId: damagerId,
          damage: { expr: { dice: 1, dieSize: 8 }, damageType: "necrotic" },
        },
      ],
    });
    const resolved = resolve(
      damageRollFillWithGroups(damage, [[1, 1, 1], [4]]),
    );
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hellish Rebuke Reaction to resolve.");
    }
    // 3d10 rolled as 1s, plus the curse's 4.
    expect(Number(requireCombatant(resolved.state, damagerId).hp)).toBe(5);
    expect(
      resolve(damageRollFillWithGroups(damage, [[1, 1, 1]])),
    ).toMatchObject({
      tag: "invalid",
    });
  });

  test("records Elemental Affinity's use by a cast that stops for an after-damage Reaction", () => {
    const { awaitingReaction, featureProcedureRef } =
      acidArrowTakingAffinityBeforeHellishRebuke();
    const declined = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        { kind: "decline", responderId: spellCasterId },
      ),
    });
    if (declined.tag !== "resolved") {
      throw new Error("Expected the declined Reaction to finish the cast.");
    }
    const damager = requireCombatant(declined.state, damagerId);
    if (damager.origin.kind !== "character") {
      throw new Error("Expected a character damager.");
    }
    expect(damager.origin.spellDamageRollAbilityModifierUses).toEqual([
      {
        featureProcedureRef,
        casting: expect.objectContaining({
          castOn: { actorId: damagerId, round: 1 },
        }),
      },
    ]);
    const targetTurn = endTurn({ state: declined.state, actorId: damagerId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected the Hellish Rebuke caster's turn to start.");
    }
    const laterRoll = requireResultHole(
      endTurn({ state: targetTurn.state, actorId: spellCasterId }),
      "rolledDice",
    );
    // The casting took the modifier on the hit, so its later roll offers none.
    expect(
      "spellDamageRollAbilityModifiers" in laterRoll
        ? laterRoll.spellDamageRollAbilityModifiers
        : undefined,
    ).toBeUndefined();
  });

  test("rejects contradictory damage-source visibility facts at the attack target boundary", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const act = discoverBattleActs(session).find(
      (candidate): candidate is AttackAct =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "attack" &&
        candidate.subject.actorId === damagerId &&
        candidate.summary === "Take the Attack action with Unarmed Strike.",
    );
    if (act === undefined) throw new Error("Expected Unarmed Strike.");
    const target = attackTargetFill({
      state: session.state,
      hole: requireHole(act.initialHoles, "targetChoice"),
      includeHellishRebukeTriggerFact: true,
      includeReciprocalHellishRebukeTriggerFact: false,
    });
    const spatialFacts = target.spatialFacts;
    if (spatialFacts === undefined) {
      throw new Error("Expected the attack target's spatial facts.");
    }
    const fact = spatialFacts.find(
      (entry) => entry.kind === "damageSourceWithinReactionRange",
    );
    if (fact === undefined || fact.kind !== "damageSourceWithinReactionRange")
      throw new Error("Expected damage-source fact.");
    const resolve = (facts: typeof spatialFacts) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [{ ...target, spatialFacts: facts }],
      });
    expect(resolve(spatialFacts)).toMatchObject({ tag: "needsHoles" });
    expect(
      resolve([...spatialFacts, { ...fact, reactorCanSeeSource: false }]),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    expect(resolve([...spatialFacts, fact])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(
      resolve([...spatialFacts, { ...fact, rangeFeet: movementFeet(30) }]),
    ).toMatchObject({ tag: "needsHoles" });
  });

  test("deals half Fire damage on a successful Dexterity saving throw", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      state,
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(choice.initialHoles, "rolledDice");

    const resolved = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: true,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[2, 2, 1]]),
            ],
          },
        },
      ),
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hellish Rebuke Reaction to resolve.");
    }
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellCasterId,
          reactionAvailable: false,
          origin: expect.objectContaining({
            spellcasting: expect.objectContaining({
              spellSlots: expect.arrayContaining([
                expect.objectContaining({ spellLevel: 2, expended: 1 }),
              ]),
            }),
          }),
        }),
        expect.objectContaining({
          combatantId: damagerId,
          hp: 10,
        }),
      ]),
    );
  });

  test("asks for the Resistance die of a damager warded against Fire, before its Concentration save", () => {
    // spells.md:4632: the warded creature "reduces the total damage taken by 1d4".
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const state = battleRuntimeSessionForTest({
      ...session,
      state: withCombatant(
        withResistanceEffect(session.state, damagerId, "fire", false),
        damagerId,
        (damager) => ({
          ...damager,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-damager-concentration",
            ),
            effectKind: "spellEffect",
          },
        }),
      ),
    });
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      state,
    );
    const save = savingThrowOutcomeFill(
      requireHole(choice.initialHoles, "savingThrowOutcome"),
      [{ targetId: damagerId, succeeded: false, withoutRoll: true as const }],
    );
    const damage = damageRollFillWithGroups(
      requireHole(choice.initialHoles, "rolledDice"),
      [[2, 2, 1]],
    );
    const cast = (fills: readonly BattleFill[]) =>
      resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          requireHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: spellCasterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [save, damage, ...fills],
            },
          },
        ),
      });
    const asked = cast([]);
    if (asked.tag !== "needsHoles") {
      throw new Error(`Expected the Resistance die: ${asked.tag}`);
    }
    const die = requireSpellDamageReductionHole(
      battleResolutionHolesForTest(asked),
    );
    for (const { wrong, message } of [
      { wrong: [5], message: "filled die roll 5 is outside d4" },
      {
        wrong: [1, 1],
        message: "filled dice count does not match current phase",
      },
    ] as const) {
      expect(cast([damageRollFillWithGroups(die, [wrong])])).toMatchObject({
        tag: "invalid",
        message,
      });
    }
    const lowered = damageRollFillWithGroups(die, [[1]]);
    const concentration = cast([lowered]);
    // The save is for the 4 damage left after the die.
    expect(concentration).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "concentrationSavingThrow",
            combatantId: damagerId,
            damageAmount: 4,
          },
        ],
      },
    });
    const resolved = cast([
      lowered,
      concentrationSavingThrowFill(
        requireHole(questionsOf(concentration), "concentrationSavingThrow"),
        true,
      ),
    ]);
    if (resolved.tag !== "resolved") {
      throw new Error(`Expected Hellish Rebuke to resolve: ${resolved.tag}`);
    }
    // 12, less 5 Fire lowered by 1.
    expect(Number(requireCombatant(resolved.state, damagerId).hp)).toBe(8);
  });

  // spells.md:4499: the enfeebled caster "subtracts 1d8 from all its damage
  // rolls", so the roll loses the 1d8 before the save halves it.
  test.each([
    { rolled: [5, 5, 1], penalty: 3, taken: 3, name: "11 less 3, halved to 4" },
    { rolled: [2, 2, 1], penalty: 3, taken: 0, name: "5 less 3, halved to 1" },
  ])(
    "a saved Rebuke of an enfeebled caster on a warded damager: $name, less the die",
    ({ rolled, penalty, taken }) => {
      const session = battleWithHellishRebuke(
        srdSpellRecord(hellishRebukeUnitId),
      );
      const state = battleRuntimeSessionForTest({
        ...session,
        state: battleStateWithAllocatedEffectForTest({
          state: withResistanceEffect(session.state, damagerId, "fire", false),
          ownerId: spellCasterId,
          effect: {
            kind: "sourceDamageRollPenalty",
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-ray-of-enfeeblement",
            ),
            sourceCombatantId: damagerId,
            amount: { dice: 1, dieSize: 8 },
            expiresAt: { kind: "concentration", combatantId: damagerId },
          },
        }),
      });
      const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
        state,
        includeHellishRebukeTriggerFact: true,
      });
      if (awaitingReaction.tag !== "needsHoles") {
        throw new Error(
          "Expected Hellish Rebuke after-damage Reaction window.",
        );
      }
      const choice = requireHellishRebukeChoice(
        awaitingReaction,
        spellCasterId,
        state,
      );
      const save = savingThrowOutcomeFill(
        requireHole(choice.initialHoles, "savingThrowOutcome"),
        [{ targetId: damagerId, succeeded: true, withoutRoll: true as const }],
      );
      const damage = damageRollFillWithGroups(
        requireHole(choice.initialHoles, "rolledDice"),
        [rolled],
      );
      const cast = (fills: readonly BattleFill[]) =>
        resolveBattleInterrupt({
          state: awaitingReaction.state,
          fill: interruptDecisionFill(
            requireHole(
              battleResolutionHolesForTest(awaitingReaction),
              "interruptDecision",
            ),
            {
              kind: "resolve",
              responderId: spellCasterId,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [save, damage, ...fills],
              },
            },
          ),
        });
      const lowered = damageRollFillWithGroups(
        requireHole(questionsOf(cast([])), "rolledDice"),
        [[penalty]],
      );
      const die = requireSpellDamageReductionHole(questionsOf(cast([lowered])));
      const resolved = cast([lowered, damageRollFillWithGroups(die, [[1]])]);
      if (resolved.tag !== "resolved") {
        throw new Error(`Expected Hellish Rebuke to resolve: ${resolved.tag}`);
      }
      expect(Number(requireCombatant(resolved.state, damagerId).hp)).toBe(
        12 - taken,
      );
    },
  );

  test("applies a low-level source damage penalty before the damaged creature's Concentration save", () => {
    const base = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const concentrationProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-hellish-rebuke-damager-concentration",
    );
    const concentratingState = withCombatant(
      base.state,
      damagerId,
      (damager) => ({
        ...damager,
        concentration: {
          sourceProcedureRef: concentrationProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    );
    const enrichedState = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: spellCasterId,
      effect: {
        kind: "sourceDamageRollPenalty",
        sourceProcedureRef: concentrationProcedureRef,
        sourceCombatantId: damagerId,
        amount: { dice: 1, dieSize: 8 },
        expiresAt: {
          kind: "concentration",
          combatantId: damagerId,
        },
      },
    });
    const session = battleRuntimeSessionForTest({
      ...base,
      state: enrichedState,
    });
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      session,
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(choice.initialHoles, "rolledDice");
    const pendingConcentration = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[1, 1, 1]]),
            ],
          },
        },
      ),
    });
    expect(pendingConcentration).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
    });
    if (pendingConcentration.tag !== "needsHoles") {
      throw new Error("Expected a source damage penalty roll hole.");
    }
    const concentration = requireHole(
      battleResolutionHolesForTest(pendingConcentration),
      "rolledDice",
    );
    if (!("sourceDamageRollPenalty" in concentration)) {
      throw new Error("Expected the source damage penalty roll hole.");
    }
    const pendingLifecycle = resolveBattleSubject({
      state: pendingConcentration.state,
      subject: choice.subject,
      fills: [
        savingThrowOutcomeFill(save, [
          { targetId: damagerId, succeeded: false, withoutRoll: true as const },
        ]),
        damageRollFillWithGroups(damage, [[1, 1, 1]]),
        damageRollFillWithGroups(concentration, [[1]]),
      ],
    });
    expect(pendingLifecycle).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "concentrationSavingThrow",
            combatantId: damagerId,
            damageAmount: 2,
          },
        ],
      },
    });
    if (pendingLifecycle.tag !== "needsHoles") {
      throw new Error("Expected a Concentration Saving Throw hole.");
    }
    const concentrationSave = requireHole(
      battleResolutionHolesForTest(pendingLifecycle),
      "concentrationSavingThrow",
    );
    const resolved = resolveBattleSubject({
      state: pendingLifecycle.state,
      subject: choice.subject,
      fills: [
        savingThrowOutcomeFill(save, [
          { targetId: damagerId, succeeded: false, withoutRoll: true as const },
        ]),
        damageRollFillWithGroups(damage, [[1, 1, 1]]),
        damageRollFillWithGroups(concentration, [[1]]),
        concentrationSavingThrowFill(concentrationSave, true),
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        "Expected Hellish Rebuke with Concentration save to resolve.",
      );
    }
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: damagerId,
          concentrating: true,
          hp: 10,
        }),
      ]),
    );
  });

  test("Hellish Rebuke requests an advantaged Hideous Laughter save after the affected creature's delayed damage", () => {
    const hellishRebuke = srdSpellRecord(hellishRebukeUnitId);
    const session = battleWithThirdPartyStagedCondition(hellishRebuke);
    const laughterAct = spellAct({
      session,
      spellId: saveGatedConditionWithRepeatUnitId,
      slotLevel: 1,
    });
    expect(laughterAct.subject.actorId).toBe(laughterCasterId);
    const targetList = spellTargetListFill(
      requireHole(laughterAct.initialHoles, "spellTargetList"),
      laughterCasterId,
      saveGatedConditionWithRepeatUnitId,
      [damagerId],
    );
    const awaitingInitialSave = resolveBattleSubject({
      state: session.state,
      subject: laughterAct.subject,
      fills: [targetList],
    });
    if (awaitingInitialSave.tag !== "needsHoles") {
      throw new Error("Expected Hideous Laughter's initial Wisdom save.");
    }
    const initialSave = requireHole(
      battleResolutionHolesForTest(awaitingInitialSave),
      "savingThrowOutcome",
    );
    const laughed = resolveBattleSubject({
      state: session.state,
      subject: laughterAct.subject,
      fills: [
        targetList,
        savingThrowOutcomeFill(initialSave, [
          { targetId: damagerId, succeeded: false, withoutRoll: true as const },
        ]),
      ],
    });
    if (laughed.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter to affect the damager.");
    }
    const laughterCaster = requireCombatant(laughed.state, laughterCasterId);
    const laughingDamager = requireCombatant(laughed.state, damagerId);
    const laughterEffect = laughingDamager.activeEffects.find(
      isSaveGatedConditionWithRepeatEffect,
    );
    expect(laughterCaster.concentration).toMatchObject({
      sourceProcedureRef: laughterAct.subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(
      requireCombatant(laughed.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, laughingDamager),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, laughingDamager),
        "incapacitated",
      ),
    ).toBe(true);
    expect(laughterEffect).toMatchObject({
      sourceProcedureRef: laughterAct.subject.procedureRef,
      sourceCombatantId: laughterCasterId,
      expiresAt: {
        kind: "concentration",
        combatantId: laughterCasterId,
        durationTicks: saveGatedConditionWithRepeatDurationTicks,
      },
    });

    const hellishRebukeCasterTurn = endTurn({
      state: laughed.state,
      actorId: laughterCasterId,
    });
    if (hellishRebukeCasterTurn.tag !== "resolved") {
      throw new Error("Expected the Hideous Laughter caster's turn to end.");
    }
    const damagerTurn = endTurn({
      state: hellishRebukeCasterTurn.state,
      actorId: spellCasterId,
    });
    if (damagerTurn.tag !== "resolved") {
      throw new Error("Expected the Hellish Rebuke caster's turn to end.");
    }
    const delayedDamageAmount = damageAmount(1);
    const afterDelayedDamage = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: damagerTurn.state,
      target: requireCombatant(damagerTurn.state, spellCasterId),
      damageAmount: delayedDamageAmount,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: damagerId,
    });
    expect(requireCombatant(afterDelayedDamage, spellCasterId).hp).toBe(Hp(11));
    expect(
      requireCombatant(afterDelayedDamage, laughterCasterId).concentration,
    ).toMatchObject({
      sourceProcedureRef: laughterAct.subject.procedureRef,
      effectKind: "spellEffect",
    });

    // The damage comes from an effect created before the source became
    // Incapacitated, so resolving it doesn't require the source to act.
    const awaitingReaction = openAfterDamageSequenceInterruptWindow({
      state: afterDelayedDamage,
      subject: {
        tag: "runtimeCommand",
        actorId: damagerId,
        command: "endTurn",
      },
      events: [
        {
          damageSourceId: damagerId,
          damagedId: spellCasterId,
          damageAmount: delayedDamageAmount,
          reactionSpellTargetFacts: [
            {
              kind: "damageSourceWithinReactionRange",
              reactorId: spellCasterId,
              damageSourceId: damagerId,
              sourceProcedureRef: hellishRebukeProcedureRef(
                afterDelayedDamage,
                spellCasterId,
              ),
              rangeFeet: movementFeet(60),
              reactorCanSeeSource: true,
            },
          ],
        },
      ],
      objectDamages: [],
      objectIgnitions: [],
      droppedObjects: [],
      handledInterruptTrigger: undefined,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      battleRuntimeSessionForTest({
        ...session,
        state: awaitingReaction.state,
      }),
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(choice.initialHoles, "rolledDice");
    const pendingRepeatSave = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[1, 1, 1]]),
            ],
          },
        },
      ),
    });
    expect(pendingRepeatSave).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "savingThrowOutcome",
            saveGatedConditionRepeatSave: {
              targetId: damagerId,
            },
            targetRollModes: [{ targetId: damagerId, rollMode: "advantage" }],
          },
        ],
      },
    });
  });

  test("declining the offered Reaction leaves the damaging creature and resources unchanged", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }

    const resolved = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        { kind: "decline", responderId: spellCasterId },
      ),
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected declined Hellish Rebuke Reaction to resolve.");
    }
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellCasterId,
          hp: 11,
          reactionAvailable: true,
          origin: expect.objectContaining({
            spellcasting: expect.objectContaining({
              spellSlots: expect.arrayContaining([
                expect.objectContaining({ spellLevel: 2, expended: 0 }),
              ]),
            }),
          }),
        }),
        expect.objectContaining({
          combatantId: damagerId,
          hp: 12,
        }),
      ]),
    );
  });

  test("rejects a stale Hellish Rebuke continuation outside the active Reaction window", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      state,
    );

    const snapshotBefore = snapshotBattle(state.state);
    const stale = resolveBattleSubject({
      state: state.state,
      subject: choice.subject,
      fills: [],
    });
    expect(stale).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "A pending interrupt checkpoint must be resolved before the interrupted procedure can continue.",
    });
    expect(stale.snapshot).toEqual(snapshotBefore);
    expect(snapshotBattle(state.state)).toEqual(snapshotBefore);
  });

  test("rejects an ineligible responder for a pending Hellish Rebuke", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      session,
    );
    expect(
      resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          requireHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: damagerId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [],
            },
          },
        ),
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Interrupt decision responder is not eligible for the pending interrupt checkpoint.",
    });
  });

  test("rejects a pending Hellish Rebuke after its spell slot is expended", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      session,
    );
    const withoutSlot = withCombatant(
      awaitingReaction.state,
      spellCasterId,
      (caster) => {
        if (
          caster.origin.kind !== "character" ||
          caster.origin.spellcasting === undefined
        ) {
          throw new Error("Expected the Hellish Rebuke caster.");
        }
        return {
          ...caster,
          origin: {
            ...caster.origin,
            spellcasting: {
              ...caster.origin.spellcasting,
              spellSlots: caster.origin.spellcasting.spellSlots.map((slot) =>
                slot.spellLevel === 2
                  ? { ...slot, expended: slot.count }
                  : slot,
              ),
            },
          },
        };
      },
    );

    expect(
      resolveBattleInterrupt({
        state: withoutSlot,
        fill: interruptDecisionFill(
          requireHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: spellCasterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [],
            },
          },
        ),
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Triggered Reaction spell no longer has its required runtime spell resource.",
    });
  });

  test("rejects a pending Hellish Rebuke after another slot use commits this turn", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      session,
    );
    const afterPriorSlotUse = {
      ...awaitingReaction.state,
      currentTurnResources: {
        ...awaitingReaction.state.currentTurnResources,
        spellSlotUsesThisTurn: [
          { kind: "committed" as const, combatantId: spellCasterId },
        ],
      },
    };

    expect(
      resolveBattleInterrupt({
        state: afterPriorSlotUse,
        fill: interruptDecisionFill(
          requireHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: spellCasterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [],
            },
          },
        ),
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "This turn has already expended a Spell Slot.",
    });
  });

  test("retains a supplied saving throw while requesting Hellish Rebuke damage", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state: session,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      session,
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");

    const result = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
            ],
          },
        },
      ),
    });

    expect(result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });
  });

  test("is not offered without caller-supplied visibility and range facts for the damaging creature", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const result = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: false,
    });
    expect(result).toMatchObject({
      tag: "resolved",
    });
  });

  test("is not offered when caller-supplied damager facts do not establish 60-foot range", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const result = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: false,
      volunteeredHellishRebukeRangeFeet: movementFeet(120),
    });
    expect(result).toMatchObject({
      tag: "resolved",
    });
  });

  test("is not offered when the caster cannot see the damaging creature within 60 feet", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const result = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
      hellishRebukeReactorCanSeeSource: false,
    });
    expect(result).toMatchObject({
      tag: "resolved",
    });
  });

  test("reads a trigger range and no-sight trigger from the record", () => {
    const base = srdSpellRecord(hellishRebukeUnitId);
    const spell = decodeSpellRecordForTest({
      ...base,
      id: "synthetic_thirty_foot_reactive_flame",
      name: "Synthetic Thirty-Foot Reactive Flame",
      provenance: {
        kind: "synthetic-test",
        section: "synthetic_thirty_foot_reactive_flame",
      },
      mechanics: {
        ...base.mechanics,
        castingTime: {
          kind: "reaction",
          trigger: { kind: "takes_damage_from_creature", rangeFeet: 30 },
        },
      },
    });
    const unseenWithinThirtyFeet = resolveUnarmedStrikeAgainstCaster({
      state: battleWithHellishRebuke(spell),
      includeHellishRebukeTriggerFact: false,
      volunteeredHellishRebukeRangeFeet: movementFeet(30),
      hellishRebukeReactorCanSeeSource: false,
    });
    expect(unseenWithinThirtyFeet).toMatchObject({ tag: "needsHoles" });
    expect(
      resolveUnarmedStrikeAgainstCaster({
        state: battleWithHellishRebuke(spell),
        includeHellishRebukeTriggerFact: false,
      }),
    ).toMatchObject({ tag: "needsHoles" });
    // The Unarmed Strike's own distance reports the source, but not that the
    // caster sees it, which Hellish Rebuke needs.
    expect(
      resolveUnarmedStrikeAgainstCaster({
        state: battleWithHellishRebuke(base),
        includeHellishRebukeTriggerFact: false,
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("is not offered when the damaged caster has no Reaction available", () => {
    const session = battleWithHellishRebuke(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const state = battleRuntimeSessionForTest({
      ...session,
      state: withCombatant(session.state, spellCasterId, (caster) => ({
        ...caster,
        reactionAvailable: false,
      })),
    });
    const result = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: false,
      volunteeredHellishRebukeRangeFeet: movementFeet(60),
    });
    expect(result).toMatchObject({
      tag: "resolved",
    });
  });

  test("is not offered when the damaged caster has no available Spell Slot", () => {
    const hellishRebuke = srdSpellRecord(hellishRebukeUnitId);
    const state = battleWithHellishRebuke(hellishRebuke, {
      casterSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [hellishRebuke],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const result = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: false,
      volunteeredHellishRebukeRangeFeet: movementFeet(60),
    });
    expect(result).toMatchObject({
      tag: "resolved",
    });
  });

  test("records the after-damage damager, defender, and slot continuation facts", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId));
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
    }
    const frame = requireTopInterruptCheckpoint(awaitingReaction.state);
    expect(frame).toMatchObject({
      trigger: "afterDamage",
      damageSourceId: damagerId,
      damagedId: spellCasterId,
      damageAmount: 1,
      // The attack's work after its damage waits for the Reaction.
      continuation: {
        kind: "afterDamageSequenceWithPrimaryAttackFollowUp",
        events: [],
      },
      reactionSpellTargetFacts: expect.arrayContaining([
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: spellCasterId,
          damageSourceId: damagerId,
          sourceProcedureRef: expect.any(String),
          rangeFeet: movementFeet(60),
          reactorCanSeeSource: true,
        },
      ]),
    });
    const choice = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    )?.choices.find((candidate): candidate is TriggeredReactionSpellChoice => {
      if (
        !isTriggeredReactionSpellChoice(candidate) ||
        candidate.subject.reactorId !== spellCasterId
      )
        return false;
      const invocation = characterSpellInvocationRefForProcedureRefForTest(
        battleRuntimeSessionForTest({
          ...state,
          state: awaitingReaction.state,
        }),
        candidate.subject.reactorId,
        candidate.subject.procedureRef,
      );
      return invocation.tag === "spellSlot" && invocation.slotLevel === 2;
    });
    expect(choice).toMatchObject({
      kind: "nestedProcedure",
      subject: {
        tag: "runtimeCommand",
        command: "castTriggeredReactionSpell",
        reactorId: spellCasterId,
      },
    });
    if (choice === undefined) {
      throw new Error("Expected Hellish Rebuke Reaction choice.");
    }
    expect(
      characterSpellInvocationRefForProcedureRefForTest(
        battleRuntimeSessionForTest({
          ...state,
          state: awaitingReaction.state,
        }),
        choice.subject.reactorId,
        choice.subject.procedureRef,
      ),
    ).toEqual(
      spellSlotInvocationRef(hellishRebukeUnitId, 2, "saveGatedDamage"),
    );
  });

  test("opens an after-damage Reaction window for the damage caused by Hellish Rebuke and resumes after decline", () => {
    const hellishRebuke = srdSpellRecord(hellishRebukeUnitId);
    const state = battleWithHellishRebuke(hellishRebuke, {
      damagerSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [hellishRebuke],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      },
    });
    const awaitingReaction = resolveUnarmedStrikeAgainstCaster({
      state,
      includeHellishRebukeTriggerFact: true,
      includeReciprocalHellishRebukeTriggerFact: true,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected initial Hellish Rebuke Reaction window.");
    }
    const choice = requireHellishRebukeChoice(
      awaitingReaction,
      spellCasterId,
      state,
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(choice.initialHoles, "rolledDice");
    const afterHellishRebukeDamage = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: damagerId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[1, 1, 1]]),
            ],
          },
        },
      ),
    });
    expect(afterHellishRebukeDamage).toMatchObject({
      tag: "needsHoles",
    });
    if (afterHellishRebukeDamage.tag !== "needsHoles") {
      throw new Error("Expected Hellish Rebuke damage Reaction window.");
    }
    expectHellishRebukeChoice(afterHellishRebukeDamage, damagerId, state);

    const resumed = resolveBattleInterrupt({
      state: afterHellishRebukeDamage.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(afterHellishRebukeDamage),
          "interruptDecision",
        ),
        { kind: "decline", responderId: damagerId },
      ),
    });
    expect(resumed).toMatchObject({
      tag: "resolved",
    });
    if (resumed.tag !== "resolved") {
      throw new Error("Expected declined reciprocal Reaction to resume.");
    }
    expect(resumed.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellCasterId,
          hp: 11,
          reactionAvailable: false,
        }),
        expect.objectContaining({
          combatantId: damagerId,
          hp: 9,
          reactionAvailable: true,
        }),
      ]),
    );
  });

  test("cannot be resolved through the ordinary Magic action spell lane", () => {
    const state = battleWithHellishRebukeOnCasterTurn(
      srdSpellRecord(hellishRebukeUnitId),
    );
    const result = resolveBattleSubject({
      state: state.state,
      subject: {
        tag: "actionSpell",
        actorId: spellCasterId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          state,
          spellCasterId,
          spellSlotInvocationRef(hellishRebukeUnitId, 1, "saveGatedDamage"),
        ),
        mode: { tag: "cast" },
      },
      fills: [],
    });
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "unsupportedSubject",
      message:
        "Triggered Reaction spells must use the pending interrupt decision.",
    });
  });

  test("is offered after caller-supplied Magic Missile damage facts from the damaging creature", () => {
    const state = battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId), {
      damagerSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [srdSpellRecord(magicMissileUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      },
    });
    const targetAllocationResult = resolveBattleSubject({
      state: state.state,
      subject: magicMissileSubject(state),
      fills: [],
    });
    if (targetAllocationResult.tag !== "needsHoles") {
      throw new Error("Expected Magic Missile target allocation hole.");
    }
    const targetAllocation = requireHole(
      battleResolutionHolesForTest(targetAllocationResult),
      "spellTargetAllocation",
    );
    const damageResult = resolveBattleSubject({
      state: state.state,
      subject: magicMissileSubject(state),
      fills: [magicMissileTargetAllocationFill(targetAllocation)],
    });
    if (damageResult.tag !== "needsHoles") {
      throw new Error("Expected Magic Missile damage hole.");
    }
    const damage = requireHole(
      battleResolutionHolesForTest(damageResult),
      "rolledDice",
    );
    const result = resolveBattleSubject({
      state: state.state,
      subject: magicMissileSubject(state),
      fills: [
        magicMissileTargetAllocationFill(targetAllocation),
        damageRollFillWithGroups(damage, [[1, 1, 1]]),
      ],
    });
    expect(result).toMatchObject({
      tag: "needsHoles",
    });
    if (result.tag !== "needsHoles") {
      throw new Error("Expected Magic Missile damage to offer Hellish Rebuke.");
    }
    expectHellishRebukeChoice(result, spellCasterId, state);
  });
});

function srdSpellRecord(unitId: string): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

function battleWithHellishRebuke(
  spell: SpellRecord,
  input: {
    readonly damagerSpellcasting?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["spellcasting"];
    readonly casterSpellcasting?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["spellcasting"];
    readonly casterFeatures?: Pick<
      Parameters<typeof characterCreature>[0],
      "classLevels" | "characterUnitRefs" | "d20Statistics" | "resources"
    >;
    readonly damagerFeatures?: Pick<
      Parameters<typeof characterCreature>[0],
      "classLevels" | "characterUnitRefs" | "d20Statistics"
    >;
  } = {},
): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("hellish-rebuke-reaction-spell"),
    combatants: [
      characterCreature({
        combatantId: damagerId,
        displayName: "Damager",
        initiative: 20,
        ...input.damagerFeatures,
        spellcasting: input.damagerSpellcasting,
      }),
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Hellish Rebuke caster",
        initiative: 10,
        ...input.casterFeatures,
        spellcasting: input.casterSpellcasting ?? {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [spell],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: 2, count: 1 },
          ],
        },
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function battleWithInfernalTiefling(): BattleRuntimeSession {
  const { spellcasting, ...casterFeatures } = infernalTiefling([
    { spellLevel: 2, count: 1 },
  ]);
  return battleWithHellishRebuke(srdSpellRecord(hellishRebukeUnitId), {
    casterFeatures,
    casterSpellcasting: spellcasting,
  });
}

function battleWithHellishRebukeOnCasterTurn(
  spell: SpellRecord,
): BattleRuntimeSession {
  return startDirectSpellLaneBattle([
    characterCreature({
      combatantId: spellCasterId,
      displayName: "Hellish Rebuke caster",
      initiative: 20,
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spell],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      },
    }),
    characterCreature({
      combatantId: damagerId,
      displayName: "Damager",
      initiative: 10,
    }),
  ]);
}

function battleWithThirdPartyStagedCondition(
  hellishRebuke: SpellRecord,
): BattleRuntimeSession {
  return startDirectSpellLaneBattle([
    characterCreature({
      combatantId: laughterCasterId,
      displayName: "Hideous Laughter caster",
      initiative: 30,
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [srdSpellRecord(saveGatedConditionWithRepeatUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      },
    }),
    characterCreature({
      combatantId: spellCasterId,
      displayName: "Hellish Rebuke caster",
      initiative: 20,
      classLevels: [{ className: "warlock", level: 3 }],
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "warlock",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [hellishRebuke],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    }),
    characterCreature({
      combatantId: damagerId,
      displayName: "Damager",
      initiative: 10,
    }),
  ]);
}

function startDirectSpellLaneBattle(
  combatants: readonly [BattleCreatureInit, ...BattleCreatureInit[]],
): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("hellish-rebuke-direct-spell-lane"),
    combatants,
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function characterCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly classLevels?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["classLevels"];
  readonly spellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
  readonly characterUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
  readonly resources?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["resources"];
  readonly d20Statistics?: ReturnType<typeof testCharacterD20Statistics>;
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: input.characterUnitRefs ?? [],
      classLevels: input.classLevels ?? [{ className: "wizard", level: 3 }],
      knownLanguages: ["Common"],
      d20Statistics: input.d20Statistics ?? testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
      ...(input.resources === undefined ? {} : { resources: input.resources }),
    },
  };
}

function resolveUnarmedStrikeAgainstCaster(
  input: Parameters<typeof unarmedStrikeAgainstCaster>[0],
): ReturnType<typeof resolveBattleSubject> {
  return resolveBattleSubject({
    state: input.state.state,
    ...unarmedStrikeAgainstCaster(input),
  });
}

/** The Unarmed Strike that hits the caster, and its answers up to the hit. */
function unarmedStrikeAgainstCaster(input: {
  readonly state: BattleRuntimeSession;
  readonly includeHellishRebukeTriggerFact: boolean;
  readonly volunteeredHellishRebukeRangeFeet?:
    | ReturnType<typeof movementFeet>
    | undefined;
  readonly hellishRebukeReactorCanSeeSource?: boolean | undefined;
  readonly includeReciprocalHellishRebukeTriggerFact?: boolean | undefined;
}): { readonly subject: BattleSubject; readonly fills: readonly BattleFill[] } {
  const attackAct = discoverBattleActs(input.state).find(
    (act): act is AttackAct =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === damagerId &&
      act.summary === "Take the Attack action with Unarmed Strike.",
  );
  if (attackAct === undefined) {
    throw new Error("Expected Unarmed Strike attack act.");
  }
  const targetHole = requireHole(attackAct.initialHoles, "targetChoice");
  const targetFill = attackTargetFill({
    state: input.state.state,
    hole: targetHole,
    includeHellishRebukeTriggerFact: input.includeHellishRebukeTriggerFact,
    volunteeredHellishRebukeRangeFeet: input.volunteeredHellishRebukeRangeFeet,
    hellishRebukeReactorCanSeeSource: input.hellishRebukeReactorCanSeeSource,
    includeReciprocalHellishRebukeTriggerFact:
      input.includeReciprocalHellishRebukeTriggerFact === true,
  });
  const awaitingAttackRoll = resolveBattleSubject({
    state: input.state.state,
    subject: attackAct.subject,
    fills: [targetFill],
  });
  if (awaitingAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected attack target to request an Attack Roll.");
  }
  const attackRollHole = requireHole(
    battleResolutionHolesForTest(awaitingAttackRoll),
    "attackRoll",
  );
  return {
    subject: attackAct.subject,
    fills: [
      targetFill,
      {
        kind: "attackRoll",
        holeId: attackRollHole.holeId,
        value: {
          total: 15,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(13) },
        },
      },
    ],
  };
}

function attackTargetFill(input: {
  readonly state: BattleState;
  readonly hole: Extract<BattleHole, { readonly kind: "targetChoice" }>;
  readonly includeHellishRebukeTriggerFact: boolean;
  readonly volunteeredHellishRebukeRangeFeet?:
    | ReturnType<typeof movementFeet>
    | undefined;
  readonly hellishRebukeReactorCanSeeSource?: boolean | undefined;
  readonly includeReciprocalHellishRebukeTriggerFact: boolean;
}): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  if (input.hole.attack === undefined) {
    throw new Error("Expected bound Hellish Rebuke trigger attack selection.");
  }
  return {
    kind: "targetChoice",
    holeId: input.hole.holeId,
    value: spellCasterId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: damagerId,
        targetId: spellCasterId,
        distanceFeet: movementFeet(5),
        ...input.hole.attack.selection,
      },
      ...(input.includeHellishRebukeTriggerFact
        ? damageSourceFactsAsAsked(input.hole, {
            nearSourceId: damagerId,
            reactorIds: [spellCasterId],
            reactorSeesSource: input.hellishRebukeReactorCanSeeSource ?? true,
          })
        : []),
      // A report of the damager's range that the question didn't ask for, for
      // the tests where the engine has to refuse it or has no question.
      ...(input.volunteeredHellishRebukeRangeFeet !== undefined
        ? [
            {
              kind: "damageSourceWithinReactionRange" as const,
              reactorId: spellCasterId,
              damageSourceId: damagerId,
              sourceProcedureRef: hellishRebukeProcedureRef(
                input.state,
                spellCasterId,
              ),
              rangeFeet: input.volunteeredHellishRebukeRangeFeet,
              reactorCanSeeSource:
                input.hellishRebukeReactorCanSeeSource ?? true,
            },
          ]
        : []),
      ...(input.includeReciprocalHellishRebukeTriggerFact
        ? [
            {
              kind: "damageSourceWithinReactionRange" as const,
              reactorId: damagerId,
              damageSourceId: spellCasterId,
              sourceProcedureRef: hellishRebukeProcedureRef(
                input.state,
                damagerId,
              ),
              rangeFeet: movementFeet(60),
              reactorCanSeeSource: true,
            },
          ]
        : []),
    ],
  };
}

function withCombatant(
  state: BattleState,
  combatantId: CombatantId,
  update: (combatant: BattleCreatureState) => BattleCreatureState,
): BattleState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, update(combatant)),
  };
}

function requireTopInterruptCheckpoint(
  state: BattleState,
): BattleInterruptCheckpoint {
  const frame = state.interruptStack[state.interruptStack.length - 1];
  if (frame?.kind !== "interruptCheckpoint") {
    throw new Error(
      "Expected top interrupt frame to be an interrupt checkpoint.",
    );
  }
  return frame.frame;
}

function expectHellishRebukeChoice(
  result: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
  reactorId: CombatantId,
  session: BattleRuntimeSession,
): void {
  const choice = battleFrontierInterruptDecisionForState(
    result.state,
  )?.choices.find(
    (candidate): candidate is TriggeredReactionSpellChoice =>
      isTriggeredReactionSpellChoice(candidate) &&
      candidate.subject.reactorId === reactorId,
  );
  if (choice === undefined) {
    throw new Error("Expected Hellish Rebuke Reaction spell choice.");
  }
  expect(() =>
    Schema.decodeUnknownSync(BattleInterruptProcedureChoiceSchema)(choice),
  ).not.toThrow();
  expect(() =>
    Schema.decodeUnknownSync(BattleSnapshotSchema)(
      Schema.encodeSync(BattleSnapshotSchema)(result.snapshot),
    ),
  ).not.toThrow();
  expect(
    characterSpellInvocationRefForProcedureRefForTest(
      battleRuntimeSessionForTest({ ...session, state: result.state }),
      choice.subject.reactorId,
      choice.subject.procedureRef,
    ),
  ).toMatchObject({
    spellId: hellishRebukeUnitId,
    procedure: "saveGatedDamage",
  });
}

function requireHellishRebukeChoice(
  result: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
  reactorId: CombatantId,
  session: BattleRuntimeSession,
): TriggeredReactionSpellChoice {
  const choice = battleFrontierInterruptDecisionForState(
    result.state,
  )?.choices.find((candidate): candidate is TriggeredReactionSpellChoice => {
    if (
      !isTriggeredReactionSpellChoice(candidate) ||
      candidate.subject.reactorId !== reactorId
    )
      return false;
    const invocation = characterSpellInvocationRefForProcedureRefForTest(
      battleRuntimeSessionForTest({ ...session, state: result.state }),
      candidate.subject.reactorId,
      candidate.subject.procedureRef,
    );
    return (
      invocation.tag === "spellSlot" &&
      invocation.spellId === hellishRebukeUnitId &&
      invocation.procedure === "saveGatedDamage" &&
      invocation.slotLevel === 2
    );
  });
  if (choice === undefined) {
    throw new Error("Expected Hellish Rebuke level 2 Reaction choice.");
  }
  return choice;
}

function magicMissileSubject(session: BattleRuntimeSession): BattleSubject {
  return {
    tag: "actionSpell",
    actorId: damagerId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      damagerId,
      spellSlotInvocationRef(magicMissileUnitId, 1, "repeatedDamageAllocation"),
    ),
    mode: { tag: "cast" },
  };
}

function magicMissileTargetAllocationFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetAllocation" }>,
): Extract<BattleFill, { readonly kind: "spellTargetAllocation" }> {
  return {
    kind: "spellTargetAllocation",
    holeId: hole.holeId,
    value: { allocations: [{ targetId: spellCasterId, count: 3 }] },
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: damagerId,
        targetId: spellCasterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(hole),
      },
      ...damageSourceFactsAsAsked(hole, {
        nearSourceId: damagerId,
        reactorIds: [spellCasterId],
        reactorSeesSource: true,
      }),
    ],
  };
}

function hellishRebukeProcedureRef(state: BattleState, reactorId: CombatantId) {
  const slotLevel = reactorId === spellCasterId ? 2 : 1;
  const reactor = state.combatants.get(reactorId);
  const slot =
    reactor?.origin.kind === "character"
      ? reactor.origin.spellcasting?.spellSlots.find(
          (candidate) => candidate.spellLevel === slotLevel,
        )
      : undefined;
  if (slot === undefined || slot.expended >= slot.count) {
    return battleProcedureExecutionRefForTest(
      "synthetic-unavailable-reaction-procedure",
    );
  }
  const binding =
    reactor?.origin.kind === "character"
      ? reactor.origin.execution.procedureBindings.find(
          (candidate) =>
            candidate.procedure.kind === "spellInvocation" &&
            candidate.procedure.execution.procedure === "saveGatedDamage" &&
            candidate.procedure.execution.resource.tag === "spellSlot" &&
            candidate.procedure.execution.resource.slotLevel === slotLevel,
        )
      : undefined;
  return (
    binding?.procedureRef ??
    battleProcedureExecutionRefForTest(
      "synthetic-unavailable-reaction-procedure",
    )
  );
}

function interruptDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
  value: Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"],
): Extract<BattleFill, { readonly kind: "interruptDecision" }> {
  return { kind: "interruptDecision", holeId: hole.holeId, value };
}

function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

function damageRollFillWithGroups(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  groups: readonly (readonly number[])[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [firstGroup, ...restGroups] = groups;
  if (firstGroup === undefined) {
    throw new Error("Expected at least one rolled dice group.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      rolledDiceGroup(firstGroup),
      ...restGroups.map((group) => rolledDiceGroup(group)),
    ],
  };
}

function rolledDiceGroup(
  group: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }>["value"][number] {
  const [firstResult, ...restResults] = group;
  if (firstResult === undefined) {
    throw new Error("Expected at least one die roll result.");
  }
  return {
    results: [DieRollResult(firstResult), ...restResults.map(DieRollResult)],
  };
}

function requireHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

/** The questions a result asks. */
function questionsOf(result: ReturnType<typeof resolveBattleInterrupt>) {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected questions: ${result.tag}`);
  }
  return battleResolutionHolesForTest(result);
}
