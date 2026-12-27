import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  castThroughReactions,
  castReactionSpell,
  hellishRebukeAt,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import { isSaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./battle-reducer/reaction-triggered-spells.ts";
import {
  attackRollFill as attackRollFillWithMode,
  battleResolutionHolesForTest,
} from "./battle-runtime.test-support.ts";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-chained-attack-damage spell.invocation-warding-bond-linked-effect
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE
import { Result } from "effect";
import { assert, describe, expect, test } from "vitest";
import {
  battleId,
  battleAmmunitionStock,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  initiativeScore,
  startBattle,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
  type AvailableBattleAct,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { spellId } from "./identity.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  elapsedTimeTicks,
  type ElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  DieRollResult,
  Hp,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
  Round,
} from "@dnd/shared/types";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import chromaticOrbInput from "../../surface/content/chromatic_orb.json";
import rayOfFrostInput from "../../surface/content/ray_of_frost.json";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord, UnitRecord } from "@dnd/surface/surface/types";
import {
  unitLibrary,
  targetFill,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterBattleFeatureInitForTest,
  characterSpellInvocationForProcedureRefForTest,
  cantripSpellInvocationRef,
  spellRecord,
  spellSlotInvocationRef,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  resolveReadySpellForTest,
  resolveBattleSubject,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
} from "./battle-runtime.test-support.ts";
import {
  type BattleHoleId,
  D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
} from "./battle-state-execution.ts";
import { battleD20TestNaturalOneRerollSupportForUnit } from "./unit-feature-support.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
} from "./battle-reducer/battle-runtime-protocol.ts";
import {
  chainedSpellFillSet,
  chainedSpellLaterStepsAreEmpty,
} from "./battle-reducer/spells-resolve-chained.ts";
import { chainedSpellAttackRollHoleId } from "./battle-reducer/spells-damage-fills.ts";
import { triggeredUseDecisionHoleId } from "./battle-reducer/triggered-use-stage.ts";
import { damageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";

const spellCasterId = combatantId("chromatic-orb-caster");
const linkedDefenseResistanceDamageShareCasterId = combatantId(
  "chromatic-orb-warding-bond-caster",
);
const firstTargetId = combatantId("chromatic-orb-first-target");
const secondTargetId = combatantId("chromatic-orb-second-target");
const thirdTargetId = combatantId("chromatic-orb-third-target");
const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});

if (statBlockCatalogResult.tag !== "ok") {
  throw new Error("Battle runtime chained spell test catalog must build.");
}

const statBlockCatalog = statBlockCatalogResult.catalog;
const chromaticOrb = decodeSpellRecord(chromaticOrbInput);
const syntheticD20TestNaturalOneReroll = decodeUnitRecordSync({
  id: "synthetic_d20_test_natural_one_reroll_fixture",
  kind: "species_trait",
  mechanics: {
    family: "d20_test_natural_one_reroll",
    optional: true,
    reroll: { kind: "reroll_triggering_d20", use: "new_roll" },
    trigger: { dieFace: 1, kind: "d20_test_roll_is" },
  },
  name: "Synthetic Natural-One Reroll Fixture",
  provenance: {
    kind: "synthetic-test",
    section: "battle-runtime synthetic chained spell reroll fixture",
  },
  species: "synthetic_fixture_species",
});
const syntheticZeroHitPointReplacement = decodeUnitRecordSync({
  id: "synthetic_zero_hit_point_replacement",
  kind: "species_trait",
  mechanics: {
    effect: { kind: "prevent_drop_to_0_hp", replacementHp: 1 },
    family: "triggered_replacement",
    optional: true,
    resetCadence: { kind: "long_rest" },
    trigger: { kind: "reduced_to_0_hp_not_killed_outright" },
  },
  name: "Synthetic Zero Hit Point Replacement",
  provenance: {
    kind: "synthetic-test",
    section: "battle-runtime synthetic zero-HP replacement fixture",
  },
  species: "synthetic_fixture_species",
});
const syntheticWardingBondPreparedFeature = {
  acquiredAtLevel: 1,
  className: "wizard",
  id: parseSharedUnitId("wizard_synthetic_warding_bond_access"),
  kind: "class_feature",
  name: "Synthetic Warding Bond Access",
  provenance: {
    kind: "synthetic-test",
    section: "chromatic orb shared-damage fixture",
  },
  mechanics: {
    family: "passive",
    grants: [
      {
        kind: "grant_spell_access",
        mode: "prepared",
        spellId: spellRecord("warding_bond").id,
      },
      {
        kind: "grant_spell_free_casts",
        spellId: spellRecord("warding_bond").id,
        count: 1,
        resetCadence: "long_rest",
      },
    ],
  },
} as const satisfies UnitRecord;

type ActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

describe("Chromatic Orb chained spell attack", () => {
  test("is offered for the chained spell attack shape without requiring SRD identity", () => {
    const canonicalSession = chromaticOrbSession({ spellLevel: 1 });
    const canonicalAct = discoverBattleActs(canonicalSession).find(
      (candidate) => candidate.subject.tag === "actionSpell",
    );
    if (canonicalAct === undefined) {
      throw new Error("Expected canonical Chromatic Orb presentation.");
    }
    expect(battleActSpellPresentation(canonicalAct)?.invocation.spellId).toBe(
      "chromatic_orb",
    );

    const noncanonicalLookalike = {
      ...chromaticOrb,
      id: parseSharedUnitId("chained_spell_attack_fixture"),
      name: "Chained Spell Attack Fixture",
      provenance: {
        kind: "xphb",
        section: "battle-runtime chained spell attack test fixture",
      },
    } satisfies SpellRecord;
    const lookalikeSession = chromaticOrbSession({
      spellLevel: 1,
      spell: noncanonicalLookalike,
    });
    expect(
      discoverBattleActs(lookalikeSession).some(
        (candidate) =>
          candidate.subject.tag === "actionSpell" &&
          battleActSpellPresentation(candidate)?.invocation.spellId ===
            spellId(noncanonicalLookalike.id) &&
          battleActSpellPresentation(candidate)?.invocation.procedure ===
            "chainedSpellAttackDamage",
      ),
    ).toBe(true);
  });

  test("opens damage-type then step-scoped target, attack, and damage holes", () => {
    const state = chromaticOrbBattle({ spellLevel: 1 });
    const act = chromaticOrbAct(state);
    const damageTypeHole = requireHole(act.initialHoles, "damageTypeChoice");

    expect(damageTypeHole.choices).toEqual([
      "acid",
      "cold",
      "fire",
      "lightning",
      "poison",
      "thunder",
    ]);

    const awaitingTarget = resolveNeedsHoles(state, act.subject, [
      damageTypeFill(damageTypeHole, "fire"),
    ]);
    const targetHole = requireHole(
      battleResolutionHolesForTest(awaitingTarget),
      "targetChoice",
    );
    const qualifiedTarget = spellTargetFill(targetHole, firstTargetId);
    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          damageTypeFill(damageTypeHole, "fire"),
          {
            ...qualifiedTarget,
            spatialFacts: (qualifiedTarget.spatialFacts ?? []).filter(
              (fact) => fact.kind !== "rangedAttackEnemyProximity",
            ),
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const awaitingAttack = resolveNeedsHoles(state, act.subject, [
      damageTypeFill(damageTypeHole, "fire"),
      spellTargetFill(targetHole, firstTargetId),
    ]);

    expect(
      requireHole(battleResolutionHolesForTest(awaitingAttack), "attackRoll")
        .holeId,
    ).not.toEqual(targetHole.holeId);
  });

  test("opens a spell-cast Reaction window before the first chained attack", () => {
    const session = chromaticOrbSessionWithReadiedResponse("spellCast");
    const act = chromaticOrbAct(session.state);
    const damageTypeHole = requireHole(act.initialHoles, "damageTypeChoice");
    const typeFill = damageTypeFill(damageTypeHole, "fire");
    const targetHole = requireHole(
      battleResolutionHolesForTest(
        resolveNeedsHoles(session.state, act.subject, [typeFill]),
      ),
      "targetChoice",
    );

    const reaction = resolveNeedsHoles(session.state, act.subject, [
      typeFill,
      spellTargetFill(targetHole, firstTargetId),
    ]);
    expect(reaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "spellCast" },
      },
    });
  });

  test("opens an attack-hit Reaction window after a chained attack hits", () => {
    const session = chromaticOrbSessionWithReadiedResponse("attackHit");
    const attack = chromaticOrbAttackFills(session.state, {
      damageType: "thunder",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
    });

    const reaction = resolveNeedsHoles(
      session.state,
      attack.subject,
      attack.fills,
    );
    expect(reaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "attackHit" },
      },
    });
  });

  test("offers the D20 Test natural-one reroll before advancing the chain", () => {
    const state = chromaticOrbBattle({
      spellLevel: 1,
      casterNaturalOneRerollUnit: syntheticD20TestNaturalOneReroll,
    });
    const attack = chromaticOrbAttackFills(state, {
      damageType: "fire",
      targetId: firstTargetId,
      attackTotal: 6,
      naturalD20: 1,
    });
    const awaitingDecision = resolveNeedsHoles(
      state,
      attack.subject,
      attack.fills,
    );
    const decisionHole = requireHole(
      battleResolutionHolesForTest(awaitingDecision),
      "attackRoll",
    );

    expect(decisionHole).toMatchObject({
      d20TestNaturalOneRerolls: [
        { effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND },
      ],
    });

    const rerolledAttack = {
      kind: "attackRoll" as const,
      holeId: decisionHole.holeId,
      value: {
        total: 6,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(1) },
        d20TestRerolls: [
          {
            kind: "reroll" as const,
            effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
            replacement: {
              total: 18,
              d20TestRoll: { tag: "single", naturalD20: DieRollResult(13) },
            },
          },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "attackRoll" }>;
    const awaitingDamage = resolveNeedsHoles(state, attack.subject, [
      ...attack.fills.slice(0, -1),
      rerolledAttack,
    ]);
    expect(
      requireHole(battleResolutionHolesForTest(awaitingDamage), "rolledDice")
        .label,
    ).toContain("3d8");

    const declinedAttack = {
      ...rerolledAttack,
      value: {
        ...rerolledAttack.value,
        d20TestRerolls: [
          {
            kind: "decline" as const,
            effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
          },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "attackRoll" }>;
    const declined = resolveResolved(state, attack.subject, [
      ...attack.fills.slice(0, -1),
      declinedAttack,
    ]);
    expect(declined.state.combatants.get(firstTargetId)?.hp).toBe(12);
  });

  test("parses chained reaction facts and rejects invalid relationship and sight facts", () => {
    const session = chromaticOrbSession({ spellLevel: 1 });
    const act = chromaticOrbAct(session.state);
    const invocation = characterSpellInvocationForProcedureRefForTest(
      session,
      spellCasterId,
      act.subject.procedureRef,
    );
    if (invocation.procedure !== "chainedSpellAttackDamage") {
      throw new Error("Expected the Chromatic Orb chained-spell invocation.");
    }

    const reactionFactsFill = {
      kind: "targetSpatialFacts" as const,
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [],
    } satisfies Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>;
    const sideChannelParse = chainedSpellFillSet(
      [reactionFactsFill],
      invocation,
      spellCasterId,
      session.state,
    );
    expect(sideChannelParse).toMatchObject({
      tag: "ok",
      reactionSpellTargetFacts: [],
    });

    const relationshipFill = {
      kind: "damageRelationshipDecisions" as const,
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      answers: [
        {
          questionId: damageRelationshipQuestionId(["synthetic-chained-spell"]),
          answer: false,
        },
      ],
    } satisfies Extract<
      BattleFill,
      { readonly kind: "damageRelationshipDecisions" }
    >;
    expect(
      chainedSpellFillSet(
        [relationshipFill],
        invocation,
        spellCasterId,
        session.state,
      ),
    ).toMatchObject({ tag: "invalid" });

    const typeFill = damageTypeFill(
      requireHole(act.initialHoles, "damageTypeChoice"),
      "fire",
    );
    const targetHole = requireHole(
      battleResolutionHolesForTest(
        resolveNeedsHoles(session.state, act.subject, [typeFill]),
      ),
      "targetChoice",
    );
    // Within both ranges the reports below name.
    const targetFill = spellTargetFill(
      targetHole,
      firstTargetId,
      movementFeet(5),
    );
    const damageContextFacts = [
      {
        kind: "damageSourceWithinReactionRange",
        reactorId: firstTargetId,
        damageSourceId: spellCasterId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        rangeFeet: movementFeet(60),
        reactorCanSeeSource: true,
      },
      {
        kind: "damageSourceWithinReactionRange",
        reactorId: firstTargetId,
        damageSourceId: spellCasterId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        rangeFeet: movementFeet(5),
        reactorCanSeeSource: false,
      },
    ] as const;
    const contextParse = chainedSpellFillSet(
      [
        {
          ...targetFill,
          spatialFacts: [
            ...(targetFill.spatialFacts ?? []),
            ...damageContextFacts,
          ],
        },
      ],
      invocation,
      spellCasterId,
      session.state,
    );
    if (contextParse.tag !== "ok")
      throw new Error("Expected qualified chained target context.");
    const retainedFacts = contextParse.steps[0]?.target?.spatialFacts;
    if (retainedFacts === undefined)
      throw new Error("Expected retained chained target facts.");
    expect(
      reactionSpellTargetFactsForAfterDamage({
        facts: retainedFacts,
        damagedId: firstTargetId,
        damageSourceId: spellCasterId,
      }),
    ).toEqual([
      // The spell's own distance settles the range of a Reaction to its damage.
      expect.objectContaining({ kind: "spellTarget", distanceFeet: 5 }),
      ...damageContextFacts,
    ]);

    const duplicateSightFact = {
      kind: "attackAttackerCannotSeeTarget" as const,
      attackerId: spellCasterId,
      targetId: firstTargetId,
    };
    const duplicateSightFill = {
      ...targetFill,
      spatialFacts: [
        ...(targetFill.spatialFacts ?? []),
        duplicateSightFact,
        duplicateSightFact,
      ],
    } satisfies Extract<BattleFill, { readonly kind: "targetChoice" }>;
    expect(
      chainedSpellFillSet(
        [duplicateSightFill],
        invocation,
        spellCasterId,
        session.state,
      ),
    ).toMatchObject({ tag: "invalid" });
  });

  test("admits triggered use fills only at a step's hit, once, and not past a missed step", () => {
    const session = chromaticOrbSession({ spellLevel: 1 });
    const act = chromaticOrbAct(session.state);
    const invocation = characterSpellInvocationForProcedureRefForTest(
      session,
      spellCasterId,
      act.subject.procedureRef,
    );
    if (invocation.procedure !== "chainedSpellAttackDamage") {
      throw new Error("Expected the Chromatic Orb chained-spell invocation.");
    }
    // A chain offers triggered uses at each step's hit, and at no other point.
    const triggeredUseAt = (attackRollHoleId: BattleHoleId) => ({
      kind: "triggeredUseDecision" as const,
      holeId: triggeredUseDecisionHoleId(
        { attackRollHoleId, outcome: "attackHit" },
        invocation.sourceProcedureRef,
      ),
      value: "use" as const,
    });
    expect(
      chainedSpellFillSet(
        [triggeredUseAt(ATTACK_ROLL_HOLE_ID)],
        invocation,
        spellCasterId,
        session.state,
      ),
    ).toEqual({
      tag: "invalid",
      message:
        "A triggered use fill names an Outcome Point this spell act does not have.",
    });
    const firstStepUse = triggeredUseAt(
      chainedSpellAttackRollHoleId(invocation, 0),
    );
    expect(
      chainedSpellFillSet(
        [firstStepUse, firstStepUse],
        invocation,
        spellCasterId,
        session.state,
      ),
    ).toEqual({
      tag: "invalid",
      message: "A triggered use fill was filled twice.",
    });
    const laterStepUse = chainedSpellFillSet(
      [triggeredUseAt(chainedSpellAttackRollHoleId(invocation, 1))],
      invocation,
      spellCasterId,
      session.state,
    );
    if (laterStepUse.tag !== "ok")
      throw new Error("Expected a use at the second step's hit to parse.");
    expect(chainedSpellLaterStepsAreEmpty(laterStepUse, invocation, 0)).toBe(
      false,
    );
    expect(chainedSpellLaterStepsAreEmpty(laterStepUse, invocation, 1)).toBe(
      true,
    );

    const miss = chromaticOrbAttackFills(session.state, {
      damageType: "poison",
      targetId: firstTargetId,
      attackTotal: 3,
      naturalD20: 2,
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: miss.subject,
        fills: [
          ...miss.fills,
          triggeredUseAt(chainedSpellAttackRollHoleId(invocation, 1)),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "chosen-damage bouncing attack chain cannot continue after an attack that doesn't hit its target.",
    });
  });

  test("resolves without a leap when the damage d8 faces are not duplicated", () => {
    const state = chromaticOrbBattle({ spellLevel: 1 });
    const { subject, fills } = chromaticOrbDamageFills(state, {
      damageType: "cold",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const result = resolveResolved(state, subject, fills);

    expect(result.state.combatants.get(firstTargetId)?.hp).toBe(6);
    expect(
      result.state.currentTurnResources.actionResources,
    ).not.toContainEqual(
      expect.objectContaining({ kind: "action", source: "turn" }),
    );
    expect(
      result.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
    const caster = result.state.combatants.get(spellCasterId);
    expect(
      caster?.origin.kind === "character"
        ? caster.origin.spellcasting?.spellSlots
        : [],
    ).toEqual([expect.objectContaining({ spellLevel: 1, expended: 1 })]);
  });

  test("duplicate d8 faces resolve after one level 1 leap exhausts the leap budget", () => {
    const state = chromaticOrbBattle({ spellLevel: 1 });
    const first = chromaticOrbDamageFills(state, {
      damageType: "fire",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [2, 2, 5],
    });
    const awaitingLeap = resolveNeedsHoles(state, first.subject, first.fills);
    const leapTargetHole = requireHole(
      battleResolutionHolesForTest(awaitingLeap),
      "targetChoice",
    );
    const leapTargetFill = spellLeapTargetFill(
      leapTargetHole,
      firstTargetId,
      secondTargetId,
      true,
    );
    expect(
      resolveBattleSubject({
        state,
        subject: first.subject,
        fills: [
          ...first.fills,
          {
            ...leapTargetFill,
            spatialFacts: (leapTargetFill.spatialFacts ?? []).filter(
              (fact) => fact.kind !== "rangedAttackEnemyProximity",
            ),
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const leapDamageFills = chainedStepAttackAndDamageFills(
      state,
      first.subject,
      [...first.fills, leapTargetFill],
      {
        attackTotal: 18,
        naturalD20: 12,
        damageFaces: [1, 1, 1],
      },
    );
    const resolved = resolveResolved(state, first.subject, [
      ...first.fills,
      leapTargetFill,
      ...leapDamageFills,
    ]);

    expect(resolved.state.combatants.get(firstTargetId)?.hp).toBe(3);
    expect(resolved.state.combatants.get(secondTargetId)?.hp).toBe(9);
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
  });

  test("measures a leap's cover from the creature it leaps from (A59)", () => {
    const state = chromaticOrbBattle({ spellLevel: 1 });
    const first = chromaticOrbDamageFills(state, {
      damageType: "fire",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [2, 2, 5],
    });
    const leapTargetHole = requireHole(
      battleResolutionHolesForTest(
        resolveNeedsHoles(state, first.subject, first.fills),
      ),
      "targetChoice",
    );
    const leapFill = (input: {
      readonly casterCover?: "total";
      readonly leapCover?: "half" | "total";
    }) => {
      const fill = spellLeapTargetFill(
        leapTargetHole,
        firstTargetId,
        secondTargetId,
        true,
      );
      return {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget" && input.casterCover !== undefined
            ? { ...fact, cover: input.casterCover }
            : fact.kind === "spellLeapTargetWithinRange" &&
                input.leapCover !== undefined
              ? { ...fact, cover: input.leapCover }
              : fact,
        ),
      };
    };
    const secondTargetHpAfterLeap = (
      fill: Extract<BattleFill, { readonly kind: "targetChoice" }>,
      attackTotal: number,
    ) => {
      const awaitingAttack = resolveNeedsHoles(state, first.subject, [
        ...first.fills,
        fill,
      ]);
      const attack = attackRollFill(
        requireHole(battleResolutionHolesForTest(awaitingAttack), "attackRoll"),
        attackTotal,
        2,
      );
      const result = resolveBattleSubject({
        state,
        subject: first.subject,
        fills: [...first.fills, fill, attack],
      });
      return result.tag === "resolved"
        ? result.state.combatants.get(secondTargetId)?.hp
        : "needsDamage";
    };
    const secondTargetHp = state.combatants.get(secondTargetId)?.hp;

    // Half Cover from the first target adds 2 to the second target's AC of 10.
    expect(secondTargetHpAfterLeap(leapFill({}), 10)).toBe("needsDamage");
    expect(secondTargetHpAfterLeap(leapFill({ leapCover: "half" }), 11)).toBe(
      secondTargetHp,
    );
    expect(secondTargetHpAfterLeap(leapFill({ leapCover: "half" }), 12)).toBe(
      "needsDamage",
    );
    // Total Cover from the first target refuses the leap.
    expect(
      resolveInvalid(state, first.subject, [
        ...first.fills,
        leapFill({ leapCover: "total" }),
      ]).reason,
    ).toBe("invalidFill");
    // Total Cover from the caster doesn't, since the leap starts elsewhere.
    expect(
      secondTargetHpAfterLeap(leapFill({ casterCover: "total" }), 10),
    ).toBe("needsDamage");
  });

  test.each([
    { condition: "paralyzed", distanceFeet: 5, critical: true },
    { condition: "unconscious", distanceFeet: 5, critical: true },
    { condition: "paralyzed", distanceFeet: 10, critical: false },
    { condition: "stunned", distanceFeet: 5, critical: false },
  ] as const)(
    "a leap that hits a target that is $condition with the caster $distanceFeet feet away: critical $critical",
    ({ condition, distanceFeet, critical }) => {
      const battle = chromaticOrbBattle({ spellLevel: 1 });
      const second = battle.combatants.get(secondTargetId);
      if (second === undefined) throw new Error("Expected the second target.");
      const state: BattleState = {
        ...battle,
        combatants: new Map(battle.combatants).set(
          secondTargetId,
          battleCreatureStateWithKnockOutPreservedConditions(
            second,
            applyCondition(second.standaloneConditions, condition),
          ),
        ),
      };
      const first = chromaticOrbDamageFills(state, {
        damageType: "fire",
        targetId: firstTargetId,
        attackTotal: 18,
        naturalD20: 12,
        damageFaces: [2, 2, 5],
      });
      const leapTargetHole = requireHole(
        battleResolutionHolesForTest(
          resolveNeedsHoles(state, first.subject, first.fills),
        ),
        "targetChoice",
      );
      const inRange = spellLeapTargetFill(
        leapTargetHole,
        firstTargetId,
        secondTargetId,
        true,
      );
      const leapFills: readonly BattleFill[] = [
        ...first.fills,
        {
          ...inRange,
          spatialFacts: (inRange.spatialFacts ?? []).map((fact) =>
            fact.kind === "spellTarget"
              ? { ...fact, distanceFeet: movementFeet(distanceFeet) }
              : fact,
          ),
        },
      ];
      const attackHole = requireHole(
        battleResolutionHolesForTest(
          resolveNeedsHoles(state, first.subject, leapFills),
        ),
        "attackRoll",
      );
      const awaitingDamage = resolveNeedsHoles(state, first.subject, [
        ...leapFills,
        attackRollFillWithMode(attackHole, {
          total: 25,
          naturalD20: 15,
          ...(attackHole.rollMode === undefined
            ? {}
            : { rollMode: attackHole.rollMode }),
        }),
      ]);
      expect(
        requireHole(battleResolutionHolesForTest(awaitingDamage), "rolledDice"),
      ).toMatchObject({ critical });
    },
  );

  test("duplicate d8 faces open a leap target hole until the slot leap budget is exhausted", () => {
    const state = chromaticOrbBattle({ spellLevel: 2 });
    const { subject, fills } = chromaticOrbDamageFills(state, {
      damageType: "thunder",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [4, 4, 1, 2],
    });
    const result = resolveNeedsHoles(state, subject, fills);
    const leapTargetHole = requireHole(
      battleResolutionHolesForTest(result),
      "targetChoice",
    );

    expect(leapTargetHole.choices).toContain(secondTargetId);
    expect(leapTargetHole.choices).not.toContain(firstTargetId);
  });

  test("rejects repeated or out-of-range leap targets", () => {
    const state = chromaticOrbBattle({ spellLevel: 2 });
    const first = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [4, 4, 1, 2],
    });
    const awaitingLeap = resolveNeedsHoles(state, first.subject, first.fills);
    const leapTargetHole = requireHole(
      battleResolutionHolesForTest(awaitingLeap),
      "targetChoice",
    );

    expect(
      resolveInvalid(state, first.subject, [
        ...first.fills,
        spellLeapTargetFill(leapTargetHole, firstTargetId, firstTargetId, true),
      ]).reason,
    ).toBe("invalidFill");
    expect(
      resolveInvalid(state, first.subject, [
        ...first.fills,
        spellLeapTargetFill(
          leapTargetHole,
          firstTargetId,
          secondTargetId,
          false,
        ),
      ]).reason,
    ).toBe("invalidFill");
  });

  test("miss stops the chain and critical hit doubles the step damage dice", () => {
    const missState = chromaticOrbBattle({ spellLevel: 2 });
    const miss = chromaticOrbAttackFills(missState, {
      damageType: "poison",
      targetId: firstTargetId,
      attackTotal: 3,
      naturalD20: 2,
    });

    expect(
      resolveResolved(missState, miss.subject, miss.fills).state.combatants.get(
        firstTargetId,
      )?.hp,
    ).toBe(12);

    const criticalState = chromaticOrbBattle({
      spellLevel: 1,
      firstTargetHp: 30,
    });
    const critical = chromaticOrbAttackFills(criticalState, {
      damageType: "lightning",
      targetId: firstTargetId,
      attackTotal: 25,
      naturalD20: 20,
    });
    const awaitingDamage = resolveNeedsHoles(
      criticalState,
      critical.subject,
      critical.fills,
    );
    const damageHole = requireHole(
      battleResolutionHolesForTest(awaitingDamage),
      "rolledDice",
    );

    expect(damageHole.label).toContain("6d8");
    const resolvedCritical = resolveResolved(criticalState, critical.subject, [
      ...critical.fills,
      damageRollFill(damageHole, [1, 2, 3, 4, 5, 6]),
    ]);
    expect(resolvedCritical.state.combatants.get(firstTargetId)?.hp).toBe(9);
  });

  test("reuses the chosen damage type across an actual leap", () => {
    const state = chromaticOrbBattle({
      spellLevel: 2,
      secondTargetKind: "poisonImmuneSkeleton",
    });
    const first = chromaticOrbDamageFills(state, {
      damageType: "poison",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [4, 4, 1, 2],
    });
    const awaitingLeap = resolveNeedsHoles(state, first.subject, first.fills);
    const leapTargetHole = requireHole(
      battleResolutionHolesForTest(awaitingLeap),
      "targetChoice",
    );
    const leapTargetFill = spellLeapTargetFill(
      leapTargetHole,
      firstTargetId,
      secondTargetId,
      true,
    );
    const leapFills = chainedStepAttackAndDamageFills(
      state,
      first.subject,
      [...first.fills, leapTargetFill],
      {
        attackTotal: 18,
        naturalD20: 12,
        damageFaces: [3, 4, 5, 6],
      },
    );
    const resolved = resolveResolved(state, first.subject, [
      ...first.fills,
      leapTargetFill,
      ...leapFills,
    ]);

    expect(resolved.state.combatants.get(firstTargetId)?.hp).toBe(1);
    expect(resolved.state.combatants.get(secondTargetId)?.hp).toBe(13);
  });

  test.each([true, false])(
    "Elementals type precedes Shield, damage follows only a surviving hit (cast Shield %s)",
    (shield) => {
      const session = elementalOrbBattle("shield");
      const { subject, fills } = chromaticOrbAttackFills(session.state, {
        damageType: "thunder",
        targetId: firstTargetId,
        distanceFeet: movementFeet(10),
        attackTotal: 14,
        naturalD20: 9,
      });
      const order: string[] = [];
      const result = castThroughReactions({
        session,
        subject,
        firstFills: fills,
        reopen: reopenedCast,
        answer(hole) {
          order.push(hole.kind);
          if (hole.kind === "damageTypeChoice")
            return damageTypeFill(hole, "acid");
          assert(hole.kind === "rolledDice");
          return damageRollFill(hole, [1, 2, 3, 4], [5, 5]);
        },
        decide(id, state) {
          order.push("Shield");
          return shield ? castReactionSpell(id, state) : nobodyReacts(id);
        },
      });
      expect(result.outcome).toBe("settled");
      expect(result.windows).toEqual([firstTargetId]);
      expect(order).toEqual([
        "damageTypeChoice",
        "Shield",
        ...(shield ? [] : ["rolledDice"]),
      ]);
      expect(result.state.combatants.get(firstTargetId)?.hp).toBe(
        shield ? 60 : 40,
      );
    },
  );

  test("a batch cannot choose another target's damage while Shield is pending", () => {
    const session = elementalOrbBattle("shield");
    function attack(targetId: CombatantId) {
      const { subject, fills } = chromaticOrbAttackFills(session.state, {
        damageType: "thunder",
        targetId,
        distanceFeet: movementFeet(10),
        attackTotal: 14,
        naturalD20: 9,
      });
      const pending = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills },
      });
      assert(pending.tag === "needsHoles");
      const frontier = pending.resolution.envelope.frontier;
      assert(frontier.kind === "holes");
      return {
        subject,
        pending,
        choice: requireHole(frontier.holes, "damageTypeChoice"),
      };
    }
    const { subject, pending, choice } = attack(firstTargetId);
    const acid = damageTypeFill(choice, "acid");
    const cold = damageTypeFill(attack(secondTargetId).choice, "cold");
    const refused = settleBattleRuntimeTransaction({
      session: pending.resolution.session,
      transaction: pending.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [acid, cold] },
    });
    assert(refused.tag === "invalid" && refused.transaction !== null);
    expect(refused.resolution.envelope).toEqual(pending.resolution.envelope);
    const corrected = settleBattleRuntimeTransaction({
      session: refused.resolution.session,
      transaction: refused.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [acid] },
    });
    assert(corrected.tag === "needsHoles");
    expect(corrected.resolution.envelope.frontier.kind).toBe(
      "interruptDecision",
    );
  });

  test("a miss or ended Concentration gives no Elementals choice or dice", () => {
    const { state } = elementalOrbBattle();
    const miss = chromaticOrbAttackFills(state, {
      damageType: "thunder",
      targetId: firstTargetId,
      distanceFeet: movementFeet(10),
      attackTotal: 6,
      naturalD20: 1,
    });
    expect(
      resolveResolved(state, miss.subject, miss.fills).state.combatants.get(
        firstTargetId,
      )?.hp,
    ).toBe(60);
    const ended = resolveResolved(
      state,
      {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endConcentration",
      },
      [],
    ).state;
    const hit = chromaticOrbDamageFills(ended, {
      damageType: "thunder",
      targetId: firstTargetId,
      distanceFeet: movementFeet(10),
      attackTotal: 18,
      naturalD20: 13,
      damageFaces: [1, 2, 3, 4],
    });
    expect(
      resolveResolved(ended, hit.subject, hit.fills).state.combatants.get(
        firstTargetId,
      )?.hp,
    ).toBe(50);
  });

  test.each([
    { saved: false, mode: "live" },
    { saved: true, mode: "live" },
    { saved: false, mode: "restored" },
    { saved: true, mode: "restored" },
  ])(
    "Hellish Rebuke resolves before the leap and Elementals follows Concentration ($mode, save $saved)",
    ({ saved, mode }) => {
      const session = elementalOrbBattle("hellish_rebuke");
      const { subject, fills } = chromaticOrbAttackFills(session.state, {
        damageType: "thunder",
        targetId: firstTargetId,
        distanceFeet: movementFeet(10),
        attackTotal: 18,
        naturalD20: 13,
      });
      const questions: string[] = [];
      let battle = session.state;
      const result = castThroughReactions({
        session,
        subject,
        firstFills: fills,
        reopen(pending) {
          const restored =
            mode === "restored" ? reopenedCast(pending) : pending;
          battle = restored.session.state;
          return restored;
        },
        answer(hole) {
          questions.push(hole.kind);
          if (hole.kind === "targetChoice") {
            expect(
              battle.combatants.get(spellCasterId)?.concentration !== null,
            ).toBe(saved);
            expect(battle.combatants.get(firstTargetId)?.hp).toBe(34);
            return spellLeapTargetFill(
              hole,
              firstTargetId,
              secondTargetId,
              true,
              movementFeet(10),
            );
          }
          if (hole.kind === "attackRoll") return attackRollFill(hole, 18, 13);
          if (hole.kind === "concentrationSavingThrow")
            return concentrationSavingThrowFill(hole, saved);
          const leap = questions.includes("targetChoice");
          if (hole.kind === "damageTypeChoice")
            return damageTypeFill(hole, leap ? "cold" : "acid");
          assert(hole.kind === "rolledDice");
          if (!leap) return damageRollFill(hole, [2, 2, 7, 8], [1, 6]);
          if (saved)
            expect(hole).toMatchObject({
              spellTargetDamageRiders: [{ damage: { damageType: "cold" } }],
            });
          else expect(hole).not.toHaveProperty("spellTargetDamageRiders");
          return damageRollFill(hole, [1, 2, 3, 4], saved ? [5, 6] : undefined);
        },
        decide(id, state) {
          questions.push("Rebuke");
          return hellishRebukeAt(spellCasterId)(id, state);
        },
      });
      expect(result.outcome).toBe("settled");
      expect(result.windows).toEqual([firstTargetId]);
      expect(questions).toEqual([
        "damageTypeChoice",
        "rolledDice",
        "Rebuke",
        "concentrationSavingThrow",
        "targetChoice",
        "attackRoll",
        ...(saved ? ["damageTypeChoice"] : []),
        "rolledDice",
      ]);
      expect(result.state.combatants.get(firstTargetId)).toMatchObject({
        hp: 34,
        reactionAvailable: false,
        origin: {
          spellcasting: { spellSlots: [{ spellLevel: 1, expended: 1 }] },
        },
      });
      expect(result.state.combatants.get(spellCasterId)).toMatchObject({
        hp: 7,
        origin: {
          spellcasting: {
            spellSlots: [
              { spellLevel: 2, expended: 1 },
              { spellLevel: 4, expended: 1 },
            ],
          },
        },
      });
      expect(result.state.combatants.get(secondTargetId)?.hp).toBe(
        saved ? 39 : 50,
      );
    },
  );

  test.each(["live", "restored"] as const)(
    "Thunder leaps with fresh Acid, Cold, then no Elementals choice (%s)",
    (mode) => {
      const session = elementalOrbBattle("hunters_mark");
      const { subject, fills } = chromaticOrbAttackFills(session.state, {
        damageType: "thunder",
        targetId: firstTargetId,
        distanceFeet: movementFeet(10),
        attackTotal: 18,
        naturalD20: 13,
      });
      type Pending = Extract<
        BattleRuntimeTransactionResult,
        { tag: "needsHoles" | "invalid" }
      >;
      function answer(at: Pending, ...fills: BattleFill[]) {
        assert(at.transaction !== null);
        const pending = {
          session: at.resolution.session,
          transaction: at.transaction,
        };
        const owner = mode === "restored" ? reopenedCast(pending) : pending;
        return settleBattleRuntimeTransaction({
          ...owner,
          operation: { kind: "ordinarySubject", subject, fills },
        });
      }
      function reject(at: Pending, ...fills: BattleFill[]) {
        const retry = answer(at, ...fills);
        assert(retry.tag === "invalid" && retry.transaction !== null);
        expect(retry.resolution.envelope).toEqual(at.resolution.envelope);
        return retry;
      }
      function ask<K extends BattleHole["kind"]>(
        at: BattleRuntimeTransactionResult,
        kind: K,
      ) {
        assert(at.tag === "needsHoles");
        const frontier = at.resolution.envelope.frontier;
        assert(frontier.kind === "holes");
        return { at, hole: requireHole(frontier.holes, kind) };
      }
      function leap(
        after: BattleRuntimeTransactionResult,
        from: CombatantId,
        to: CombatantId,
      ) {
        const next = ask(after, "targetChoice");
        const attack = ask(
          answer(
            next.at,
            spellLeapTargetFill(
              next.hole,
              from,
              to,
              true,
              movementFeet(to === secondTargetId ? 15 : 25),
            ),
          ),
          "attackRoll",
        );
        return answer(attack.at, attackRollFill(attack.hole, 18, 13));
      }
      const first = ask(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: { kind: "ordinarySubject", subject, fills },
        }),
        "damageTypeChoice",
      );
      expect(first.hole.choices).toEqual(["acid", "cold", "fire", "lightning"]);
      const acid = damageTypeFill(first.hole, "acid");
      const batch = ask(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject,
            fills: [...fills, acid],
          },
        }),
        "rolledDice",
      );
      expect(batch.hole).toMatchObject({
        spellTargetDamageRiders: [{ damage: { damageType: "acid" } }],
      });
      function firstHit(at: Pending) {
        const roll = ask(answer(at, acid), "rolledDice");
        expect(roll.hole).toMatchObject({
          spellTargetDamageRiders: [{ damage: { damageType: "acid" } }],
        });
        const wrong = reject(roll.at, damageRollFill(roll.hole, [2, 2, 7, 8]));
        const save = ask(
          answer(wrong, damageRollFill(roll.hole, [2, 2, 7, 8], [1, 6])),
          "concentrationSavingThrow",
        );
        expect(save.hole).toMatchObject({ damageAmount: 26, dc: 13 });
        return ask(
          leap(
            answer(save.at, concentrationSavingThrowFill(save.hole, true)),
            firstTargetId,
            secondTargetId,
          ),
          "damageTypeChoice",
        );
      }
      const second = firstHit(
        reject(first.at, damageTypeFill(first.hole, "thunder")),
      );
      expect(second.hole.holeId).not.toBe(first.hole.holeId);
      const cold = damageTypeFill(second.hole, "cold");
      const earlyBatch = reject(first.at, cold, acid);
      const retry = firstHit(reject(earlyBatch, cold));
      expect(retry.hole).toEqual(second.hole);
      const roll = ask(answer(reject(retry.at, acid), cold), "rolledDice");
      expect(roll.hole).toMatchObject({
        spellTargetDamageRiders: [{ damage: { damageType: "cold" } }],
      });
      const third = ask(
        leap(
          answer(roll.at, damageRollFill(roll.hole, [3, 3, 4, 6], [5, 8])),
          secondTargetId,
          thirdTargetId,
        ),
        "rolledDice",
      );
      expect(third.hole).not.toHaveProperty("spellTargetDamageRiders");
      const done = answer(third.at, damageRollFill(third.hole, [1, 2, 3, 4]));
      assert(done.tag === "settled");
      expect(
        [firstTargetId, secondTargetId, thirdTargetId].map(
          (id) => done.session.state.combatants.get(id)?.hp,
        ),
      ).toEqual([34, 31, 2]);
    },
  );

  test.each([
    [5, 5],
    [4, 5],
  ])("Elementals dice %i and %i cannot make the Orb leap", (a, b) => {
    const { state } = elementalOrbBattle();
    const { subject, fills } = chromaticOrbAttackFills(state, {
      damageType: "thunder",
      targetId: firstTargetId,
      distanceFeet: movementFeet(10),
      attackTotal: 18,
      naturalD20: 13,
    });
    const choice = requireHole(
      battleResolutionHolesForTest(resolveNeedsHoles(state, subject, fills)),
      "damageTypeChoice",
    );
    const chosen = [...fills, damageTypeFill(choice, "acid")];
    const roll = requireHole(
      battleResolutionHolesForTest(resolveNeedsHoles(state, subject, chosen)),
      "rolledDice",
    );
    const done = resolveResolved(state, subject, [
      ...chosen,
      damageRollFill(roll, [1, 2, 3, 4], [a, b]),
    ]);
    expect(done.state.combatants.get(firstTargetId)?.hp).toBe(60 - 10 - a - b);
  });

  test.each([true, false])(
    "Hunter's Mark joins one hit without supplying a leap (save %s)",
    (success) => {
      const session = markedOrbBattle(firstTargetId, true);
      const { subject, fills } = chromaticOrbAttackFills(session.state, {
        damageType: "acid",
        targetId: firstTargetId,
        attackTotal: 18,
        naturalD20: 13,
      });
      function answer(
        pending: Extract<
          BattleRuntimeTransactionResult,
          { tag: "needsHoles" | "invalid" }
        >,
        fill: BattleFill,
      ) {
        return settleBattleRuntimeTransaction({
          session: pending.resolution.session,
          transaction: pending.transaction,
          operation: { kind: "ordinarySubject", subject, fills: [fill] },
        });
      }
      const damage = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills },
      });
      assert(damage.tag === "needsHoles");
      const request = damage.resolution.envelope.frontier;
      assert(request.kind === "holes");
      const hole = requireHole(request.holes, "rolledDice");
      expect(hole).toMatchObject({
        spellTargetDamageRiders: [
          { kind: "spellMarkedDamageRider", damage: { damageType: "force" } },
        ],
      });
      const missing = answer(damage, damageRollFill(hole, [1, 2, 3]));
      assert(missing.tag === "invalid" && missing.transaction !== null);
      const wrong = answer(missing, damageRollFill(hole, [1, 2, 3], [7]));
      assert(wrong.tag === "invalid" && wrong.transaction !== null);
      expect(wrong.resolution.envelope).toEqual(damage.resolution.envelope);
      expect(
        wrong.resolution.session.state.combatants.get(firstTargetId)?.hp,
      ).toBe(24);
      const save = answer(wrong, damageRollFill(hole, [1, 2, 3], [3]));
      assert(save.tag === "needsHoles");
      const saves = save.resolution.envelope.frontier;
      assert(saves.kind === "holes");
      expect(saves.holes).toMatchObject([
        { kind: "concentrationSavingThrow", damageAmount: 9, dc: 10 },
      ]);
      const done = answer(
        save,
        concentrationSavingThrowFill(
          requireHole(saves.holes, "concentrationSavingThrow"),
          success,
        ),
      );
      assert(done.tag === "settled");
      const target = done.session.state.combatants.get(firstTargetId);
      expect(target?.hp).toBe(15);
      expect(target?.concentration !== null).toBe(success);
    },
  );

  test("Hunter's Mark doubles on a critical hit and does not follow the leap", () => {
    const state = markedOrbBattle(firstTargetId).state;
    const { subject, fills } = chromaticOrbAttackFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 25,
      naturalD20: 20,
    });
    const hole = requireHole(
      battleResolutionHolesForTest(resolveNeedsHoles(state, subject, fills)),
      "rolledDice",
    );
    expect(hole.label).toContain("2d6-force");
    const hit = [...fills, damageRollFill(hole, [2, 2, 2, 1, 1, 1], [3, 4])];
    const leap = requireHole(
      battleResolutionHolesForTest(resolveNeedsHoles(state, subject, hit)),
      "targetChoice",
    );
    const next = [
      ...hit,
      spellLeapTargetFill(leap, firstTargetId, secondTargetId, true),
    ];
    const done = resolveResolved(state, subject, [
      ...next,
      ...chainedStepAttackAndDamageFills(state, subject, next, {
        attackTotal: 18,
        naturalD20: 13,
        damageFaces: [1, 2, 3],
      }),
    ]);
    expect(done.state.combatants.get(firstTargetId)?.hp).toBe(8);
    expect(done.state.combatants.get(secondTargetId)?.hp).toBe(6);
  });

  test("Hunter's Mark deals Force even when the target is immune to the Orb", () => {
    const state = markedOrbBattle(secondTargetId).state;
    const { subject, fills } = chromaticOrbAttackFills(state, {
      damageType: "poison",
      targetId: secondTargetId,
      attackTotal: 18,
      naturalD20: 13,
    });
    const hole = requireHole(
      battleResolutionHolesForTest(resolveNeedsHoles(state, subject, fills)),
      "rolledDice",
    );
    const done = resolveResolved(state, subject, [
      ...fills,
      damageRollFill(hole, [1, 2, 3], [3]),
    ]);
    expect(done.state.combatants.get(secondTargetId)?.hp).toBe(
      Number(state.combatants.get(secondTargetId)?.hp) - 3,
    );
  });

  test("ending Concentration leaves only another caster's mark on the target", () => {
    const marked = markedOrbBattle(thirdTargetId, true).state;
    const state = resolveResolved(
      marked,
      {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endConcentration",
      },
      [],
    ).state;
    const { subject, fills } = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: thirdTargetId,
      attackTotal: 18,
      naturalD20: 13,
      damageFaces: [1, 2, 3],
    });
    expect(
      resolveResolved(state, subject, fills).state.combatants.get(thirdTargetId)
        ?.hp,
    ).toBe(6);
  });

  test("damaged concentrating targets must fill the Concentration Saving Throw", () => {
    const state = withTargetConcentration();
    const damage = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const awaitingConcentration = resolveNeedsHoles(
      state,
      damage.subject,
      damage.fills,
    );
    const concentrationHole = requireHole(
      battleResolutionHolesForTest(awaitingConcentration),
      "concentrationSavingThrow",
    );
    const resolved = resolveResolved(state, damage.subject, [
      ...damage.fills,
      concentrationSavingThrowFill(concentrationHole, false),
    ]);

    expect(
      resolved.state.combatants.get(firstTargetId)?.concentration,
    ).toBeNull();
    expect(
      resolved.state.combatants
        .get(secondTargetId)
        ?.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);
    expect(
      optionalCombatantConditions(resolved.state.combatants.get(secondTargetId))
        ?.prone,
    ).toBe(false);
    expect(
      optionalCombatantConditions(resolved.state.combatants.get(secondTargetId))
        ?.directIncapacitated,
    ).toBe(false);
  });

  test("requests an active source damage penalty roll before applying chained damage", () => {
    const state = withSourceDamageRollPenalty();
    const damage = chromaticOrbDamageFills(state, {
      damageType: "fire",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const awaitingPenalty = resolveNeedsHoles(
      state,
      damage.subject,
      damage.fills,
    );
    const penaltyHole = requireHole(
      battleResolutionHolesForTest(awaitingPenalty),
      "rolledDice",
    );
    expect(penaltyHole).toMatchObject({
      label: "Source damage roll penalty (1d8)",
      sourceDamageRollPenalty: {
        damageRollHoleId: damage.fills.at(-1)?.holeId,
      },
    });
    const penaltyFill = {
      kind: "rolledDice" as const,
      holeId: penaltyHole.holeId,
      value: [{ results: [DieRollResult(1)] }],
    } satisfies Extract<BattleFill, { readonly kind: "rolledDice" }>;
    const awaitingConcentration = resolveNeedsHoles(state, damage.subject, [
      ...damage.fills,
      penaltyFill,
    ]);
    const concentrationHole = requireHole(
      battleResolutionHolesForTest(awaitingConcentration),
      "concentrationSavingThrow",
    );
    const resolved = resolveResolved(state, damage.subject, [
      ...damage.fills,
      penaltyFill,
      concentrationSavingThrowFill(concentrationHole, true),
    ]);
    expect(resolved.state.combatants.get(firstTargetId)?.hp).toBe(7);
  });

  test("Warding Bond shared damage from chained spells uses the caster damage lifecycle", () => {
    const fixture = withWardingBondSharedCasterLifecycle();
    const state = fixture.state;
    const damage = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const awaitingConcentration = resolveNeedsHoles(
      state,
      damage.subject,
      damage.fills,
    );
    const concentrationHole = requireHole(
      battleResolutionHolesForTest(awaitingConcentration),
      "concentrationSavingThrow",
    );

    expect(concentrationHole).toMatchObject({
      combatantId: linkedDefenseResistanceDamageShareCasterId,
      damageAmount: 3,
    });

    const concentrationFill = concentrationSavingThrowFill(
      concentrationHole,
      true,
    );
    const awaitingStagedCondition = resolveNeedsHoles(state, damage.subject, [
      ...damage.fills,
      concentrationFill,
    ]);
    const saveGatedConditionWithRepeatHole =
      requireStagedConditionRepeatSaveHole(
        requireHole(
          battleResolutionHolesForTest(awaitingStagedCondition),
          "savingThrowOutcome",
        ),
      );
    expect(
      saveGatedConditionWithRepeatHole.saveGatedConditionRepeatSave,
    ).toMatchObject({
      targetId: linkedDefenseResistanceDamageShareCasterId,
    });
    const resolved = resolveResolved(state, damage.subject, [
      ...damage.fills,
      concentrationFill,
      savingThrowOutcomeFill(saveGatedConditionWithRepeatHole, [
        {
          targetId: linkedDefenseResistanceDamageShareCasterId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ]),
    ]);
    const caster = resolved.state.combatants.get(
      linkedDefenseResistanceDamageShareCasterId,
    );

    expect(resolved.state.combatants.get(firstTargetId)?.hp).toBe(9);
    expect(caster?.hp).toBe(9);
    expect(caster?.concentration).toEqual({
      sourceProcedureRef: fixture.rayProcedureRef,
      effectKind: "spellEffect",
    });
    expect(
      caster?.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);
    expect(optionalCombatantConditions(caster)?.prone).toBe(false);
    expect(optionalCombatantConditions(caster)?.directIncapacitated).toBe(
      false,
    );
    expect(
      resolved.state.combatants.get(secondTargetId)?.concentration,
    ).toBeNull();
    const rayTarget = resolved.state.combatants.get(thirdTargetId);
    expect(rayTarget?.nextEffectOrdinal).toBe(
      fixture.rayTargetNextEffectOrdinal,
    );
    expect(
      rayTarget?.activeEffects.filter(
        (effect) =>
          effect.effectRef === fixture.rayEffectRefs[0] ||
          effect.effectRef === fixture.rayEffectRefs[1],
      ),
    ).toEqual([
      expect.objectContaining({
        kind: "abilityD20TestRollModeEndTurnSave",
        effectRef: fixture.rayEffectRefs[0],
        sourceProcedureRef: fixture.rayProcedureRef,
      }),
      expect.objectContaining({
        kind: "sourceDamageRollPenalty",
        effectRef: fixture.rayEffectRefs[1],
        sourceProcedureRef: fixture.rayProcedureRef,
      }),
    ]);
  });

  test("damage that drops a character to 0 HP uses the zero-HP disposition", () => {
    const state = chromaticOrbBattle({ spellLevel: 1, firstTargetHp: 4 });
    const damage = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const resolved = resolveResolved(state, damage.subject, damage.fills);

    expect(resolved.state.combatants.get(firstTargetId)?.hp).toBe(0);
    const targetSnapshot = resolved.snapshot.combatants.find(
      (combatant) => combatant.combatantId === firstTargetId,
    );
    expect(targetSnapshot).toMatchObject({
      combatantId: firstTargetId,
      hp: 0,
      conditions: expect.arrayContaining(["unconscious"]),
    });
  });

  test("a zero-HP replacement disposition resumes and completes the chained spell", () => {
    const session = chromaticOrbSession({
      spellLevel: 1,
      firstTargetHp: 4,
      firstTargetZeroHitPointReplacementUnit: syntheticZeroHitPointReplacement,
    });
    const state = session.state;
    const damage = chromaticOrbDamageFills(state, {
      damageType: "acid",
      targetId: firstTargetId,
      attackTotal: 18,
      naturalD20: 12,
      damageFaces: [1, 2, 3],
    });
    const awaitingDisposition = resolveNeedsHoles(
      state,
      damage.subject,
      damage.fills,
    );
    const disposition = requireHole(
      battleResolutionHolesForTest(awaitingDisposition),
      "attackDamageDisposition",
    );
    const replacementProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      firstTargetId,
      syntheticZeroHitPointReplacement.id,
    );

    expect(disposition.choices).toEqual(
      expect.arrayContaining([
        { kind: "ordinaryDamage" },
        {
          kind: "zeroHitPointReplacement",
          procedureRef: replacementProcedureRef,
        },
      ]),
    );

    const resolved = resolveResolved(state, damage.subject, [
      ...damage.fills,
      {
        kind: "attackDamageDisposition",
        holeId: disposition.holeId,
        value: {
          kind: "zeroHitPointReplacement",
          procedureRef: replacementProcedureRef,
        },
      },
    ]);
    const target = resolved.state.combatants.get(firstTargetId);

    expect(target?.hp).toBe(1);
    expect(optionalCombatantConditions(target)).not.toContain("unconscious");
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
  });

  test("can be readied and released without spending the spell resources twice", () => {
    const state = chromaticOrbBattle({ spellLevel: 1 });
    const readyAct = chromaticOrbReadyAct(state);
    const readied = resolveResolved(state, readyAct.subject, []);
    const releaseAct = discoverBattleActCandidates(readied.state).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "releaseReadiedSpell" &&
        candidate.subject.readiedSpellCasterId === spellCasterId,
    );
    if (releaseAct?.subject.tag !== "runtimeCommand") {
      throw new Error("Expected release readied spell act.");
    }
    expect(
      requireHole(
        battleResolutionHolesForTest(
          resolveNeedsHoles(readied.state, releaseAct.subject, []),
        ),
        "damageTypeChoice",
      ),
    ).toEqual(requireHole(releaseAct.initialHoles, "damageTypeChoice"));
    const damageTypeHole = requireHole(
      releaseAct.initialHoles,
      "damageTypeChoice",
    );
    const typeFill = damageTypeFill(damageTypeHole, "fire");
    const awaitingTarget = resolveNeedsHoles(
      readied.state,
      releaseAct.subject,
      [typeFill],
    );
    const targetHole = requireHole(
      battleResolutionHolesForTest(awaitingTarget),
      "targetChoice",
    );
    const targetFill = spellTargetFill(targetHole, firstTargetId);
    const awaitingAttack = resolveNeedsHoles(
      readied.state,
      releaseAct.subject,
      [typeFill, targetFill],
    );
    const attackHole = requireHole(
      battleResolutionHolesForTest(awaitingAttack),
      "attackRoll",
    );
    const attackFill = attackRollFill(attackHole, 18, 12);
    const awaitingDamage = resolveNeedsHoles(
      readied.state,
      releaseAct.subject,
      [typeFill, targetFill, attackFill],
    );
    const damageHole = requireHole(
      battleResolutionHolesForTest(awaitingDamage),
      "rolledDice",
    );
    const released = resolveResolved(readied.state, releaseAct.subject, [
      typeFill,
      targetFill,
      attackFill,
      damageRollFill(damageHole, [1, 2, 3]),
    ]);

    expect(released.state.readiedSpells.has(spellCasterId)).toBe(false);
    expect(
      released.state.combatants.get(spellCasterId)?.concentration,
    ).toBeNull();
    expect(released.state.combatants.get(firstTargetId)?.hp).toBe(6);
    const caster = released.state.combatants.get(spellCasterId);
    expect(
      caster?.origin.kind === "character"
        ? caster.origin.spellcasting?.spellSlots
        : [],
    ).toEqual([expect.objectContaining({ spellLevel: 1, expended: 1 })]);
  });
});

function chromaticOrbBattle(input: {
  readonly spellLevel: 1 | 2;
  readonly firstTargetHp?: number;
  readonly firstTargetZeroHitPointReplacementUnit?: UnitRecord;
  readonly casterNaturalOneRerollUnit?: UnitRecord;
  readonly secondTargetKind?: "character" | "poisonImmuneSkeleton";
  readonly spell?: SpellRecord;
  readonly readiedResponseCantrip?: boolean;
}): BattleState {
  return chromaticOrbSession(input).state;
}

function chromaticOrbSessionWithReadiedResponse(
  trigger: "spellCast" | "attackHit",
): BattleRuntimeSession {
  const session = chromaticOrbSession({
    spellLevel: 1,
    readiedResponseCantrip: true,
  });
  const firstTargetTurn = resolveEndTurn(session.state, spellCasterId);
  const secondTargetTurn = resolveEndTurn(firstTargetTurn, firstTargetId);
  const responderTurn = resolveEndTurn(secondTargetTurn, secondTargetId);
  const readied = resolveReadySpellForTest({
    state: responderTurn,
    actorId: thirdTargetId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      thirdTargetId,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    ),
    trigger,
  });
  if (readied.tag !== "resolved") {
    throw new Error(`Expected readied response, got ${readied.tag}.`);
  }
  return battleRuntimeSessionForTest({
    context: session.context,
    state: resolveEndTurn(readied.state, thirdTargetId),
  });
}

function priorCastSpellcasting(spell: SpellRecord, spellLevel: 1 | 2) {
  return {
    spellcastingSource: {
      tag: "classSpellcasting" as const,
      className: "wizard" as const,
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
    spellSlots: [{ spellLevel, count: 1 }],
  };
}

function stateAfterPriorSpellCasts(input: {
  readonly state: BattleState;
  readonly round: Round;
  readonly expendedSpellLevels: readonly {
    readonly combatantId: CombatantId;
    readonly spellLevel: 1 | 2;
  }[];
}): BattleState {
  const combatants = input.expendedSpellLevels.reduce((current, expended) => {
    const combatant = current.get(expended.combatantId);
    if (
      combatant?.origin.kind !== "character" ||
      combatant.origin.spellcasting === undefined
    ) {
      throw new Error("Expected admitted prior-cast spellcaster.");
    }
    if (
      !combatant.origin.spellcasting.spellSlots.some(
        (slot) => slot.spellLevel === expended.spellLevel,
      )
    ) {
      throw new Error(
        `Expected ${expended.combatantId} to own a level-${expended.spellLevel} Spell Slot.`,
      );
    }
    return new Map(current).set(expended.combatantId, {
      ...combatant,
      origin: {
        ...combatant.origin,
        spellcasting: {
          ...combatant.origin.spellcasting,
          spellSlots: combatant.origin.spellcasting.spellSlots.map((slot) =>
            slot.spellLevel === expended.spellLevel
              ? { ...slot, expended: slot.count }
              : slot,
          ),
        },
      },
    });
  }, input.state.combatants);
  return {
    ...input.state,
    initiative: { ...input.state.initiative, round: input.round },
    combatants,
  };
}

function chromaticOrbSession(input: {
  readonly spellLevel: 1 | 2;
  readonly firstTargetHp?: number;
  readonly firstTargetZeroHitPointReplacementUnit?: UnitRecord;
  readonly casterNaturalOneRerollUnit?: UnitRecord;
  readonly secondTargetKind?: "character" | "poisonImmuneSkeleton";
  readonly spell?: SpellRecord;
  readonly readiedResponseCantrip?: boolean;
  readonly prepareMark?: boolean;
  readonly elementals?: boolean;
  readonly firstTargetSpell?: "shield" | "hunters_mark" | "hellish_rebuke";
  readonly priorCastHistory?:
    | "sourceDamagePenalty"
    | "targetConcentration"
    | "linkedDefenseResistanceDamageShareLifecycle";
}): BattleRuntimeSession {
  const casterNaturalOneRerollSupport =
    input.casterNaturalOneRerollUnit === undefined
      ? undefined
      : battleD20TestNaturalOneRerollSupportForUnit(
          input.casterNaturalOneRerollUnit,
        );
  if (
    casterNaturalOneRerollSupport === "unsupported" ||
    casterNaturalOneRerollSupport === null
  ) {
    throw new Error("Expected a supported natural-one reroll fixture.");
  }
  const result = startBattle({
    battleId: battleId(`chromatic-orb-${input.spellLevel}`),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Spellcaster",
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
          preparedSpells: [
            input.spell ?? chromaticOrb,
            ...(input.elementals
              ? [spellRecord("conjure_minor_elementals")]
              : []),
            ...(input.prepareMark ? [spellRecord("hunters_mark")] : []),
          ],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [
            { spellLevel: input.spellLevel, count: input.prepareMark ? 2 : 1 },
            ...(input.elementals ? [{ spellLevel: 4 as const, count: 1 }] : []),
          ],
        },
        ...(input.casterNaturalOneRerollUnit === undefined ||
        casterNaturalOneRerollSupport === undefined
          ? {}
          : {
              characterUnitRefs: [
                {
                  unit: input.casterNaturalOneRerollUnit,
                  supportProfiles: [casterNaturalOneRerollSupport],
                },
              ],
              unitFeatures: [
                characterBattleFeatureInitForTest(
                  input.casterNaturalOneRerollUnit,
                ),
              ],
            }),
      }),
      ...(input.priorCastHistory ===
      "linkedDefenseResistanceDamageShareLifecycle"
        ? [
            characterCreature({
              combatantId: linkedDefenseResistanceDamageShareCasterId,
              displayName: "Warding Bond caster",
              initiative: 15,
              classLevels: [{ className: "wizard", level: 3 }],
              resources: [
                {
                  unit: syntheticWardingBondPreparedFeature,
                  spellAccessFreeCast: {
                    spellId: spellRecord("warding_bond").id,
                    count: 1,
                  },
                  usesRemaining: 1,
                },
              ],
              characterUnitRefs: [
                {
                  unit: syntheticWardingBondPreparedFeature,
                  supportProfiles: [],
                },
              ],
              spellcasting: {
                ...priorCastSpellcasting(spellRecord("ray_of_enfeeblement"), 2),
                featurePreparedSpells: [
                  {
                    sourceUnitId: syntheticWardingBondPreparedFeature.id,
                    spell: spellRecord("warding_bond"),
                  },
                ],
                spellSlots: [{ spellLevel: 2, count: 2 }],
              },
            }),
          ]
        : []),
      characterCreature({
        combatantId: firstTargetId,
        displayName: "First target",
        ...(input.firstTargetSpell
          ? {
              spellcasting: priorCastSpellcasting(
                spellRecord(input.firstTargetSpell),
                1,
              ),
            }
          : {}),
        initiative: 10,
        ...(input.prepareMark
          ? {
              spellcasting: priorCastSpellcasting(
                spellRecord("hunters_mark"),
                1,
              ),
            }
          : {}),
        ...(input.firstTargetHp === undefined
          ? {}
          : { hp: input.firstTargetHp }),
        ...(input.firstTargetZeroHitPointReplacementUnit === undefined
          ? {}
          : {
              zeroHitPointReplacementUnit:
                input.firstTargetZeroHitPointReplacementUnit,
            }),
        ...(input.priorCastHistory === "sourceDamagePenalty" ||
        input.priorCastHistory === "targetConcentration"
          ? {
              spellcasting: priorCastSpellcasting(
                spellRecord(
                  input.priorCastHistory === "sourceDamagePenalty"
                    ? "ray_of_enfeeblement"
                    : "hideous_laughter",
                ),
                input.priorCastHistory === "sourceDamagePenalty" ? 2 : 1,
              ),
            }
          : {}),
      }),
      input.secondTargetKind === "poisonImmuneSkeleton"
        ? poisonImmuneSkeletonCreature({
            combatantId: secondTargetId,
            initiative: 9,
          })
        : characterCreature({
            combatantId: secondTargetId,
            displayName: "Second target",
            ...(input.elementals ? { hp: 60 } : {}),
            initiative: 9,
            ...(input.priorCastHistory ===
            "linkedDefenseResistanceDamageShareLifecycle"
              ? {
                  spellcasting: priorCastSpellcasting(
                    spellRecord("hideous_laughter"),
                    1,
                  ),
                }
              : {}),
          }),
      characterCreature({
        combatantId: thirdTargetId,
        displayName: "Third target",
        initiative: 8,
        ...(input.readiedResponseCantrip === true
          ? {
              spellcasting: {
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "wizard" as const,
                  abilityModifier: abilityModifier(3),
                },
                proficiencyBonus: proficiencyBonus(2),
                canCastSpells: true,
                cantrips: [decodeSpellRecord(rayOfFrostInput)],
                preparedSpells: [],
                featurePreparedSpells: [],
                spellAccesses: [],
                spellbookRitualSpellAccesses: [],
                invocationSpellAccesses: [],
                spellSlots: [],
              },
            }
          : {}),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function decodeSpellRecord(raw: unknown): SpellRecord {
  const unit = decodeUnitRecordSync(raw);
  if (unit.kind !== "spell") {
    throw new Error("Expected Chromatic Orb content to decode as a Spell.");
  }
  return unit;
}

function chromaticOrbAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast",
  );
  if (act?.subject.tag !== "actionSpell") {
    throw new Error("Expected Chromatic Orb action spell act.");
  }
  return act;
}

function chromaticOrbReadyAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "ready" &&
      candidate.subject.mode.trigger === "spellCast",
  );
  if (act?.subject.tag !== "actionSpell") {
    throw new Error("Expected Chromatic Orb ready spell act.");
  }
  return act;
}

function chromaticOrbAttackFills(
  state: BattleState,
  input: {
    readonly damageType: Extract<
      BattleFill,
      { readonly kind: "damageTypeChoice" }
    >["value"];
    readonly targetId: CombatantId;
    readonly distanceFeet?: ReturnType<typeof movementFeet>;
    readonly attackTotal: number;
    readonly naturalD20: number;
  },
): { readonly subject: BattleSubject; readonly fills: readonly BattleFill[] } {
  const act = chromaticOrbAct(state);
  const damageTypeHole = requireHole(act.initialHoles, "damageTypeChoice");
  const typeFill = damageTypeFill(damageTypeHole, input.damageType);
  const awaitingTarget = resolveNeedsHoles(state, act.subject, [typeFill]);
  const targetHole = requireHole(
    battleResolutionHolesForTest(awaitingTarget),
    "targetChoice",
  );
  const target = spellTargetFill(
    targetHole,
    input.targetId,
    input.distanceFeet,
  );
  const targetFill =
    targetHole.damageTakenReactionRequests === undefined
      ? target
      : {
          ...target,
          spatialFacts: [
            ...(target.spatialFacts ?? []),
            ...damageSourceFactsAsAsked(targetHole, {
              nearSourceId: spellCasterId,
              reactorIds: [input.targetId],
              reactorSeesSource: true,
            }),
          ],
        };
  const awaitingAttack = resolveNeedsHoles(state, act.subject, [
    typeFill,
    targetFill,
  ]);
  const attackHole = requireHole(
    battleResolutionHolesForTest(awaitingAttack),
    "attackRoll",
  );
  return {
    subject: act.subject,
    fills: [
      typeFill,
      targetFill,
      attackRollFill(attackHole, input.attackTotal, input.naturalD20),
    ],
  };
}

function chromaticOrbDamageFills(
  state: BattleState,
  input: Parameters<typeof chromaticOrbAttackFills>[1] & {
    readonly damageFaces: readonly number[];
  },
): { readonly subject: BattleSubject; readonly fills: readonly BattleFill[] } {
  const attack = chromaticOrbAttackFills(state, input);
  const awaitingDamage = resolveNeedsHoles(state, attack.subject, attack.fills);
  const damageHole = requireHole(
    battleResolutionHolesForTest(awaitingDamage),
    "rolledDice",
  );
  return {
    subject: attack.subject,
    fills: [...attack.fills, damageRollFill(damageHole, input.damageFaces)],
  };
}

function chainedStepAttackAndDamageFills(
  state: BattleState,
  subject: BattleSubject,
  priorFills: readonly BattleFill[],
  input: {
    readonly attackTotal: number;
    readonly naturalD20: number;
    readonly damageFaces: readonly number[];
  },
): readonly BattleFill[] {
  const awaitingAttack = resolveNeedsHoles(state, subject, priorFills);
  const attackHole = requireHole(
    battleResolutionHolesForTest(awaitingAttack),
    "attackRoll",
  );
  const attackFill = attackRollFill(
    attackHole,
    input.attackTotal,
    input.naturalD20,
  );
  const awaitingDamage = resolveNeedsHoles(state, subject, [
    ...priorFills,
    attackFill,
  ]);
  const damageHole = requireHole(
    battleResolutionHolesForTest(awaitingDamage),
    "rolledDice",
  );
  return [attackFill, damageRollFill(damageHole, input.damageFaces)];
}

function resolveNeedsHoles(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles, got ${result.tag}.`);
  }
  return result;
}

function resolveResolved(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved, got ${result.tag}.`);
  }
  return result;
}

function resolveInvalid(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "invalid") {
    throw new Error(`Expected invalid, got ${result.tag}.`);
  }
  return result;
}

function resolveEndTurn(state: BattleState, actorId: CombatantId): BattleState {
  const result = endTurn({ state, actorId });
  if (result.tag !== "resolved") {
    throw new Error(`Expected End Turn to resolve, got ${result.tag}.`);
  }
  return result.state;
}

function elementalOrbBattle(
  firstTargetSpell?: "shield" | "hunters_mark" | "hellish_rebuke",
) {
  const session = chromaticOrbSession({
    spellLevel: 2,
    elementals: true,
    ...(firstTargetSpell ? { firstTargetSpell } : {}),
    firstTargetHp: 60,
  });
  const cast = spellAct({
    session,
    spellId: "conjure_minor_elementals",
    slotLevel: 4,
  });
  const state = resolveResolved(session.state, cast.subject, []).state;
  const [aura] = snapshotBattle(state).emanationAuras;
  assert.isDefined(aura);
  const members = resolveResolved(
    state,
    {
      tag: "runtimeCommand",
      actorId: spellCasterId,
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds: [firstTargetId, secondTargetId],
    },
    [],
  ).state;
  const firstTurn = resolveEndTurn(members, spellCasterId);
  const beforeOrb =
    firstTargetSpell === "hunters_mark"
      ? mark(session, firstTurn, firstTargetId, thirdTargetId)
      : firstTurn;
  return battleRuntimeSessionForTest({
    context: session.context,
    state: [firstTargetId, secondTargetId, thirdTargetId].reduce(
      resolveEndTurn,
      beforeOrb,
    ),
  });
}

function mark(
  session: BattleRuntimeSession,
  state: BattleState,
  actor: CombatantId,
  quarry: CombatantId,
) {
  const ref = requireCharacterSpellProcedureRefForTest(
    session,
    actor,
    spellSlotInvocationRef("hunters_mark", 1, "markedDamageRider"),
  );
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) => "procedureRef" in subject && subject.procedureRef === ref,
  );
  assert.isDefined(act, "Expected Hunter's Mark");
  return resolveResolved(state, act.subject, [
    targetFill(requireHole(act.initialHoles, "targetChoice"), quarry),
  ]).state;
}

function markedOrbBattle(
  target: CombatantId,
  firstTargetMarksThird = false,
): BattleRuntimeSession {
  const session = chromaticOrbSession({
    spellLevel: 1,
    prepareMark: true,
    firstTargetHp: 24,
    ...(target === secondTargetId
      ? { secondTargetKind: "poisonImmuneSkeleton" as const }
      : {}),
  });
  const firstTurn = resolveEndTurn(
    mark(session, session.state, spellCasterId, target),
    spellCasterId,
  );
  const secondTurn = firstTargetMarksThird
    ? mark(session, firstTurn, firstTargetId, thirdTargetId)
    : firstTurn;
  return battleRuntimeSessionForTest({
    context: session.context,
    state: [firstTargetId, secondTargetId, thirdTargetId].reduce(
      resolveEndTurn,
      secondTurn,
    ),
  });
}

function withTargetConcentration(): BattleState {
  const session = chromaticOrbSession({
    spellLevel: 1,
    priorCastHistory: "targetConcentration",
  });
  const state = stateAfterPriorSpellCasts({
    state: session.state,
    round: Round(2),
    expendedSpellLevels: [{ combatantId: firstTargetId, spellLevel: 1 }],
  });
  const target = state.combatants.get(firstTargetId);
  const laughterTarget = state.combatants.get(secondTargetId);
  if (target === undefined || laughterTarget === undefined) {
    throw new Error("Expected prior Hideous Laughter combatants.");
  }
  const sourceProcedureRef = requireCharacterSpellProcedureRefForTest(
    session,
    firstTargetId,
    spellSlotInvocationRef(
      "hideous_laughter",
      1,
      "saveGatedConditionWithRepeat",
    ),
  );
  const laughter = allocateBattleEffectOccurrenceForCreature({
    owner: laughterTarget,
    effect: {
      kind: "condition",
      sourceProcedureRef,
      sourceCombatantId: firstTargetId,
      expiresAt: {
        kind: "concentration",
        combatantId: firstTargetId,
        durationTicks: elapsedTimeTicks(9),
      },
      conditions: ["prone", "incapacitated"],
      end: {
        kind: "endTurnSave",
        save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
        heightenedSpellTargetDisadvantage: null,
        damageSave: { rollMode: "advantage" },
      },
      turnStartDamage: null,
      turnRestriction: { kind: "cannotEndProneOnItself" },
      speed: null,
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants)
      .set(firstTargetId, {
        ...target,
        concentration: { sourceProcedureRef, effectKind: "spellEffect" },
      })
      .set(secondTargetId, {
        ...battleCreatureStateWithKnockOutPreservedConditions(
          laughter.owner,
          laughterTarget.standaloneConditions,
        ),
        activeEffects: [...laughterTarget.activeEffects, laughter.effect],
      }),
  };
}

function stateWithRayOfEnfeeblementEffects(input: {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly sourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly remainingDurationTicks: ElapsedTimeTicks;
}) {
  const sourceProcedureRef = requireCharacterSpellProcedureRefForTest(
    input.session,
    input.sourceId,
    spellSlotInvocationRef(
      "ray_of_enfeeblement",
      2,
      "abilityD20TestRollModeSaveGate",
    ),
  );
  const invocation = characterSpellInvocationForProcedureRefForTest(
    input.session,
    input.sourceId,
    sourceProcedureRef,
  );
  if (invocation.procedure !== "abilityD20TestRollModeSaveGate") {
    throw new Error("Expected the admitted Ray of Enfeeblement procedure.");
  }
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined) {
    throw new Error("Expected the Ray of Enfeeblement target.");
  }
  const rollMode = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      ...invocation.failedSaveEffect,
      sourceProcedureRef,
      expiresAt: {
        ...invocation.failedSaveEffect.expiresAt,
        durationTicks: input.remainingDurationTicks,
      },
    },
  });
  const damagePenalty = allocateBattleEffectOccurrenceForCreature({
    owner: rollMode.owner,
    effect: {
      ...invocation.failedSaveDamagePenaltyEffect,
      sourceProcedureRef,
      expiresAt: {
        ...invocation.failedSaveDamagePenaltyEffect.expiresAt,
        durationTicks: input.remainingDurationTicks,
      },
    },
  });
  return {
    effectRefs: [
      rollMode.effect.effectRef,
      damagePenalty.effect.effectRef,
    ] as const,
    sourceProcedureRef,
    targetNextEffectOrdinal: damagePenalty.owner.nextEffectOrdinal,
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(input.targetId, {
        ...damagePenalty.owner,
        activeEffects: [
          ...target.activeEffects,
          rollMode.effect,
          damagePenalty.effect,
        ],
      }),
    },
  };
}

function withSourceDamageRollPenalty(): BattleState {
  const session = chromaticOrbSession({
    spellLevel: 1,
    priorCastHistory: "sourceDamagePenalty",
  });
  const state = stateAfterPriorSpellCasts({
    state: session.state,
    round: Round(2),
    expendedSpellLevels: [{ combatantId: firstTargetId, spellLevel: 2 }],
  });
  const source = state.combatants.get(firstTargetId);
  if (source === undefined) {
    throw new Error("Expected spell caster and prior Ray source.");
  }
  const ray = stateWithRayOfEnfeeblementEffects({
    session,
    state,
    sourceId: firstTargetId,
    targetId: spellCasterId,
    remainingDurationTicks: elapsedTimeTicks(9),
  });
  return {
    ...ray.state,
    combatants: new Map(ray.state.combatants).set(firstTargetId, {
      ...source,
      concentration: {
        sourceProcedureRef: ray.sourceProcedureRef,
        effectKind: "spellEffect",
      },
    }),
  };
}

function withWardingBondSharedCasterLifecycle() {
  const session = chromaticOrbSession({
    spellLevel: 1,
    priorCastHistory: "linkedDefenseResistanceDamageShareLifecycle",
  });
  const state = stateAfterPriorSpellCasts({
    state: session.state,
    round: Round(3),
    expendedSpellLevels: [
      {
        combatantId: linkedDefenseResistanceDamageShareCasterId,
        spellLevel: 2,
      },
      { combatantId: secondTargetId, spellLevel: 1 },
    ],
  });
  const caster = state.combatants.get(
    linkedDefenseResistanceDamageShareCasterId,
  );
  const target = state.combatants.get(firstTargetId);
  const laughterCaster = state.combatants.get(secondTargetId);
  if (
    caster === undefined ||
    target === undefined ||
    laughterCaster === undefined
  ) {
    throw new Error("Expected prior-cast lifecycle combatants.");
  }
  const linkedDefenseResistanceDamageShareProcedureRef =
    requireCharacterSpellProcedureRefForTest(
      session,
      linkedDefenseResistanceDamageShareCasterId,
      spellSlotInvocationRef(
        "warding_bond",
        2,
        "linkedDefenseResistanceDamageShare",
      ),
    );
  const linkedDefenseResistanceDamageShareEffect =
    allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "linkedDefenseResistanceDamageShare",
        sourceProcedureRef: linkedDefenseResistanceDamageShareProcedureRef,
        sourceCombatantId: linkedDefenseResistanceDamageShareCasterId,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(598),
        },
      },
    });
  const ray = stateWithRayOfEnfeeblementEffects({
    session,
    state,
    sourceId: linkedDefenseResistanceDamageShareCasterId,
    targetId: thirdTargetId,
    remainingDurationTicks: elapsedTimeTicks(9),
  });
  const saveGatedConditionWithRepeatProcedureRef =
    requireCharacterSpellProcedureRefForTest(
      session,
      secondTargetId,
      spellSlotInvocationRef(
        "hideous_laughter",
        1,
        "saveGatedConditionWithRepeat",
      ),
    );
  const saveGatedConditionWithRepeat =
    allocateBattleEffectOccurrenceForCreature({
      owner: caster,
      effect: {
        kind: "condition",
        sourceProcedureRef: saveGatedConditionWithRepeatProcedureRef,
        sourceCombatantId: secondTargetId,
        expiresAt: {
          kind: "concentration",
          combatantId: secondTargetId,
          durationTicks: elapsedTimeTicks(9),
        },
        conditions: ["prone", "incapacitated"],
        end: {
          kind: "endTurnSave",
          save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
          heightenedSpellTargetDisadvantage: null,
          damageSave: { rollMode: "advantage" },
        },
        turnStartDamage: null,
        turnRestriction: { kind: "cannotEndProneOnItself" },
        speed: null,
      },
    });
  return {
    rayEffectRefs: ray.effectRefs,
    rayProcedureRef: ray.sourceProcedureRef,
    rayTargetNextEffectOrdinal: ray.targetNextEffectOrdinal,
    state: {
      ...ray.state,
      combatants: new Map(ray.state.combatants)
        .set(linkedDefenseResistanceDamageShareCasterId, {
          ...battleCreatureStateWithKnockOutPreservedConditions(
            saveGatedConditionWithRepeat.owner,
            caster.standaloneConditions,
          ),
          activeEffects: [
            ...caster.activeEffects,
            saveGatedConditionWithRepeat.effect,
          ],
          concentration: {
            sourceProcedureRef: ray.sourceProcedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(firstTargetId, {
          ...linkedDefenseResistanceDamageShareEffect.owner,
          activeEffects: [
            ...target.activeEffects,
            linkedDefenseResistanceDamageShareEffect.effect,
          ],
        })
        .set(secondTargetId, {
          ...laughterCaster,
          concentration: {
            sourceProcedureRef: saveGatedConditionWithRepeatProcedureRef,
            effectKind: "spellEffect",
          },
        }),
    },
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

function requireStagedConditionRepeatSaveHole(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): Extract<BattleHole, { readonly saveGatedConditionRepeatSave: unknown }> {
  if (!("saveGatedConditionRepeatSave" in hole)) {
    throw new Error("Expected Hideous Laughter repeat save hole.");
  }
  return hole;
}

function damageTypeFill(
  hole: Extract<BattleHole, { readonly kind: "damageTypeChoice" }>,
  value: Extract<BattleFill, { readonly kind: "damageTypeChoice" }>["value"],
): Extract<BattleFill, { readonly kind: "damageTypeChoice" }> {
  return { kind: "damageTypeChoice", holeId: hole.holeId, value };
}

function spellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  targetId: CombatantId,
  distanceFeet = movementFeet(30),
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: spellCasterId,
        targetId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(hole),
        distanceFeet,
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: spellCasterId,
        procedureRef: battleProcedureExecutionRefForSpellHoleForTest(hole),
        enemies: [],
      },
    ],
  };
}

function spellLeapTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  previousTargetId: CombatantId,
  targetId: CombatantId,
  inRange: boolean,
  distanceFeet = movementFeet(30),
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: inRange
      ? [
          {
            kind: "spellTarget" as const,
            casterId: spellCasterId,
            targetId,
            sourceProcedureRef:
              battleProcedureExecutionRefForSpellHoleForTest(hole),
            distanceFeet,
          },
          {
            kind: "rangedAttackEnemyProximity",
            attackerId: spellCasterId,
            procedureRef: battleProcedureExecutionRefForSpellHoleForTest(hole),
            enemies: [],
          },
          {
            kind: "spellLeapTargetWithinRange" as const,
            previousTargetId,
            targetId,
            sourceProcedureRef:
              battleProcedureExecutionRefForSpellHoleForTest(hole),
            rangeFeet: movementFeet(30),
          },
        ]
      : [],
  };
}

function attackRollFill(
  hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
  total: number,
  naturalD20: number,
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  return {
    kind: "attackRoll",
    holeId: hole.holeId,
    value: {
      total,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(naturalD20) },
    },
  };
}

function damageRollFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  faces: readonly number[],
  extraDamage?: readonly [number, ...number[]],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [first, ...rest] = faces;
  if (first === undefined) {
    throw new Error("Expected at least one damage face.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      {
        results: [DieRollResult(first), ...rest.map(DieRollResult)],
      },
      ...(extraDamage
        ? [
            {
              results: [
                DieRollResult(extraDamage[0]),
                ...extraDamage.slice(1).map(DieRollResult),
              ] as const,
            },
          ]
        : []),
    ],
  };
}

function concentrationSavingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "concentrationSavingThrow" }>,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }> {
  return {
    kind: "concentrationSavingThrow",
    holeId: hole.holeId,
    value: { succeeded, withoutRoll: true as const },
  };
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

function poisonImmuneSkeletonCreature(input: {
  readonly combatantId: CombatantId;
  readonly initiative: number;
}): BattleCreatureInit {
  const statBlock = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_skeleton"),
  );
  return {
    combatantId: input.combatantId,
    initiative: initiativeScore(input.initiative),
    unitCatalog: unitLibrary,
    statBlock,
    currentHp: Hp(13),
    tempHp: Hp(0),
    ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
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
  readonly hp?: number;
  readonly resources?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["resources"];
  readonly unitFeatures?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["unitFeatures"];
  readonly characterUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
  readonly zeroHitPointReplacementUnit?: UnitRecord;
}): BattleCreatureInit {
  const hp = Hp(input.hp ?? 12);
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [
        ...(input.characterUnitRefs ?? []),
        ...(input.zeroHitPointReplacementUnit === undefined
          ? []
          : [
              {
                unit: input.zeroHitPointReplacementUnit,
                supportProfiles: [
                  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
                ] as const,
              },
            ]),
      ],
      classLevels: input.classLevels ?? [{ className: "wizard", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: hp,
      maxHp: hp,
      tempHp: Hp(0),
      selectedLoadout: {},
      ...(input.resources === undefined &&
      input.zeroHitPointReplacementUnit === undefined
        ? {}
        : {
            resources: [
              ...(input.resources ?? []),
              ...(input.zeroHitPointReplacementUnit === undefined
                ? []
                : [{ unit: input.zeroHitPointReplacementUnit }]),
            ],
          }),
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
      ...(input.unitFeatures === undefined
        ? {}
        : { unitFeatures: input.unitFeatures }),
    },
  };
}
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
