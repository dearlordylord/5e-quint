// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-failed-save-hit-point-maximum-decrease
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { spendConfiguredSpellCastResources } from "./spell-active-effect-resolution.ts";
import { spellTargetRefusal } from "./spells-targeting.ts";
import type {
  HitPointMaximumDecrease,
  SpellFailedSavePostDamageRider,
} from "../procedure-execution/spell-execution-vocabulary.ts";
import { spellFillSetTargetSelection } from "./spells-resolve-fill-set.ts";
import {
  spellCurseDamageRidersForTargets,
  spellCurseDamageTo,
} from "./spell-curse-damage.ts";
import {
  admitSpellAreaOrigin,
  primaryTargetBurstAreaIssue,
  spellAreaOriginMatchesCombatant,
} from "./spell-area-origin.ts";
import type { SpellProcedureResolutionInput } from "./spell-procedure-profiles/resolution-contract.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-magical-effect-interdiction
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.potent-cantrip
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-careful-save-protection
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// Save-gated spell resolution extracted from spells-resolve.ts.
// Owns save-gated damage, condition, and attack-roll-advantage procedures.

// KERNEL-COVERAGE: runtime-owner BATTLE.COMMAND.OPTION_AND_NEXT_TURN BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE BATTLE.SPELL.SAVE_GATED_ATTACK_ROLL_ADVANTAGE BATTLE.SPELL.SLEEP_REPEAT_SAVE_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY BATTLE.FEATURE.METAMAGIC_CAREFUL_SAVE_PROTECTION BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_MAGICAL_EFFECT_INTERDICTION BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION
import { fromNullishOr } from "effect/Array";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { resolveSpellForcedDrop } from "./spell-forced-drop.ts";
import { elapsedTimeTicksFromTimeSpanDuration } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  damageAmount as toDamageAmount,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import { Result } from "effect";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  allocateBattleEffectOccurrencesForCreature,
  type BattleSourcedEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";
import { stagedSaveConditionTargetAutomaticallySucceeds } from "./staged-save-condition-target-facts.ts";
import { spellOutcomeHalfDamageApplies } from "./spell-outcome-half-damage.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import { extendSavingThrowOngoingFeatures } from "./attack-roll.ts";
import { combatantCanTakeReactions } from "./creature-state-execution.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSpellDamageReduction,
  applyAvailableSourceDamageRollPenalty,
  spellDamageReductionRollForTarget,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  type SpellDamageReductionConsumption,
  unexpectedSourceDamageRollPenaltyRoll,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  type DamageTaken,
} from "./damage-helpers.ts";
import {
  breakBattleConcentration,
  concentrationSavingThrowFillForDamagedTarget,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  fillsMatchingHoleIds,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import {
  resolveDamageRelationshipSequence,
  pendingDamageRelationshipResult,
} from "./damage-relationship-decisions.ts";
import { deduplicateBattleHolesById } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { MoveDamageRoute } from "../move-damage-deployment.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../battle-state-execution.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import {
  fillsWithMovedTarget,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import {
  applyCompelledNextTurnBehaviorEffects,
  applyFailedSaveAttackRollAdvantageEffects,
  applyPersistentAreaSaveConditionCastEffects,
  applySaveGatedConditionWithRepeatEffects,
  applyStagedSaveConditionPendingRepeatEffects,
  applyFailedSaveSpellActiveEffects,
  applyFailedSaveSpellConditionEffects,
  applySaveGatedConditionImmunityEffects,
  resolvedSpellDamageApplication,
  selectFailedSaveConditionEffect,
  saveGatedAttackRollAdvantageInvocationIsVisibilityGrantingArea,
  saveGateDamageResultForOutcome,
  compelledBehaviorOptionChoiceHole,
  carefulSpellProtectedTargetsHoleId,
  carefulSpellProtectedTargetsHole,
  type SaveMetamagicSelections,
  damageAmountByTypeAfterSaveDamageResult,
  heightenedSpellTargetChoiceHoleId,
  spellConditionChoiceHole,
  spellDamageByTypeForTarget,
  heightenedSpellTargetChoiceHole,
  spellAbilityChoiceHole,
  spellObjectDamageByType,
  objectDamageComponentsFromMap,
  objectDamageOutcomeFromComponents,
  NO_SAVE_METAMAGIC_SELECTIONS,
  saveProtectedTargetIds,
  spellSavingThrowOutcomeHole,
  spellSavingThrowTargeting,
  type SaveSelectionSpellProcedure,
  type SpellSavingThrowTargeting,
  spellTargetHole,
  spellTargetIsLegal,
  spellTargetListHole,
  validateSpellTargetList,
} from "./spells-holes-fills.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import {
  CAREFUL_METAMAGIC_EFFECT_KIND,
  HEIGHTENED_METAMAGIC_EFFECT_KIND,
  transmutedSpellDamageInvocation,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";
import {
  spendSpellCastResources,
  spellRequiresConcentration,
} from "./spells-resolve-resources.ts";
import {
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { spellFillSet, type SpellFillSet } from "./spells-resolve-fill-set.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import { failedSavingThrowTargetIds } from "./saving-throw-outcomes.ts";
import {
  asksOfPausedWalk,
  parseBattleMovement,
  resolveMoveAfterMovement,
} from "./movement-procedures.ts";
import { openOpportunityAttackWindow } from "./opportunity-attack-window.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  readiedMovementBudgetForActor,
  readiedMovementHole,
} from "./movement-holes.ts";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleCreatureState,
  type BattleExecutableSpellInvocation,
  type BattleFill,
  type BattleOrdinaryHole,
  type BattleHoleId,
  type BattleMovementBeforeAfterDamage,
  type BattleObjectDamageOutcome,
  type BattleCompelledBehaviorOption,
  type BattleObjectIgnitionOutcome,
  type BattleResolutionResult,
  type BattleSpellAreaSavingThrowOutcomeValue,
  type BattleSavingThrowOutcome,
  type BattleSpellAreaChoice,
  type BattleSpellSavingThrowOutcomeValue,
  type BattleSpellTargetListHole,
  type BattleState,
  type BattleImmediateAreaPushDisposition,
  type BonusActionSpellBattleResolutionInput,
  type SaveDamageResult,
  type SpellSelectedFailedSaveConditionEffect,
  type SpellPostSaveAreaEffect,
} from "../battle-state-execution.ts";
import { append as appendArray, isReadonlyArrayNonEmpty } from "effect/Array";
import {
  spellSaveProtectedCreaturesForCast,
  spellSaveProtectedCreaturesHole,
  spellSaveProtectedCreaturesHoleId,
  creatureSelectionIssue,
  protectedCreaturesSightIssue,
} from "./spell-save-protected-creatures.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import { isTargetListSpellInvocation } from "./spells-invocation-guards.ts";
import {
  maybeOpenInterruptWindow,
  maybeOpenSpellCastInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
  spendReaction,
} from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import {
  cantripDamageTemporaryHitPointsFillsReceived,
  creaturesDealtDamage,
  settleCantripDamageTemporaryHitPoints,
} from "./cantrip-damage-temporary-hit-points.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  saveGatedDamageRollHole,
  saveGatedDamageRollResolution,
} from "./save-gated-damage-roll-options.ts";

type SaveMetamagicSelectionHole =
  | ReturnType<typeof carefulSpellProtectedTargetsHole>
  | ReturnType<typeof heightenedSpellTargetChoiceHole>
  | BattleSpellTargetListHole;

type SaveSelectionState<Selections> =
  | ({ readonly tag: "ok" } & Selections)
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<SaveMetamagicSelectionHole>;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
type SpellSaveSelectionState = SaveSelectionState<SaveMetamagicSelections>;
type SaveMetamagicSelectionState = SaveSelectionState<
  Omit<SaveMetamagicSelections, "featureProtectedTargetIds">
>;

type SaveGatedSpellResolutionInput =
  | ActionSpellBattleResolutionInput
  | BonusActionSpellBattleResolutionInput;

type AreaSavingThrowOutcomeValue = BattleSpellAreaSavingThrowOutcomeValue;
type PersistentAreaSaveConditionSavingThrowOutcomeValue =
  AreaSavingThrowOutcomeValue & {
    readonly area: Extract<
      BattleSpellAreaChoice,
      { readonly kind: "persistentAreaSaveConditionArea" }
    >;
  };

export function maybeOpenSpellSaveFailedInterruptWindow(
  input: SaveGatedSpellResolutionInput,
  sourceProcedureRef: BattleProcedureExecutionRef,
  failedTargetIds: readonly CombatantId[],
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const triggeringTargetId = failedTargetIds[0];
  if (triggeringTargetId === undefined) {
    return null;
  }
  return maybeOpenInterruptWindow(
    input.state,
    {
      trigger: "saveFailed",
      targetId: triggeringTargetId,
      sourceProcedureRef,
      continuation: spellReplayContinuation(input),
    },
    input.handledInterruptTrigger,
  );
}

function metamagicApplicationsIncludeCareful(
  applications: readonly CharacterBattleMetamagicOptionFact[] | undefined,
): boolean {
  return (
    applications?.some(
      (application) => application.effectKind === CAREFUL_METAMAGIC_EFFECT_KIND,
    ) ?? false
  );
}

function metamagicApplicationsIncludeHeightened(
  applications: readonly CharacterBattleMetamagicOptionFact[] | undefined,
): boolean {
  return (
    applications?.some(
      (application) =>
        application.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
    ) ?? false
  );
}

type SaveSelectionInput = Parameters<typeof saveMetamagicSelectionState>[0] & {
  /**
   * A glyph's stored spell was cast as the glyph was made, when it affected no
   * creature, so its caster protects none as it takes effect (ASSUMPTIONS
   * A164).
   */
  readonly storedGlyphRelease: boolean;
  /** The session's senses, which a sight-limited choice reads. */
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/** Whether the spell takes effect from a glyph that stored it. */
export function isStoredGlyphSpellRelease(
  input: SaveGatedSpellResolutionInput,
): boolean {
  return (
    "glyphStoredSpellReleaseReplay" in input &&
    input.glyphStoredSpellReleaseReplay !== undefined
  );
}

/**
 * The cast's save selections: its save-affecting Metamagic and the creatures a
 * caster feature protects from the save (Sculpt Spells).
 */
export function spellSaveSelectionState(
  input: SaveSelectionInput,
): SpellSaveSelectionState {
  const metamagic = saveMetamagicSelectionState(input);
  if (metamagic.tag === "invalid") {
    return metamagic;
  }
  const feature = featureSaveProtectionState(input);
  if (feature.tag === "invalid") {
    return feature;
  }
  if (metamagic.tag === "needsHoles") {
    return {
      tag: "needsHoles",
      holes:
        feature.tag === "needsHole"
          ? appendArray(metamagic.holes, feature.hole)
          : metamagic.holes,
    };
  }
  if (feature.tag === "needsHole") {
    return { tag: "needsHoles", holes: [feature.hole] };
  }
  return {
    ...metamagic,
    featureProtectedTargetIds: isReadonlyArrayNonEmpty(
      feature.protectedTargetIds,
    )
      ? feature.protectedTargetIds
      : [],
  };
}

/**
 * The question which creatures a caster feature protects from this cast's save,
 * or null when it can protect nobody: for a Blinded caster, or for a single
 * target that is the caster itself or that it can't see.
 */
function featureSaveProtectionHole(
  input: SaveSelectionInput,
): BattleSpellTargetListHole | null {
  const protection = input.storedGlyphRelease
    ? null
    : spellSaveProtectedCreaturesForCast(
        input.state.combatants.get(input.actorId),
        input.invocation,
      );
  return protection === null
    ? null
    : spellSaveProtectedCreaturesHole({
        state: input.state,
        actorId: input.actorId,
        invocation: input.invocation,
        protection,
        battleObserverSenses: input.battleObserverSenses,
        affects:
          spellSavingThrowTargeting(input.invocation).kind === "singleCombatant"
            ? { kind: "singleTarget", targetId: input.targetId }
            : { kind: "area" },
      });
}

function featureSaveProtectionState(input: SaveSelectionInput):
  | { readonly tag: "ok"; readonly protectedTargetIds: readonly CombatantId[] }
  | {
      readonly tag: "needsHole";
      readonly hole: BattleSpellTargetListHole;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const holeId = spellSaveProtectedCreaturesHoleId(input.invocation);
  const filled = input.fills.filter((fill) => fill.holeId === holeId);
  const hole = featureSaveProtectionHole(input);
  const [fill, ...extraFills] = filled;
  if (hole === null) {
    return fill === undefined
      ? { tag: "ok", protectedTargetIds: [] }
      : {
          tag: "invalid",
          message:
            "Protected creatures require a caster feature that protects creatures from this spell's save, and another creature the spell can affect that the caster could see.",
        };
  }
  if (fill === undefined) {
    return { tag: "needsHole", hole };
  }
  if (fill.kind !== "spellTargetList" || extraFills.length > 0) {
    return {
      tag: "invalid",
      message:
        "Protected creatures must fill the protected-creatures target-list hole once.",
    };
  }
  const issue =
    creatureSelectionIssue(hole, fill.value.targetIds) ??
    protectedCreaturesSightIssue({
      state: input.state,
      actorId: input.actorId,
      targetIds: fill.value.targetIds,
      spatialFacts: fill.spatialFacts,
      battleObserverSenses: input.battleObserverSenses,
    });
  return issue === null
    ? { tag: "ok", protectedTargetIds: fill.value.targetIds }
    : { tag: "invalid", message: issue };
}

function saveMetamagicSelectionState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: SaveSelectionSpellProcedure }
  >;
  readonly fills: readonly BattleFill[];
  readonly metamagicApplications:
    | readonly CharacterBattleMetamagicOptionFact[]
    | undefined;
  readonly targetId: CombatantId | undefined;
}): SaveMetamagicSelectionState {
  const metamagicSelectionFills = saveMetamagicSelectionFills(
    input.fills,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: the save-Metamagic fill parser rejects duplicate, wrong-hole, or contradictory selection fills before rule execution. */
  if (metamagicSelectionFills.tag === "invalid") {
    return metamagicSelectionFills;
  }
  /* v8 ignore stop -- @preserve */
  const includesCareful = metamagicApplicationsIncludeCareful(
    input.metamagicApplications,
  );
  const includesHeightened = metamagicApplicationsIncludeHeightened(
    input.metamagicApplications,
  );
  if (!includesCareful && !includesHeightened) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      metamagicSelectionFills.carefulSpellProtectedTargetIds !== undefined ||
      metamagicSelectionFills.heightenedSpellTargetId !== undefined
    ) {
      /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
      return {
        tag: "invalid",
        message:
          "Save-affecting Metamagic selections require matching selected Metamagic options.",
      };
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "ok",
      carefulSpellProtectedTargetIds: [],
      heightenedSpellTargetId: undefined,
    };
  }
  const targeting = spellSavingThrowTargeting(input.invocation);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    targeting.kind === "singleCombatant" &&
    metamagicSelectionFills.carefulSpellProtectedTargetIds !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
    return {
      tag: "invalid",
      message:
        "Single-target Careful Spell does not use a protected-target selection hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    targeting.kind === "singleCombatant" &&
    metamagicSelectionFills.heightenedSpellTargetId !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
    return {
      tag: "invalid",
      message:
        "Single-target Heightened Spell does not use a target-selection hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  let carefulSpellHole: SaveMetamagicSelectionHole | undefined;
  let heightenedSpellHole: SaveMetamagicSelectionHole | undefined;
  const carefulSpellProtectedTargetIds =
    includesCareful && targeting.kind === "singleCombatant"
      ? fromNullishOr(input.targetId)
      : (metamagicSelectionFills.carefulSpellProtectedTargetIds ?? []);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !includesCareful &&
    metamagicSelectionFills.carefulSpellProtectedTargetIds !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
    return {
      tag: "invalid",
      message: "Careful Spell protected targets require Careful Spell.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (includesCareful && targeting.kind !== "singleCombatant") {
    const hole = carefulSpellProtectedTargetsHole(
      input.state,
      input.actorId,
      input.invocation,
    );
    if (metamagicSelectionFills.carefulSpellProtectedTargetIds === undefined) {
      carefulSpellHole = hole;
    } else {
      const issue = creatureSelectionIssue(
        hole,
        metamagicSelectionFills.carefulSpellProtectedTargetIds,
      );
      if (issue !== null) return { tag: "invalid", message: issue };
    }
  }
  if (carefulSpellProtectedTargetIds.includes(input.actorId)) {
    return {
      tag: "invalid",
      message:
        "Careful Spell protects a creature other than the caster: choose another target.",
    };
  }
  const heightenedSpellTargetId =
    includesHeightened && targeting.kind === "singleCombatant"
      ? input.targetId
      : metamagicSelectionFills.heightenedSpellTargetId;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !includesHeightened &&
    metamagicSelectionFills.heightenedSpellTargetId !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
    return {
      tag: "invalid",
      message: "Heightened Spell target requires Heightened Spell.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (includesHeightened && targeting.kind !== "singleCombatant") {
    const hole = heightenedSpellTargetChoiceHole(
      input.state,
      input.actorId,
      input.invocation,
    );
    if (metamagicSelectionFills.heightenedSpellTargetId === undefined) {
      heightenedSpellHole = hole;
    } else {
      const issue = creatureSelectionIssue(
        { minTargets: 1, maxTargets: 1, choices: hole.choices },
        [metamagicSelectionFills.heightenedSpellTargetId],
      );
      if (issue !== null) return { tag: "invalid", message: issue };
    }
  }
  const holes = [carefulSpellHole, heightenedSpellHole].filter(
    (hole) => hole !== undefined,
  );
  return isReadonlyArrayNonEmpty(holes)
    ? { tag: "needsHoles", holes }
    : {
        tag: "ok",
        carefulSpellProtectedTargetIds: isReadonlyArrayNonEmpty(
          carefulSpellProtectedTargetIds,
        )
          ? carefulSpellProtectedTargetIds
          : [],
        heightenedSpellTargetId,
      };
}

export function resolveAreaSaveMetamagicFills(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly actorId: CombatantId;
  readonly invocation: Parameters<
    typeof spellSaveSelectionState
  >[0]["invocation"];
  readonly fills: readonly BattleFill[];
  readonly metamagicApplications:
    | readonly CharacterBattleMetamagicOptionFact[]
    | undefined;
  readonly savingThrowOutcomes: BattleSpellSavingThrowOutcomeValue | undefined;
  readonly storedGlyphRelease: boolean;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}):
  | BattleResolutionResult
  | (SaveMetamagicSelections & {
      readonly tag: "ready";
      readonly savingThrowOutcomes: BattleSpellSavingThrowOutcomeValue;
    }) {
  const selection = spellSaveSelectionState({
    state: input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: input.storedGlyphRelease,
    battleObserverSenses: input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selection.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(input.state, "invalidFill", selection.message);
  }
  /* v8 ignore stop -- @preserve */
  if (selection.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, selection.holes);
  }
  if (input.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.state, input.subject, [
      spellSavingThrowOutcomeHole(
        input.state,
        input.actorId,
        input.invocation,
        { metamagicSelections: selection },
      ),
    ]);
  }
  const validation = resolveSavingThrowOutcomes({
    value: input.savingThrowOutcomes,
    invocation: input.invocation,
    state: input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: undefined,
    metamagicSelections: selection,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: area-save outcome validation rejects target-set or Metamagic facts that contradict the emitted saving-throw hole. */
  if (Result.isFailure(validation)) {
    return invalidResult(input.state, "invalidFill", validation.failure);
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...selection,
    tag: "ready",
    savingThrowOutcomes: validation.success,
  };
}

function saveMetamagicSelectionFills(
  fills: readonly BattleFill[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: SaveSelectionSpellProcedure }
  >,
):
  | {
      readonly tag: "ok";
      readonly carefulSpellProtectedTargetIds:
        | readonly CombatantId[]
        | undefined;
      readonly heightenedSpellTargetId: CombatantId | undefined;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    } {
  let carefulSpellProtectedTargetIds: readonly CombatantId[] | undefined;
  let heightenedSpellTargetId: CombatantId | undefined;
  for (const fill of fills) {
    if (fill.holeId === carefulSpellProtectedTargetsHoleId(invocation)) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (fill.kind !== "spellTargetList") {
        /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
        return {
          tag: "invalid",
          message:
            "Careful Spell protected targets must use the Careful Spell target-list hole.",
        };
      }
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (carefulSpellProtectedTargetIds !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
        return {
          tag: "invalid",
          message: "Careful Spell protected targets were filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      carefulSpellProtectedTargetIds = fill.value.targetIds;
      continue;
    }
    if (
      fill.holeId ===
      heightenedSpellTargetChoiceHoleId(invocation.sourceProcedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (fill.kind !== "targetChoice") {
        /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
        return {
          tag: "invalid",
          message:
            "Heightened Spell target must use the Heightened Spell target hole.",
        };
      }
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (heightenedSpellTargetId !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed save-gate fill set: this parser rejection handles a duplicate, wrong-kind, wrong-hole, or contradictory Metamagic selection. */
        return {
          tag: "invalid",
          message: "Heightened Spell target was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      heightenedSpellTargetId = fill.value;
    }
  }
  return {
    tag: "ok",
    carefulSpellProtectedTargetIds,
    heightenedSpellTargetId,
  };
}

export function resolvePersistentAreaSaveConditionSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveCondition" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  readonly spendsCastResources?: boolean;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.targetId !== undefined ||
    input.fillSet.targetList !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "ground-area prone hazard uses one ground-area Saving Throw fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.sourceDamageRollPenaltyRolls.length > 0 ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "ground-area prone hazard does not use attack, damage, or Concentration fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: undefined,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */

  const area = savingThrowValidation.success.area;

  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }

  const resourced =
    input.spendsCastResources === false
      ? ({ tag: "resolved", state: input.input.state } as const)
      : spendSpellCastResources({
          state: input.input.state,
          actorId: input.actorId,
          invocation: input.invocation,
          errorState: input.input.state,
          ...optionalProperty(
            "metamagicApplications",
            input.metamagicApplications,
          ),
        });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const nextState = applyPersistentAreaSaveConditionCastEffects({
    state: resourced.state,
    actorId: input.actorId,
    area,
    failedTargetIds: failedTargets,
    invocation: input.invocation,
    heightenedSpellTargetId:
      metamagicSelections.heightenedSpellTargetId === undefined
        ? null
        : metamagicSelections.heightenedSpellTargetId,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

type StagedSaveConditionSpellActInput = {
  readonly input: SpellProcedureResolutionInput<"stagedSaveCondition">;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "stagedSaveCondition" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
};

function stagedSaveConditionFillIssue(
  fillSet: StagedSaveConditionSpellActInput["fillSet"],
): string | null {
  if (fillSet.targetId !== undefined || fillSet.targetList !== undefined) {
    return "hit-point-budget condition target admission uses one point-origin Sphere Saving Throw fill.";
  }
  if (
    fillSet.attackRoll !== undefined ||
    fillSet.damageRoll !== undefined ||
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.damageDispositions.length > 0
  ) {
    return "hit-point-budget condition target admission does not use attack or damage fills.";
  }
  return null;
}

function resolveFilledStagedSaveConditionSpellAct(
  input: StagedSaveConditionSpellActInput,
  savingThrowOutcomes: AreaSavingThrowOutcomeValue,
): BattleResolutionResult {
  const selectedTargetIds = savingThrowOutcomes.area.affectedTargetIds;
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowOutcomes.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applyStagedSaveConditionPendingRepeatEffects(
    resourced.state,
    input.actorId,
    failedTargets,
    input.invocation,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    [...selectedTargetIds],
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

export function resolveStagedSaveConditionSpellAct(
  input: StagedSaveConditionSpellActInput,
): BattleResolutionResult {
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  const fillIssue = stagedSaveConditionFillIssue(input.fillSet);
  if (fillIssue !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(input.input.state, "invalidFill", fillIssue);
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowValidation = resolveSavingThrowOutcomes({
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
    value: input.fillSet.savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveFilledStagedSaveConditionSpellAct(
    input,
    savingThrowValidation.success,
  );
}

export function resolveSaveGatedConditionWithRepeatSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedConditionWithRepeat" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  const targetHole = spellTargetListHole(
    input.input.state,
    input.actorId,
    input.invocation,
  );
  if (input.fillSet.targetList === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      targetHole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.targetId !== undefined ||
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "damage-triggered repeat-save condition uses target-list and Saving Throw outcome fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetValidation = validateSpellTargetList(
    input.input.state,
    input.actorId,
    input.invocation,
    input.fillSet.targetList.targetIds,
    input.fillSet.targetList.spatialFacts,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(input.input.state, "invalidFill", targetValidation);
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: input.fillSet.savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: input.fillSet.targetList.targetIds,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    startConcentration: failedTargets.length > 0,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applySaveGatedConditionWithRepeatEffects(
    resourced.state,
    input.actorId,
    failedTargets,
    input.invocation,
    metamagicSelections.heightenedSpellTargetId,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    input.fillSet.targetList.targetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

export function resolveAbilityD20TestRollModeSaveGateSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "abilityD20TestRollModeSaveGate" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  const targetHole = spellTargetListHole(
    input.input.state,
    input.actorId,
    input.invocation,
  );
  if (input.fillSet.targetList === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      targetHole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.targetId !== undefined ||
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Ability D20 Test save-gate spells use target-list and Saving Throw outcome fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetValidation = validateSpellTargetList(
    input.input.state,
    input.actorId,
    input.invocation,
    input.fillSet.targetList.targetIds,
    input.fillSet.targetList.spatialFacts,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(input.input.state, "invalidFill", targetValidation);
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowValidation = resolveSavingThrowOutcomes({
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
    value: input.fillSet.savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: input.fillSet.targetList.targetIds,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const successfulTargets = savingThrowValidation.success.outcomes.flatMap(
    (outcome) => (outcome.succeeded ? [outcome.targetId] : []),
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  const resourced = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
    startConcentration: true,
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applyAbilityD20TestRollModeSaveGateEffects(
    resourced.state,
    failedTargets,
    successfulTargets,
    input.invocation,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    input.fillSet.targetList.targetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function applyAbilityD20TestRollModeSaveGateEffects(
  state: BattleState,
  failedTargetIds: readonly CombatantId[],
  successfulTargetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "abilityD20TestRollModeSaveGate" }
  >,
): BattleState {
  const combatants = new Map(state.combatants);
  for (const targetId of successfulTargetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore start -- @preserve -- resolveSavingThrowOutcomes proves every outcome target exists before resource spending, whose action/slot/concentration updates cannot remove combatants before this private helper. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        ...invocation.successEffect,
        sourceProcedureRef: invocation.sourceProcedureRef,
      },
    });
    const _combatants: typeof combatants = combatants.set(targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    });
    void _combatants;
  }
  for (const targetId of failedTargetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore start -- @preserve -- resolveSavingThrowOutcomes proves every outcome target exists before resource spending, whose action/slot/concentration updates cannot remove combatants before this private helper. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    const allocation = allocateBattleEffectOccurrencesForCreature({
      owner: target,
      effects: [
        {
          ...invocation.failedSaveEffect,
          sourceProcedureRef: invocation.sourceProcedureRef,
        },
        {
          ...invocation.failedSaveDamagePenaltyEffect,
          sourceProcedureRef: invocation.sourceProcedureRef,
        },
      ],
    });
    const _combatants: typeof combatants = combatants.set(targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, ...allocation.effects],
    });
    void _combatants;
  }
  return { ...state, combatants };
}

export function resolveSaveGateDamageSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly selfOriginAreaAnchorId?: CombatantId;
  readonly startsOrdinaryConcentration?: boolean;
}): BattleResolutionResult {
  const beforeSpend = resolveSaveGateDamageSpellAct({
    ...input,
    // The spell was cast when it was Readied or stored.
    opensSpellCastReactionWindow: false,
    spendsCastResources: false,
    startsOrdinaryConcentration: input.startsOrdinaryConcentration ?? true,
  });
  if (beforeSpend.tag !== "resolved") {
    return beforeSpend;
  }
  return {
    tag: "resolved",
    state: {
      ...beforeSpend.state,
      currentTurnResources: input.input.state.currentTurnResources,
    },
    snapshot: snapshotBattle({
      ...beforeSpend.state,
      currentTurnResources: input.input.state.currentTurnResources,
    }),
  };
}

/**
 * Whether the caster's own active effect times the spell. A rider that lasts
 * with Concentration carries the spell's duration itself, on its target.
 */
function casterCarriesSpellDuration(
  spellLasts: boolean,
  riders: readonly SpellFailedSavePostDamageRider[],
): boolean {
  return (
    spellLasts &&
    !riders.some(
      (rider) => rider.kind === "attackAndAbilityCheckRollModeEndTurnSave",
    )
  );
}

export function resolveSaveGateDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  readonly spendsCastResources?: boolean;
  readonly startsOrdinaryConcentration?: boolean;
  readonly selfOriginAreaAnchorId?: CombatantId;
  readonly opensSpellCastReactionWindow?: boolean;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (saveGateDamageTargetFillContradiction(input)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate damage spells use saving throw outcome fills, not a single-target fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.invocation.targeting.kind === "singleCombatant") {
    const targetHole = spellTargetHole(
      input.input.state,
      input.actorId,
      input.invocation,
    );
    if (input.fillSet.targetId === undefined) {
      return needsHolesResult(input.input.state, input.input.subject, [
        targetHole,
      ]);
    }
    const target = input.input.state.combatants.get(input.fillSet.targetId);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      target === undefined ||
      !spellTargetIsLegal(
        input.input.state,
        input.actorId,
        target.combatantId,
        input.invocation,
        input.fillSet.targetSpatialFacts,
      )
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        spellTargetRefusal(
          "Spell target must be a combatant within the selected spell's supported range.",
          input.input.state,
          input.actorId,
          input.fillSet.targetId,
          input.invocation,
          input.fillSet.targetSpatialFacts,
        ),
      );
    }
    /* v8 ignore stop -- @preserve */
    const interdictionCheck = targetingSaveInterdictionCheck({
      state: input.input.state,
      triggeringProcedureRef: input.invocation.sourceProcedureRef,
      triggeringCombatantId: input.actorId,
      wardedCombatantId: target.combatantId,
      triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
      targetChoices: spellTargetHole(
        input.input.state,
        input.actorId,
        input.invocation,
      ).choices,
      replacementTargetKind: "nonAttack",
      ...optionalProperty(
        "spellTargetSpatialFactRequest",
        targetHole.spellTargetSpatialFactRequest,
      ),
      ...optionalProperty(
        "damageTakenReactionRequests",
        targetHole.damageTakenReactionRequests,
      ),
      fills: input.input.fills,
    });
    if (interdictionCheck.tag === "needsHoles") {
      return needsHolesResult(input.input.state, input.input.subject, [
        interdictionCheck.hole,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (interdictionCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        interdictionCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (interdictionCheck.tag === "lost") {
      return resolveSaveGateDamageSpellCastResources(input, {
        state: input.input.state,
        actorId: input.actorId,
        invocation: input.invocation,
        errorState: input.input.state,
        startConcentration: false,
        ...optionalProperty("actionCostOverride", input.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          input.metamagicApplications,
        ),
      });
    }
    if (interdictionCheck.tag === "newTarget") {
      const replacementTarget = input.input.state.combatants.get(
        interdictionCheck.targetId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        replacementTarget === undefined ||
        !spellTargetIsLegal(
          input.input.state,
          input.actorId,
          replacementTarget.combatantId,
          input.invocation,
          interdictionCheck.spatialFacts,
        )
      ) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          spellTargetRefusal(
            "attack-redirection ward replacement spell target must be legal for the selected spell.",
            input.input.state,
            input.actorId,
            interdictionCheck.targetId,
            input.invocation,
            interdictionCheck.spatialFacts,
          ),
        );
      }
      /* v8 ignore stop -- @preserve */
      const originalTargetFill = input.input.fills.find(
        (
          fill,
        ): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
          fill.kind === "targetChoice" && fill.value === target.combatantId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (originalTargetFill === undefined) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          "attack-redirection ward replacement requires the original spell target fill.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const rewrittenFills = fillsWithMovedTarget({
        fills: input.input.fills,
        originalFill: originalTargetFill,
        movedFill: {
          ...originalTargetFill,
          value: replacementTarget.combatantId,
          spatialFacts: interdictionCheck.spatialFacts,
        },
      });
      const rewrittenFillSet = spellFillSet(
        rewrittenFills,
        input.invocation,
        input.invocation.sourceProcedureRef,
        input.actorId,
        input.input.state,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (rewrittenFillSet.tag !== "ok") {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          rewrittenFillSet.message,
        );
      }
      /* v8 ignore stop -- @preserve */
      return resolveSaveGateDamageSpellAct({
        ...input,
        input: { ...input.input, fills: rewrittenFills },
        fillSet: rewrittenFillSet,
      });
    }
  }
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: input.fillSet.targetId,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      relationshipFacts: input.fillSet.targetList?.relationshipFacts ?? [],
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.attackRoll !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate damage spells do not use an attack roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    input.invocation.failedSaveAbilityChoices !== null &&
    input.fillSet.abilityChoice === undefined
  ) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAbilityChoiceHole(input.invocation),
    ]);
  }
  if (input.opensSpellCastReactionWindow !== false) {
    const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
      input.input.state,
      spellCastInterruptFrame({
        casterId: input.actorId,
        invocation: input.invocation,
        targetIds: saveGatedDamageSpellCastTargetIds(input.fillSet),
        reactionSpellTargetFacts: input.fillSet.reactionSpellTargetFacts,
        castingResource:
          input.actionCostOverride === "bonusAction" ||
          input.input.subject.tag === "bonusActionSpell"
            ? { kind: "bonusAction" }
            : { kind: "magicAction" },
        ...spellCastMetamagicApplicationsInput(
          input.metamagicApplications ?? [],
        ),
        continuation: spellReplayContinuation(input.input),
      }),
      input.input,
    );
    if (spellCastReactionWindow !== null) {
      return spellCastReactionWindow;
    }
  }
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;

  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: input.fillSet.targetId,
    targetListIds: input.fillSet.targetList?.targetIds,
    metamagicSelections,
    options:
      input.selfOriginAreaAnchorId === undefined
        ? {}
        : { selfOriginAreaAnchorId: input.selfOriginAreaAnchorId },
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowArea =
    "area" in savingThrowValidation.success
      ? savingThrowValidation.success.area
      : undefined;
  const damageInvocation = transmutedSpellDamageInvocation(
    input.invocation,
    input.metamagicApplications,
  );
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveGatedDamageSpellRequiresConcentration = spellRequiresConcentration(
    input.invocation,
  );
  const startsOrdinaryConcentration = input.startsOrdinaryConcentration ?? true;
  const shouldCreateDurationEffect =
    saveGatedDamageSpellRequiresConcentration && failedTargets.length > 0;
  const startFailedSaveConcentration =
    startsOrdinaryConcentration && shouldCreateDurationEffect;
  const durationOnCaster = casterCarriesSpellDuration(
    shouldCreateDurationEffect,
    input.invocation.failedSavePostDamageRiders,
  );
  const failedSaveConcentrationDuration = durationOnCaster
    ? failedSaveConcentrationDurationEffect({
        actorId: input.actorId,
        invocation: input.invocation,
      })
    : null;
  /* v8 ignore start -- @preserve -- Save-gate admission validates Concentration up-to durations as supported TimeSpan values; when a failed target requires the effect, this null result is only a defensive guard for a future profile-contract drift. */
  if (durationOnCaster && failedSaveConcentrationDuration === null) {
    return invalidResult(
      input.input.state,
      "unsupportedSubject",
      "Save-gated damage Concentration spells require a supported maximum duration.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const stateAfterCastConcentrationBreak =
    startsOrdinaryConcentration && saveGatedDamageSpellRequiresConcentration
      ? breakBattleConcentration(input.input.state, input.actorId)
      : input.input.state;
  const objectIgnitions = postSaveAreaObjectIgnitions({
    actorId: input.actorId,
    area: savingThrowArea,
    invocation: input.invocation,
  });
  const postSaveAreaEffectValidation = validatePostSaveAreaEffect({
    area: savingThrowArea,
    failedTargetIds: failedTargets,
    invocation: input.invocation,
  });
  if (postSaveAreaEffectValidation !== null) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      postSaveAreaEffectValidation,
    );
  }

  const selectedTargetIds = savingThrowValidation.success.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const damagingTargetOutcomes = savingThrowValidation.success.outcomes.flatMap(
    (outcome) => {
      const saveDamageResult = potentCantripSaveDamageResultForOutcome({
        state: stateAfterCastConcentrationBreak,
        actorId: input.actorId,
        targetId: outcome.targetId,
        invocation: input.invocation,
        savingThrowSucceeded: outcome.succeeded,
        protectedTargetIds: saveProtectedTargetIds(metamagicSelections),
      });
      return saveDamageResult === "none"
        ? []
        : [
            {
              target: stateAfterCastConcentrationBreak.combatants.get(
                outcome.targetId,
              )!,
              saveDamageResult,
            },
          ];
    },
  );
  const damageTargets = damagingTargetOutcomes.map(
    ({ target }) => target.combatantId,
  );
  const curseRiders = spellCurseDamageRidersForTargets(
    stateAfterCastConcentrationBreak,
    input.actorId,
    damageTargets,
  );
  const objectDamageFacts = postSaveAreaObjectDamageFacts({
    area: savingThrowArea,
    invocation: damageInvocation,
  });
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  if (damageTargets.length === 0 && objectDamageFacts.length === 0) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (saveGateDamageOnlyFillsReceived(input.fillSet)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Save-gate spell damage can only be filled when at least one target takes damage.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const effected = applyFailedSaveSpellActiveEffects(
      stateAfterCastConcentrationBreak,
      input.actorId,
      failedTargets,
      input.invocation,
    );
    const conditioned = applySaveGatedDamageFailedSaveConditionEffects(
      effected,
      input.actorId,
      failedTargets,
      input.invocation,
      input.fillSet.abilityChoice,
      metamagicSelections.heightenedSpellTargetId,
    );
    const spentResources = withFailedSaveConcentrationDuration(
      resolveSaveGateDamageSpellCastResources(input, {
        state: extendSavingThrowOngoingFeatures(
          conditioned,
          input.actorId,
          selectedTargetIds,
          input.fillSet.savingThrowRelationshipFacts,
        ),
        actorId: input.actorId,
        invocation: input.invocation,
        errorState: input.input.state,
        startConcentration: startFailedSaveConcentration,
        ...optionalProperty("actionCostOverride", input.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          input.metamagicApplications,
        ),
      }),
      input.actorId,
      failedSaveConcentrationDuration,
      { replaceExistingSameSpellDuration: startFailedSaveConcentration },
    );
    return withObjectIgnitions(spentResources, objectIgnitions);
  }

  if (input.fillSet.damageRoll == null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Save-gate spell damage can only be filled when at least one target takes damage.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.input.state, input.input.subject, [
      saveGatedDamageRollHole(
        stateAfterCastConcentrationBreak.combatants.get(input.actorId),
        damageInvocation,
        curseRiders,
      ),
    ]);
  }
  const damageRoll = input.fillSet.damageRoll;
  const sourceCombatant = stateAfterCastConcentrationBreak.combatants.get(
    input.actorId,
  );
  const damageRollResolution = saveGatedDamageRollResolution(
    sourceCombatant,
    damageInvocation,
    damageRoll,
    curseRiders,
  );
  if (damageRollResolution.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollResolution.message,
    );
  }
  const objectDamageByType =
    objectDamageFacts.length === 0
      ? undefined
      : spellObjectDamageByType(
          damageRollResolution.invocation,
          damageRollResolution.ownRoll,
        );
  const targetDamageInputs = damagingTargetOutcomes.map(
    ({ target, saveDamageResult }) => ({
      target,
      saveDamageResult,
      damageByType: spellDamageByTypeForTarget(
        stateAfterCastConcentrationBreak,
        damageRollResolution.invocation,
        damageRollResolution.ownRoll,
        "full",
      ),
    }),
  );
  const expectedSourcePenaltyHoles = [
    ...targetDamageInputs.flatMap(({ damageByType }) => {
      const hole = sourceDamageRollPenaltyRollHoleForDamageRoll(
        sourceCombatant,
        damageByType,
        damageRoll.holeId,
      );
      return hole === null ? [] : [hole];
    }),
    ...(objectDamageByType === undefined
      ? []
      : [
          sourceDamageRollPenaltyRollHoleForDamageRoll(
            sourceCombatant,
            objectDamageByType,
            damageRoll.holeId,
          ),
        ].filter((hole) => hole !== null)),
  ];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHoles,
    ) !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const sourceAdjustedTargets: Array<{
    readonly target: BattleCreatureState;
    readonly saveDamageResult: SaveDamageResult;
    readonly damageByType: ReadonlyMap<DamageType, number>;
  }> = [];
  const missingSourcePenaltyHoles: BattleOrdinaryHole[] = [];
  for (const targetDamage of targetDamageInputs) {
    const check = applyAvailableSourceDamageRollPenalty(
      sourceCombatant,
      targetDamage.damageByType,
      damageRoll.holeId,
      sourceDamageRollPenaltyRollForDamageRoll(
        input.fillSet.sourceDamageRollPenaltyRolls,
        sourceCombatant,
        targetDamage.damageByType,
        damageRoll.holeId,
      ),
    );
    if (check.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          check,
          "Source damage roll penalty does not match an active source-side damage penalty.",
        ),
      );
    }
    if (check.tag === "needsHoles") {
      const _missingSourcePenaltyHolesLength: number =
        missingSourcePenaltyHoles.push(...check.holes);
      void _missingSourcePenaltyHolesLength;
    } else {
      const _sourceAdjustedTargetsLength: number = sourceAdjustedTargets.push({
        target: targetDamage.target,
        saveDamageResult: targetDamage.saveDamageResult,
        damageByType: check.damageByType,
      });
      void _sourceAdjustedTargetsLength;
    }
  }
  let objectDamages: readonly BattleObjectDamageOutcome[] = [];
  if (objectDamageByType !== undefined) {
    const check = applyAvailableSourceDamageRollPenalty(
      sourceCombatant,
      objectDamageByType,
      damageRoll.holeId,
      sourceDamageRollPenaltyRollForDamageRoll(
        input.fillSet.sourceDamageRollPenaltyRolls,
        sourceCombatant,
        objectDamageByType,
        damageRoll.holeId,
      ),
    );
    if (check.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          check,
          "Source damage roll penalty does not match an active source-side damage penalty.",
        ),
      );
    }
    if (check.tag === "needsHoles") {
      const _missingSourcePenaltyHolesLength: number =
        missingSourcePenaltyHoles.push(...check.holes);
      void _missingSourcePenaltyHolesLength;
    } else {
      const areaObjectDamages = postSaveAreaObjectDamages({
        facts: objectDamageFacts,
        damageByType: check.damageByType,
      });
      if (areaObjectDamages.tag === "emptyDamageByType") {
        return invalidResult(
          input.input.state,
          "invalidFill",
          "Resolved area object damage requires at least one rolled damage component.",
        );
      }
      objectDamages = areaObjectDamages.objectDamages;
    }
  }
  if (isReadonlyArrayNonEmpty(missingSourcePenaltyHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      deduplicateBattleHolesById(missingSourcePenaltyHoles),
    );
  }
  const resolvedTargetDamages: Array<
    DamageTaken & {
      readonly target: BattleCreatureState;
      readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
    }
  > = [];
  const missingSpellReductionHoles: BattleOrdinaryHole[] = [];
  for (const sourceAdjusted of sourceAdjustedTargets) {
    const damageAfterSave = damageByTypeWithCurseDamage(
      stateAfterCastConcentrationBreak,
      damageAmountByTypeAfterSaveDamageResult(
        sourceAdjusted.damageByType,
        sourceAdjusted.saveDamageResult,
      ),
      spellCurseDamageTo(
        damageRollResolution.curseDamage,
        sourceAdjusted.target.combatantId,
      ),
    );
    const check = applyAvailableSpellDamageReduction(
      sourceAdjusted.target,
      damageAfterSave,
      spellDamageReductionRollForTarget(
        input.fillSet.spellDamageReductionRolls,
        sourceAdjusted.target,
        damageAfterSave,
      ),
    );
    if (check.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          check,
          "Spell damage reduction roll is only valid for an available target-side damage reduction.",
        ),
      );
    }
    if (check.tag === "needsHoles") {
      const _missingSpellReductionHolesLength: number =
        missingSpellReductionHoles.push(...check.holes);
      void _missingSpellReductionHolesLength;
    } else {
      const _resolvedTargetDamagesLength: number = resolvedTargetDamages.push({
        target: sourceAdjusted.target,
        ...damageTakenByTarget(
          input.input.state,
          check.target,
          check.damageByType,
        ),
        spellDamageReductionConsumption: check.consumption,
      });
      void _resolvedTargetDamagesLength;
    }
  }
  if (isReadonlyArrayNonEmpty(missingSpellReductionHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      deduplicateBattleHolesById(missingSpellReductionHoles),
    );
  }

  const concentrationSaves = resolvedTargetDamages.flatMap(
    ({ target, damageAmount }) =>
      damageLifecycleConcentrationSavingThrowHoles({
        state: stateAfterCastConcentrationBreak,
        target,
        damageAmount,
      }),
  );
  const missingConcentrationSaves: BattleOrdinaryHole[] =
    concentrationSaves.filter(
      (concentrationSave) =>
        concentrationSavingThrowFillFor(
          input.fillSet.concentrationSavingThrows,
          concentrationSave,
        ) === undefined,
    );
  if (isReadonlyArrayNonEmpty(missingConcentrationSaves)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingConcentrationSaves,
    );
  }
  const concentrationSaveIds = new Set<BattleHoleId>(
    concentrationSaves.map((concentrationSave) => concentrationSave.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.concentrationSavingThrows.some(
      (fill) => !concentrationSaveIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDispositionHoles = resolvedTargetDamages.flatMap(
    ({ target, damageAmount }) => {
      const hole = zeroHitPointReplacementDispositionHole({
        state: stateAfterCastConcentrationBreak,
        damageSourceId: input.actorId,
        target,
        damageAmount,
      });
      return hole === null ? [] : [hole];
    },
  );
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
    fills: input.fillSet.damageDispositions,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingDamageDispositionHoles: BattleOrdinaryHole[] =
    damageDispositionHoles.filter(
      (hole) =>
        damageDispositionFillFor(input.fillSet.damageDispositions, hole) ===
        undefined,
    );
  if (isReadonlyArrayNonEmpty(missingDamageDispositionHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingDamageDispositionHoles,
    );
  }
  const saveGatedConditionWithRepeatSaveChecks = resolvedTargetDamages.map(
    ({ target, damageAmount }) => {
      const holes =
        damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
          state: stateAfterCastConcentrationBreak,
          target,
          damageAmount,
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId: target.combatantId,
            }),
        });
      return damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck(
        {
          state: stateAfterCastConcentrationBreak,
          target,
          damageAmount,
          fills: fillsMatchingHoleIds(
            input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
            holes,
          ),
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId: target.combatantId,
            }),
        },
      );
    },
  );
  const invalidSaveGatedConditionWithRepeatSaveCheck =
    saveGatedConditionWithRepeatSaveChecks.find(
      (check) => check.tag === "invalid",
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (invalidSaveGatedConditionWithRepeatSaveCheck?.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      invalidSaveGatedConditionWithRepeatSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingSaveGatedConditionWithRepeatSaveHoles: BattleOrdinaryHole[] =
    saveGatedConditionWithRepeatSaveChecks.flatMap((check) =>
      check.tag === "needsHoles"
        ? check.holes.map((hole): BattleOrdinaryHole => hole)
        : [],
    );
  if (isReadonlyArrayNonEmpty(missingSaveGatedConditionWithRepeatSaveHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingSaveGatedConditionWithRepeatSaveHoles,
    );
  }
  const saveGatedConditionWithRepeatSaveHoleIds = new Set<BattleHoleId>(
    saveGatedConditionWithRepeatSaveChecks.flatMap((check) =>
      check.tag === "ok" ? check.holes.map((hole) => hole.holeId) : [],
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.some(
      (fill) => !saveGatedConditionWithRepeatSaveHoleIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "damage-triggered repeat-save condition damage repeat save fill must match a requested damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDispositionByTargetId = new Map(
    damageTargets.map((targetId) => [
      targetId,
      damageDispositionForTarget(
        damageDispositionHoles,
        input.fillSet.damageDispositions,
        targetId,
      ),
    ]),
  );
  const requireResolvedDamageTarget = (
    state: BattleState,
    targetId: BattleCreatureState["combatantId"],
  ): BattleCreatureState => {
    const target = state.combatants.get(targetId);
    /* v8 ignore start -- @preserve -- The sequential damage reducer updates combatant state in place and never removes a validated target; this guard protects the local operation if that invariant changes. */
    if (target == null) {
      throw new Error(
        "A resolved spell damage target must remain in the battle state during sequential application.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return target;
  };
  const related = resolveDamageRelationshipSequence({
    state: stateAfterCastConcentrationBreak,
    items: resolvedTargetDamages,
    application: (state, resolvedDamage) => {
      const targetId = resolvedDamage.target.combatantId;
      const currentTarget = requireResolvedDamageTarget(state, targetId);
      const concentrationLifecycleHoles =
        damageLifecycleConcentrationSavingThrowHoles({
          state,
          target: currentTarget,
          damageAmount: resolvedDamage.damageAmount,
        });
      const concentrationLifecycleFills = fillsMatchingHoleIds(
        input.fillSet.concentrationSavingThrows,
        concentrationLifecycleHoles,
      );
      const saveGatedConditionWithRepeatLifecycleHoles =
        damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
          state,
          target: currentTarget,
          damageAmount: resolvedDamage.damageAmount,
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId,
            }),
        });
      const saveGatedConditionWithRepeatLifecycleFills = fillsMatchingHoleIds(
        input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
        saveGatedConditionWithRepeatLifecycleHoles,
      );

      return resolvedSpellDamageApplication(
        state,
        {
          targetId,
          damageAmount: resolvedDamage.damageAmount,
          damageTypes: resolvedDamage.damageTypes,
          spellDamageReductionConsumption:
            resolvedDamage.spellDamageReductionConsumption,
        },
        false,
        {
          concentrationSavingThrow:
            concentrationSavingThrowFillForDamagedTarget(
              concentrationLifecycleFills,
              concentrationLifecycleHoles,
              targetId,
            ),
          linkedDefenseResistanceDamageShareConcentrationSavingThrows:
            concentrationLifecycleFills,
          saveGatedConditionDamageRepeatSave: {
            kind: "repeatSave",
            fills: saveGatedConditionWithRepeatLifecycleFills,
            occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId,
            }),
          },
          damageDisposition: damageDispositionByTargetId.get(targetId),
          damageSourceId: input.actorId,
          spatialFacts: input.fillSet.targetSpatialFacts,
          hitPointMaximumDecrease: failedSaveHitPointMaximumDecrease(
            input.invocation,
            failedTargets,
            targetId,
          ),
        },
      );
    },
    damageEventHoleId: damageRoll.holeId,
    fills: input.fillSet.damageRelationshipDecisions.receivedFills(),
    scope: {
      kind: "targets",
      targetIds: resolvedTargetDamages.map(({ target }) => target.combatantId),
    },
  });
  if (related.tag !== "ok")
    return pendingDamageRelationshipResult(related, {
      errorState: input.input.state,
      awaitState: input.input.state,
      subject: input.input.subject,
    });
  const damaged = related.state;
  const effected = applyFailedSaveSpellActiveEffects(
    damaged,
    input.actorId,
    failedTargets,
    input.invocation,
  );
  const conditioned = applySaveGatedDamageFailedSaveConditionEffects(
    effected,
    input.actorId,
    failedTargets,
    input.invocation,
    input.fillSet.abilityChoice,
    metamagicSelections.heightenedSpellTargetId,
  );
  const extended = extendSavingThrowOngoingFeatures(
    conditioned,
    input.actorId,
    selectedTargetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  const spentResources = withFailedSaveConcentrationDuration(
    resolveSaveGateDamageSpellCastResources(input, {
      state: extended,
      actorId: input.actorId,
      invocation: input.invocation,
      errorState: input.input.state,
      startConcentration: startFailedSaveConcentration,
      ...optionalProperty("actionCostOverride", input.actionCostOverride),
      ...optionalProperty("metamagicApplications", input.metamagicApplications),
    }),
    input.actorId,
    failedSaveConcentrationDuration,
    { replaceExistingSameSpellDuration: startFailedSaveConcentration },
  );
  if (spentResources.tag !== "resolved") {
    return spentResources;
  }
  return settleSaveGateDamageCast({
    input,
    state: spentResources.state,
    resolvedTargetDamages,
    failedTargets,
    objectDamages,
    objectIgnitions,
  });
}

/**
 * Whether the cast received fills that only damage answers: a damage roll,
 * damage dispositions, source damage roll penalties, and the Temporary Hit
 * Points a cantrip's damage grants.
 */
function saveGateDamageOnlyFillsReceived(
  fillSet: Parameters<typeof resolveSaveGateDamageSpellAct>[0]["fillSet"],
): boolean {
  return (
    fillSet.damageRoll !== undefined ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.sourceDamageRollPenaltyRolls.length > 0 ||
    cantripDamageTemporaryHitPointsFillsReceived(
      fillSet.cantripDamageTemporaryHitPoints,
    )
  );
}

/**
 * The rest of a save-gated damage cast once its damage is dealt and its
 * resources are spent: the Temporary Hit Points its damage grants, then the
 * failed-save forced movement or the reactions to its damage.
 */
function settleSaveGateDamageCast(cast: {
  readonly input: Parameters<typeof resolveSaveGateDamageSpellAct>[0];
  readonly state: BattleState;
  readonly resolvedTargetDamages: readonly {
    readonly target: BattleCreatureState;
    readonly damageAmount: number;
  }[];
  readonly failedTargets: readonly CombatantId[];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
}): BattleResolutionResult {
  const { input, resolvedTargetDamages } = cast;
  const granted = settleCantripDamageTemporaryHitPoints({
    state: cast.state,
    checkpointState: input.input.state,
    subject: input.input.subject,
    casterId: input.actorId,
    procedure: input.invocation.procedure,
    spellRuleFacts: input.invocation.spellRuleFacts,
    damagedCreatureIds: creaturesDealtDamage(
      resolvedTargetDamages.map(({ target, damageAmount }) => ({
        targetId: target.combatantId,
        damageAmount,
      })),
    ),
    fills: input.fillSet.cantripDamageTemporaryHitPoints,
  });
  if (granted.tag === "result") return granted.result;
  const afterDamageEvents = resolvedTargetDamages.map(
    ({ target, damageAmount }) => ({
      damageSourceId: input.actorId,
      damagedId: target.combatantId,
      damageAmount: toDamageAmount(damageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: input.fillSet.targetSpatialFacts,
        damagedId: target.combatantId,
        damageSourceId: input.actorId,
      }),
    }),
  );
  const forcedMovement = resolveFailedSaveForcedReactionMovement({
    state: granted.state,
    checkpointState: input.input.state,
    subject: input.input.subject,
    failedTargets: cast.failedTargets,
    invocation: input.invocation,
    movementFill: input.fillSet.movement,
    afterDamageEvents,
    objectDamages: cast.objectDamages,
    objectIgnitions: cast.objectIgnitions,
    ...optionalProperty(
      "handledInterruptTrigger",
      input.input.handledInterruptTrigger,
    ),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  if (forcedMovement !== null) {
    return forcedMovement;
  }
  return openAfterDamageSequenceInterruptWindow({
    state: granted.state,
    subject: input.input.subject,
    events: afterDamageEvents,
    objectDamages: cast.objectDamages,
    objectIgnitions: cast.objectIgnitions,
    droppedObjects: [],
    handledInterruptTrigger: input.input.handledInterruptTrigger,
  });
}

function saveGateDamageTargetFillContradiction(input: {
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
}): boolean {
  return (
    input.invocation.targeting.kind !== "singleCombatant" &&
    input.fillSet.targetId !== undefined
  );
}

function applySaveGatedDamageFailedSaveConditionEffects(
  state: BattleState,
  actorId: CombatantId,
  failedTargets: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >,
  abilityChoice: Extract<SpellFillSet, { readonly tag: "ok" }>["abilityChoice"],
  heightenedSpellTargetId: CombatantId | undefined,
): BattleState {
  return invocation.failedSaveConditionEffects.reduce((nextState, effect) => {
    const selected = selectFailedSaveConditionEffect(effect, null);
    return selected.tag !== "selected"
      ? nextState
      : applyFailedSaveSpellConditionEffects(
          nextState,
          actorId,
          failedTargets,
          invocation,
          selected.effect,
          abilityChoice,
          heightenedSpellTargetId,
        );
  }, state);
}

function withObjectIgnitions(
  result: BattleResolutionResult,
  objectIgnitions: readonly BattleObjectIgnitionOutcome[],
): BattleResolutionResult {
  if (result.tag !== "resolved" || objectIgnitions.length === 0) {
    return result;
  }
  return {
    ...result,
    objectIgnitions: [...(result.objectIgnitions ?? []), ...objectIgnitions],
  };
}

function potentCantripSaveDamageResultForOutcome(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly savingThrowSucceeded: boolean;
  readonly protectedTargetIds: readonly CombatantId[];
}): SaveDamageResult {
  const baseResult = saveGateDamageResultForOutcome(
    input.state,
    input.targetId,
    input.invocation,
    input.savingThrowSucceeded,
    input.protectedTargetIds,
  );
  if (
    !input.savingThrowSucceeded ||
    baseResult !== "none" ||
    input.protectedTargetIds.includes(input.targetId)
  ) {
    return baseResult;
  }
  const actor = input.state.combatants.get(input.actorId);
  const target = input.state.combatants.get(input.targetId);
  return potentCantripAppliesToSuccessfulSave({
    actor,
    target,
    invocation: input.invocation,
  })
    ? "half"
    : baseResult;
}

function potentCantripAppliesToSuccessfulSave(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly target: BattleCreatureState | undefined;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
}): boolean {
  return (
    input.target !== undefined &&
    spellOutcomeHalfDamageApplies({
      caster: input.actor,
      event: "savingThrowSucceeded",
      spell: input.invocation,
    })
  );
}

type SpellConcentrationDurationEffectTemplate = Extract<
  BattleSourcedEffectOccurrenceTemplate,
  { readonly kind: "spellConcentrationDuration" }
>;

function failedSaveConcentrationDurationEffect(input: {
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
}): SpellConcentrationDurationEffectTemplate | null {
  if (input.invocation.spellRuleFacts.duration.kind !== "concentration") {
    return null;
  }
  const durationTicks = elapsedTimeTicksFromTimeSpanDuration(
    input.invocation.spellRuleFacts.duration.upTo,
  );
  if (Result.isFailure(durationTicks)) {
    return null;
  }
  return {
    kind: "spellConcentrationDuration",
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    sourceCombatantId: input.actorId,
    expiresAt: {
      kind: "concentration",
      combatantId: input.actorId,
      durationTicks: durationTicks.success,
    },
  };
}

function withFailedSaveConcentrationDuration(
  result: BattleResolutionResult,
  actorId: CombatantId,
  effect: SpellConcentrationDurationEffectTemplate | null,
  options: { readonly replaceExistingSameSpellDuration: boolean } = {
    replaceExistingSameSpellDuration: true,
  },
): BattleResolutionResult {
  if (result.tag !== "resolved" || effect === null) {
    return result;
  }
  const actor = result.state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- A resolved spell state preserves the validated caster combatant; this guard protects the concentration projection if a future reducer permits removal. */
  if (actor === undefined) {
    return result;
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: actor,
    effect,
  });
  const state = {
    ...result.state,
    combatants: new Map(result.state.combatants).set(actorId, {
      ...allocation.owner,
      activeEffects: [
        ...(options.replaceExistingSameSpellDuration
          ? allocation.owner.activeEffects.filter(
              (candidate) =>
                candidate.kind !== "spellConcentrationDuration" ||
                candidate.sourceProcedureRef !== effect.sourceProcedureRef ||
                candidate.sourceCombatantId !== effect.sourceCombatantId,
            )
          : allocation.owner.activeEffects),
        allocation.effect,
      ],
    }),
  };
  return { ...result, state, snapshot: snapshotBattle(state) };
}

function resolveSaveGateDamageSpellCastResources(
  input: { readonly spendsCastResources?: boolean },
  resourceInput: Parameters<typeof spendSpellCastResources>[0],
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  if (input.spendsCastResources === false) {
    return {
      tag: "resolved",
      state: resourceInput.state,
      snapshot: snapshotBattle(resourceInput.state),
    };
  }
  return spendSpellCastResources(resourceInput);
}

const canMove = (hole: ReturnType<typeof readiedMovementHole>): boolean =>
  hole.speedKinds.some(
    ({ movementBudgetFeet }) => Number(movementBudgetFeet) > 0,
  );

/**
 * A target that hasn't been given a route is asked for one. One that can't get
 * away, because it can't move or has nowhere to go, spends its Reaction where
 * it stands.
 */
function resolveForcedReactionMovementWithoutRoute(
  input: Parameters<typeof resolveFailedSaveForcedReactionMovement>[0],
  targetId: CombatantId,
  movementHole: ReturnType<typeof readiedMovementHole>,
): BattleResolutionResult {
  if (canMove(movementHole) && input.movementFill === undefined) {
    return needsHolesResult(input.checkpointState, input.subject, [
      { ...movementHole, acceptsNotTaken: true },
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!canMove(movementHole) && input.movementFill !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Failed-save forced reaction movement is unavailable when the failed target cannot move.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return openAfterDamageSequenceInterruptWindow({
    state: spendReaction(input.state, targetId),
    subject: input.subject,
    events: input.afterDamageEvents,
    objectDamages: input.objectDamages,
    objectIgnitions: input.objectIgnitions,
    droppedObjects: [],
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
}

function resolveFailedSaveForcedReactionMovement(input: {
  readonly state: BattleState;
  /**
   * The battle before the cast. The answer about the route resolves the cast
   * again from its start, so this is what the question keeps, not the damage.
   */
  readonly checkpointState: BattleState;
  readonly subject:
    | ActionSpellBattleResolutionInput["subject"]
    | BonusActionSpellBattleResolutionInput["subject"];
  readonly failedTargets: readonly CombatantId[];
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly movementFill: Extract<
    SpellFillSet,
    { readonly tag: "ok" }
  >["movement"];
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult | null {
  const forcedMovementRider = input.invocation.failedSavePostDamageRiders.find(
    (rider) => rider.kind === "forcedReactionMovement",
  );
  if (forcedMovementRider === undefined) {
    return input.movementFill === undefined
      ? null
      : invalidResult(
          input.state,
          "invalidFill",
          "Forced movement fill does not match this spell.",
        );
  }
  const [targetId] = input.failedTargets;
  if (targetId === undefined) {
    return input.movementFill === undefined
      ? null
      : invalidResult(
          input.state,
          "invalidFill",
          "Failed-save forced reaction movement is only valid after a failed save.",
        );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.failedTargets.length > 1) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Failed-save forced reaction movement requires exactly one failed target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const target = input.state.combatants.get(targetId);
  if (!combatantCanTakeReactions(input.state, target)) {
    return input.movementFill === undefined
      ? null
      : invalidResult(
          input.state,
          "invalidFill",
          "Failed-save forced reaction movement is unavailable when the failed target has no Reaction.",
        );
  }
  // The spell sends the target away from its caster, so a target Frightened of
  // the caster owes no fact about it.
  const casterId = input.subject.actorId;
  const movementHole = readiedMovementHole(
    input.state,
    targetId,
    input.battleObserverSenses,
    casterId,
  );
  if (input.movementFill?.kind !== "movement" || !canMove(movementHole)) {
    return resolveForcedReactionMovementWithoutRoute(
      input,
      targetId,
      movementHole,
    );
  }
  const parsedMovement = parseBattleMovement(
    input.state,
    targetId,
    input.movementFill,
    {
      kind: "budgetedMovement",
      movementBudgetFeet: readiedMovementBudgetForActor(
        input.state,
        targetId,
        input.movementFill.value.speedKind,
      ),
      spendsTurnMovement: false,
      frightenedLimit: { kind: "check", fleesFromId: casterId },
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (parsedMovement.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(input.state, "invalidFill", parsedMovement.message);
  }
  /* v8 ignore stop -- @preserve */
  const stateAfterReactionSpend = spendReaction(input.state, targetId);
  const damageBefore = {
    events: input.afterDamageEvents,
    objectDamages: input.objectDamages,
    objectIgnitions: input.objectIgnitions,
    droppedObjects: [],
  };
  const reactionWindow = openOpportunityAttackWindow({
    state: input.state,
    windowState: stateAfterReactionSpend,
    movement: parsedMovement.movement,
    continuation: {
      kind: "movementThenAfterDamageSequence",
      subject: input.subject,
      movement: parsedMovement.movement,
      ...damageBefore,
    },
    battleObserverSenses: input.battleObserverSenses,
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
  if (reactionWindow !== null) return reactionWindow;
  return resolveWalkAfterSpellDamage({
    state: stateAfterReactionSpend,
    subject: input.subject,
    movement: {
      ...parsedMovement.movement,
      completion: { kind: "afterDamageSequence", ...damageBefore },
    },
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
  });
}

/**
 * The walk that the spell sends its target on. The spell is cast by now, so the
 * walk asks its questions by itself.
 */
function resolveWalkAfterSpellDamage({
  handledInterruptTrigger,
  ...walk
}: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly movement: BattleMovementBeforeAfterDamage;
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const walked = resolveMoveAfterMovement({
    ...walk,
    remainingFills: [],
    moveDamageRoute: MoveDamageRoute.native,
  });
  if (!asksOfPausedWalk(walked)) return walked;
  return {
    ...walked,
    state: {
      ...walked.state,
      subjectResolutionPhase: {
        kind: "subjectContinuation",
        subject: walked.frontier.replaySubject,
        ...optionalProperty("handledInterruptTrigger", handledInterruptTrigger),
        admittedMovement: walk.movement,
      },
    },
    checkpointBoundary: DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
  };
}

export function resolveSaveGateConditionSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedCondition" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  readonly spendsCastResources?: boolean;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.targetId !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate condition spells use saving throw outcome fills, not a single-target fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.invocation.targeting.kind === "targetList") {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!isTargetListSpellInvocation(input.invocation)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Save-gate condition spell target-list shape is unsupported.",
      );
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fillSet.targetId !== undefined) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Multi-target save-gate condition spells require a target list.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (input.fillSet.targetList === undefined) {
      return needsHolesResult(input.input.state, input.input.subject, [
        spellTargetListHole(input.input.state, input.actorId, input.invocation),
      ]);
    }
    const targetListValidation = validateSpellTargetList(
      input.input.state,
      input.actorId,
      input.invocation,
      input.fillSet.targetList.targetIds,
      input.fillSet.targetList.spatialFacts,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (targetListValidation !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        targetListValidation,
      );
    }
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate condition spells do not use attack or damage fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const selectedEffect = selectFailedSaveConditionEffect(
    input.invocation.effect,
    input.fillSet.conditionChoice ?? null,
  );
  if (selectedEffect.tag === "needsConditionChoice") {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellConditionChoiceHole({
        ...input.invocation,
        effect: selectedEffect.effect,
      }),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selectedEffect.tag === "invalidConditionChoice") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      selectedEffect.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: input.fillSet.targetId,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      relationshipFacts: input.fillSet.targetList?.relationshipFacts ?? [],
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: input.fillSet.targetId,
    targetListIds: input.fillSet.targetList?.targetIds,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */

  const selectedTargetIds = savingThrowValidation.success.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }

  const resourced =
    input.spendsCastResources === false
      ? ({ tag: "resolved", state: input.input.state } as const)
      : spendSpellCastResources({
          state: input.input.state,
          actorId: input.actorId,
          invocation: input.invocation,
          errorState: input.input.state,
          ...optionalProperty("actionCostOverride", input.actionCostOverride),
          ...optionalProperty(
            "metamagicApplications",
            input.metamagicApplications,
          ),
        });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  return resolveFailedSaveConditionEffects({
    cast: input,
    state: resourced.state,
    failedTargets,
    selectedTargetIds,
    effect: selectedEffect.effect,
    heightenedSpellTargetId: metamagicSelections.heightenedSpellTargetId,
  });
}

/** What the failed saves do, once the casting has spent its resources. */
function resolveFailedSaveConditionEffects(input: {
  readonly cast: Parameters<typeof resolveSaveGateConditionSpellAct>[0];
  readonly state: BattleState;
  readonly failedTargets: readonly CombatantId[];
  readonly selectedTargetIds: readonly CombatantId[];
  readonly effect: SpellSelectedFailedSaveConditionEffect;
  readonly heightenedSpellTargetId: CombatantId | undefined;
}): BattleResolutionResult {
  const { cast, state, failedTargets } = input;
  const dropped =
    cast.invocation.effect.kind === "dropHeldAndDashAway"
      ? resolveSpellForcedDrop({
          state,
          source: {
            kind: "spell",
            sourceCombatantId: cast.actorId,
            sourceProcedureRef: cast.invocation.sourceProcedureRef,
          },
          targetIds: failedTargets,
          fills: cast.input.fills,
        })
      : ({
          tag: "resolved",
          state,
          droppedObjects: [],
        } as const);
  if (dropped.tag === "needsHoles") {
    return needsHolesResult(
      cast.input.state,
      cast.input.subject,
      dropped.holes,
    );
  }
  if (dropped.tag === "invalid") {
    return invalidResult(cast.input.state, "invalidFill", dropped.message);
  }
  const effected = applyFailedSaveSpellConditionEffects(
    dropped.state,
    cast.actorId,
    failedTargets,
    cast.invocation,
    input.effect,
    undefined,
    input.heightenedSpellTargetId,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    cast.actorId,
    input.selectedTargetIds,
    cast.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
    ...nonEmptyArrayProperty("droppedObjects", dropped.droppedObjects),
  };
}

export function resolveSaveGateConditionImmunitySpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedConditionImmunity" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.targetId !== undefined ||
    input.fillSet.targetList !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate condition-immunity spells use area Saving Throw outcome fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate condition-immunity spells do not use attack or damage fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: undefined,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetTypeValidation = validateSaveGatedConditionImmunityTargets(
    input.input.state,
    savingThrowValidation.success.outcomes.map((outcome) => outcome.targetId),
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetTypeValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      targetTypeValidation,
    );
  }
  /* v8 ignore stop -- @preserve */

  const selectedTargetIds = savingThrowValidation.success.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }

  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applySaveGatedConditionImmunityEffects(
    resourced.state,
    input.actorId,
    failedTargets,
    input.invocation,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    selectedTargetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function validateSaveGatedConditionImmunityTargets(
  state: BattleState,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedConditionImmunity" }
  >,
): string | null {
  return targetIds.every((targetId) => {
    const target = state.combatants.get(targetId);
    const targetCreatureType =
      target === undefined ? null : battleCreatureType(target);
    return (
      targetCreatureType !== null &&
      invocation.targetCreatureTypes.includes(targetCreatureType)
    );
  })
    ? null
    : "emotion-suppression area condition-immunity branch affects only Humanoids.";
}

type ChosenOption =
  | {
      readonly tag: "chosen";
      readonly option: BattleCompelledBehaviorOption;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/** Asks the caster for the option, or reads the one they picked. */
function chosenCompelledBehaviorOption(
  input: Pick<
    Parameters<typeof resolveCompelledNextTurnBehaviorSpellAct>[0],
    "input" | "invocation" | "fillSet"
  >,
): ChosenOption {
  const { state, subject } = input.input;
  const option = input.fillSet.compelledBehaviorOptionChoice;
  const hole = compelledBehaviorOptionChoiceHole(input.invocation);
  if (option === undefined)
    return { tag: "result", result: needsHolesResult(state, subject, [hole]) };
  return hole.choices.includes(option)
    ? { tag: "chosen", option }
    : {
        tag: "result",
        result: invalidResult(
          state,
          "invalidFill",
          "Compelled-behavior option choice must be one of the options the spell offers.",
        ),
      };
}

export function resolveCompelledNextTurnBehaviorSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "compelledNextTurnBehavior" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  const targetHole = spellTargetListHole(
    input.input.state,
    input.actorId,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.targetId !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "CompelledNextTurnBehavior requires a target list.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.targetList === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      targetHole,
    ]);
  }
  const targetListValidation = validateSpellTargetList(
    input.input.state,
    input.actorId,
    input.invocation,
    input.fillSet.targetList.targetIds,
    input.fillSet.targetList.spatialFacts,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetListValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      targetListValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const chosen = chosenCompelledBehaviorOption(input);
  if (chosen.tag === "result") return chosen.result;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "CompelledNextTurnBehavior does not use attack, damage, or Concentration fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      compelledBehaviorOption: chosen.option,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: input.fillSet.targetList.targetIds,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */

  const selectedTargetIds = savingThrowValidation.success.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }

  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applyCompelledNextTurnBehaviorEffects(
    resourced.state,
    input.actorId,
    failedTargets,
    input.invocation,
    chosen.option,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    selectedTargetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

export function resolveSaveGateAttackRollAdvantageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedAttackRollAdvantage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.targetId !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate attack-roll advantage spells use saving throw outcome fills, not a single-target fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Save-gate attack-roll advantage spells do not use attack or damage fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: undefined,
    metamagicSelections,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered save-gate holes or current spell constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */

  const selectedTargetIds = savingThrowValidation.success.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const saveFailedReactionWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    failedTargets,
  );
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }

  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applyFailedSaveAttackRollAdvantageEffects(
    resourced.state,
    input.actorId,
    failedTargets,
    savingThrowValidation.success.area,
    input.invocation,
  );
  const nextState = extendSavingThrowOngoingFeatures(
    effected,
    input.actorId,
    selectedTargetIds,
    input.fillSet.savingThrowRelationshipFacts,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

type SavingThrowValidationInvocation = Parameters<
  typeof spellSavingThrowOutcomeHole
>[2];

type SavingThrowSelectionValidationContext = {
  readonly state: BattleState;
  readonly metamagicSelections: SaveMetamagicSelections;
};

function validateRollModifierSavingThrowOutcomeIdentities(input: {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly state: BattleState;
}): string | null {
  const seenTargets = new Set<CombatantId>();
  for (const outcome of input.outcomes) {
    if (!input.state.combatants.has(outcome.targetId)) {
      return "Save-gated roll modifier spell target must be a combatant in this battle.";
    }
    if (seenTargets.has(outcome.targetId)) {
      return "Save-gated roll modifier spell Saving Throw outcomes must not duplicate targets.";
    }
    const _seenTargets: typeof seenTargets = seenTargets.add(outcome.targetId);
    void _seenTargets;
  }
  return null;
}

function validateRollModifierSavingThrowOutcomes(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly invocation: Extract<
    SavingThrowValidationInvocation,
    { readonly procedure: "rollModifier" }
  >;
  readonly state: BattleState;
}): string | null {
  const outcomes = input.value.outcomes;
  if (outcomes.length === 0) {
    return "Save-gated roll modifier spell must include at least one target Saving Throw outcome.";
  }
  if ("area" in input.value) {
    return "Save-gated roll modifier spell outcomes must not include area facts.";
  }
  const identityIssue = validateRollModifierSavingThrowOutcomeIdentities({
    outcomes,
    state: input.state,
  });
  if (identityIssue !== null) {
    return identityIssue;
  }
  if (input.invocation.targeting.kind === "selfAndChosenLegalTargets") {
    return null;
  }
  if (
    input.invocation.targeting.maxTargets === "allLegalTargets" ||
    outcomes.length <= input.invocation.targeting.maxTargets
  ) {
    return null;
  }
  return "Save-gated roll modifier spell Saving Throw outcomes exceed the selected spell's target count.";
}

function validateSingleCombatantSavingThrowOutcomes(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly targetId: CombatantId | undefined;
  readonly context: SavingThrowSelectionValidationContext;
}): string | null {
  const outcomes = input.value.outcomes;
  if (outcomes.length === 0) {
    return "Save-gate spell must include at least one affected target Saving Throw outcome.";
  }
  if ("area" in input.value) {
    return "Single-target save-gate spell outcomes must not include area facts.";
  }
  if (input.targetId === undefined) {
    return "Single-target save-gate spell requires one target before Saving Throw outcomes.";
  }
  if (outcomes.length !== 1 || outcomes[0]?.targetId !== input.targetId) {
    return "Single-target save-gate spell Saving Throw outcome must match the selected target.";
  }
  if (!input.context.state.combatants.has(input.targetId)) {
    return "Save-gate spell target must be a combatant in this battle.";
  }
  return validateProtectedCreatureOutcomes({
    outcomes,
    allowedTargetIds: new Set([input.targetId]),
    metamagicSelections: input.context.metamagicSelections,
  });
}

function validateTargetListSavingThrowOutcomeIdentities(input: {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly state: BattleState;
  readonly selectedTargets: ReadonlySet<CombatantId>;
}): string | null {
  const seenTargets = new Set<CombatantId>();
  for (const outcome of input.outcomes) {
    if (!input.selectedTargets.has(outcome.targetId)) {
      return "Target-list save-gate spell Saving Throw outcomes must match the selected targets.";
    }
    if (!input.state.combatants.has(outcome.targetId)) {
      return "Target-list save-gate spell target must be a combatant in this battle.";
    }
    if (seenTargets.has(outcome.targetId)) {
      return "Target-list save-gate spell Saving Throw outcomes must not duplicate targets.";
    }
    const _seenTargets: typeof seenTargets = seenTargets.add(outcome.targetId);
    void _seenTargets;
  }
  return null;
}

type TargetListSavingThrowTargeting = Extract<
  SpellSavingThrowTargeting,
  { readonly kind: "targetList" }
>;

function targetCountFitsTargetList(
  count: number,
  { minTargets, maxTargets }: TargetListSavingThrowTargeting,
): boolean {
  return (
    count >= minTargets &&
    (maxTargets === "allLegalTargets" || count <= maxTargets)
  );
}

function validateTargetListSavingThrowOutcomes(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly targeting: TargetListSavingThrowTargeting;
  readonly targetListIds: readonly CombatantId[] | undefined;
  readonly context: SavingThrowSelectionValidationContext;
}): string | null {
  if ("area" in input.value) {
    return "Target-list save-gate spell outcomes must not include area facts.";
  }
  if (input.targetListIds === undefined) {
    return "Target-list save-gate spell requires target choices before Saving Throw outcomes.";
  }
  const outcomes = input.value.outcomes;
  if (outcomes.length === 0) {
    return "Target-list save-gate spell must include at least one target Saving Throw outcome.";
  }
  if (!targetCountFitsTargetList(input.targetListIds.length, input.targeting)) {
    return "Target-list save-gate spell target count is outside the selected spell's target count.";
  }
  if (outcomes.length !== input.targetListIds.length) {
    return "Target-list save-gate spell Saving Throw outcomes exceed the selected spell's target count.";
  }
  const selectedTargets = new Set(input.targetListIds);
  const identityIssue = validateTargetListSavingThrowOutcomeIdentities({
    outcomes,
    state: input.context.state,
    selectedTargets,
  });
  if (identityIssue !== null) {
    return identityIssue;
  }
  return validateProtectedCreatureOutcomes({
    outcomes,
    allowedTargetIds: selectedTargets,
    metamagicSelections: input.context.metamagicSelections,
  });
}

function savingThrowOutcomeResult<
  Value extends BattleSpellSavingThrowOutcomeValue,
>(value: Value, issue: string | null): Result.Result<Value, string> {
  return issue === null ? Result.succeed(value) : Result.fail(issue);
}

type SavingThrowOutcomeInput<Invocation = SavingThrowValidationInvocation> = {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly invocation: Invocation;
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId | undefined;
  readonly targetListIds?: readonly CombatantId[] | undefined;
  readonly metamagicSelections: SaveMetamagicSelections;
  readonly options?:
    | { readonly selfOriginAreaAnchorId?: CombatantId }
    | undefined;
};

/** Why a save-gate spell's area can't start where the table says it does. */
function saveGateAreaOriginIssue({
  area,
  targeting,
  state,
  actorId,
  targetId,
  options = {},
}: Pick<
  SavingThrowOutcomeInput,
  "state" | "actorId" | "targetId" | "options"
> & {
  readonly area: BattleSpellAreaChoice;
  readonly targeting: ReturnType<typeof spellSavingThrowTargeting>;
}): string | null {
  if (targeting.kind === "primaryTargetOriginEmanation")
    return primaryTargetBurstAreaIssue(state, area, targetId);
  const origin = admitSpellAreaOrigin(state, area);
  if (Result.isFailure(origin)) return origin.failure;
  const shape = SELF_ORIGIN_AREA_SHAPES.get(targeting.kind);
  return shape === undefined ||
    spellAreaOriginMatchesCombatant(
      origin.success,
      options.selfOriginAreaAnchorId ?? actorId,
    )
    ? null
    : `Self-origin ${shape} save-gate spell area must originate from the caster.`;
}

const SELF_ORIGIN_AREA_SHAPES: ReadonlyMap<
  ReturnType<typeof spellSavingThrowTargeting>["kind"],
  string
> = new Map([
  ["selfOriginCone", "Cone"],
  ["selfOriginCube", "Cube"],
  ["selfOriginLine", "Line"],
]);

export function resolveSavingThrowOutcomes(
  input: SavingThrowOutcomeInput<
    Extract<
      SavingThrowValidationInvocation,
      { readonly procedure: "persistentAreaSaveCondition" }
    >
  >,
): Result.Result<PersistentAreaSaveConditionSavingThrowOutcomeValue, string>;
export function resolveSavingThrowOutcomes(
  input: SavingThrowOutcomeInput<
    Extract<
      SavingThrowValidationInvocation,
      {
        readonly procedure:
          | "stagedSaveCondition"
          | "saveGatedAttackRollAdvantage";
      }
    >
  >,
): Result.Result<AreaSavingThrowOutcomeValue, string>;
export function resolveSavingThrowOutcomes(
  input: SavingThrowOutcomeInput,
): Result.Result<BattleSpellSavingThrowOutcomeValue, string>;
export function resolveSavingThrowOutcomes(
  input: SavingThrowOutcomeInput,
): Result.Result<BattleSpellSavingThrowOutcomeValue, string> {
  const {
    value,
    invocation,
    state,
    actorId,
    targetId,
    targetListIds,
    metamagicSelections,
  } = input;

  const outcomes = value.outcomes;
  if (invocation.procedure === "rollModifier") {
    const issue = validateRollModifierSavingThrowOutcomes({
      value,
      invocation,
      state,
    });
    return savingThrowOutcomeResult(value, issue);
  }
  const targeting = spellSavingThrowTargeting(invocation);
  if (invocation.procedure === "stagedSaveCondition") {
    return validateStagedSaveConditionSavingThrowOutcomes({
      value,
      state,
    });
  }
  const selectionValidationContext: SavingThrowSelectionValidationContext = {
    state,
    metamagicSelections,
  };
  if (invocation.procedure === "persistentAreaSaveCondition") {
    return validatePersistentAreaSaveConditionSavingThrowOutcomes({
      value,
      context: selectionValidationContext,
    });
  }
  if (targeting.kind === "singleCombatant") {
    const issue = validateSingleCombatantSavingThrowOutcomes({
      value,
      targetId,
      context: selectionValidationContext,
    });
    return savingThrowOutcomeResult(value, issue);
  }
  if (targeting.kind === "targetList") {
    const issue = validateTargetListSavingThrowOutcomes({
      value,
      targeting,
      targetListIds,
      context: selectionValidationContext,
    });
    return savingThrowOutcomeResult(value, issue);
  }
  /* v8 ignore start -- @preserve -- The public save-gate fill adapter rejects area-less values before this reducer validator; keep this defensive fallback for internal callers. */
  if (!("area" in value)) {
    return Result.fail(
      `Save-gate spell Saving Throw outcomes require area facts for ${targeting.kind}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    "kind" in value.area &&
    value.area.kind === "persistentAreaSaveConditionArea"
  ) {
    return Result.fail(
      "Ground-area prone-hazard facts are only valid for the ground-area prone-hazard profile.",
    );
  }
  if (
    "kind" in value.area &&
    value.area.kind === "directionalPersistentAreaArea"
  ) {
    if (invocation.procedure !== "directionalPersistentArea") {
      return Result.fail(
        "Directional persistent-line area facts are only valid for the directional persistent-line profile.",
      );
    }
  }
  if (
    "kind" in value.area &&
    value.area.kind === "saveGatedTurnConstraintBundleArea"
  ) {
    if (invocation.procedure !== "saveGatedTurnConstraintBundle") {
      return Result.fail(
        "Turn-hindering area facts are only valid for the turn-hindering profile.",
      );
    }
  }
  if ("stagedConditionAutomaticSuccessFacts" in value.area) {
    return Result.fail(
      "Hit-point-budget condition non-sleeper facts are only valid for its target admission.",
    );
  }
  if (
    "kind" in value.area &&
    value.area.kind === "saveGatedTargetProjectionArea"
  ) {
    if (invocation.procedure !== "saveGatedAttackRollAdvantage") {
      return Result.fail(
        "Visibility-granting object-area facts are only valid for the visibility-granting profile.",
      );
    }
    /* v8 ignore start -- @preserve -- The typed save-gated attack-advantage procedure admits this area shape only for its corresponding execution facts; this defensive cross-check has no public counterexample. */
    if (
      !saveGatedAttackRollAdvantageInvocationIsVisibilityGrantingArea(
        invocation,
      )
    ) {
      return Result.fail(
        "Visibility-granting object-area facts are only valid for the visibility-granting profile.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const affectedObjects = new Set(value.area.affectedObjectIds);
    if (affectedObjects.size !== value.area.affectedObjectIds.length) {
      return Result.fail(
        "Visibility-granting area affected objects must not duplicate object ids.",
      );
    }
  }
  const originIssue = saveGateAreaOriginIssue({
    ...input,
    area: value.area,
    targeting,
  });
  if (originIssue !== null) return Result.fail(originIssue);
  const affectedTargets = new Set(value.area.affectedTargetIds);
  if (affectedTargets.size !== value.area.affectedTargetIds.length) {
    return Result.fail(
      "Save-gate spell area affected targets must not duplicate targets.",
    );
  }
  if (
    targeting.kind === "pointOriginCubeExcludingCaster" &&
    affectedTargets.has(actorId)
  ) {
    return Result.fail(
      "Restraining ground-area affected targets must exclude the caster.",
    );
  }
  if (
    "kind" in value.area &&
    value.area.kind === "selfOriginCubePushArea" &&
    (!("postSaveAreaEffect" in invocation) ||
      invocation.postSaveAreaEffect?.kind !== "selfOriginCubePush")
  ) {
    return Result.fail(
      "Forced-movement cube-burst push facts are only valid for the forced-movement cube-burst profile.",
    );
  }
  if (
    "kind" in value.area &&
    value.area.kind === "pointOriginSphereSaveDamageArea" &&
    (!("postSaveAreaEffect" in invocation) ||
      invocation.postSaveAreaEffect?.kind !== "areaObjectIgnition")
  ) {
    return Result.fail(
      "Object-igniting spherical-burst facts are only valid for the object-igniting spherical-burst profile.",
    );
  }
  if (
    "kind" in value.area &&
    value.area.kind === "pointOriginSphereObjectDamageArea" &&
    (!("postSaveAreaEffect" in invocation) ||
      invocation.postSaveAreaEffect?.kind !== "areaObjectDamage")
  ) {
    return Result.fail(
      "Object-affecting thunder-burst facts are only valid for the object-affecting thunder-burst profile.",
    );
  }
  for (const targetId of affectedTargets) {
    if (!state.combatants.has(targetId)) {
      return Result.fail(
        "Save-gate spell area affected target must be a combatant in this battle.",
      );
    }
  }
  const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
    state,
    source: SPELL_MAGICAL_EFFECT_SOURCE,
    targetIds: value.area.affectedTargetIds,
  });
  if (antimagicInterdiction !== null) {
    return Result.fail(antimagicInterdiction);
  }
  const seenTargets = new Set<CombatantId>();
  for (const outcome of outcomes) {
    const targetId = outcome.targetId;
    if (!affectedTargets.has(targetId)) {
      return Result.fail(
        "Save-gate spell Saving Throw outcomes must match the table-supplied area affected targets.",
      );
    }
    if (seenTargets.has(targetId)) {
      return Result.fail(
        "Save-gate spell Saving Throw outcomes must not duplicate targets.",
      );
    }
    const _seenTargets: typeof seenTargets = seenTargets.add(targetId);
    void _seenTargets;
  }
  if (seenTargets.size !== affectedTargets.size) {
    return Result.fail(
      "Save-gate spell Saving Throw outcomes must cover every table-supplied area affected target.",
    );
  }
  const issue = validateProtectedCreatureOutcomes({
    outcomes,
    allowedTargetIds: affectedTargets,
    metamagicSelections,
  });
  return savingThrowOutcomeResult(value, issue);
}

function validateProtectedCreatureOutcomes(input: {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly allowedTargetIds: ReadonlySet<CombatantId>;
  readonly metamagicSelections: SaveMetamagicSelections;
}): string | null {
  const withoutRoll = new Set(
    input.outcomes
      .filter((outcome) => outcome.withoutRoll === true)
      .map((outcome) => outcome.targetId),
  );
  // The choice came before the area: a creature outside it needed no
  // protection, and the cast goes on (ASSUMPTIONS A164).
  const rolling = saveProtectedTargetIds(input.metamagicSelections).find(
    (targetId) =>
      input.allowedTargetIds.has(targetId) && !withoutRoll.has(targetId),
  );
  return rolling === undefined
    ? null
    : `The caster's Careful Spell or Sculpt Spells protects ${rolling}, which succeeds on the saving throw without rolling: give its outcome withoutRoll true.`;
}

function saveGatedDamageSpellCastTargetIds(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): readonly CombatantId[] {
  if (fillSet.targetId !== undefined) {
    return [fillSet.targetId];
  }
  if (fillSet.savingThrowOutcomes === undefined) {
    return [];
  }
  if ("area" in fillSet.savingThrowOutcomes) {
    return fillSet.savingThrowOutcomes.area.affectedTargetIds;
  }
  /* v8 ignore start -- @preserve -- The cast interrupt frame is built before outcome validation; this non-area fallback preserves the precise later invalid-fill result for a malformed direct caller, while admitted non-single save-gated profiles supply area facts. */
  return fillSet.savingThrowOutcomes.outcomes.map(
    (outcome) => outcome.targetId,
  );
  /* v8 ignore stop -- @preserve */
}

// The post-save area effect whose area facts the fill carries. Ice Storm's
// Difficult Terrain is the table's, so its fill carries none, like a spell
// with no post-save area effect.
function postSaveAreaEffectWithAreaFacts(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >,
):
  | Exclude<SpellPostSaveAreaEffect, { readonly kind: "areaDifficultTerrain" }>
  | undefined {
  const effect = invocation.postSaveAreaEffect;
  return effect?.kind === "areaDifficultTerrain" ? undefined : effect;
}

function validatePostSaveAreaEffect(input: {
  readonly area: BattleSpellAreaChoice | undefined;
  readonly failedTargetIds: readonly CombatantId[];
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
}): string | null {
  const effect = postSaveAreaEffectWithAreaFacts(input.invocation);
  if (effect === undefined) {
    /* v8 ignore start -- @preserve -- Malformed post-save area fill: discovery only requests Fireball, Shatter, or Thunderwave area facts when the invocation owns the matching post-save effect. These branches reject caller-mutated cross-spell facts. */
    if (input.area !== undefined && "kind" in input.area) {
      if (input.area.kind === "pointOriginSphereSaveDamageArea") {
        return "Object-igniting spherical-burst facts are only valid for the object-igniting spherical-burst profile.";
      }
      if (input.area.kind === "pointOriginSphereObjectDamageArea") {
        return "Object-affecting thunder-burst facts are only valid for the object-affecting thunder-burst profile.";
      }
      return "Forced-movement cube-burst push facts are only valid for the forced-movement cube-burst profile.";
    }
    /* v8 ignore stop -- @preserve */
    return null;
  }
  if (effect.kind === "areaObjectIgnition") {
    return validateObjectIgnitingSphericalBurstAreaEffect(input.area);
  }
  if (effect.kind === "selfOriginCubePush") {
    return validateForcedMovementCubeBurstAreaEffect({
      area: input.area,
      failedTargetIds: input.failedTargetIds,
      effect,
    });
  }
  if (effect.kind === "areaObjectDamage") {
    return validateObjectAffectingThunderBurstAreaEffect(input.area);
  }
  /* v8 ignore start -- @preserve -- The post-save area-effect union is exhausted above; widening it without a validator arm fails compilation at this assignment. */
  const exhaustive: never = effect;
  return exhaustive;
  /* v8 ignore stop -- @preserve */
}

function validateObjectIgnitingSphericalBurstAreaEffect(
  area: BattleSpellAreaChoice | undefined,
): string | null {
  if (area === undefined || area.kind !== "pointOriginSphereSaveDamageArea") {
    return "object-igniting spherical burst requires caller-supplied object ignition area facts.";
  }
  const objectIds = new Set<string>();
  for (const fact of area.objectIgnitionFacts) {
    /* v8 ignore start -- @preserve -- Malformed Fireball object witness: the table adapter emits each object identity once, so this rejects only a caller-mutated duplicate. */
    if (objectIds.has(fact.objectId)) {
      return "object-igniting spherical burst object ignition facts must not duplicate objects.";
    }
    /* v8 ignore stop -- @preserve */
    const _objectIds: typeof objectIds = objectIds.add(fact.objectId);
    void _objectIds;
  }
  return null;
}

function postSaveAreaObjectIgnitions(input: {
  readonly actorId: CombatantId;
  readonly area: BattleSpellAreaChoice | undefined;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
}): readonly BattleObjectIgnitionOutcome[] {
  if (
    input.invocation.postSaveAreaEffect?.kind !== "areaObjectIgnition" ||
    input.area?.kind !== "pointOriginSphereSaveDamageArea"
  ) {
    return [];
  }
  return input.area.objectIgnitionFacts.flatMap((fact) =>
    fact.disposition.kind === "flammableUnattended"
      ? [
          {
            kind: "startsBurning" as const,
            objectId: fact.objectId,
            sourceCombatantId: input.actorId,
            sourceProcedureRef: input.invocation.sourceProcedureRef,
          },
        ]
      : [],
  );
}

function validateObjectAffectingThunderBurstAreaEffect(
  area: BattleSpellAreaChoice | undefined,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed Shatter area fill: discovery supplies Shatter-specific area facts, so this rejects only a missing or cross-spell caller mutation. */
  if (area === undefined || area.kind !== "pointOriginSphereObjectDamageArea") {
    return "object-affecting thunder burst requires caller-supplied nonmagical unattended object damage area facts.";
  }
  /* v8 ignore stop -- @preserve */
  const objectIds = new Set<string>();
  for (const fact of area.nonmagicalUnattendedObjectDamageFacts) {
    /* v8 ignore start -- @preserve -- Malformed Shatter object witness: the table adapter emits each object identity once, so this rejects only a caller-mutated duplicate. */
    if (objectIds.has(fact.objectId)) {
      return "object-affecting thunder burst object damage facts must not duplicate objects.";
    }
    /* v8 ignore stop -- @preserve */
    const _objectIds: typeof objectIds = objectIds.add(fact.objectId);
    void _objectIds;
  }
  return null;
}

function postSaveAreaObjectDamageFacts(input: {
  readonly area: BattleSpellAreaChoice | undefined;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
}): Extract<
  BattleSpellAreaChoice,
  { readonly kind: "pointOriginSphereObjectDamageArea" }
>["nonmagicalUnattendedObjectDamageFacts"] {
  if (
    input.invocation.postSaveAreaEffect?.kind !== "areaObjectDamage" ||
    input.area?.kind !== "pointOriginSphereObjectDamageArea"
  ) {
    return [];
  }
  return input.area.nonmagicalUnattendedObjectDamageFacts;
}

function postSaveAreaObjectDamages(input: {
  readonly facts: ReadonlyArray<
    Extract<
      BattleSpellAreaChoice,
      { readonly kind: "pointOriginSphereObjectDamageArea" }
    >["nonmagicalUnattendedObjectDamageFacts"][number]
  >;
  readonly damageByType: ReadonlyMap<DamageType, number>;
}):
  | Readonly<{
      readonly tag: "objectDamages";
      readonly objectDamages: readonly BattleObjectDamageOutcome[];
    }>
  | Readonly<{ readonly tag: "emptyDamageByType" }> {
  const components = objectDamageComponentsFromMap(input.damageByType);
  if (components.tag === "emptyDamageByType") return components;
  return {
    tag: "objectDamages",
    objectDamages: input.facts.map((fact) =>
      objectDamageOutcomeFromComponents({
        objectId: fact.objectId,
        components: components.components,
        disposition: fact.disposition,
      }),
    ),
  };
}

function validateForcedMovementCubeBurstAreaEffect(input: {
  readonly area: BattleSpellAreaChoice | undefined;
  readonly failedTargetIds: readonly CombatantId[];
  readonly effect: Extract<
    NonNullable<
      Extract<
        BattleExecutableSpellInvocation,
        { readonly procedure: "saveGatedDamage" }
      >["postSaveAreaEffect"]
    >,
    { readonly kind: "selfOriginCubePush" }
  >;
}): string | null {
  if (
    input.area === undefined ||
    input.area.kind !== "selfOriginCubePushArea"
  ) {
    return "forced-movement cube burst requires caller-supplied push, object, and audible-boom area facts.";
  }
  const failedTargetIds = new Set(input.failedTargetIds);
  const pushedTargetIds = new Set<CombatantId>();
  for (const push of input.area.creaturePushes) {
    if (!failedTargetIds.has(push.targetId)) {
      return "forced-movement cube burst creature push facts must match failed-save targets.";
    }
    if (pushedTargetIds.has(push.targetId)) {
      return "forced-movement cube burst creature push facts must not duplicate targets.";
    }
    const _pushedTargetIds: typeof pushedTargetIds = pushedTargetIds.add(
      push.targetId,
    );
    void _pushedTargetIds;
    const dispositionValidation = validateForcedMovementPushDisposition(
      push.disposition,
      input.effect.creaturePush.distanceFeet,
    );
    if (dispositionValidation !== null) {
      return dispositionValidation;
    }
  }
  if (pushedTargetIds.size !== failedTargetIds.size) {
    return "forced-movement cube burst creature push facts must cover every failed-save target.";
  }
  const objectIds = new Set<string>();
  for (const push of input.area.unsecuredObjectPushes) {
    if (objectIds.has(push.objectId)) {
      return "forced-movement cube burst unsecured-object push facts must not duplicate objects.";
    }
    const _objectIds: typeof objectIds = objectIds.add(push.objectId);
    void _objectIds;
    const dispositionValidation = validateForcedMovementPushDisposition(
      push.disposition,
      input.effect.unsecuredObjectPush.distanceFeet,
    );
    if (dispositionValidation !== null) {
      return dispositionValidation;
    }
  }
  if (
    input.area.audibleBoom.sound === input.effect.audibleBoom.sound &&
    input.area.audibleBoom.audibleRadiusFeet ===
      input.effect.audibleBoom.audibleRadiusFeet
  ) {
    return null;
  }
  return "forced-movement cube burst audible-boom fact must match the spell's thunderous boom within 300 feet.";
}

function validateForcedMovementPushDisposition(
  disposition: BattleImmediateAreaPushDisposition,
  distanceFeet: MovementFeet,
): string | null {
  if (disposition.distanceFeet !== distanceFeet) {
    return "forced-movement cube burst push disposition must use the spell's 10-foot distance.";
  }
  return null;
}

function validateStagedSaveConditionSavingThrowOutcomes(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly state: BattleState;
}): Result.Result<AreaSavingThrowOutcomeValue, string> {
  if (!("area" in input.value)) {
    return Result.fail(
      "hit-point-budget condition Saving Throw outcomes require point-origin Sphere target facts.",
    );
  }
  const area = input.value.area;
  if (
    !("originAnchorId" in area) ||
    !input.state.combatants.has(area.originAnchorId)
  ) {
    return Result.fail(
      "hit-point-budget condition point-origin Sphere origin anchor must be a combatant in this battle.",
    );
  }
  const selectedTargets = new Set(area.affectedTargetIds);
  if (selectedTargets.size !== area.affectedTargetIds.length) {
    return Result.fail(
      "hit-point-budget condition point-origin Sphere targets must not duplicate targets.",
    );
  }
  if (area.affectedTargetIds.length === 0) {
    return Result.fail(
      "hit-point-budget condition must target at least one selected creature.",
    );
  }
  for (const targetId of selectedTargets) {
    if (!input.state.combatants.has(targetId)) {
      return Result.fail(
        "hit-point-budget condition point-origin Sphere target must be a combatant in this battle.",
      );
    }
  }
  const nonSleeperTargetIds = new Set<CombatantId>();
  if ("stagedConditionAutomaticSuccessFacts" in area) {
    for (const fact of area.stagedConditionAutomaticSuccessFacts ?? []) {
      if (!selectedTargets.has(fact.targetId)) {
        return Result.fail(
          "hit-point-budget condition non-sleeper facts must match selected Sphere targets.",
        );
      }
      if (nonSleeperTargetIds.has(fact.targetId)) {
        return Result.fail(
          "hit-point-budget condition non-sleeper facts must not duplicate targets.",
        );
      }
      const _nonSleeperTargetIds: typeof nonSleeperTargetIds =
        nonSleeperTargetIds.add(fact.targetId);
      void _nonSleeperTargetIds;
    }
  }
  const autoSuccessTargetIds = new Set(
    area.affectedTargetIds.filter((targetId) => {
      const target = input.state.combatants.get(targetId);
      return (
        nonSleeperTargetIds.has(targetId) ||
        (target !== undefined &&
          stagedSaveConditionTargetAutomaticallySucceeds(input.state, target))
      );
    }),
  );
  const nonAutomaticTargetIds = area.affectedTargetIds.filter(
    (targetId) => !autoSuccessTargetIds.has(targetId),
  );
  const outcomeTargetIds = new Set<CombatantId>();
  for (const outcome of input.value.outcomes) {
    if (!selectedTargets.has(outcome.targetId)) {
      return Result.fail(
        "hit-point-budget condition Saving Throw outcomes must match selected Sphere targets.",
      );
    }
    if (autoSuccessTargetIds.has(outcome.targetId)) {
      return Result.fail(
        "hit-point-budget condition targets that do not sleep or have Exhaustion Immunity automatically succeed and must not receive a rolled Saving Throw outcome.",
      );
    }
    if (outcomeTargetIds.has(outcome.targetId)) {
      return Result.fail(
        "hit-point-budget condition Saving Throw outcomes must not duplicate targets.",
      );
    }
    const _outcomeTargetIds: typeof outcomeTargetIds = outcomeTargetIds.add(
      outcome.targetId,
    );
    void _outcomeTargetIds;
  }
  if (outcomeTargetIds.size !== nonAutomaticTargetIds.length) {
    return Result.fail(
      "hit-point-budget condition Saving Throw outcomes must cover every selected target except those that do not sleep or have Exhaustion Immunity.",
    );
  }
  return Result.succeed({ ...input.value, area });
}

function validatePersistentAreaSaveConditionSavingThrowOutcomes(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly context: SavingThrowSelectionValidationContext;
}): Result.Result<PersistentAreaSaveConditionSavingThrowOutcomeValue, string> {
  const { state } = input.context;
  if (!("area" in input.value)) {
    return Result.fail(
      "ground-area prone hazard Saving Throw outcomes require ground-area facts.",
    );
  }
  const area = input.value.area;
  if (area.kind !== "persistentAreaSaveConditionArea") {
    return Result.fail("ground-area prone hazard requires a ground-area id.");
  }
  if (!state.combatants.has(area.originAnchorId)) {
    return Result.fail(
      "ground-area prone hazard ground-area origin anchor must be a combatant in this battle.",
    );
  }
  const issue =
    validatePersistentAreaSaveConditionTargets({
      value: input.value,
      area: area,
      state: state,
    }) ??
    validateProtectedCreatureOutcomes({
      outcomes: input.value.outcomes,
      allowedTargetIds: new Set(area.affectedTargetIds),
      metamagicSelections: input.context.metamagicSelections,
    });
  return issue === null
    ? Result.succeed({ ...input.value, area: area })
    : Result.fail(issue);
}

function validatePersistentAreaSaveConditionTargets(input: {
  readonly value: BattleSpellSavingThrowOutcomeValue;
  readonly area: Extract<
    BattleSpellAreaChoice,
    { readonly kind: "persistentAreaSaveConditionArea" }
  >;
  readonly state: BattleState;
}): string | null {
  const selectedTargets = new Set(input.area.affectedTargetIds);
  if (selectedTargets.size !== input.area.affectedTargetIds.length) {
    return "ground-area prone hazard ground-area affected targets must not duplicate targets.";
  }
  for (const targetId of selectedTargets) {
    if (!input.state.combatants.has(targetId)) {
      return "ground-area prone hazard ground-area affected target must be a combatant in this battle.";
    }
  }
  const outcomeTargetIds = new Set<CombatantId>();
  for (const outcome of input.value.outcomes) {
    if (!selectedTargets.has(outcome.targetId)) {
      return "ground-area prone hazard Saving Throw outcomes must match the table-supplied ground-area affected targets.";
    }
    if (outcomeTargetIds.has(outcome.targetId)) {
      return "ground-area prone hazard Saving Throw outcomes must not duplicate targets.";
    }
    const _outcomeTargetIds: typeof outcomeTargetIds = outcomeTargetIds.add(
      outcome.targetId,
    );
    void _outcomeTargetIds;
  }
  if (outcomeTargetIds.size === selectedTargets.size) {
    return null;
  }
  return "ground-area prone hazard Saving Throw outcomes must cover every table-supplied ground-area affected target.";
}

/**
 * The drain a failed save adds to the target's damage: Harm's "On a failed
 * save, it takes 14d6 Necrotic damage, and its Hit Point maximum is reduced
 * by an amount equal to the Necrotic damage it took." A successful save
 * deals "half as much damage only".
 */
function failedSaveHitPointMaximumDecrease(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >,
  failedTargetIds: readonly CombatantId[],
  targetId: CombatantId,
): HitPointMaximumDecrease | undefined {
  const rider = invocation.failedSavePostDamageRiders.find(
    (candidate) => candidate.kind === "hitPointMaximumDecrease",
  );
  return rider === undefined || !failedTargetIds.includes(targetId)
    ? undefined
    : rider;
}
