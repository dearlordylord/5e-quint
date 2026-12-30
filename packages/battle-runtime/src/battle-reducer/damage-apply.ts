// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-failed-save-hit-point-maximum-decrease
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.HIT_POINTS.MAXIMUM_DECREASE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-damage-zero-hit-point-protection
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.SPELL_CONCENTRATION_DAMAGE_PROTECTION
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-concentration-damage-protection
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-CONCENTRATION-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_CONCENTRATION
// RAW-COVERAGE: runtime-owner RAW-RULES-GLOSSARY-CONCENTRATION-DAMAGE-001 RAW-STAT-BLOCK-LIMITED-USAGE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.resource-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll unit-feature.enemy-zero-hit-point-temporary-hit-points
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// Spell-condition protocol helpers live in spell-condition-effects-helpers.ts
// so damage application and spell effects can share them without a cycle.
// KERNEL-COVERAGE: runtime-owner SHARED.HIT_POINTS.POSITIVE_DAMAGE BATTLE.DAMAGE.SPELL_SAVE_ATTACK_BRANCHES BATTLE.SPELL.DAMAGE_SAVE_OR_ATTACK_PROCEDURE BATTLE.DAMAGE.DISPOSITION_AND_ZERO_HP BATTLE.DAMAGE.DEATH_SAVING_THROW_LIFECYCLE BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HEAT_METAL_OBJECT_CONTACT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.RESOURCE_LIFECYCLE

import { combatantOnBattlefield } from "./away-from-battlefield.ts";
import type { DamageType } from "@dnd/surface/surface/types";
import {
  creatureWithOtherTemporaryHitPoints,
  spellShapeShiftedFormEffect,
} from "../active-effect/assumed-form.ts";
import { creatureTakingDamage } from "../active-effect/lifecycle.ts";
import type { ConditionActiveEffect } from "../active-effect/types.ts";
import type {
  SettledHitPointMaximumDecrease,
  SpellRevival,
} from "../procedure-execution/spell-execution-vocabulary.ts";
import {
  isConditionActiveEffect,
  isConditionActiveEffectEndingBy,
  isConditionEndedByCastersSide,
} from "../active-effect/condition-ledger.ts";
import type {
  StatBlockAttackLimit,
  StatBlockAttackTimedConditions,
} from "../battle-action-options.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleAfterDamageToSummonedCreature } from "./fading-summoned-creatures.ts";
import { heldCreaturesSharingDamage } from "./monster-holds.ts";
import { battleWithStatBlockAttackLimit } from "./stat-block-attack-limit.ts";
import { battleWithStatBlockAttackTimedConditions } from "./stat-block-timed-condition.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { savingThrowD20RollModifierHoleField } from "./emanation-aura.ts";
import {
  emanationAuraGrantsSavingThrowAdvantage,
  emanationAuraProtectsHitPointMaximum,
} from "./emanation-aura-membership.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  creatureHeadsAfterDamage,
  creatureHeadsAfterOwnTurn,
  creatureHeadsAfterRevival,
} from "./multiple-heads.ts";
import {
  applyCondition,
  hasCondition,
  removeCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  addDeathFailures,
  deathSaveStateIsDead,
  deathSaveStateIsStable,
  deathSavingThrowRegainedHitPoint,
  resetDeathSaveRuntimeState,
  resolveDeathSavingThrow,
  type DeathSavingThrowRoll,
} from "@dnd/shared-algebras/death-saves-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  Hp,
  damageAmount as toDamageAmount,
  type ReadonlyNonEmptyArray,
  type DamageAmount,
  deathSaveCount,
  type DeathSaveCount,
} from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { Match, Result } from "effect";
import {
  applyStatBlockRechargeRolls,
  unavailableStatBlockRechargePoolRefs,
} from "../stat-block-execution-state.ts";
import { KNOCKED_OUT_UNCONSCIOUS } from "../positive-hp-unconscious.ts";
import {
  type AttackDamageRider,
  type BattleActiveEffect,
  type BattleAttackDamageDisposition,
  type BattleConcentration,
  type BattleConcentrationSavingThrowHole,
  type BattleCreatureState,
  type BattleSavingThrowRollModeProjection,
  type BattleDeathSavingThrowHole,
  type BattleFlySpeedGrantEndFallCleanupFrame,
  type BattleFill,
  type BattleHoleId,
  type BattleDamageRelationshipDecision,
  type BattleDamageRelationshipDecisionFacts,
  type BattleDamageRelationshipDecisions,
  type BattleReadiedSpell,
  type BattleStatBlockRechargeRollHole,
  type BattleStatBlockRechargeRollResult,
  type BattleState,
  type BattleTargetSpatialFact,
  type WeaponDamageDiceRollChoiceFill,
  type WeaponDamageDiceRollChoiceUsage,
} from "../battle-state-execution.ts";
import {
  CONCENTRATION_SAVING_THROW_HOLE_INSTANCE_PREFIX,
  DEATH_SAVING_THROW_HOLE_ID,
  DEATH_SAVING_THROW_HOLE_INSTANCE,
  STAT_BLOCK_RECHARGE_ROLL_HOLE_ID,
  STAT_BLOCK_RECHARGE_ROLL_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import {
  magicSuppressionOngoingSpellEffectKeys,
  magicSuppressionOngoingSpellEffectRefForActiveEffect,
  ongoingSpellEffectRefKey,
} from "./magic-suppression-ongoing-effect.ts";
import { setCompanion } from "../companion-state.ts";
import { findPresentFamiliarById } from "../spawned-companion-state.ts";
import { retainedStoredFormForPresentCompanion } from "../companion-stored-form.ts";
import { spawnedCompanionDisappearedAtZeroHitPointsState } from "../companion-state.ts";
import type { ZeroHpLifecycle } from "../zero-hp-lifecycle.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  appliedHitPointMaximumIncreaseAmount,
  effectiveHitPointMaximum,
  hitPointMaximumIncreaseAmount,
} from "./hit-point-maximum.ts";
import { reducedExhaustionLevel } from "./exhaustion.ts";
import {
  currentActorId,
  normalizeBattleGrapples,
} from "./creature-state-leaves.ts";
import {
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleCreatureStateWithoutKnockOut,
  knockedOutConditionState,
  knockedOutOneHp,
} from "./creature-hit-point-state.ts";
import {
  activeDruidWildShape,
  applyActiveDruidWildShapeRechargeRolls,
} from "./druid-wild-shape.ts";
import { concentrationSavingThrowDc } from "./domain-helpers.ts";
import {
  battleStateWithFlySpeedGrantEndFallCleanupFrames,
  grantedFlightEndFallCleanupFramesForExpiredEffects,
  isEndedFlySpeedGrantEffectSource,
} from "./granted-flight-end-fall-cleanup.ts";
import { battleWithoutMistCloudForms } from "./mist-cloud-form-end.ts";
import {
  checkSaveGatedConditionWithRepeatDamageRepeatSaveFills,
  saveGatedConditionWithRepeatEffects,
  saveGatedConditionWithRepeatDamageRepeatSaveHoles,
  saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole,
  type SaveGatedConditionDamageOccurrenceKey,
  validateSaveGatedConditionWithRepeatRepeatSavingThrowOutcome,
} from "./staged-condition-repeat-save.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";
import {
  battleAfterDamageEndsDependentConditions,
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources,
  removeShakeEndedConditionEffectsFromTarget,
  removeConditionEffectFromTarget,
} from "./spell-condition-effects-helpers.ts";
import { battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects } from "./spell-created-held-object.ts";
import {
  battleCreatureWithSpellEndTargetStatePromotions,
  END_OF_NEXT_TURN_DURING_TURN,
  spellEndTargetStatePromotesIncapacitated,
} from "./spell-end-target-state.ts";
import { battleStateWithoutSpellGrantedActionsEndedSince } from "./spell-granted-action-resource.ts";
import { battleStateWithReconciledCurrentActorTurnConstraint } from "./save-gated-turn-constraint-turn-resources.ts";
import {
  enemyZeroHitPointTemporaryHitPointsAwards,
  enemyZeroHitPointTemporaryHitPointsProcedures,
} from "./enemy-zero-hit-point-temporary-hit-points.ts";
import {
  concentrationSavingThrowFillThatStands,
  savingThrowOutcomesThatStand,
} from "./d20-test-rolls-that-stand.ts";
import {
  battleStateAfterLinkedDefenseResistanceDamageShareCasterZeroHitPoints,
  isLinkedDefenseResistanceDamageShareEffect,
} from "./linked-defense-damage-share.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowBonusesFromContributions,
  savingThrowRollModeFromContributions,
  savingThrowContributions,
} from "./saving-throw-modifier-collector.ts";

type ConcentrationSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>;
type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;
export type SaveGatedConditionDamageRepeatSaveContext =
  | { readonly kind: "noRepeatSave" }
  | {
      readonly kind: "repeatSave";
      readonly occurrenceKey: SaveGatedConditionDamageOccurrenceKey;
      readonly fills: readonly SavingThrowOutcomeFill[];
    };

export type SaveGatedConditionDamageRepeatSaveResolution =
  | {
      readonly tag: "ok";
      readonly holes: readonly SaveGatedConditionWithRepeatRepeatSaveHole[];
      readonly context: Extract<
        SaveGatedConditionDamageRepeatSaveContext,
        { readonly kind: "repeatSave" }
      >;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly SaveGatedConditionWithRepeatRepeatSaveHole[];
      readonly missingHoles: ReadonlyNonEmptyArray<SaveGatedConditionWithRepeatRepeatSaveHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

type SaveGatedConditionWithRepeatRepeatSaveHole = ReturnType<
  typeof saveGatedConditionWithRepeatDamageRepeatSaveHoles
>[number];

export function breakBattleConcentration(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  const concentration = state.combatants.get(combatantId)?.concentration;
  const readiedSpells =
    concentration?.effectKind === "readiedSpell"
      ? readiedSpellsAfterConcentrationBreak(state, combatantId)
      : state.readiedSpells;
  const broken = breakCombatantConcentration(
    state,
    state.combatants,
    combatantId,
  );
  const brokenState = battleStateWithFlySpeedGrantEndFallCleanupFrames(
    {
      ...state,
      combatants: broken.value,
      objectOutlines: state.objectOutlines.filter(
        (outline) => outline.expiresAt.combatantId !== combatantId,
      ),
      readiedSpells,
    },
    broken.grantedFlightEndFallCleanupFrames,
  );
  const cleanedState = battleStateWithoutSpellGrantedActionsEndedSince(
    state,
    brokenState,
  );
  const promotedState =
    battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
      cleanedState,
      broken.spellEndTargetStatePromotionIds,
    );
  return battleStateWithReconciledCurrentActorTurnConstraint(promotedState);
}

export function combatantIsIncapacitated(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  const combatant = state.combatants.get(combatantId);
  return (
    combatant !== undefined &&
    hasCondition(combatantConditions(state, combatant), "incapacitated")
  );
}

export function breakConcentrationIfCombatantIsIncapacitated(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  return combatantIsIncapacitated(state, combatantId) &&
    state.combatants.get(combatantId)?.concentration !== null
    ? breakBattleConcentration(state, combatantId)
    : state;
}

export function breakBattleConcentrationAfterDamage(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly priorConcentration: BattleConcentration | null;
  readonly priorCombatant: BattleCreatureState;
}): BattleState {
  const currentConcentration =
    input.state.combatants.get(input.combatantId)?.concentration ?? null;
  if (currentConcentration !== null) {
    return breakBattleConcentration(input.state, input.combatantId);
  }
  if (input.priorConcentration?.effectKind === "spellEffect") {
    return battleStateAfterCombatantConcentrationBreak({
      state: input.state,
      combatantId: input.combatantId,
      priorConcentration: input.priorConcentration,
      priorCombatant: input.priorCombatant,
    });
  }
  if (input.priorConcentration?.effectKind !== "readiedSpell") {
    return input.state;
  }
  return {
    ...input.state,
    readiedSpells: readiedSpellsAfterConcentrationBreak(
      input.state,
      input.combatantId,
    ),
  };
}

/**
 * A Readied spell is lost with its caster's Concentration, unless the caster is
 * releasing it: the release goes on (ASSUMPTIONS.md A190), and takes the spell
 * once it is done.
 */
function readiedSpellsAfterConcentrationBreak(
  { interruptStack, readiedSpells }: BattleState,
  casterId: CombatantId,
): ReadonlyMap<CombatantId, BattleReadiedSpell> {
  const isReleased = interruptStack.some((frame) => {
    const subject =
      frame.kind === "interruptCheckpoint"
        ? frame.frame.activeInterrupt?.subject
        : undefined;
    return (
      subject?.command === "releaseReadiedSpell" &&
      subject.readiedSpellCasterId === casterId
    );
  });
  return isReleased
    ? readiedSpells
    : new Map([...readiedSpells].filter(([id]) => id !== casterId));
}

type BreakCombatantConcentrationResult = {
  readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
};

export function battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
  state: BattleState,
  combatantIds: readonly CombatantId[],
): BattleState {
  return [...new Set(combatantIds)].reduce((nextState, combatantId) => {
    const combatant = nextState.combatants.get(combatantId);
    return combatant !== undefined &&
      combatant.concentration !== null &&
      hasCondition(combatantConditions(nextState, combatant), "incapacitated")
      ? breakBattleConcentration(nextState, combatantId)
      : nextState;
  }, state);
}

function battleStateAfterCombatantConcentrationBreak(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly priorConcentration: BattleConcentration;
  readonly priorCombatant: BattleCreatureState;
}): BattleState {
  const ownExpiringEffects = input.priorCombatant.activeEffects.filter(
    (effect) =>
      concentrationBrokenEffectFrom(
        effect,
        input.combatantId,
        input.priorConcentration,
      ),
  );
  const broken = withOwnSpellEndTargetStates(
    input.state,
    input.combatantId,
    ownExpiringEffects,
    breakCombatantConcentration(
      input.state,
      input.state.combatants,
      input.combatantId,
      input.priorConcentration,
    ),
  );
  const brokenFlySpeedGrantEffects = broken.grantedFlightEndFallCleanupFrames
    .map((frame) => frame.endedGrant)
    .filter(isEndedFlySpeedGrantEffectSource)
    .map((grant) => grant.effect);
  const priorFrames = grantedFlightEndFallCleanupFramesForExpiredEffects(
    input.priorCombatant.combatantId,
    ownExpiringEffects.filter(
      (effect) => !brokenFlySpeedGrantEffects.some((ended) => ended === effect),
    ),
    broken.value.get(input.priorCombatant.combatantId)?.activeEffects ?? [],
  );
  const brokenState = battleStateWithFlySpeedGrantEndFallCleanupFrames(
    {
      ...input.state,
      combatants: broken.value,
      objectOutlines: input.state.objectOutlines.filter(
        (outline) => outline.expiresAt.combatantId !== input.combatantId,
      ),
    },
    [...broken.grantedFlightEndFallCleanupFrames, ...priorFrames],
  );
  // The drop to 0 Hit Points has taken the creature's own effects already.
  const cleanedState = battleStateWithoutSpellGrantedActionsEndedSince(
    {
      ...input.state,
      combatants: new Map(input.state.combatants).set(
        input.combatantId,
        input.priorCombatant,
      ),
    },
    brokenState,
  );
  return battleStateWithReconciledCurrentActorTurnConstraint(
    battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
      cleanedState,
      broken.spellEndTargetStatePromotionIds,
    ),
  );
}

/**
 * The drop to 0 Hit Points took the creature's own effects of its spell, so a
 * spell that it cast on itself leaves its end state here (Haste's lethargy).
 */
function withOwnSpellEndTargetStates(
  state: BattleState,
  combatantId: CombatantId,
  ownExpiringEffects: readonly BattleActiveEffect[],
  broken: BreakCombatantConcentrationResult,
): BreakCombatantConcentrationResult {
  const combatant = broken.value.get(combatantId);
  if (combatant === undefined) return broken;
  return {
    ...broken,
    value: new Map(broken.value).set(
      combatantId,
      battleCreatureWithSpellEndTargetStatePromotions({
        state,
        combatant,
        expiringEffects: ownExpiringEffects,
        timing: END_OF_NEXT_TURN_DURING_TURN,
      }),
    ),
  };
}

export function resolveBattleConcentrationDamage(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly damageAmount: number;
  readonly savingThrowSucceeded: boolean;
}): BattleState {
  const combatant = input.state.combatants.get(input.combatantId);
  if (
    combatant?.concentration === null ||
    combatant === undefined ||
    input.damageAmount <= 0 ||
    input.savingThrowSucceeded ||
    spellConcentrationIsProtectedFromDamage(combatant)
  ) {
    return input.state;
  }
  return breakBattleConcentration(input.state, input.combatantId);
}

export function applyTemporaryHitPoints(
  combatant: BattleCreatureState,
  temporaryHitPoints: number,
): BattleCreatureState {
  return temporaryHitPoints > combatant.tempHp
    ? creatureWithOtherTemporaryHitPoints(combatant, Hp(temporaryHitPoints))
    : combatant;
}

type HitPointMaximumIncreaseEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "hitPointMaximumIncrease" }
>;

export function applyHitPointMaximumIncrease(
  combatant: BattleCreatureState,
  effect: HitPointMaximumIncreaseEffect,
): BattleCreatureState {
  const amount = hitPointMaximumIncreaseAmount(effect);
  if (amount <= 0 || zeroHpLifecycleIsTerminal(combatant)) {
    return combatant;
  }
  const activeAmount = appliedHitPointMaximumIncreaseAmount(
    combatant.activeEffects,
  );
  const activeEffects = [...combatant.activeEffects, effect];
  const nextActiveAmount = appliedHitPointMaximumIncreaseAmount(activeEffects);
  const currentHitPointIncrease = nextActiveAmount - activeAmount;
  if (currentHitPointIncrease <= 0) {
    return { ...combatant, activeEffects };
  }
  return applyCurrentHitPointIncrease(
    {
      ...combatant,
      activeEffects,
    },
    currentHitPointIncrease,
  );
}

export function applyHitPointMaximumIncreaseExpiration(
  combatant: BattleCreatureState,
  expiring: readonly BattleActiveEffect[],
): BattleCreatureState {
  const amount =
    appliedHitPointMaximumIncreaseAmount([
      ...combatant.activeEffects,
      ...expiring,
    ]) - appliedHitPointMaximumIncreaseAmount(combatant.activeEffects);
  if (amount <= 0 || zeroHpLifecycleIsTerminal(combatant)) {
    return combatant;
  }
  const nextHp = Hp(Math.max(0, Number(combatant.hp) - amount));
  const updated = battleCreatureStateWithoutKnockOut(
    combatant,
    nextHp,
    combatant.standaloneConditions,
  );
  if (Number(nextHp) > 0) return updated;
  // An earlier drain may leave no maximum once the increase ends.
  return effectiveHitPointMaximum(updated) === 0
    ? applyInstantDeath(updated)
    : applyInitialZeroHpLifecycle(updated);
}

function applyCurrentHitPointIncrease(
  combatant: BattleCreatureState,
  amount: number,
): BattleCreatureState {
  return battleCreatureStateAfterHitPointIncrease(
    combatant,
    Hp(Number(combatant.hp) + amount),
  );
}

function battleCreatureStateAfterHitPointIncrease(
  combatant: BattleCreatureState,
  nextHp: Hp,
): BattleCreatureState {
  if (Number(combatant.hp) <= 0 && Number(nextHp) > 0) {
    return {
      ...battleCreatureStateWithoutKnockOut(
        combatant,
        nextHp,
        removeCondition(combatant.standaloneConditions, "unconscious"),
      ),
      zeroHpLifecycle:
        combatant.zeroHpLifecycle.policy === "usesDeathSavingThrows"
          ? {
              ...combatant.zeroHpLifecycle,
              deathSaves: resetDeathSaveRuntimeState(),
            }
          : combatant.zeroHpLifecycle,
    };
  }
  if (combatant.positiveHpUnconscious !== null) {
    return battleCreatureStateWithoutKnockOut(
      combatant,
      nextHp,
      removeCondition(combatant.standaloneConditions, "unconscious"),
    );
  }
  return battleCreatureStateWithoutKnockOut(
    combatant,
    nextHp,
    combatant.standaloneConditions,
  );
}

/** What a creature sharing the damage chose for its drop to 0 Hit Points. */
export type SharedDamageDispositions = ReadonlyMap<
  CombatantId,
  BattleAttackDamageDisposition
>;

export type BattleHitPointDamageApplication = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  /** The types of the damage the target takes (`damageTakenByTarget`). */
  readonly damageTypes: readonly DamageType[];
  /** The damage also reduces the target's Hit Point maximum (a drain). */
  readonly hitPointMaximumDecrease?: SettledHitPointMaximumDecrease | undefined;
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
  readonly damageSourceId?: CombatantId | undefined;
  readonly concentrationSavingThrow?:
    | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
    | undefined;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?: readonly ConcentrationSavingThrowFill[];
  readonly sharedDamageDispositions?: SharedDamageDispositions;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly spatialFacts?: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
  readonly suppressLinkedDefenseResistanceDamageShareDamageShare?: true;
};

export function applyBattleHitPointDamage(
  input: BattleHitPointDamageApplication,
): BattleState {
  return finishBattleHitPointDamage(
    prepareBattleHitPointDamage(input),
    input.relationshipDecisions,
  );
}

// Receipt planning uses this same lifecycle boundary as actual damage. Keep the
// immediate HP result because subsequent lifecycle cleanup can promote a target.
export type BattleHitPointDamageFactsApplication = Omit<
  BattleHitPointDamageApplication,
  "relationshipDecisions"
> & {
  readonly relationshipDecisions?: readonly BattleDamageRelationshipDecisionFacts[];
};

export type PreparedBattleHitPointDamage = {
  readonly application: BattleHitPointDamageFactsApplication;
  readonly state: BattleState;
  readonly targetHpAfterDamage: Hp;
  readonly targetReducedToZeroHitPoints: boolean;
};

export function prepareBattleHitPointDamage(
  input: BattleHitPointDamageFactsApplication,
): PreparedBattleHitPointDamage {
  const { drained, targetReducedToZeroHitPoints } =
    damagedAndDrainedCreature(input);
  const targetId = input.target.combatantId;
  const afterConcentration = battleWithReducedCreature({
    state: input.state,
    target: input.target,
    reduced: drained,
    concentrationEnds:
      input.damageAmount > 0 &&
      concentrationEndsAfterDamage(
        input.target,
        drained,
        input.concentrationSavingThrow,
      ),
  });
  const afterTargetActionEarlyEnd = damageAttributedConditionEscapes(
    afterConcentration,
    input,
  );
  const afterShakeEndedConditions =
    input.damageAmount > 0
      ? removeShakeEndedConditionEffectsFromTarget(
          battleAfterDamageEndsDependentConditions(
            afterTargetActionEarlyEnd,
            targetId,
          ),
          targetId,
          "damage",
        )
      : afterTargetActionEarlyEnd;
  const afterSaveGatedConditionWithRepeat =
    input.damageAmount > 0 &&
    input.saveGatedConditionDamageRepeatSave.kind === "repeatSave"
      ? applySaveGatedConditionWithRepeatDamageRepeatSaves(
          afterShakeEndedConditions,
          targetId,
          input.saveGatedConditionDamageRepeatSave.fills,
          input.saveGatedConditionDamageRepeatSave.occurrenceKey,
        )
      : afterShakeEndedConditions;
  return {
    application: input,
    state: afterSaveGatedConditionWithRepeat,
    targetHpAfterDamage: drained.hp,
    targetReducedToZeroHitPoints,
  };
}

/** The battle with the reduced creature, whose form the damage may have ended. */
function battleWithCreatureOnceReduced(
  state: BattleState,
  target: BattleCreatureState,
  reduced: BattleCreatureState,
): BattleState {
  const combatants = new Map(state.combatants).set(target.combatantId, reduced);
  const form = spellShapeShiftedFormEffect(target);
  return {
    ...state,
    combatants:
      form === undefined || spellShapeShiftedFormEffect(reduced) !== undefined
        ? combatants
        : combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
            combatants,
            form,
          ),
  };
}

/** The battle with the creature its damage or Hit Point loss leaves. */
function battleWithReducedCreature(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly reduced: BattleCreatureState;
  readonly concentrationEnds: boolean;
}): BattleState {
  const { state, target, reduced } = input;
  const targetId = target.combatantId;
  const afterMarkDrop = markMarkedDamageRiderTransferAvailable(
    battleWithCreatureOnceReduced(state, target, reduced),
    targetId,
    target.hp,
    reduced.hp,
  );
  return input.concentrationEnds
    ? breakBattleConcentrationAfterDamage({
        state: afterMarkDrop,
        combatantId: targetId,
        priorConcentration: target.concentration,
        priorCombatant: target,
      })
    : afterMarkDrop;
}

/**
 * What a creature's drop to 0 Hit Points does besides to its own Hit Points,
 * from damage or a Hit Point loss. `shareDamage` deals the damage that others take with it.
 */
function battleAfterZeroHitPointConsequences(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly nextHp: Hp;
  readonly shareDamage: (state: BattleState) => BattleState;
}): BattleState {
  const { combatantId, hp } = input.target;
  return battleStateAfterLinkedDefenseResistanceDamageShareCasterZeroHitPoints(
    input.shareDamage(
      applySpawnedCompanionZeroHitPointDisappearanceAfterDamage({
        state:
          hp > 0 && input.nextHp === 0
            ? battleWithoutMistCloudForms(input.state, combatantId)
            : input.state,
        targetId: combatantId,
        priorHp: hp,
        nextHp: input.nextHp,
      }),
    ),
  );
}

/**
 * The target after the damage and then its drain, if the application carries
 * one. A drain that lowers the maximum to the creature's Hit Points' floor of
 * 0 also counts as reducing it to 0 Hit Points.
 */
function damagedAndDrainedCreature(
  input: BattleHitPointDamageFactsApplication,
): {
  readonly drained: BattleCreatureState;
  readonly targetReducedToZeroHitPoints: boolean;
} {
  const { damaged, targetReducedToZeroHitPoints } = resolveHpDamage({
    state: input.state,
    target: input.target,
    damageAmount: input.damageAmount,
    damageTypes: input.damageTypes,
    deathFailuresAtZeroHp: input.deathFailuresAtZeroHp,
    ...optionalProperty("damageDisposition", input.damageDisposition),
  });
  if (input.hitPointMaximumDecrease === undefined) {
    return { drained: damaged, targetReducedToZeroHitPoints };
  }
  const drained = creatureAfterHitPointMaximumDecrease(
    input.state,
    damaged,
    input.hitPointMaximumDecrease,
  );
  return {
    drained,
    targetReducedToZeroHitPoints:
      targetReducedToZeroHitPoints || (input.target.hp > 0 && drained.hp === 0),
  };
}

/**
 * The creature after a drain reduces its Hit Point maximum by the damage it
 * measures, never below the floor. A creature an aura protects keeps its maximum
 * (Aura of Life), a dead one is past it, and Hit Points above the new maximum
 * drop to it ("You can't have more Hit Points than your Hit Point maximum").
 * The creature dies if its maximum reaches 0 (playing-the-game.md, "Hit Point
 * Maximum of 0").
 */
function creatureAfterHitPointMaximumDecrease(
  state: BattleState,
  creature: BattleCreatureState,
  decrease: SettledHitPointMaximumDecrease,
): BattleCreatureState {
  const maximum = Number(effectiveHitPointMaximum(creature));
  const reduction = Math.min(
    Math.max(0, Math.floor(decrease.damageTaken)),
    Math.max(0, maximum - decrease.floor),
  );
  if (
    reduction === 0 ||
    zeroHpLifecycleIsTerminal(creature) ||
    emanationAuraProtectsHitPointMaximum(state, creature.combatantId)
  ) {
    return creature;
  }
  return creatureWithHitPointMaximumReduction(
    creature,
    Hp(Number(creature.hitPointMaximumReduction) + reduction),
  );
}

/**
 * The creature once the battle no longer tracks its Aid: without the Hit Points
 * above its maximum, and otherwise the same. A drain may have taken all of its
 * own maximum while Aid held it up. Aid isn't over, so that doesn't kill it: it
 * keeps a maximum of 1 (ASSUMPTIONS.md A183).
 */
export function creatureWithinHitPointMaximum(
  creature: BattleCreatureState,
): BattleCreatureState {
  const undrained = Number(
    effectiveHitPointMaximum({ ...creature, hitPointMaximumReduction: Hp(0) }),
  );
  const isDrained = creature.hitPointMaximumReduction >= undrained;
  if (isDrained && !zeroHpLifecycleIsTerminal(creature))
    return creatureWithHitPointMaximumReduction(creature, Hp(undrained - 1));
  return creature.hp > effectiveHitPointMaximum(creature)
    ? creatureWithHitPointMaximumReduction(
        creature,
        creature.hitPointMaximumReduction,
      )
    : creature;
}

/** The creature with this reduction of its maximum, its Hit Points within it. */
function creatureWithHitPointMaximumReduction(
  creature: BattleCreatureState,
  hitPointMaximumReduction: Hp,
): BattleCreatureState {
  const reduced = { ...creature, hitPointMaximumReduction };
  const maximum = effectiveHitPointMaximum(reduced);
  if (maximum === 0) return creatureDeadAtZeroHitPoints(reduced);
  // A knocked-out creature's 1 Hit Point never exceeds a maximum above 0.
  return reduced.hp > maximum
    ? battleCreatureStateWithoutKnockOut(
        reduced,
        maximum,
        reduced.standaloneConditions,
      )
    : reduced;
}

/** The creature killed outright, its Hit Points at 0. */
function creatureDeadAtZeroHitPoints(
  creature: BattleCreatureState,
): BattleCreatureState {
  return applyInstantDeath(
    battleCreatureStateWithoutKnockOut(
      creature,
      Hp(0),
      creature.standaloneConditions,
    ),
  );
}

function damageAttributedConditionEscapes(
  state: BattleState,
  input: BattleHitPointDamageFactsApplication,
): BattleState {
  if (!(input.damageAmount > 0)) return state;
  const escaped = removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly(
    battleAfterDamageToSummonedCreature(state, input.target.combatantId),
    input.damageSourceId,
    input.target.combatantId,
    input.relationshipDecisions ?? [],
  );
  return input.damageSourceId === undefined
    ? escaped
    : battleStateAfterTargetActionEarlyEndForActor(
        escaped,
        input.damageSourceId,
      );
}

export function finishBattleHitPointDamage(
  prepared: PreparedBattleHitPointDamage,
  relationshipDecisions: BattleDamageRelationshipDecisions | undefined,
): BattleState {
  const { relationshipDecisions: _facts, ...application } =
    prepared.application;
  const input: BattleHitPointDamageApplication = {
    ...application,
    ...optionalProperty("relationshipDecisions", relationshipDecisions),
  };
  const beforeAwards = prepared.state;
  const targetId = input.target.combatantId;
  const afterEnemyZeroHitPointTemporaryHitPoints =
    input.damageAmount > 0
      ? applyEnemyZeroHitPointTemporaryHitPointsAwards({
          state: beforeAwards,
          damageSourceId: input.damageSourceId,
          targetId,
          targetReducedToZeroHitPoints: prepared.targetReducedToZeroHitPoints,
          relationshipDecisions: input.relationshipDecisions ?? [],
        })
      : beforeAwards;
  const shareDamage = (state: BattleState): BattleState =>
    input.damageAmount > 0 &&
    input.suppressLinkedDefenseResistanceDamageShareDamageShare !== true
      ? applyLinkedDefenseResistanceDamageShareDamageShare({
          state,
          target: input.target,
          damageAmount: input.damageAmount,
          damageTypes: input.damageTypes,
          concentrationSavingThrows:
            input.linkedDefenseResistanceDamageShareConcentrationSavingThrows ??
            [],
          dispositions: input.sharedDamageDispositions,
          saveGatedConditionDamageRepeatSave:
            input.saveGatedConditionDamageRepeatSave,
        })
      : state;
  return battleAfterZeroHitPointConsequences({
    state: afterEnemyZeroHitPointTemporaryHitPoints,
    target: input.target,
    nextHp: prepared.targetHpAfterDamage,
    shareDamage,
  });
}

function applyEnemyZeroHitPointTemporaryHitPointsAwards(input: {
  readonly state: BattleState;
  readonly damageSourceId: CombatantId | undefined;
  readonly targetId: CombatantId;
  readonly targetReducedToZeroHitPoints: boolean;
  readonly relationshipDecisions: readonly BattleDamageRelationshipDecision[];
}): BattleState {
  const awards = enemyZeroHitPointTemporaryHitPointsAwards(input);
  if (awards.length === 0) {
    return input.state;
  }
  let combatants = input.state.combatants;
  for (const award of awards) {
    const beneficiary = combatants.get(award.beneficiaryId);
    if (beneficiary === undefined) {
      continue;
    }
    const decision = admittedTemporaryHitPointAwardReceipt(
      input.relationshipDecisions,
      award,
      input.targetId,
    );
    if (decision === undefined) continue;
    combatants = new Map(combatants).set(
      award.beneficiaryId,
      decision.temporaryHitPointReceipt.choice === "keepExisting"
        ? beneficiary
        : creatureWithOtherTemporaryHitPoints(
            beneficiary,
            award.temporaryHitPoints,
          ),
    );
  }
  return combatants === input.state.combatants
    ? input.state
    : { ...input.state, combatants };
}

function admittedTemporaryHitPointAwardReceipt(
  decisions: readonly BattleDamageRelationshipDecision[],
  award: ReturnType<typeof enemyZeroHitPointTemporaryHitPointsAwards>[number],
  targetId: CombatantId,
) {
  return decisions.find(
    (
      decision,
    ): decision is Extract<
      BattleDamageRelationshipDecision,
      {
        readonly kind: "enemyZeroHitPointTemporaryHitPoints";
        readonly qualifies: true;
      }
    > =>
      decision.kind === "enemyZeroHitPointTemporaryHitPoints" &&
      decision.qualifies &&
      decision.targetId === targetId &&
      decision.beneficiaryId === award.beneficiaryId &&
      decision.procedureRef === award.procedureRef,
  );
}

export function damageLifecycleConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): readonly BattleConcentrationSavingThrowHole[] {
  const targetHole = concentrationSavingThrowHole(
    input.state,
    input.target,
    input.damageAmount,
  );
  return [
    ...(targetHole === null ? [] : [targetHole]),
    ...linkedDefenseResistanceDamageShareConcentrationSavingThrowHoles(input),
  ];
}

type OrderedConcentrationDamage = {
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageTypes: readonly DamageType[];
};

/**
 * The Concentration saves that one damage asks of several creatures, in the
 * order of the damage (A229). A creature that the damage drops to 0 Hit Points
 * loses Concentration and makes no save. Whether it avoids 0 Hit Points is
 * asked before the saves. A failed save ends Concentration before the saves of
 * the others. A save waits while an earlier save that could change it has no
 * answer.
 */
export function orderedConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly damages: readonly OrderedConcentrationDamage[];
  readonly fills: readonly ConcentrationSavingThrowFill[];
  readonly damageDispositions: ReadonlyMap<
    CombatantId,
    BattleAttackDamageDisposition
  >;
}): {
  readonly holes: readonly BattleConcentrationSavingThrowHole[];
  readonly asked: readonly BattleConcentrationSavingThrowHole[];
} {
  const order: ConcentrationSaveOrder = {
    holes: [],
    asked: [],
    failed: [],
    unanswered: [],
  };
  const base = battleWithoutConcentrationOfTheDropped(input);
  for (const damage of input.damages) {
    for (const baseHole of concentrationHolesIn(base, damage)) {
      if (order.holes.some(({ holeId }) => holeId === baseHole.holeId))
        continue;
      takeConcentrationSave(order, input.fills, base, damage, baseHole);
    }
  }
  return { holes: order.holes, asked: order.asked };
}

type ConcentrationSaveOrder = {
  readonly holes: BattleConcentrationSavingThrowHole[];
  readonly asked: BattleConcentrationSavingThrowHole[];
  readonly failed: CombatantId[];
  readonly unanswered: CombatantId[];
};

function takeConcentrationSave(
  order: ConcentrationSaveOrder,
  fills: readonly ConcentrationSavingThrowFill[],
  base: BattleState,
  damage: OrderedConcentrationDamage,
  baseHole: BattleConcentrationSavingThrowHole,
): void {
  const saver = baseHole.combatantId;
  if (order.failed.includes(saver)) return;
  const holeAfter = (ended: readonly CombatantId[]) =>
    concentrationHolesIn(
      ended.reduce(battleWithoutConcentration, base),
      damage,
    ).find(({ holeId }) => holeId === baseHole.holeId);
  const hole = holeAfter(order.failed);
  if (hole === undefined) return;
  order.holes.push(hole);
  const fill = fills.find(({ holeId }) => holeId === hole.holeId);
  if (fill !== undefined) {
    if (!concentrationSavingThrowFillThatStands(fill).value.succeeded)
      order.failed.push(saver);
    return;
  }
  if (saveIsAskedNow(order, saver, hole, holeAfter)) order.asked.push(hole);
  order.unanswered.push(saver);
}

/** No earlier save without an answer can change this save, alone or with all the others. */
function saveIsAskedNow(
  order: ConcentrationSaveOrder,
  saver: CombatantId,
  hole: BattleConcentrationSavingThrowHole,
  holeAfter: (
    ended: readonly CombatantId[],
  ) => BattleConcentrationSavingThrowHole | undefined,
): boolean {
  return (
    !order.unanswered.includes(saver) &&
    [...order.unanswered.map((id) => [id]), order.unanswered].every((ended) =>
      sameConcentrationSave(hole, holeAfter([...order.failed, ...ended])),
    )
  );
}

/**
 * The battle with the Concentration of each creature that the damage drops to
 * 0 Hit Points ended. A creature that could gain Temporary Hit Points as an
 * earlier creature drops keeps its save.
 */
function battleWithoutConcentrationOfTheDropped(input: {
  readonly state: BattleState;
  readonly damages: readonly OrderedConcentrationDamage[];
  readonly damageDispositions: ReadonlyMap<
    CombatantId,
    BattleAttackDamageDisposition
  >;
}): BattleState {
  let battle = input.state;
  let earlierDrop = false;
  for (const damage of input.damages) {
    const { damaged, targetReducedToZeroHitPoints } = resolveHpDamage({
      state: input.state,
      target: damage.target,
      damageAmount: damage.damageAmount,
      damageTypes: damage.damageTypes,
      deathFailuresAtZeroHp: 1,
      ...optionalProperty(
        "damageDisposition",
        input.damageDispositions.get(damage.target.combatantId),
      ),
    });
    if (
      damage.target.concentration !== null &&
      damaged.concentration === null &&
      !(earlierDrop && mayGainTemporaryHitPointsAsAnEnemyDrops(damage.target))
    )
      battle = battleWithoutConcentration(battle, damage.target.combatantId);
    earlierDrop = earlierDrop || targetReducedToZeroHitPoints;
  }
  return battle;
}

function mayGainTemporaryHitPointsAsAnEnemyDrops(
  creature: BattleCreatureState,
): boolean {
  return (
    isCharacterBattleCreatureState(creature) &&
    enemyZeroHitPointTemporaryHitPointsProcedures(creature).length > 0
  );
}

function concentrationHolesIn(
  state: BattleState,
  { target, damageAmount }: OrderedConcentrationDamage,
): readonly BattleConcentrationSavingThrowHole[] {
  return damageLifecycleConcentrationSavingThrowHoles({
    state,
    target: state.combatants.get(target.combatantId) ?? target,
    damageAmount,
  });
}

function battleWithoutConcentration(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  return {
    ...state,
    combatants: breakCombatantConcentration(
      state,
      state.combatants,
      combatantId,
    ).value,
  };
}

function sameConcentrationSave(
  hole: BattleConcentrationSavingThrowHole,
  other: BattleConcentrationSavingThrowHole | undefined,
): boolean {
  return (
    other !== undefined &&
    hole.rollMode === other.rollMode &&
    JSON.stringify(hole.targetBonuses) === JSON.stringify(other.targetBonuses)
  );
}

export function fillsMatchingHoleIds<
  F extends { readonly holeId: BattleHoleId },
>(
  fills: readonly F[],
  holes: readonly { readonly holeId: BattleHoleId }[],
): readonly F[] {
  const holeIds = new Set(holes.map((hole) => hole.holeId));
  return fills.filter((fill) => holeIds.has(fill.holeId));
}

/** The damaged creature's own answer among those one damage asks for. */
export function concentrationSavingThrowFillForDamagedTarget(
  fills: readonly ConcentrationSavingThrowFill[],
  holes: readonly BattleConcentrationSavingThrowHole[],
  targetId: CombatantId,
): ConcentrationSavingThrowFill | undefined {
  return fills.find((fill) => {
    const hole = holes.find((candidate) => candidate.holeId === fill.holeId);
    return hole?.combatantId === targetId;
  });
}

export function damageLifecycleConcentrationSavingThrowFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly ConcentrationSavingThrowFill[];
}):
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleConcentrationSavingThrowHole[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleConcentrationSavingThrowHole>;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const holes = damageLifecycleConcentrationSavingThrowHoles(input);
  const everyFillHasMatchingHole = input.fills.every((fill) =>
    holes.some((candidate) => candidate.holeId === fill.holeId),
  );
  if (everyFillHasMatchingHole) {
    const missingHoles = holes.filter(
      (hole) => !input.fills.some((fill) => fill.holeId === hole.holeId),
    );
    if (isReadonlyArrayNonEmpty(missingHoles)) {
      return { tag: "needsHoles", holes: missingHoles };
    }
    return { tag: "ok", holes };
  }
  return {
    tag: "invalid",
    message:
      holes.length === 0
        ? "Concentration Saving Throw fill is only valid for a concentrating damaged target."
        : "Concentration Saving Throw fill does not match the damaged target or linked-protection caster.",
  };
}

export function linkedDefenseResistanceDamageShareConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): readonly BattleConcentrationSavingThrowHole[] {
  if (input.damageAmount <= 0) {
    return [];
  }
  return creaturesTakingTheSameDamage(input.state, input.target).flatMap(
    (sharer) => {
      const hole = sharedDamageConcentrationSavingThrowHole(input, sharer);
      return hole === null ? [] : [hole];
    },
  );
}

/**
 * The save of a creature that takes the same damage as the target. The hole
 * names the target too: an area can also deal the creature damage of its own,
 * which asks for another save.
 */
function sharedDamageConcentrationSavingThrowHole(
  input: {
    readonly state: BattleState;
    readonly target: BattleCreatureState;
    readonly damageAmount: number;
  },
  sharer: BattleCreatureState,
): BattleConcentrationSavingThrowHole | null {
  const hole = concentrationSavingThrowHole(
    input.state,
    sharer,
    input.damageAmount,
  );
  if (hole === null) return null;
  const key = `${hole.holeId}:shared-with:${input.target.combatantId}`;
  return {
    ...hole,
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
  };
}

export function damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): ReturnType<typeof checkSaveGatedConditionWithRepeatDamageRepeatSaveFills> {
  const holes =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(input);
  return checkSaveGatedConditionWithRepeatDamageRepeatSaveFills({
    holes,
    fills: input.fills,
  });
}

export function resolveSaveGatedConditionDamageRepeatSave(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): SaveGatedConditionDamageRepeatSaveResolution {
  const holes =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(input);
  const matchedFills = fillsMatchingHoleIds(input.fills, holes);
  const check =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      ...input,
      fills: matchedFills,
    });
  return Match.value(check).pipe(
    Match.when({ tag: "invalid" }, ({ message }) => ({
      tag: "invalid" as const,
      message,
    })),
    Match.when({ tag: "needsHoles" }, ({ holes: missingHoles }) =>
      isReadonlyArrayNonEmpty(missingHoles)
        ? {
            tag: "needsHoles" as const,
            holes,
            missingHoles,
          }
        : {
            tag: "invalid" as const,
            message:
              "Save-gated condition damage repeat-save resolution produced no missing holes.",
          },
    ),
    Match.when({ tag: "ok" }, () => ({
      tag: "ok" as const,
      holes,
      context: {
        kind: "repeatSave" as const,
        occurrenceKey: input.damageOccurrenceKey,
        fills: matchedFills,
      },
    })),
    Match.exhaustive,
  );
}

export function damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): readonly SaveGatedConditionWithRepeatRepeatSaveHole[] {
  return input.damageAmount > 0
    ? [
        ...saveGatedConditionWithRepeatDamageRepeatSaveHoles(
          input.state,
          input.target,
          input.damageOccurrenceKey,
        ),
        ...linkedDefenseResistanceDamageShareSaveGatedConditionWithRepeatRepeatSaveHoles(
          input,
        ),
      ]
    : [];
}

function linkedDefenseResistanceDamageShareSaveGatedConditionWithRepeatRepeatSaveHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): ReturnType<typeof saveGatedConditionWithRepeatDamageRepeatSaveHoles> {
  return creaturesTakingTheSameDamage(input.state, input.target).flatMap(
    (sharer) =>
      saveGatedConditionWithRepeatDamageRepeatSaveHoles(
        input.state,
        sharer,
        input.damageOccurrenceKey,
      ),
  );
}

function applyLinkedDefenseResistanceDamageShareDamageShare(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageTypes: readonly DamageType[];
  readonly concentrationSavingThrows: readonly ConcentrationSavingThrowFill[];
  readonly dispositions: SharedDamageDispositions | undefined;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
}): BattleState {
  return creaturesTakingTheSameDamage(input.state, input.target).reduce(
    (state, { combatantId }) => {
      const sharer = state.combatants.get(combatantId);
      if (sharer === undefined) {
        return state;
      }
      const concentrationSave = sharedDamageConcentrationSavingThrowHole(
        input,
        sharer,
      );
      const concentrationSavingThrow =
        concentrationSave === null
          ? undefined
          : input.concentrationSavingThrows.find(
              (fill) => fill.holeId === concentrationSave.holeId,
            );
      return applyBattleHitPointDamage({
        state,
        target: sharer,
        damageAmount: input.damageAmount,
        damageTypes: input.damageTypes,
        deathFailuresAtZeroHp: 1,
        concentrationSavingThrow,
        damageDisposition: input.dispositions?.get(combatantId),
        saveGatedConditionDamageRepeatSave:
          input.saveGatedConditionDamageRepeatSave,
        suppressLinkedDefenseResistanceDamageShareDamageShare: true,
      });
    },
    input.state,
  );
}

/**
 * Everyone who takes the damage this creature takes: those who warded it with
 * Warding Bond, the creature it holds if it is a Cloaker or an Animated Rug,
 * and those who warded that creature. Each takes it once.
 */
export function creaturesTakingTheSameDamage(
  state: BattleState,
  target: BattleCreatureState,
): readonly BattleCreatureState[] {
  const hosts = heldCreaturesSharingDamage(state, target.combatantId).flatMap(
    (hostId) => {
      const host = state.combatants.get(hostId);
      return host === undefined ? [] : [host];
    },
  );
  const sharers = [
    ...linkedDefenseResistanceDamageShareCasters(state, target),
    ...hosts,
    ...hosts.flatMap((host) =>
      linkedDefenseResistanceDamageShareCasters(state, host),
    ),
  ];
  return [
    ...new Map(
      sharers
        .filter(({ combatantId }) => combatantId !== target.combatantId)
        .map((sharer) => [sharer.combatantId, sharer]),
    ).values(),
  ];
}

function linkedDefenseResistanceDamageShareCasters(
  state: BattleState,
  target: BattleCreatureState,
): readonly BattleCreatureState[] {
  return target.activeEffects
    .filter(isLinkedDefenseResistanceDamageShareEffect)
    .flatMap((effect) => {
      const caster = linkedDefenseResistanceDamageShareCaster(
        state,
        target,
        effect.sourceCombatantId,
      );
      return caster === null ? [] : [caster];
    });
}

function linkedDefenseResistanceDamageShareCaster(
  state: BattleState,
  target: BattleCreatureState,
  casterId: CombatantId,
): BattleCreatureState | null {
  // A caster that isn't on the battlefield isn't affected by what happens there.
  const caster = combatantOnBattlefield(state, casterId);
  if (
    caster === undefined ||
    caster.combatantId === target.combatantId ||
    Number(caster.hp) === 0 ||
    barrierSeparates(state, target.combatantId, casterId)
  ) {
    return null;
  }
  return caster;
}

function applySpawnedCompanionZeroHitPointDisappearanceAfterDamage(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly priorHp: Hp;
  readonly nextHp: Hp;
}): BattleState {
  if (input.priorHp <= 0 || input.nextHp !== 0) {
    return input.state;
  }
  const entry = findPresentFamiliarById(input.state, input.targetId);
  if (entry === null) {
    return input.state;
  }
  const retainedForm = retainedStoredFormForPresentCompanion({
    state: input.state,
    companionId: entry.companionId,
    companion: entry.familiar,
  });
  if (typeof retainedForm === "string") {
    return removeInvalidPresentSpawnedCompanionAfterZeroHitPointDamage({
      state: input.state,
      companionId: entry.companionId,
      ownerId: entry.ownerId,
    });
  }
  const target = input.state.combatants.get(input.targetId);
  /* v8 ignore start -- @preserve -- A present familiar is removed only after its live combatant has been resolved; a missing entry is malformed cross-record state. */
  if (target === undefined) {
    return removeInvalidPresentSpawnedCompanionAfterZeroHitPointDamage({
      state: input.state,
      companionId: entry.companionId,
      ownerId: entry.ownerId,
    });
  }
  /* v8 ignore stop -- @preserve */
  const disappearedFamiliar = spawnedCompanionDisappearedAtZeroHitPointsState({
    storedForm: retainedForm,
    ownerId: entry.ownerId,
    identity: entry.familiar.identity,
    protocol: entry.familiar.protocol,
    creatureTypeOverride: entry.familiar.creatureTypeOverride,
    reactionAvailable: target.reactionAvailable,
  });
  const removed = removeCombatantsFromBattle({
    state: input.state,
    combatantIds: [input.targetId],
  });
  const stateWithoutFamiliar = Result.isFailure(removed)
    ? input.state
    : removed.success;
  return {
    ...stateWithoutFamiliar,
    companions: setCompanion(
      stateWithoutFamiliar.companions,
      disappearedFamiliar,
    ),
  };
}

/* v8 ignore start -- @preserve -- Malformed cross-record state repair: runtime admission creates present familiars with matching Stat Block combatants; this branch defensively removes an independently decoded or forged inconsistent companion record. */
function removeInvalidPresentSpawnedCompanionAfterZeroHitPointDamage(input: {
  readonly state: BattleState;
  readonly companionId: CombatantId;
  readonly ownerId: CombatantId;
}): BattleState {
  const removed = removeCombatantsFromBattle({
    state: input.state,
    combatantIds: [input.companionId],
  });
  const stateWithoutCombatant = Result.isFailure(removed)
    ? input.state
    : removed.success;
  const companions = new Map(stateWithoutCombatant.companions);
  companions.delete(input.ownerId);
  return { ...stateWithoutCombatant, companions };
}
/* v8 ignore stop -- @preserve */

function applySaveGatedConditionWithRepeatDamageRepeatSaves(
  state: BattleState,
  targetId: CombatantId,
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  const succeededEffects = saveGatedConditionWithRepeatEffects(target).filter(
    (effect) => {
      const hole = saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        targetId,
        effect,
        damageOccurrenceKey,
      );
      const fill = fills.find((candidate) => candidate.holeId === hole.holeId);
      if (
        fill === undefined ||
        validateSaveGatedConditionWithRepeatRepeatSavingThrowOutcome(
          fill.value,
          targetId,
        ) !== null
      ) {
        return false;
      }
      return (
        savingThrowOutcomesThatStand(fill.value).outcomes[0]?.succeeded === true
      );
    },
  );
  return succeededEffects.reduce(
    (nextState, effect) =>
      removeConditionEffectFromTarget(nextState, targetId, effect.effectRef),
    state,
  );
}

export type AttackDamageApplication = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly damageAmount: DamageAmount;
  readonly damageTypes: readonly DamageType[];
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly attackDamageRiders: readonly AttackDamageRider[];
  /** The hit's damage also drains the target's maximum (Life Drain). */
  readonly hitPointMaximumDecrease?: SettledHitPointMaximumDecrease | undefined;
  /** The conditions the hit gives until a turn, once its damage is dealt. */
  readonly timedConditions?: StatBlockAttackTimedConditions | undefined;
  /** The limit the hit puts on its target, once its damage is dealt. */
  readonly limit?: StatBlockAttackLimit | undefined;
  readonly weaponDamageDiceRollChoice?:
    | WeaponDamageDiceRollChoiceFill
    | undefined;
  readonly concentrationSavingThrow?:
    | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
    | undefined;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?: readonly ConcentrationSavingThrowFill[];
  readonly spatialFacts?: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?:
    | BattleDamageRelationshipDecisions
    | undefined;
};

export function attackHitPointDamageApplication(
  input: AttackDamageApplication,
) {
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined) return undefined;
  return {
    state: input.state,
    target,
    damageAmount: Number(input.damageAmount),
    damageTypes: input.damageTypes,
    ...optionalProperty(
      "hitPointMaximumDecrease",
      input.hitPointMaximumDecrease,
    ),
    deathFailuresAtZeroHp: input.deathFailuresAtZeroHp,
    damageDisposition: input.damageDisposition,
    damageSourceId: input.attackerId,
    concentrationSavingThrow: input.concentrationSavingThrow,
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      input.linkedDefenseResistanceDamageShareConcentrationSavingThrows ?? [],
    saveGatedConditionDamageRepeatSave:
      input.saveGatedConditionDamageRepeatSave,
    spatialFacts: input.spatialFacts ?? [],
    ...optionalProperty("relationshipDecisions", input.relationshipDecisions),
  };
}

export function applyAttackDamageAmount(
  input: AttackDamageApplication,
): BattleState {
  const damage = attackHitPointDamageApplication(input);
  return damage === undefined
    ? input.state
    : finishAttackDamageApplication(input, applyBattleHitPointDamage(damage));
}

export function finishAttackDamageApplication(
  input: AttackDamageApplication,
  afterDamage: BattleState,
): BattleState {
  const riders = input.attackDamageRiders.map((rider) => ({
    ...rider,
    attackerId: input.attackerId,
  }));
  return normalizeBattleGrapples(
    recordAttackDamageUnitsUsed(
      stateAfterFrostsChill({
        state: battleAfterHitRidersWithDamage(input, afterDamage),
        attackerId: input.attackerId,
        targetId: input.targetId,
        riders,
        damageAmount: Number(input.damageAmount),
      }),
      riders,
      input.weaponDamageDiceRollChoice === undefined
        ? []
        : [
            {
              attackerId: input.attackerId,
              procedureRef: input.weaponDamageDiceRollChoice.procedureRef,
            },
          ],
    ),
  );
}

/**
 * The hit's damage and its conditions or limit are one step, so a Reaction to
 * the damage dealt finds the target with them (ASSUMPTIONS A129).
 */
function battleAfterHitRidersWithDamage(
  input: AttackDamageApplication,
  afterDamage: BattleState,
): BattleState {
  const { attackerId, targetId, timedConditions, limit } = input;
  const afterConditions =
    timedConditions === undefined
      ? afterDamage
      : battleAfterStatBlockAttackTimedConditions({
          state: afterDamage,
          attackerId,
          targetId,
          timedConditions,
        });
  return limit === undefined
    ? afterConditions
    : battleWithStatBlockAttackLimit({
        state: afterConditions,
        attackerId,
        targetId,
        limit,
      });
}

/**
 * The battle once the target has the attack's conditions. Concentration ends
 * when they leave it Incapacitated.
 */
export function battleAfterStatBlockAttackTimedConditions(
  hit: Pick<AttackDamageApplication, "attackerId" | "targetId"> & {
    readonly state: BattleState;
    readonly timedConditions: StatBlockAttackTimedConditions;
  },
): BattleState {
  return breakConcentrationIfCombatantIsIncapacitated(
    battleWithStatBlockAttackTimedConditions(hit),
    hit.targetId,
  );
}

/**
 * Whether dealing the rider spends it for the turn. Radiant Strikes has no
 * use limit: it deals its damage with every hit.
 */
function attackDamageRiderSpentForTurn(
  state: BattleState,
  rider: AttackDamageRider,
): boolean {
  const attacker = state.combatants.get(rider.attackerId);
  const procedure = isCharacterBattleCreatureState(attacker)
    ? attacker.origin.execution.procedureBindings.find(
        ({ procedureRef }) => procedureRef === rider.procedureRef,
      )?.procedure
    : undefined;
  return (
    procedure?.kind !== "unitFeature" ||
    procedure.execution.kind !== "attackDamageRider" ||
    procedure.execution.usageLimit !== "none"
  );
}

export function recordAttackDamageUnitsUsed(
  state: BattleState,
  dealtAttackDamageRiders: readonly AttackDamageRider[],
  weaponDamageDiceRollChoices: readonly WeaponDamageDiceRollChoiceUsage[] = [],
): BattleState {
  const attackDamageRiders = dealtAttackDamageRiders.filter((rider) =>
    attackDamageRiderSpentForTurn(state, rider),
  );
  if (
    attackDamageRiders.length === 0 &&
    weaponDamageDiceRollChoices.length === 0
  ) {
    return state;
  }
  const spent = stateWithGiantAncestryDamageUsesSpent(
    state,
    attackDamageRiders,
  );
  return {
    ...spent,
    currentTurnResources: {
      ...spent.currentTurnResources,
      attackDamageRidersUsedThisTurn: [
        ...state.currentTurnResources.attackDamageRidersUsedThisTurn,
        ...attackDamageRiders.map((rider) => ({
          attackerId: rider.attackerId,
          procedureRef: rider.procedureRef,
        })),
      ],
      weaponDamageDiceRollChoicesUsedThisTurn: [
        ...state.currentTurnResources.weaponDamageDiceRollChoicesUsedThisTurn,
        ...weaponDamageDiceRollChoices,
      ],
    },
  };
}

export function markMarkedDamageRiderTransferAvailable(
  state: BattleState,
  targetId: CombatantId,
  priorHp: Hp,
  nextHp: Hp,
): BattleState {
  if (priorHp <= 0 || nextHp !== 0) {
    return state;
  }
  const combatants = new Map(state.combatants);
  let changed = false;
  for (const [combatantId, combatant] of combatants) {
    const activeEffects = combatant.activeEffects.map((effect) => {
      if (
        effect.kind !== "spellMarkedDamageRider" ||
        effect.targetCombatantId !== targetId ||
        effect.transfer.kind !== "awaitingTargetDrop"
      ) {
        return effect;
      }
      return {
        ...effect,
        transfer:
          effect.transfer.retargetTiming === "sameTurn"
            ? { kind: "available", retargetTiming: "sameTurn" }
            : {
                kind: "availableAfterTurn",
                retargetTiming: "laterTurn",
                droppedOnTurn: {
                  actorId: currentActorId(state),
                  round: state.initiative.round,
                },
              },
      } satisfies BattleActiveEffect;
    });
    if (
      activeEffects.some(
        (effect, index) => effect !== combatant.activeEffects[index],
      )
    ) {
      changed = true;
      combatants.set(combatantId, { ...combatant, activeEffects });
    }
  }
  return changed ? { ...state, combatants } : state;
}

/** Damage from no creature ends only the conditions that any damage ends. */
export function removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly(
  state: BattleState,
  /** The creature that dealt the damage, or undefined when none did. */
  damageSourceId: CombatantId | undefined,
  targetId: CombatantId,
  relationshipDecisions: readonly BattleDamageRelationshipDecisionFacts[],
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  const endedByCastersSide = target.activeEffects.filter(
    (effect): effect is ConditionActiveEffect =>
      isConditionEndedByCastersSide(effect) &&
      (damageSourceId === effect.sourceCombatantId ||
        relationshipDecisions.some(
          (decision) =>
            decision.kind === "targetDamagedByCasterOrAlly" &&
            decision.targetId === targetId &&
            decision.effectSourceId === effect.sourceCombatantId &&
            decision.sourceIsAlly,
        )),
  );
  const expiring = target.activeEffects.filter(
    (effect): effect is ConditionActiveEffect =>
      endedByCastersSide.some((ended) => ended === effect) ||
      isConditionActiveEffectEndingBy(effect, "anyDamage") ||
      isConditionActiveEffectEndingBy(
        effect,
        "anyDamageOrSourceIncapacitatedOrDead",
      ),
  );
  if (expiring.length === 0) {
    return state;
  }
  const activeEffects = target.activeEffects.filter(
    (effect) => !expiring.some((expired) => expired === effect),
  );
  const nextCombatant: BattleCreatureState = { ...target, activeEffects };
  return {
    ...state,
    combatants:
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
        new Map(state.combatants).set(targetId, nextCombatant),
        endedByCastersSide,
      ),
  };
}

type BattleDamageContext = {
  readonly deathFailuresAtZeroHp: DeathSaveCount;
  readonly damageDisposition?: BattleAttackDamageDisposition;
};

type PositiveHpDamageOutcome =
  | { readonly kind: "ordinaryDamage" }
  | { readonly kind: "ordinaryDropToZero" }
  | { readonly kind: "knockOut" }
  | {
      readonly kind: "spellProtection";
      readonly effectRef: BattleEffectExecutionRef;
    };

export function projectPositiveHpDamageOutcome(input: {
  readonly state: Pick<BattleState, "combatants">;
  readonly target: BattleCreatureState;
  readonly projection: HpDamageProjection;
  readonly damageDisposition?: BattleAttackDamageDisposition;
}): PositiveHpDamageOutcome {
  const { state, target, projection, damageDisposition } = input;
  if (
    !hpDamageProjectionAllowsKnockOut(projection) ||
    zeroHpLifecycleIsTerminal(target)
  )
    return { kind: "ordinaryDamage" };
  if (damageDisposition?.kind === "knockOut") return { kind: "knockOut" };
  const effectRef = zeroHitPointProtectionRef(state, target);
  return effectRef === undefined
    ? { kind: "ordinaryDropToZero" }
    : { kind: "spellProtection", effectRef };
}

/** The spell (Death Ward) that now keeps the creature from dying, if any. */
function zeroHitPointProtectionRef(
  state: Pick<BattleState, "combatants">,
  target: BattleCreatureState,
): BattleEffectExecutionRef | undefined {
  const protections = target.activeEffects.filter(
    (effect) => effect.kind === "spellDamageZeroHitPointProtection",
  );
  if (protections.length === 0) return undefined;

  const suppressed = magicSuppressionOngoingSpellEffectKeys(state);
  const applicable = protections.filter(
    (effect) =>
      !suppressed.has(
        ongoingSpellEffectRefKey(
          magicSuppressionOngoingSpellEffectRefForActiveEffect(effect),
        ),
      ),
  );
  // Same-spell castings have equal potency. One newest applicable occurrence
  // answers even if distinct spell definitions provide this protection.
  return combinedSpellEffects(applicable, () => 1).at(-1)?.effectRef;
}

type ResolveHpDamageInput = {
  readonly state: Pick<BattleState, "combatants">;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageTypes: readonly DamageType[];
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition?: BattleAttackDamageDisposition;
};

export function resolveHpDamage(damage: ResolveHpDamageInput): {
  readonly damaged: BattleCreatureState;
  readonly targetReducedToZeroHitPoints: boolean;
} {
  const input = {
    ...damage,
    target: creatureTakingDamage(damage.target, damage.damageAmount),
  };
  const projection = hpDamageProjection(input.target, input.damageAmount);
  const outcome = projectPositiveHpDamageOutcome({ ...input, projection });
  const resolved = applyHpDamage(input.target, projection, input, outcome);
  if (zeroHpLifecycleIsTerminal(input.target)) {
    return { damaged: resolved, targetReducedToZeroHitPoints: false };
  }
  const { creature: damaged, allHeadsDied } = creatureHeadsAfterDamage(
    resolved,
    input,
  );
  if (allHeadsDied) {
    return {
      damaged: creatureDeadAtZeroHitPoints(damaged),
      targetReducedToZeroHitPoints: true,
    };
  }
  return {
    damaged,
    // #739 retains the original reduction for optional Relentless Endurance.
    // A mandatory spell replacement or a chosen Knock Out prevents the drop.
    targetReducedToZeroHitPoints: outcome.kind === "ordinaryDropToZero",
  };
}

function applyHpDamage(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
  context: ResolveHpDamageInput,
  outcome: PositiveHpDamageOutcome,
): BattleCreatureState {
  if (projection.effectiveDamage <= 0 || zeroHpLifecycleIsTerminal(combatant)) {
    return combatant;
  }
  return projection.currentHp <= 0
    ? applyDamageToZeroHitPointCreature(
        battleCreatureStateWithDamageProjection(combatant, projection),
        projection,
        context,
      )
    : creatureAfterLosingHitPoints(
        combatant,
        projection,
        outcome,
        context.damageDisposition,
      );
}

/** A creature with Hit Points once it has lost some, and what a drop to 0 does. */
function creatureAfterLosingHitPoints(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
  outcome: PositiveHpDamageOutcome,
  disposition: BattleAttackDamageDisposition | undefined,
): BattleCreatureState {
  if (outcome.kind === "spellProtection") {
    const protectedTarget = battleCreatureStateWithDamageProjection(combatant, {
      ...projection,
      nextHp: Hp(1),
    });
    return {
      ...protectedTarget,
      activeEffects: protectedTarget.activeEffects.filter(
        (effect) => effect.effectRef !== outcome.effectRef,
      ),
    };
  }

  const damaged = battleCreatureStateWithDamageProjection(
    combatant,
    projection,
  );
  if (outcome.kind === "ordinaryDamage") return damaged;
  if (outcome.kind === "knockOut") return applyKnockOut(damaged);
  if (projection.hitPointMaximumDeathTestKills) {
    return applyInstantDeath(damaged);
  }
  return (
    creatureAfterZeroHitPointReplacement(combatant, projection, disposition) ??
    applyDropToZeroHpLifecycle(damaged)
  );
}

/** The creature once the feature it chose has answered its drop to 0, if any. */
function creatureAfterZeroHitPointReplacement(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
  disposition: BattleAttackDamageDisposition | undefined,
): BattleCreatureState | null {
  if (
    disposition?.kind !== "zeroHitPointReplacement" ||
    !hpDamageProjectionAllowsKnockOut(projection) ||
    combatant.origin.kind !== "character"
  ) {
    return null;
  }
  const capability = zeroHitPointReplacementCapabilities(combatant.origin).find(
    ({ procedureRef }) => procedureRef === disposition.procedureRef,
  );
  const resource =
    capability === undefined
      ? null
      : availableZeroHitPointReplacementResource(
          combatant.origin,
          capability.resourcePoolRef,
        );
  return resource === null
    ? null
    : applyZeroHitPointReplacement(
        combatant,
        projection,
        combatant.origin,
        resource,
      );
}

/**
 * The battle once a creature with Hit Points loses some without taking damage.
 * Dropping to 0 Hit Points this way does what any drop to 0 does; nothing that
 * damage sets off happens (ASSUMPTIONS A124).
 */
export function applyBattleHitPointLoss(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly hitPoints: number;
  readonly disposition: BattleAttackDamageDisposition;
}): BattleState {
  const { state, target, hitPoints } = input;
  const projection = hitPointLossProjection(target, hitPoints);
  const reduced = creatureAfterLosingHitPoints(
    target,
    projection,
    projectPositiveHpDamageOutcome({ state, target, projection }),
    input.disposition,
  );
  return battleAfterZeroHitPointConsequences({
    state: battleWithReducedCreature({
      state,
      target,
      reduced,
      concentrationEnds: concentrationEndsAfterDamage(
        target,
        reduced,
        undefined,
      ),
    }),
    target,
    nextHp: reduced.hp,
    shareDamage: (reducedState) => reducedState,
  });
}

/**
 * The battle once something other than damage would kill a creature. Death Ward
 * negates "an effect that would kill it instantly without dealing damage", and
 * ends (spells.md, "Death Ward").
 */
export function battleAfterCreatureDies(
  state: BattleState,
  target: BattleCreatureState,
): BattleState {
  const protectionRef = zeroHitPointProtectionRef(state, target);
  if (protectionRef !== undefined) {
    return battleWithCreature(state, {
      ...target,
      activeEffects: target.activeEffects.filter(
        ({ effectRef }) => effectRef !== protectionRef,
      ),
    });
  }
  const reduced = creatureDeadAtZeroHitPoints(target);
  return battleAfterZeroHitPointConsequences({
    state: battleWithReducedCreature({
      state,
      target,
      reduced,
      concentrationEnds: concentrationEndsAfterDamage(
        target,
        reduced,
        undefined,
      ),
    }),
    target,
    nextHp: reduced.hp,
    shareDamage: (reducedState) => reducedState,
  });
}

function applyDamageToZeroHitPointCreature(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
  context: Omit<BattleDamageContext, "deathFailuresAtZeroHp"> & {
    readonly deathFailuresAtZeroHp: 1 | 2;
  },
): BattleCreatureState {
  // Damage at 0 Hit Points counts the whole hit, including any part that
  // Temporary Hit Points absorb (rule-core zero-hit-point-lifecycle.qnt,
  // applyDamageToZeroHitPointCreature). applyHpDamage has already returned
  // for a hit of 0.
  return projection.hitPointMaximumDeathTestKills
    ? applyInstantDeath(combatant)
    : applyDamageAtZeroHp(combatant, {
        ...context,
        deathFailuresAtZeroHp: deathSaveCount(context.deathFailuresAtZeroHp),
      });
}

import type { HpDamageProjection } from "./battle-runtime-protocol.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import {
  stateAfterFrostsChill,
  stateWithGiantAncestryDamageUsesSpent,
} from "./giant-ancestry-after-hit.ts";

export function hpDamageProjection(
  combatant: BattleCreatureState,
  damageAmount: number,
): HpDamageProjection {
  const effectiveDamage = Math.max(0, Math.floor(damageAmount));
  const currentTempHp = Number(combatant.tempHp);
  const currentHp = Number(combatant.hp);
  const tempHpAbsorbed = Math.min(currentTempHp, effectiveDamage);
  const hpDamage = effectiveDamage - tempHpAbsorbed;
  const nextHp = Hp(Math.max(0, currentHp - hpDamage));
  return {
    effectiveDamage,
    currentTempHp,
    tempHpAbsorbed,
    currentHp,
    hpDamage,
    nextHp,
    hitPointMaximumDeathTestKills: damageMeetsHitPointMaximumDeathTest({
      currentHp,
      effectiveDamage,
      hpDamage,
      hitPointMaximum: Number(effectiveHitPointMaximum(combatant)),
    }),
  };
}

/**
 * Losing Hit Points without damage: Temporary Hit Points don't absorb it, and
 * the Hit Point maximum death test, which counts damage, never kills
 * (ASSUMPTIONS A124).
 */
export function hitPointLossProjection(
  combatant: BattleCreatureState,
  hitPoints: number,
): HpDamageProjection {
  const currentHp = Number(combatant.hp);
  return {
    effectiveDamage: hitPoints,
    currentTempHp: Number(combatant.tempHp),
    tempHpAbsorbed: 0,
    currentHp,
    hpDamage: hitPoints,
    nextHp: Hp(Math.max(0, currentHp - hitPoints)),
    hitPointMaximumDeathTestKills: false,
  };
}

// The Hit Point maximum death test. At 0 Hit Points it compares the whole hit
// ("Damage at 0 Hit Points"); otherwise it compares what remains after the
// creature drops to 0 ("Massive Damage").
function damageMeetsHitPointMaximumDeathTest(input: {
  readonly currentHp: number;
  readonly effectiveDamage: number;
  readonly hpDamage: number;
  readonly hitPointMaximum: number;
}): boolean {
  if (input.currentHp <= 0) {
    return (
      input.effectiveDamage > 0 &&
      input.effectiveDamage >= input.hitPointMaximum
    );
  }
  return (
    input.hpDamage > 0 &&
    input.hpDamage - input.currentHp >= input.hitPointMaximum
  );
}

export function damageAllowsKnockOut(
  combatant: BattleCreatureState,
  damageAmount: number,
): boolean {
  return hpDamageProjectionAllowsKnockOut(
    hpDamageProjection(combatant, damageAmount),
  );
}

function hpDamageProjectionAllowsKnockOut(
  projection: HpDamageProjection,
): boolean {
  return projection.currentHp > 0 && Number(projection.nextHp) === 0;
}

type CharacterBattleCreatureOrigin = Extract<
  BattleCreatureState["origin"],
  { readonly kind: "character" }
>;

export type ZeroHitPointReplacementCapability = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly resourcePoolRef: CharacterBattleUseCountResourceState["resourcePoolRef"];
};

export function zeroHitPointReplacementCapabilities(
  origin: CharacterBattleCreatureOrigin,
): readonly ZeroHitPointReplacementCapability[] {
  const capabilities: ZeroHitPointReplacementCapability[] = [];
  for (const binding of origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      procedure.kind !== "unitFeature" &&
      procedure.kind !== "unitSupportProfile"
    ) {
      continue;
    }
    const executionKind =
      typeof procedure.execution === "string"
        ? procedure.execution
        : procedure.execution.kind;
    if (
      executionKind !== "zeroHitPointReplacement" ||
      procedure.source.kind !== "resourcePool"
    ) {
      continue;
    }
    const resourcePoolRef = procedure.source.resourcePoolRef;
    if (
      availableZeroHitPointReplacementResource(origin, resourcePoolRef) === null
    ) {
      continue;
    }
    capabilities.push({
      procedureRef: binding.procedureRef,
      resourcePoolRef,
    });
  }
  return capabilities;
}

function availableZeroHitPointReplacementResource(
  origin: CharacterBattleCreatureOrigin,
  resourcePoolRef: CharacterBattleUseCountResourceState["resourcePoolRef"],
): CharacterBattleUseCountResourceState | null {
  const resource = origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  return resource !== undefined && resourceHasUsesRemaining(resource)
    ? resource
    : null;
}

function applyZeroHitPointReplacement(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
  origin: CharacterBattleCreatureOrigin,
  resource: CharacterBattleUseCountResourceState,
): BattleCreatureState {
  const nextCombatant = {
    ...battleCreatureStateWithoutKnockOut(
      combatant,
      Hp(1),
      combatant.standaloneConditions,
    ),
    tempHp: Hp(projection.currentTempHp - projection.tempHpAbsorbed),
  };
  return {
    ...nextCombatant,
    origin: {
      ...origin,
      resources: origin.resources.map((candidate) =>
        candidate === resource
          ? spendCharacterResourceUse(resource)
          : candidate,
      ),
    },
  };
}

function battleCreatureStateWithKnockedOutUnconsciousFields(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return {
    ...combatant,
    hp: knockedOutOneHp(),
    standaloneConditions: knockedOutConditionState(
      combatant.standaloneConditions,
    ),
    positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
  };
}

function applyKnockOut(combatant: BattleCreatureState): BattleCreatureState {
  return battleCreatureStateWithKnockedOutUnconsciousFields(
    withoutConcentration(combatant),
  );
}

export function applyHpHealing(
  battle: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  healingAmount: number,
): BattleCreatureState {
  const effectiveHealing = Math.max(0, Math.floor(healingAmount));
  if (
    effectiveHealing <= 0 ||
    zeroHpLifecycleIsTerminal(combatant) ||
    hitPointRegainPrevented(battle, combatant)
  ) {
    return combatant;
  }

  const currentHp = Number(combatant.hp);
  const nextHp = Hp(
    Math.min(
      Number(effectiveHitPointMaximum(combatant)),
      currentHp + effectiveHealing,
    ),
  );
  const regainedHitPoints = Number(nextHp) > currentHp;
  return regainedHitPoints
    ? battleCreatureStateAfterHitPointIncrease(combatant, nextHp)
    : combatant;
}

/**
 * The dead creature returned to life: with the revival's Hit Points, 1
 * Exhaustion level fewer if it has any, and every effect still on it ("the
 * creature returns to life with any conditions, magical contagions, or curses
 * that were affecting it at death if the durations of those effects are still
 * ongoing", SRD 5.2.1 rules-glossary.md, "Dead"). Its Hit Points are set, not
 * regained, so an effect that prevents regaining them doesn't stop it.
 */
export function revivedCreature(
  creature: BattleCreatureState,
  revival: Pick<SpellRevival, "hitPoints" | "exhaustionReduction">,
): BattleCreatureState {
  return {
    ...battleCreatureStateAfterHitPointIncrease(
      creatureHeadsAfterRevival(creature),
      Hp(
        Math.min(
          Number(effectiveHitPointMaximum(creature)),
          Number(revival.hitPoints),
        ),
      ),
    ),
    deathTime: null,
    exhaustionLevel: reducedExhaustionLevel(
      creature.exhaustionLevel,
      revival.exhaustionReduction,
    ),
  };
}

/**
 * The creature at the end of its own turn, its heads grown and the Hit Points
 * they regain (Multiple Heads).
 */
export function creatureAfterHeadsGrow(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
): BattleCreatureState {
  if (zeroHpLifecycleIsTerminal(creature)) return creature;
  const grown = creatureHeadsAfterOwnTurn(creature);
  return applyHpHealing(battle, grown.creature, grown.hitPointsRegained);
}

/** Whether an effect keeps the creature from regaining Hit Points. */
export function hitPointRegainPrevented(
  battle: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): boolean {
  return combatant.activeEffects.some(
    (effect) =>
      effect.kind === "hitPointRegainPrevented" ||
      conditionPreventsHitPointRegain(battle, combatant, effect),
  );
}

/**
 * A condition effect's clause holds while its condition affects the creature,
 * so an aura or a worn item that makes the creature immune lifts it too.
 */
function conditionPreventsHitPointRegain(
  battle: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  effect: BattleActiveEffect,
): boolean {
  return (
    isConditionActiveEffect(effect) &&
    effect.preventsHitPointRegain === true &&
    effect.conditions.some((condition) =>
      hasCondition(combatantConditions(battle, combatant), condition),
    )
  );
}

type BattleCreatureStateWithOrigin<
  Origin extends BattleCreatureState["origin"],
> = BattleCreatureState & { readonly origin: Origin };

export function applyInitialZeroHpLifecycle<
  Origin extends BattleCreatureState["origin"],
>(
  combatant: BattleCreatureStateWithOrigin<Origin>,
): BattleCreatureStateWithOrigin<Origin> {
  if (Number(combatant.hp) > 0) {
    return combatant;
  }

  const lifecycleState = Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () =>
      withoutConcentration(combatant),
    ),
    Match.when({ policy: "usesDeathSavingThrows" }, () => ({
      ...battleCreatureStateWithKnockOutPreservedConditions(
        combatant,
        applyCondition(combatant.standaloneConditions, "unconscious"),
      ),
    })),
    Match.exhaustive,
  );
  return { ...lifecycleState, origin: combatant.origin };
}

function applyDropToZeroHpLifecycle(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        combatant.standaloneConditions,
      ),
    })),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        applyCondition(combatant.standaloneConditions, "unconscious"),
      ),
      zeroHpLifecycle: {
        ...lifecycle,
        deathSaves: resetDeathSaveRuntimeState(),
      },
    })),
    Match.exhaustive,
  );
}

function applyDamageAtZeroHp(
  combatant: BattleCreatureState,
  context: BattleDamageContext,
): BattleCreatureState {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        combatant.standaloneConditions,
      ),
    })),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        applyCondition(combatant.standaloneConditions, "unconscious"),
      ),
      zeroHpLifecycle: {
        ...lifecycle,
        deathSaves: addDeathFailures(
          lifecycle.deathSaves,
          context.deathFailuresAtZeroHp,
        ),
      },
    })),
    Match.exhaustive,
  );
}

export function startTurnDeathSavingThrowRequired(
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState & {
  readonly zeroHpLifecycle: Extract<
    ZeroHpLifecycle,
    { readonly policy: "usesDeathSavingThrows" }
  >;
} {
  return (
    combatant !== undefined &&
    Number(combatant.hp) === 0 &&
    combatant.zeroHpLifecycle.policy === "usesDeathSavingThrows" &&
    !deathSaveStateIsStable(combatant.zeroHpLifecycle.deathSaves) &&
    !deathSaveStateIsDead(combatant.zeroHpLifecycle.deathSaves)
  );
}

// playing-the-game.md:1233: a creature starting its turn at 0 Hit Points rolls
// a Death Saving Throw. The guard is state only — at 0, not Stable, not dead —
// so `resolveOrderedDeathSavingThrowOccurrence`, the sole caller, enforces once
// per turn via `startTurnOccurrenceHandlesForState`.
export function applyStartTurnDeathSavingThrow(
  battle: CombatantConditionsBattle,
  actorId: CombatantId,
  roll: DeathSavingThrowRoll,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const { combatants } = battle;
  const combatant = combatants.get(actorId);
  if (!startTurnDeathSavingThrowRequired(combatant)) {
    return combatants;
  }

  const deathSavingThrow = resolveDeathSavingThrow(
    combatant.zeroHpLifecycle.deathSaves,
    roll,
    hitPointRegainPrevented(battle, combatant) ? "prevented" : "possible",
  );
  const recoveredHitPoint = deathSavingThrowRegainedHitPoint(
    deathSavingThrow.outcome,
  );
  const nextCombatant = {
    ...battleCreatureStateWithoutKnockOut(
      combatant,
      recoveredHitPoint ? Hp(1) : combatant.hp,
      recoveredHitPoint
        ? removeCondition(combatant.standaloneConditions, "unconscious")
        : combatant.standaloneConditions,
    ),
    zeroHpLifecycle: {
      ...combatant.zeroHpLifecycle,
      deathSaves: deathSavingThrow.state,
    },
  };

  return new Map(combatants).set(actorId, nextCombatant);
}

export function deathSavingThrowHole(
  state: BattleState,
  actor: BattleCreatureState,
): BattleDeathSavingThrowHole {
  return {
    kind: "deathSavingThrow",
    holeInstanceKey: DEATH_SAVING_THROW_HOLE_INSTANCE,
    holeId: DEATH_SAVING_THROW_HOLE_ID,
    label: "Death Saving Throw",
    combatantId: actor.combatantId,
    // A Death Saving Throw is a saving throw: Bless's d4, an aura's bonus
    // and Holy Aura's Advantage reach it. Beacon of Hope names it.
    ...(emanationAuraGrantsSavingThrowAdvantage(
      state,
      actor.combatantId,
      null,
    ) ||
    actor.activeEffects.some(
      (effect) => effect.kind === "deathSavingThrowAdvantage",
    )
      ? { rollMode: "advantage" as const }
      : {}),
    ...savingThrowD20RollModifierHoleField(state, actor),
  };
}

export function statBlockRechargeRollHole(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): BattleStatBlockRechargeRollHole | null {
  if (combatant === undefined) return null;
  const wildShape = activeDruidWildShape(state, combatant);
  const execution =
    wildShape?.admission.execution ??
    (combatant.origin.kind === "statBlock"
      ? combatant.origin.execution
      : undefined);
  const rechargeTargets =
    execution === undefined
      ? []
      : unavailableStatBlockRechargePoolRefs(execution);
  if (rechargeTargets.length === 0) return null;
  return {
    kind: "statBlockRechargeRoll",
    holeInstanceKey: STAT_BLOCK_RECHARGE_ROLL_HOLE_INSTANCE,
    holeId: STAT_BLOCK_RECHARGE_ROLL_HOLE_ID,
    label: "Stat Block Recharge roll",
    combatantId: combatant.combatantId,
    rechargeTargets,
  };
}

export function processStatBlockRechargeRolls(
  state: CombatantConditionsBattle,
  actorId: CombatantId,
  rolls: readonly BattleStatBlockRechargeRollResult[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const { combatants } = state;
  const combatant = combatants.get(actorId);
  if (combatant === undefined) return combatants;
  const wildShape = activeDruidWildShape(state, combatant);
  const execution =
    wildShape?.admission.execution ??
    (combatant.origin.kind === "statBlock"
      ? combatant.origin.execution
      : undefined);
  if (execution === undefined) return combatants;
  const nextExecution = applyStatBlockRechargeRolls(execution, rolls);
  if (wildShape === null) {
    if (combatant.origin.kind !== "statBlock") return combatants;
    return new Map(combatants).set(actorId, {
      ...combatant,
      origin: { ...combatant.origin, execution: nextExecution },
    });
  }
  return new Map(combatants).set(
    actorId,
    applyActiveDruidWildShapeRechargeRolls(state, combatant, rolls),
  );
}

function concentrationEndsAfterDamage(
  target: BattleCreatureState,
  damaged: BattleCreatureState,
  fill: ConcentrationSavingThrowFill | undefined,
): boolean {
  return (
    (target.concentration !== null && damaged.concentration === null) ||
    (fill !== undefined &&
      concentrationSavingThrowFillThatStands(fill).value.succeeded === false &&
      !spellConcentrationIsProtectedFromDamage(target))
  );
}

export function concentrationSavingThrowHole(
  state: BattleState,
  damaged: BattleCreatureState,
  damageAmount: number,
): BattleConcentrationSavingThrowHole | null {
  const effectiveDamage = Math.max(0, Math.floor(damageAmount));
  // Damage that ends its form asks the creature in its true form.
  const combatant = creatureTakingDamage(damaged, effectiveDamage);
  if (
    combatant.concentration === null ||
    effectiveDamage <= 0 ||
    spellConcentrationIsProtectedFromDamage(combatant)
  ) {
    return null;
  }
  const holeKey = `${CONCENTRATION_SAVING_THROW_HOLE_INSTANCE_PREFIX}:${combatant.combatantId}`;
  const contributions = savingThrowContributions(state, combatant, {
    ability: "con",
    // The damage taken asks for this save, even when a spell dealt it
    // (ASSUMPTIONS.md A136).
    against: AGAINST_NONMAGICAL_EFFECT,
    procedureSources: {
      rollModes: concentrationProcedureRollModes(
        combatant,
        combatant.concentration,
      ),
      automaticSuccessTargetIds: [],
      bonuses: [],
    },
  });
  return {
    kind: "concentrationSavingThrow",
    damageOccurrence: { kind: "untrackedDamage" },
    holeInstanceKey: holeInstanceKey(holeKey),
    holeId: holeId(holeKey),
    label: "Concentration Constitution Saving Throw",
    combatantId: combatant.combatantId,
    dc: concentrationSavingThrowDc(effectiveDamage),
    damageAmount: toDamageAmount(effectiveDamage),
    targetBonuses: savingThrowBonusesFromContributions(contributions),
    ...optionalProperty(
      "rollMode",
      savingThrowRollModeFromContributions(contributions),
    ),
  };
}

function spellConcentrationIsProtectedFromDamage(
  combatant: BattleCreatureState,
): boolean {
  const { concentration, origin } = combatant;
  if (
    concentration?.effectKind !== "spellEffect" ||
    origin.kind !== "character"
  )
    return false;

  return origin.execution.procedureBindings.some(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "spellConcentrationDamageProtection" &&
      procedure.execution.spellProcedureRefs.includes(
        concentration.sourceProcedureRef,
      ),
  );
}

// Eldritch Mind, or the spell's own Advantage on saves to maintain it.
function concentrationProcedureRollModes(
  combatant: BattleCreatureState,
  concentration: NonNullable<BattleCreatureState["concentration"]>,
): readonly BattleSavingThrowRollModeProjection[] {
  return combatantHasEldritchMind(combatant) ||
    concentration.maintenanceSavingThrowRollMode === "advantage"
    ? [{ targetId: combatant.combatantId, rollMode: "advantage" }]
    : [];
}

function combatantHasEldritchMind(combatant: BattleCreatureState): boolean {
  return (
    combatant.origin.kind === "character" &&
    combatant.origin.invocationFeatures.some(
      (feature) => feature.tag === "eldritchMind",
    )
  );
}

function applyInstantDeath(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        combatant.standaloneConditions,
      ),
    })),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) => ({
      ...battleCreatureStateWithoutKnockOut(
        withoutConcentration(combatant),
        combatant.hp,
        applyCondition(combatant.standaloneConditions, "unconscious"),
      ),
      zeroHpLifecycle: {
        ...lifecycle,
        deathSaves: addDeathFailures(lifecycle.deathSaves, deathSaveCount(3)),
      },
    })),
    Match.exhaustive,
  );
}

/** The creature once its own Concentration is broken, not anybody else's. */
function withoutConcentration(
  combatant: BattleCreatureState,
): BattleCreatureState {
  const { combatantId, concentration } = combatant;
  if (concentration === null) return combatant;
  return {
    ...combatant,
    concentration: null,
    activeEffects: combatant.activeEffects.filter(
      (effect) =>
        !concentrationBrokenEffectFrom(effect, combatantId, concentration),
    ),
  };
}

export function breakCombatantConcentration(
  state: BattleState,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  combatantId: CombatantId,
  priorConcentration?: BattleConcentration,
): BreakCombatantConcentrationResult {
  const broken =
    combatants.get(combatantId)?.concentration ?? priorConcentration;
  if (broken === undefined) {
    return {
      value: combatants,
      grantedFlightEndFallCleanupFrames: [],
      spellEndTargetStatePromotionIds: [],
    };
  }
  const grantedFlightEndFallCleanupFrames: BattleFlySpeedGrantEndFallCleanupFrame[] =
    [];
  const spellEndTargetStatePromotionIds: CombatantId[] = [];
  const value = new Map(
    [...combatants].map(([id, combatant]) => {
      const expiring = combatant.activeEffects.filter((effect) =>
        concentrationBrokenEffectFrom(effect, combatantId, broken),
      );
      if (expiring.some(spellEndTargetStatePromotesIncapacitated)) {
        spellEndTargetStatePromotionIds.push(id);
      }
      const activeEffects = combatant.activeEffects.filter(
        (effect) => !expiring.includes(effect),
      );
      grantedFlightEndFallCleanupFrames.push(
        ...grantedFlightEndFallCleanupFramesForExpiredEffects(
          id,
          expiring,
          activeEffects,
        ),
      );
      const nextCombatantBase = {
        ...combatant,
        concentration: id === combatantId ? null : combatant.concentration,
        activeEffects,
      };
      const nextCombatantWithEndState =
        battleCreatureWithSpellEndTargetStatePromotions({
          state,
          combatant:
            battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
              nextCombatantBase,
            ),
          expiringEffects: expiring,
          timing: END_OF_NEXT_TURN_DURING_TURN,
        });
      const nextCombatant = applyHitPointMaximumIncreaseExpiration(
        nextCombatantWithEndState,
        expiring,
      );
      return [id, nextCombatant];
    }),
  );
  return {
    value,
    grantedFlightEndFallCleanupFrames,
    spellEndTargetStatePromotionIds,
  };
}

function concentrationBrokenEffectFrom(
  effect: BattleActiveEffect,
  combatantId: CombatantId,
  concentration: BattleConcentration | null,
): boolean {
  if (effect.sourceCombatantId !== combatantId) {
    return false;
  }
  if (
    concentration?.effectKind === "spellEffect" &&
    "sourceProcedureRef" in effect &&
    effect.sourceProcedureRef === concentration.sourceProcedureRef &&
    "expiresAt" in effect &&
    effect.expiresAt.kind === "concentration"
  ) {
    return true;
  }
  if (
    nonConcentrationEffectFromBrokenSpellConcentration(
      effect,
      combatantId,
      concentration,
    )
  ) {
    return true;
  }
  return (
    effect.kind === "spellBaseArmorClass" &&
    effect.earlyEnds.some((earlyEnd) => earlyEnd.kind === "concentrationBroken")
  );
}

function nonConcentrationEffectFromBrokenSpellConcentration(
  effect: BattleActiveEffect,
  combatantId: CombatantId,
  concentration: BattleConcentration | null,
): boolean {
  return (
    concentration?.effectKind === "spellEffect" &&
    (effect.kind === "selfAttackRollAndAbilityCheckRollMode" ||
      effect.kind === "nextAttackRollBySelf") &&
    effect.sourceCombatantId === combatantId &&
    "sourceProcedureRef" in effect &&
    effect.sourceProcedureRef === concentration.sourceProcedureRef
  );
}
