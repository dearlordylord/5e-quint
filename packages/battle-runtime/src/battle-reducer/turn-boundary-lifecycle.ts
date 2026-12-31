import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-drop-held-and-dash-away
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.CONDITION_UNTIL_END_TURN_SAVE_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
import {
  battleAfterOwnPlaceOfMount,
  battleWithMountsAtTurnStart,
} from "./mounted-combat.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_VEX
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.SELF_RESTORATION_END_TURN
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.self-restoration-end-turn
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.SHARED_TURN_START
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.REACTION_ON_EVERY_TURN
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// KERNEL-COVERAGE: runtime-owner BATTLE.HELP.ABILITY_CHECK_ASSIST
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-CONCENTRATION-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_CONCENTRATION
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_SAVING_THROW_REROLL
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.failed-saving-throw-reroll
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bardic-inspiration-failed-d20-test
import { optionalProperty } from "../optional-property.ts";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import {
  battleCreatureWithActiveEffects,
  combatantOwnConditions,
  isConditionActiveEffectEndingBy,
} from "../active-effect/condition-ledger.ts";
import { creatureWithOtherTemporaryHitPoints } from "../active-effect/assumed-form.ts";
import { activeEffectOutlivesSource } from "../active-effect/source.ts";
import {
  combatantAfterTransportsLastedFullDuration,
  combatantBackFromEtherealPlane,
  combatantIsOnEtherealPlane,
} from "./away-from-battlefield.ts";
import { canBeWithinLineOfSight } from "./frightened-source-sight.ts";
import { conditionName } from "./touch-healing-pool.ts";
import { singleDiceRollForHole } from "./fill-hole-protocol.ts";
import { resolveTurnEndEtherealPhase } from "./turn-end-ethereal-phase.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import type {
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectFollowUpSave,
  ConditionTurnStartDamage,
  AttachedMonsterActiveEffect,
  SmotheringGrappleActiveEffect,
  BurningActiveEffect,
  WoundActiveEffect,
} from "../active-effect/types.ts";
import { attachmentsOf } from "./attachments.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleAfterTurnSuffocating } from "./suffocation.ts";
import { BURNING_TURN_START_DAMAGE, isBurningEffect } from "./burning.ts";
import { applySpellHpHealing, woundEffects } from "./wounds.ts";
import { savingThrowTargetModifiersWhenStateKnown } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import { savingThrowLineOfSightIssue } from "./saving-throw-outcome-check.ts";
import { conditionSaveHoleFields } from "./condition-save-hole.ts";
import { listsEachOnce } from "./lists-each-once.ts";
import { longCastingMustFailAtTurnEnd } from "./long-casting-progress.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001 RAW-STAT-BLOCK-LIMITED-USAGE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.legendary-action-lifecycle stat-block.resource-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE BATTLE.STAT_BLOCK.RESOURCE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.combat-turn-start-heroic-inspiration
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-end-turn-save-or-damage-again
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.END_TURN_SAVE_OR_DAMAGE_AGAIN
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard spell.invocation-grease-ground-hazard spell.invocation-flaming-sphere-hazard-ram spell.invocation-gust-of-wind-line spell.invocation-web-restraint-hazard spell.invocation-insect-plague-area-hazard spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-command-halt-grovel spell.invocation-command-drop-held-object spell.invocation-command-approach-route spell.invocation-command-flee-route
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-jump-movement-replacement spell.invocation-moonbeam-movable-zone spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-light spell.invocation-dancing-lights-movable-dim-light
// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.DEATH_SAVING_THROW_LIFECYCLE BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE BATTLE.SPELL.SLEEP_REPEAT_SAVE_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.LEVITATED_CREATURE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HEAT_METAL_OBJECT_CONTACT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SCALAR_BUFF_ACTIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_IMMUNITY_TURN_START_TEMPORARY_HIT_POINTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SEE_INVISIBILITY_OBSERVER_SIGHT
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.TURN_BOUNDARY_EFFECT_LIFECYCLE_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE BATTLE.SPELL.GUST_OF_WIND_LINE_LIFECYCLE BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GREASE_GROUND_HAZARD_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.JUMP_MOVEMENT_REPLACEMENT_LIFECYCLE BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE BATTLE.COMMAND.OPTION_AND_NEXT_TURN
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.OBJECT_LIGHT_EMITTER_LIFECYCLE BATTLE.SPELL.DANCING_LIGHTS_EMITTER_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-natural-one-reroll unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-after-hit-timed-damage-save spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff

import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import {
  holeId,
  holeInstanceKey,
  type HoleInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp, movementFeet, type Round as RoundType } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { Match } from "effect";
import * as Result from "effect/Result";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  SELF_RESTORATION_CONDITIONS,
  validateRolledDiceFillForDiceExpr,
} from "../battle-state-execution.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole,
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleAttackDamageDispositionHole,
  BattleCreatureState,
  BattleConcentrationSavingThrowHole,
  BattlePersistentAreaSourceTurnStrikeFill,
  BattlePersistentAreaSourceTurnStrikeHole,
  BattlePersistentAreaSourceTurnTranslationHole,
  BattleRolledDiceFill,
  BattleRolledTurnBehaviorRollHole,
  BattleStartTurnOccurrenceOrderHole,
  BattleEndTurnOccurrenceOrderHole,
  BattleSelfRestorationChoiceHole,
  BattleFill,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleSaveGatedConditionRepeatSavingThrowOutcomeHole,
  BattleHole,
  BattleHoleId,
  BattleOrdinaryHole,
  BattleObjectOutcomeAccumulation,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleSavingThrowOutcomeValue,
  BattleStagedConditionRepeatSavingThrowOutcomeHole,
  BattleTurnConstraintEndTurnSavingThrowOutcomeHole,
  BattleConditionCountedEndTurnSavingThrowOutcomeHole,
  BattleConditionEndTurnSavingThrowOutcomeHole,
  BattleSpellTurnEndDamageRollHole,
  BattleSpellTurnStartDamageRollHole,
  SpellTurnStartDamageOrigin,
  BattleWoundHitPointLossRollHole,
  BattleSpellTurnStartSavingThrowOutcomeHole,
  BattleStatBlockRechargeRollHole,
  BattleStatBlockRechargeRollResult,
  BattleState,
  SpellTurnStartDamage,
  BattleTurnStartEntry,
} from "../battle-state-execution.ts";
import { battleResolutionResultCommitsState } from "../battle-state-execution.ts";
import {
  laterSpellDamage,
  answeredLoweringDice,
  laterSpellDamagePenaltyStep,
  type LaterSpellDamageReductionStep,
  laterSpellDamageReductionStep,
  type LoweringDieHole,
  spellDamageReductionHoleOf,
  type LaterSpellDamageRoll,
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  laterSpellDamageRollsIssue,
  type LoweredDamageTaken,
  spellDamageReductionRolls,
} from "./later-spell-damage.ts";
import {
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import { characterBattleResourceIsUseCount } from "../character-battle-resource-execution.ts";
import {
  battleStartTurnOccurrenceId,
  type BattleEffectExecutionRef,
  type BattleProcedureExecutionRef,
  type BattleStartTurnOccurrenceId,
  CombatantId,
} from "../identity.ts";
import { refreshStatBlockStartTurnExecution } from "../stat-block-execution-state.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHoleForProjection,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  DEATH_SAVING_THROW_HOLE_ID,
  STAT_BLOCK_RECHARGE_ROLL_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  battleStateAfterTurnStartHeroicInspirationChoice,
  turnStartHeroicInspirationChoiceHole,
  turnStartHeroicInspirationOffer,
} from "./turn-start-heroic-inspiration.ts";
import { applyCompelledHaltAtTurnStart } from "./compelled-behavior-halt.ts";
import {
  combatantCanTakeActions,
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import { battleStateWithRecordedDeaths } from "./creature-death.ts";
import { emanationAuraZeroHitPointTurnStartHitPoints } from "./emanation-aura-membership.ts";
import {
  battleStateAfterSavingThrowAfterRollUses,
  deathSavingThrowAfterRollDecisions,
  savingThrowHoleAskedAfterRoll,
} from "./d20-test-after-roll-decisions.ts";
import {
  endTurnAdvance,
  participantIsDead,
  participantTakesNoTurns,
  type LivingTurnAdvance,
  type ParticipantTurn,
} from "./turn-order-advance.ts";
import { savingThrowOutcomeFillThatStands } from "./d20-test-rolls-that-stand.ts";
import {
  applyHitPointMaximumIncreaseExpiration,
  applyStartTurnDeathSavingThrow,
  applyBattleHitPointLoss,
  hitPointLossProjection,
  hitPointRegainPrevented,
  applyTemporaryHitPoints,
  battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks,
  breakCombatantConcentration,
  breakBattleConcentration,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  type SharedDamageDispositions,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  deathSavingThrowHole,
  fillsMatchingHoleIds,
  processStatBlockRechargeRolls,
  startTurnDeathSavingThrowRequired,
  statBlockRechargeRollHole,
  creatureAfterHeadsGrow,
} from "./damage-apply.ts";
import {
  sharedDamageDispositionHoles,
  sharedDamageDispositions,
} from "./shared-damage-disposition.ts";
import { creatureHeadsAtTurnStart } from "./multiple-heads.ts";
import { creatureWithTrueFormTurnStarted } from "./spell-shape-shift.ts";
import {
  activeDruidWildShape,
  refreshActiveDruidWildShapeStartTurnExecution,
} from "./druid-wild-shape.ts";
import {
  battleStateWithFlySpeedGrantEndFallCleanupFrames,
  grantedFlightEndFallCleanupFramesForExpiredEffects,
} from "./granted-flight-end-fall-cleanup.ts";
import {
  checkSaveGatedConditionWithRepeatDamageRepeatSaveFills,
  saveGatedConditionDamageOccurrenceKeyForHole,
  saveGatedConditionDamageOccurrenceKeyForStartTurn,
  type SaveGatedConditionDamageOccurrenceKey,
} from "./staged-condition-repeat-save.ts";
import {
  battleWithoutSourceTurnStriker,
  sourceTurnStrikeFillIssue,
  sourceTurnStrikeHole,
  sourceTurnStrikeHoleKey,
  sourceTurnStrikers,
  type SourceTurnStriker,
} from "./source-turn-strike.ts";
import {
  startTurnPersistentAreaSavingThrowHoleId,
  resolveStartTurnSaveDamageSequence,
  type TranslatingPersistentAreaAreaHazardEffect,
  type StartTurnPersistentAreaSaveDamageRequest,
  type TranslatingPersistentAreaMovementSaveDamageRequest,
  type StartTurnSaveDamageSequenceResult,
} from "./persistent-area-save-damage.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import {
  projectReplayChildResult,
  replayParentContinuationFor,
  type ReplayParentContinuation,
} from "./replay-continuation.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  battleStateWithReconciledCurrentActorTurnConstraint,
  saveGatedTurnConstraintBundleEffects,
  saveGatedTurnConstraintActionOrBonusActionTurnResources,
  type SaveGatedTurnConstraintBundleEffect,
} from "./save-gated-turn-constraint-turn-resources.ts";
export type { SaveGatedTurnConstraintBundleEffect } from "./save-gated-turn-constraint-turn-resources.ts";
import {
  applyingRolledTurnBehaviorEffect,
  battleStateWithRolledTurnBehavior,
  rolledTurnBehaviorEffects,
  rolledTurnBehaviorRow,
  rolledTurnBehaviorTurnResources,
  rolledTurnDirection,
} from "./rolled-turn-behavior.ts";
import type { BoundRolledTurnBehaviorEffect } from "./spell-modifier-binding.ts";
import type { RolledTurnBehaviorRoll } from "../procedure-execution/rolled-turn-behavior.ts";
import {
  battleAfterConditionRemoval,
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources,
  conditionIsKeptFromCreature,
  spellConcentrationEffectSourceFromEffect,
} from "./spell-condition-effects-helpers.ts";
import { battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects } from "./spell-created-held-object.ts";
import {
  battleCreatureWithSpellEndTargetStatePromotions,
  END_OF_NEXT_TURN_NEW_ROUND_DURATION_TICK,
  type EndOfNextTurnExpirationTiming,
  isSpellLethargySpeedModifier,
  spellEndTargetStatePromotesIncapacitated,
} from "./spell-end-target-state.ts";
import {
  turnStartDodgeCurses,
  type TurnStartDodgeCurseEffect,
} from "./spell-curse.ts";
import {
  battleAfterDodgeWithoutOrders,
  combatantsAfterOrdersForTurn,
} from "./summoned-creature-orders.ts";
import { battleStateAfterDodgeAction } from "./dodge-action.ts";
import { failedSavingThrowTargetIds } from "./saving-throw-outcomes.ts";
import {
  battleStateWithoutSpellGrantedActionsEndedSince,
  spellGrantedActionResourceTurnResources,
} from "./spell-granted-action-resource.ts";
import {
  combatantsWithoutEndedAreaRestraints,
  expireBattleLightEmitters,
  resetAllCasterMoveRepositionPersistentAreasForTurn,
  resetAllTranslatingPersistentAreaSavedThisTurn,
  resetAllOriginAttachedPersistentAreaSavedThisTurn,
  resetAllSourceTurnStrikesForTurn,
  resetAllStationaryPersistentAreaSavedThisTurn,
  resetAllSpatialManifestationPersistentAreaSavedThisTurn,
  resetAllMovablePersistentAreaSavedThisTurn,
  resetAllPersistentAreaSaveCompositeSavedThisTurn,
  resetAllPersistentAreaSaveConditionEscapeSavedThisTurn,
  tickDurationBattleLightEmitters,
} from "./spells-active-effects.ts";
import { applyPreparedSlotSpellDamage } from "./spells-damage-fills.ts";
import { nonEmptyRouteEvents } from "./reducer-route-builders.ts";
import type {
  BattleReducerRouteEvent,
  BattleReducerRouteEvents,
} from "./reducer-route-protocol.ts";
import {
  isRepeatSaveConditionEffectHole,
  repeatSaveConditionEffectDiscoveredRoutes,
  repeatSaveConditionEffectSettledRoutes,
} from "./repeat-save-condition-route-events.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import { moveActionOrBonusActionTurnResources } from "./turn-action-bar.ts";
import { resetBattleTurnResources } from "./turn-resource-reset.ts";
import {
  collectTurnBoundaryHoleFills,
  firstMissingEndTurnSaveHoleFrontier,
  firstMissingTurnBoundaryDamageHoleFrontier,
  type BattleTurnBoundaryStartTurnOccurrence,
  turnBoundaryNeedsHolesResult,
} from "./turn-boundary-hole-frontier.ts";

type TranslatingPersistentAreaStartTurnMovement = {
  readonly effect: TranslatingPersistentAreaAreaHazardEffect;
  readonly distanceFeet: BattlePersistentAreaSourceTurnTranslationHole["distanceFeet"];
  readonly directionRequirement: BattlePersistentAreaSourceTurnTranslationHole["directionRequirement"];
};

function translatingPersistentAreaStartTurnMovementEffects(
  state: BattleState,
  sourceCombatantId: CombatantId,
): readonly TranslatingPersistentAreaStartTurnMovement[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (
        effect.kind !== "persistentAreaSaveDamage" ||
        effect.sourceCombatantId !== sourceCombatantId
      ) {
        return [];
      }
      const bound = boundPersistentAreaSaveDamageEffect(combatant, effect);
      return bound?.kind === "sourceTurnTranslation"
        ? [
            {
              effect: {
                ...bound.effect,
                save: { ability: bound.facts.ability, dc: bound.facts.dc },
                damage: bound.facts.damage,
              },
              distanceFeet: bound.facts.lifecycle.distanceFeet,
              directionRequirement: bound.facts.lifecycle.direction,
            },
          ]
        : [];
    }),
  );
}

function translatingPersistentAreaStartTurnMovementHole(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  movement: TranslatingPersistentAreaStartTurnMovement,
): BattlePersistentAreaSourceTurnTranslationHole {
  const { effect } = movement;
  const key = translatingPersistentAreaStartTurnMovementHoleKey(
    sourceTurn,
    effect.effectRef,
  );
  return {
    kind: "persistentAreaSourceTurnTranslation",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "TranslatingPersistentArea start-turn movement",
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
    effectRef: effect.effectRef,
    areaId: effect.areaId,
    distanceFeet: movement.distanceFeet,
    directionRequirement: movement.directionRequirement,
    requiresTableSpatialFact: true,
  };
}

function translatingPersistentAreaStartTurnMovementHoleKey(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  effectRef: TranslatingPersistentAreaAreaHazardEffect["effectRef"],
): string {
  return `battle:translatingPersistentArea-start-turn-movement:${effectRef}:${Number(sourceTurn.round)}`;
}

type StartTurnOccurrenceOption =
  BattleStartTurnOccurrenceOrderHole["occurrences"][number];
type StartTurnOccurrenceProjection = BattleTurnBoundaryStartTurnOccurrence;

type StartTurnOccurrenceTraversal =
  | { readonly kind: "none" }
  | BattleStartTurnOccurrenceSequenceCheckpoint["sequence"];

function startTurnOccurrenceTraversal(
  occurrenceIds: readonly StartTurnOccurrenceOption["occurrenceId"][],
): StartTurnOccurrenceTraversal {
  const first = occurrenceIds[0];
  if (first === undefined) return { kind: "none" };
  const second = occurrenceIds[1];
  return second === undefined
    ? { kind: "single", occurrenceId: first }
    : {
        kind: "ordered",
        occurrenceIds: [first, second, ...occurrenceIds.slice(2)],
      };
}

function temporaryHitPointChoiceHole(input: {
  readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
  readonly occurrenceId: StartTurnOccurrenceOption["occurrenceId"];
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly existingTemporaryHitPoints: number;
  readonly grantedTemporaryHitPoints: number;
}): Extract<BattleHole, { readonly kind: "temporaryHitPointChoice" }> {
  const key = `battle:temporary-hit-point-choice:${input.sourceTurn.actorId}:${Number(input.sourceTurn.round)}:${input.occurrenceId}`;
  return {
    kind: "temporaryHitPointChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose which Temporary Hit Points to keep",
    sourceCombatantId: input.sourceCombatantId,
    sourceProcedureRef: input.sourceProcedureRef,
    effectRef: input.effectRef,
    sourceTurn: input.sourceTurn,
    occurrenceId: input.occurrenceId,
    existingTemporaryHitPoints: Hp(input.existingTemporaryHitPoints),
    grantedTemporaryHitPoints: Hp(input.grantedTemporaryHitPoints),
  };
}

type StartTurnOccurrenceHandle =
  | { readonly kind: "deathSavingThrow" }
  | { readonly kind: "statBlockRecharge" }
  | {
      readonly kind: "turnStartTemporaryHitPoints";
      readonly effect: Extract<
        BattleActiveEffect,
        { readonly kind: "turnStartTemporaryHitPoints" }
      >;
    }
  | { readonly kind: "turnStartHeroicInspiration" }
  | { readonly kind: "spellAuraTurnStartHealing" }
  | {
      readonly kind: "conditionTurnStartDamage";
      readonly effect: Extract<
        SpellTurnStartDamageEffect,
        { readonly kind: "condition" }
      >;
    }
  | {
      readonly kind: "spellTurnStartDamageAndSave";
      readonly effect: Extract<
        SpellTurnStartDamageEffect,
        { readonly kind: "spellTurnStartDamageAndSave" }
      >;
    }
  | { readonly kind: "woundHitPointLoss"; readonly wound: WoundActiveEffect }
  | { readonly kind: "burningDamage"; readonly effect: BurningActiveEffect }
  | {
      readonly kind: "attachedMonsterDamage";
      readonly effect: AttachedMonsterDamageEffect;
    }
  | {
      readonly kind: "smotheringGrappleDamage";
      readonly effect: SmotheringGrappleActiveEffect;
    }
  | {
      readonly kind: "spellCurseTurnStartSave";
      readonly effect: TurnStartDodgeCurseEffect;
    }
  | {
      readonly kind: "rolledTurnBehavior";
      readonly effect: BoundRolledTurnBehaviorEffect;
    }
  | {
      readonly kind: "persistentAreaSourceTurnTranslation";
      readonly movement: TranslatingPersistentAreaStartTurnMovement;
    }
  | {
      readonly kind: "persistentAreaSourceTurnStrike";
      readonly striker: SourceTurnStriker;
    };

function startTurnOccurrenceOption(
  kind: StartTurnOccurrenceOption["kind"],
  identity: Readonly<Record<string, string>>,
  label: string,
): StartTurnOccurrenceOption {
  return { occurrenceId: startTurnOccurrenceId(kind, identity), kind, label };
}

function startTurnOccurrenceId(
  kind: StartTurnOccurrenceOption["kind"],
  identity: Readonly<Record<string, string>>,
): StartTurnOccurrenceOption["occurrenceId"] {
  return battleStartTurnOccurrenceId(JSON.stringify({ kind, ...identity }));
}

function persistentAreaSourceTurnTranslationOccurrenceOption(
  effect: Pick<TranslatingPersistentAreaAreaHazardEffect, "effectRef">,
): StartTurnOccurrenceOption {
  return startTurnOccurrenceOption(
    "persistentAreaSourceTurnTranslation",
    {
      effectRef: effect.effectRef,
    },
    "Move TranslatingPersistentArea",
  );
}

// The id the table gave the area tells two castings of one spell apart.
function sourceTurnStrikeOccurrenceOption({
  effectRef,
  areaId,
}: SourceTurnStriker["effect"]): StartTurnOccurrenceOption {
  return startTurnOccurrenceOption(
    "persistentAreaSourceTurnStrike",
    { effectRef },
    `Strike an enemy near what a spell put in a space (${areaId})`,
  );
}

/** The occurrence a save and damage at the start of a turn belongs to. */
function startTurnSaveDamageOccurrence({
  kind: childKind,
  effectRef,
}: BattleStartTurnOccurrenceSequenceCheckpoint["child"]): StartTurnOccurrenceProjection {
  const kind =
    childKind === "persistentAreaStrikeSaveDamage"
      ? "persistentAreaSourceTurnStrike"
      : "persistentAreaSourceTurnTranslation";
  return { kind, occurrenceId: startTurnOccurrenceId(kind, { effectRef }) };
}

function spellCurseTurnStartSaveOccurrenceOption(
  effect: Pick<TurnStartDodgeCurseEffect, "effectRef">,
): StartTurnOccurrenceOption {
  return startTurnOccurrenceOption(
    "spellCurseTurnStartSave",
    { effectRef: effect.effectRef },
    "Save against a curse that forces the Dodge action",
  );
}

function startTurnOccurrenceOptionForHandle(
  handle: StartTurnOccurrenceHandle,
): StartTurnOccurrenceOption {
  return Match.value(handle).pipe(
    Match.when({ kind: "deathSavingThrow" }, () =>
      startTurnOccurrenceOption(
        "deathSavingThrow",
        {},
        "Resolve Death Saving Throw",
      ),
    ),
    Match.when({ kind: "statBlockRecharge" }, () =>
      startTurnOccurrenceOption(
        "statBlockRecharge",
        {},
        "Resolve stat-block recharge",
      ),
    ),
    Match.when({ kind: "turnStartTemporaryHitPoints" }, ({ effect }) =>
      startTurnOccurrenceOption(
        "turnStartTemporaryHitPoints",
        { effectRef: effect.effectRef },
        "Grant start-turn Temporary Hit Points",
      ),
    ),
    Match.when({ kind: "turnStartHeroicInspiration" }, () =>
      startTurnOccurrenceOption(
        "turnStartHeroicInspiration",
        {},
        "Offer start-turn Heroic Inspiration",
      ),
    ),
    Match.when({ kind: "spellAuraTurnStartHealing" }, () =>
      startTurnOccurrenceOption(
        "spellAuraTurnStartHealing",
        {},
        "Regain Hit Points from an aura",
      ),
    ),
    Match.when({ kind: "conditionTurnStartDamage" }, ({ effect }) =>
      spellTurnStartDamageOccurrenceOption(effect),
    ),
    Match.when({ kind: "spellTurnStartDamageAndSave" }, ({ effect }) =>
      spellTurnStartDamageOccurrenceOption(effect),
    ),
    Match.when({ kind: "burningDamage" }, ({ effect }) =>
      spellTurnStartDamageOccurrenceOption(effect),
    ),
    Match.when({ kind: "attachedMonsterDamage" }, ({ effect }) =>
      spellTurnStartDamageOccurrenceOption(effect),
    ),
    Match.when({ kind: "smotheringGrappleDamage" }, ({ effect }) =>
      spellTurnStartDamageOccurrenceOption(effect),
    ),
    Match.when({ kind: "woundHitPointLoss" }, ({ wound }) =>
      startTurnOccurrenceOption(
        "woundHitPointLoss",
        { effectRef: wound.effectRef },
        "Lose Hit Points from a wound",
      ),
    ),
    Match.when({ kind: "spellCurseTurnStartSave" }, ({ effect }) =>
      spellCurseTurnStartSaveOccurrenceOption(effect),
    ),
    Match.when({ kind: "rolledTurnBehavior" }, ({ effect }) =>
      startTurnOccurrenceOption(
        "rolledTurnBehavior",
        { effectRef: effect.effectRef },
        "Roll for the turn's behavior",
      ),
    ),
    Match.when(
      { kind: "persistentAreaSourceTurnTranslation" },
      ({ movement }) =>
        persistentAreaSourceTurnTranslationOccurrenceOption(movement.effect),
    ),
    Match.when({ kind: "persistentAreaSourceTurnStrike" }, ({ striker }) =>
      sourceTurnStrikeOccurrenceOption(striker.effect),
    ),
    Match.exhaustive,
  );
}

function startTurnOccurrenceProjectionForOption(
  option: StartTurnOccurrenceOption,
): StartTurnOccurrenceProjection {
  return { kind: option.kind, occurrenceId: option.occurrenceId };
}

function startTurnOccurrenceProjectionForHandle(
  handle: StartTurnOccurrenceHandle,
): StartTurnOccurrenceProjection {
  return startTurnOccurrenceProjectionForOption(
    startTurnOccurrenceOptionForHandle(handle),
  );
}

function startTurnTemporaryHitPointOccurrenceHandles(
  actor: BattleCreatureState | undefined,
): readonly StartTurnOccurrenceHandle[] {
  return (
    actor?.activeEffects.flatMap((effect) =>
      effect.kind === "turnStartTemporaryHitPoints"
        ? [{ kind: "turnStartTemporaryHitPoints" as const, effect }]
        : [],
    ) ?? []
  );
}

function startTurnOccurrenceHandlesForState(
  state: BattleState,
  actorId: CombatantId,
): readonly StartTurnOccurrenceHandle[] {
  const actor = state.combatants.get(actorId);
  const rolledTurnBehaviorEffect = applyingRolledTurnBehaviorEffect(
    state,
    actor,
  );
  return [
    ...(startTurnDeathSavingThrowRequired(actor)
      ? [{ kind: "deathSavingThrow" as const }]
      : []),
    ...(statBlockRechargeRollHole(state, actor) === null
      ? []
      : [{ kind: "statBlockRecharge" as const }]),
    ...startTurnTemporaryHitPointOccurrenceHandles(actor),
    ...(turnStartHeroicInspirationOffer(actor) === undefined
      ? []
      : [{ kind: "turnStartHeroicInspiration" as const }]),
    ...(spellAuraTurnStartHealingHitPoints(state, actor) > 0
      ? [{ kind: "spellAuraTurnStartHealing" as const }]
      : []),
    ...spellTurnStartDamageEffects(state, actor).map(
      spellTurnStartDamageOccurrenceHandle,
    ),
    ...woundsThatLoseHitPoints(actor).map((wound) => ({
      kind: "woundHitPointLoss" as const,
      wound,
    })),
    ...(actor === undefined ? [] : turnStartDodgeCurses(actor)).map(
      (effect) => ({ kind: "spellCurseTurnStartSave" as const, effect }),
    ),
    ...(rolledTurnBehaviorEffect === undefined
      ? []
      : [
          {
            kind: "rolledTurnBehavior" as const,
            effect: rolledTurnBehaviorEffect,
          },
        ]),
    ...translatingPersistentAreaStartTurnMovementEffects(state, actorId).map(
      (movement): StartTurnOccurrenceHandle => ({
        kind: "persistentAreaSourceTurnTranslation",
        movement,
      }),
    ),
    ...sourceTurnStrikers(state, actorId).map(
      (striker): StartTurnOccurrenceHandle => ({
        kind: "persistentAreaSourceTurnStrike",
        striker,
      }),
    ),
  ];
}

function startTurnOccurrenceOrderHole(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  occurrences: BattleStartTurnOccurrenceOrderHole["occurrences"],
): BattleStartTurnOccurrenceOrderHole {
  const key = startTurnOccurrenceOrderHoleKey(sourceTurn);
  return {
    kind: "startTurnOccurrenceOrder",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose simultaneous start-turn occurrence order",
    actorId: sourceTurn.actorId,
    occurrences,
  };
}

function startTurnOccurrenceOrderHoleKey(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
): string {
  return `battle:start-turn-occurrence-order:${sourceTurn.actorId}:${Number(sourceTurn.round)}`;
}

type TranslatingPersistentAreaMovementFill = Extract<
  BattleFill,
  { readonly kind: "persistentAreaSourceTurnTranslation" }
>;

/** What the table says of an area or a manifestation at the start of a turn. */
type StartTurnAreaFill =
  | TranslatingPersistentAreaMovementFill
  | BattlePersistentAreaSourceTurnStrikeFill;

function isStartTurnAreaFill(fill: BattleFill): fill is StartTurnAreaFill {
  return (
    fill.kind === "persistentAreaSourceTurnTranslation" ||
    fill.kind === "persistentAreaSourceTurnStrike"
  );
}

type TranslatingPersistentAreaMovementBoundary = {
  readonly effect: TranslatingPersistentAreaAreaHazardEffect;
  readonly hole: BattlePersistentAreaSourceTurnTranslationHole;
};

type TranslatingPersistentAreaMovementBoundaryRequest =
  TranslatingPersistentAreaMovementBoundary & {
    readonly fill: TranslatingPersistentAreaMovementFill;
  };

// Whether a fill's same-spell facts name each affected creature at most once
// and no other creature.
function sameSpellAreaMembershipMatchesAffected(
  fill: TranslatingPersistentAreaMovementFill,
): boolean {
  const named = (fill.value.sameSpellAreaMembership ?? []).map(
    ({ combatantId }) => combatantId,
  );
  return (
    new Set(named).size === named.length &&
    named.every((combatantId) =>
      fill.value.affectedCombatantIdsInResolutionOrder.includes(combatantId),
    )
  );
}

function persistentAreaSourceTurnTranslationAffectedCombatantIssue(
  state: BattleState,
  fills: readonly TranslatingPersistentAreaMovementFill[],
): "duplicate" | "missing" | "membership" | null {
  if (
    fills.some(
      (fill) =>
        new Set(fill.value.affectedCombatantIdsInResolutionOrder).size !==
        fill.value.affectedCombatantIdsInResolutionOrder.length,
    )
  ) {
    return "duplicate";
  }
  if (!fills.every(sameSpellAreaMembershipMatchesAffected)) {
    return "membership";
  }
  return fills.some((fill) =>
    fill.value.affectedCombatantIdsInResolutionOrder.some(
      (combatantId) => !state.combatants.has(combatantId),
    ),
  )
    ? "missing"
    : null;
}

type TranslatingPersistentAreaMovementSaveSubject =
  TranslatingPersistentAreaMovementSaveDamageRequest["subject"];

function persistentAreaSourceTurnTranslationSaveSubject(
  targetId: CombatantId,
  effect: TranslatingPersistentAreaAreaHazardEffect,
  fill: TranslatingPersistentAreaMovementFill,
): TranslatingPersistentAreaMovementSaveSubject {
  const membership = fill.value.sameSpellAreaMembership?.find(
    ({ combatantId }) => combatantId === targetId,
  );
  return {
    tag: "runtimeCommand",
    actorId: targetId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind: "areaMovesIntoSpace",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
    ...(membership === undefined
      ? {}
      : { sameSpellAreaMembership: membership.areas }),
  };
}

function persistentAreaSourceTurnTranslationSaveDamageRequests(
  requests: readonly TranslatingPersistentAreaMovementBoundaryRequest[],
): readonly TranslatingPersistentAreaMovementSaveDamageRequest[] {
  return requests.flatMap(({ effect, fill }) => {
    return fill.value.affectedCombatantIdsInResolutionOrder.map((targetId) => ({
      kind: "translation" as const,
      effect,
      subject: persistentAreaSourceTurnTranslationSaveSubject(
        targetId,
        effect,
        fill,
      ),
    }));
  });
}

function persistentAreaSourceTurnTranslationCheckpointMatchesRequest(
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
  request: TranslatingPersistentAreaMovementSaveDamageRequest,
): boolean {
  return (
    request.effect.effectRef === checkpoint.child.effectRef &&
    request.subject.actorId === checkpoint.child.targetId
  );
}

/** The table's answer that the checkpoint's save and damage come from. */
function checkpointAreaFillIdentity({
  child,
  sourceTurn,
}: BattleStartTurnOccurrenceSequenceCheckpoint): EndTurnFillIdentity {
  return child.kind === "persistentAreaStrikeSaveDamage"
    ? {
        kind: "persistentAreaSourceTurnStrike",
        holeId: holeId(sourceTurnStrikeHoleKey(sourceTurn, child.effectRef)),
      }
    : {
        kind: "persistentAreaSourceTurnTranslation",
        holeId: holeId(
          translatingPersistentAreaStartTurnMovementHoleKey(
            sourceTurn,
            child.effectRef,
          ),
        ),
      };
}

/**
 * The rest of a start of a turn after a Reaction interrupted one of its saves.
 * `checkpointState` is the state the Reaction left, which every answer
 * resumes from, so a later question is asked against it: `state`, where the
 * interrupted damage has landed, would take that damage again.
 */
function resolveStartTurnOccurrenceSuffix(input: {
  readonly checkpointState: BattleState;
  readonly state: BattleState;
  readonly fills: readonly BattleFill[];
  readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
  readonly parent: ReplayParentContinuation;
  readonly previouslyAcceptedHoleIds: readonly BattleHoleId[];
}): BattleResolutionResult {
  const { checkpoint } = input;
  const retainedSequence = validateRetainedStartTurnSequence(input);
  if (retainedSequence.tag === "invalid") return retainedSequence.result;
  const completedPrefix = validateCompletedStartTurnPrefix(input);
  if (completedPrefix.tag === "invalid") return completedPrefix.result;
  const checkpointAreaFill = checkpointAreaFillIdentity(checkpoint);
  const acceptedPrefixIds: ReadonlySet<BattleHoleId> = new Set([
    ...completedPrefix.value,
    checkpointAreaFill.holeId,
    ...input.previouslyAcceptedHoleIds,
  ]);
  const suffix = resolveOrderedStartTurnOccurrences({
    state: input.state,
    subject: input.parent.subject,
    entry: checkpoint.entry,
    sourceTurn: checkpoint.sourceTurn,
    roundDurationCohort: checkpoint.roundDurationCohort,
    traversal: startTurnOccurrenceTraversal(
      retainedSequence.value.occurrenceIds.slice(
        retainedSequence.value.currentIndex + 1,
      ),
    ),
    context: {
      kind: "replay",
      resultState: input.checkpointState,
      sequence: checkpoint.sequence,
      acceptedPrefixFills: input.fills.filter(({ holeId: answeredHoleId }) =>
        acceptedPrefixIds.has(answeredHoleId),
      ),
    },
    fills: input.fills,
    parent: input.parent,
  });
  if (suffix.tag === "result") return suffix.result;
  const retainedOrderIds = retainedSequence.value.orderHoleIds;
  if (
    input.fills.some((fill) => {
      if (!isEndTurnFillKind(fill.kind)) return false;
      if (retainedOrderIds.includes(fill.holeId))
        return fill.kind !== "startTurnOccurrenceOrder";
      return (
        !suffix.acceptedFills.some(acceptsEndTurnFill(fill)) &&
        !acceptedPrefixIds.has(fill.holeId)
      );
    })
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn replay received a fill unrelated to its retained start-turn occurrences.",
    );
  }
  const completedState = battleOnceTurnStarted(
    suffix.state,
    checkpoint.roundDurationCohort,
  );
  return {
    tag: "resolved",
    state: completedState,
    snapshot: snapshotBattle(completedState),
  };
}

type StartTurnContinuationValidation<Value> =
  | { readonly tag: "valid"; readonly value: Value }
  | { readonly tag: "invalid"; readonly result: BattleResolutionResult };

function validateRetainedStartTurnSequence(input: {
  readonly state: BattleState;
  readonly fills: readonly BattleFill[];
  readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
}): StartTurnContinuationValidation<{
  readonly occurrenceIds: readonly BattleStartTurnOccurrenceId[];
  readonly currentIndex: number;
  readonly orderHoleIds: readonly BattleHoleId[];
}> {
  const { checkpoint } = input;
  const orderHoleId = holeId(
    startTurnOccurrenceOrderHoleKey(checkpoint.sourceTurn),
  );
  const orderFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "startTurnOccurrenceOrder" }
    > =>
      fill.kind === "startTurnOccurrenceOrder" && fill.holeId === orderHoleId,
  );
  const sequence = Match.value(checkpoint.sequence).pipe(
    Match.when({ kind: "single" }, ({ occurrenceId }) => {
      if (
        occurrenceId !==
          startTurnSaveDamageOccurrence(checkpoint.child).occurrenceId ||
        orderFills.length > 0
      ) {
        return {
          tag: "invalid" as const,
          result: invalidResult(
            input.state,
            "staleSubject",
            "Single start-turn occurrence continuation does not match its retained occurrence.",
          ),
        };
      }
      return {
        tag: "valid" as const,
        value: { occurrenceIds: [occurrenceId], orderHoleIds: [] },
      };
    }),
    Match.when({ kind: "ordered" }, ({ occurrenceIds }) => {
      if (orderFills.length === 0) {
        return {
          tag: "invalid" as const,
          result: invalidResult(
            input.state,
            "staleSubject",
            "Ordered start-turn occurrence continuation lost its retained order.",
          ),
        };
      }
      if (orderFills.length !== 1) {
        return {
          tag: "invalid" as const,
          result: invalidResult(
            input.state,
            "staleSubject",
            "Start-turn occurrence continuation requires its exact retained order.",
          ),
        };
      }
      if (
        !sameStartTurnOccurrenceIds(
          orderFills[0].value.occurrenceIds,
          occurrenceIds,
        )
      ) {
        return {
          tag: "invalid" as const,
          result: invalidResult(
            input.state,
            "staleSubject",
            "Start-turn occurrence continuation order differs from its canonical checkpoint.",
          ),
        };
      }
      return {
        tag: "valid" as const,
        value: { occurrenceIds, orderHoleIds: [orderHoleId] },
      };
    }),
    Match.exhaustive,
  );
  if (sequence.tag === "invalid") return sequence;
  const currentOccurrenceId = startTurnSaveDamageOccurrence(
    checkpoint.child,
  ).occurrenceId;
  const currentIndex =
    sequence.value.occurrenceIds.indexOf(currentOccurrenceId);
  if (currentIndex === -1) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "staleSubject",
        "Start-turn occurrence continuation is not a member of its retained order.",
      ),
    };
  }
  return {
    tag: "valid",
    value: { ...sequence.value, currentIndex },
  };
}

function sameStartTurnOccurrenceIds(
  left: readonly BattleStartTurnOccurrenceId[],
  right: readonly BattleStartTurnOccurrenceId[],
): boolean {
  return (
    left.length === right.length &&
    left.every((occurrenceId, index) => occurrenceId === right[index])
  );
}

function validateCompletedStartTurnPrefix(input: {
  readonly state: BattleState;
  readonly fills: readonly BattleFill[];
  readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
}): StartTurnContinuationValidation<ReadonlySet<BattleHoleId>> {
  const completedPrefixHoleIds = new Set(
    input.checkpoint.completedPrefixHoleIds,
  );
  if (
    completedPrefixHoleIds.size !==
    input.checkpoint.completedPrefixHoleIds.length
  ) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "staleSubject",
        "Start-turn occurrence continuation records each completed prefix hole once.",
      ),
    };
  }
  for (const completedHoleId of completedPrefixHoleIds) {
    const submittedFills = input.fills.filter(
      (fill) => fill.holeId === completedHoleId,
    );
    if (submittedFills.length !== 1) {
      return {
        tag: "invalid",
        result: invalidResult(
          input.state,
          "staleSubject",
          "Start-turn occurrence continuation prefix must preserve each recorded fill exactly once.",
        ),
      };
    }
  }
  return { tag: "valid", value: completedPrefixHoleIds };
}
function resolveStartTurnSaveDamageResume(input: {
  readonly resolution: EndTurnResolutionInput;
  readonly parent: ReplayParentContinuation;
  readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
}): BattleResolutionResult {
  const { checkpoint, resolution } = input;
  const sourceTurnIssue = startTurnSaveDamageResumeTurnIssue(
    resolution.state,
    checkpoint,
  );
  if (sourceTurnIssue !== null) return sourceTurnIssue;

  const pending =
    checkpoint.child.kind === "persistentAreaStrikeSaveDamage"
      ? pendingSourceTurnStrikeResume(resolution, checkpoint)
      : pendingTranslatingPersistentAreaMovementResume(resolution, checkpoint);
  if (pending.tag === "invalid") return pending.result;
  if (pending.tag === "complete") {
    return resolveStartTurnOccurrenceSuffix({
      checkpointState: resolution.state,
      state: resolution.state,
      fills: resolution.fills,
      checkpoint,
      parent: input.parent,
      previouslyAcceptedHoleIds: [
        startTurnPersistentAreaSavingThrowHoleId(checkpoint),
      ],
    });
  }
  const resumed = resolveStartTurnSaveDamageSequence({
    advancedState: resolution.state,
    parent: input.parent,
    requests: pending.requests,
    turnBoundaryRequest: {
      occurrence: startTurnSaveDamageOccurrence(checkpoint.child),
    },
    replayPlan: startTurnSaveDamageResumeReplayPlan(
      checkpoint,
      pending.checkpointRequestPending,
    ),
  });
  if (resumed.tag === "result") {
    return resumed.result;
  }
  return resolveStartTurnOccurrenceSuffix({
    checkpointState: resolution.state,
    state: resumed.state,
    fills: resolution.fills,
    checkpoint,
    parent: input.parent,
    previouslyAcceptedHoleIds: [
      ...resumed.saveHoleIds,
      ...resumed.damageHoleIds,
      ...resumed.concentrationHoleIds,
      ...resumed.dispositionHoleIds,
      ...resumed.damageRepeatSaveHoleIds,
    ],
  });
}

/** The saves and damage a resumed start of a turn still has to resolve. */
type StartTurnSaveDamageResume =
  | { readonly tag: "complete" }
  | { readonly tag: "invalid"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "pending";
      readonly requests: readonly StartTurnPersistentAreaSaveDamageRequest[];
      readonly checkpointRequestPending: boolean;
    };

// A strike is one save against one creature, so a Reaction to its failure
// resumes that save, unless the Reaction ended the spell.
function pendingSourceTurnStrikeResume(
  { state, fills }: EndTurnResolutionInput,
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
): StartTurnSaveDamageResume {
  const { child, sourceTurn } = checkpoint;
  const striker = sourceTurnStrikers(state, sourceTurn.actorId).find(
    ({ effect }) => effect.effectRef === child.effectRef,
  );
  if (striker === undefined) return { tag: "complete" };
  const strikeHoleId = checkpointAreaFillIdentity(checkpoint).holeId;
  const strikes = fills.filter(
    (fill) =>
      fill.kind === "persistentAreaSourceTurnStrike" &&
      fill.holeId === strikeHoleId &&
      fill.value.kind === "strikesEnemyWithinReach" &&
      fill.value.targetId === child.targetId,
  );
  if (strikes.length !== 1) {
    return {
      tag: "invalid",
      result: invalidResult(
        state,
        "staleSubject",
        "A start-of-turn strike's continuation no longer has the creature it struck.",
      ),
    };
  }
  return {
    tag: "pending",
    requests: [
      { kind: "strike", effect: striker.effect, targetId: child.targetId },
    ],
    checkpointRequestPending: true,
  };
}

function pendingTranslatingPersistentAreaMovementResume(
  resolution: EndTurnResolutionInput,
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
): StartTurnSaveDamageResume {
  const boundaries = translatingPersistentAreaStartTurnMovementEffects(
    resolution.state,
    checkpoint.sourceTurn.actorId,
  ).map(
    (movement): TranslatingPersistentAreaMovementBoundary => ({
      effect: movement.effect,
      hole: translatingPersistentAreaStartTurnMovementHole(
        checkpoint.sourceTurn,
        movement,
      ),
    }),
  );
  const movementFills = resolution.fills.filter(
    (fill): fill is TranslatingPersistentAreaMovementFill =>
      fill.kind === "persistentAreaSourceTurnTranslation",
  );
  const checkpointBoundary = boundaries.find(
    ({ effect }) => effect.effectRef === checkpoint.child.effectRef,
  );
  if (checkpointBoundary === undefined) return { tag: "complete" };
  const checkpointMovementFills = movementFills.filter(
    (fill) => fill.holeId === checkpointBoundary.hole.holeId,
  );
  if (checkpointMovementFills.length !== 1) {
    return {
      tag: "invalid",
      result: invalidResult(
        resolution.state,
        "staleSubject",
        "TranslatingPersistentArea movement continuation no longer has its exact movement facts.",
      ),
    };
  }
  const affectedCombatantIssue =
    persistentAreaSourceTurnTranslationAffectedCombatantIssue(
      resolution.state,
      checkpointMovementFills,
    );
  if (affectedCombatantIssue !== null) {
    return {
      tag: "invalid",
      result: invalidResult(
        resolution.state,
        "invalidFill",
        persistentAreaSourceTurnTranslationAffectedCombatantMessage(
          affectedCombatantIssue,
        ),
      ),
    };
  }
  const requests = persistentAreaSourceTurnTranslationSaveDamageRequests([
    {
      ...checkpointBoundary,
      fill: checkpointMovementFills[0]!,
    },
  ]);
  const pending = persistentAreaSourceTurnTranslationPendingResumeRequests({
    state: resolution.state,
    checkpoint,
    requests,
  });
  return pending.tag === "pending"
    ? {
        tag: "pending",
        requests: pending.requests,
        checkpointRequestPending:
          persistentAreaSourceTurnTranslationCheckpointMatchesRequest(
            checkpoint,
            pending.firstRequest,
          ),
      }
    : pending;
}

function startTurnSaveDamageResumeReplayPlan(
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
  checkpointRequestPending: boolean,
): Parameters<typeof resolveStartTurnSaveDamageSequence>[0]["replayPlan"] {
  return checkpointRequestPending
    ? { kind: "advancedPrefixAtCheckpoint", checkpoint }
    : { kind: "advancedPrefixAfterCheckpoint", checkpoint };
}

function startTurnSaveDamageResumeTurnIssue(
  state: BattleState,
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
): BattleResolutionResult | null {
  if (
    currentActorId(state) === checkpoint.sourceTurn.actorId &&
    state.initiative.round === checkpoint.sourceTurn.round
  ) {
    return null;
  }
  return invalidResult(
    state,
    "staleSubject",
    "TranslatingPersistentArea movement continuation no longer matches its source turn.",
  );
}

function persistentAreaSourceTurnTranslationAffectedCombatantMessage(
  issue: NonNullable<
    ReturnType<typeof persistentAreaSourceTurnTranslationAffectedCombatantIssue>
  >,
): string {
  return Match.value(issue).pipe(
    Match.when(
      "duplicate",
      () =>
        "TranslatingPersistentArea movement affected combatants must be unique.",
    ),
    Match.when(
      "membership",
      () =>
        "TranslatingPersistentArea movement same-spell area facts must name each affected combatant at most once, and only affected combatants.",
    ),
    Match.when(
      "missing",
      () =>
        "TranslatingPersistentArea movement affected combatants must exist in the battle.",
    ),
    Match.exhaustive,
  );
}

type TranslatingPersistentAreaMovementPendingResumeRequests =
  | { readonly tag: "complete" }
  | { readonly tag: "invalid"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "pending";
      readonly requests: readonly TranslatingPersistentAreaMovementSaveDamageRequest[];
      readonly firstRequest: TranslatingPersistentAreaMovementSaveDamageRequest;
    };

function persistentAreaSourceTurnTranslationPendingResumeRequests(input: {
  readonly state: BattleState;
  readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
  readonly requests: readonly TranslatingPersistentAreaMovementSaveDamageRequest[];
}): TranslatingPersistentAreaMovementPendingResumeRequests {
  const checkpointIndex = input.requests.findIndex((request) =>
    persistentAreaSourceTurnTranslationCheckpointMatchesRequest(
      input.checkpoint,
      request,
    ),
  );
  if (checkpointIndex === -1) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "staleSubject",
        "TranslatingPersistentArea movement continuation no longer has its exact affected occurrence.",
      ),
    };
  }
  const requests = input.requests
    .slice(checkpointIndex)
    .filter(
      (request) =>
        !request.effect.savedThisTurn.includes(request.subject.actorId),
    );
  if (requests.length === 0) return { tag: "complete" };
  const firstRequest = requests[0];
  if (firstRequest === undefined) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "staleSubject",
        "TranslatingPersistentArea movement continuation lost its pending occurrence.",
      ),
    };
  }
  return { tag: "pending", requests, firstRequest };
}

// Advances the turn only; `resolveOrderedDeathSavingThrowOccurrence` resolves
// the new actor's start-of-turn Death Saving Throw, settling the natural-1 reroll first.
function outgoingLongCastMustFail(
  state: BattleState,
  { actorId, round }: ParticipantTurn,
): boolean {
  const concentration = state.combatants.get(actorId)?.concentration;
  return (
    concentration?.effectKind === "castingSpell" &&
    longCastingMustFailAtTurnEnd(concentration.progress, round)
  );
}

/**
 * SRD 5.2.1 monsters-A-Z.md, "Marilith", Reactive: "can take one Reaction on
 * every turn of combat", so another creature's turn gives it its Reaction back,
 * and an unused one doesn't add up.
 */
function combatantWithReactionOnEveryTurn(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return combatant.origin.kind === "statBlock" &&
    combatant.origin.mechanics.reactionOnEveryTurn
    ? { ...combatant, reactionAvailable: true }
    : combatant;
}

function resetStartingTurnCombatants(
  state: BattleState,
  actorId: CombatantId,
): Map<CombatantId, BattleCreatureState> {
  return new Map(
    [...state.combatants].map(([id, storedCombatant]) => {
      const isActor = id === actorId;
      const combatant = creatureHeadsAtTurnStart(storedCombatant, isActor);
      return [
        id,
        isActor
          ? resetStartOfTurnCombatant(
              state,
              resetPerTurnCharacterResources(combatant),
            )
          : combatantWithReactionOnEveryTurn(combatant),
      ];
    }),
  );
}

type OutgoingTurnFills = {
  readonly state: BattleState;
  readonly hitPointBudgetConditionRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly conditionEndTurnSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly conditionCountedEndTurnSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly turnConstraintEndTurnSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly abilityD20TestRollModeEndTurnSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly spellTurnEndDamageRolls: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly spellDamageReductionRolls: readonly BattleRolledDiceFill[];
  readonly endTurnSaveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly concentrationSavingThrows: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly damageDispositions: readonly Extract<
    BattleFill,
    { readonly kind: "attackDamageDisposition" }
  >[];
};

/**
 * End Turn's outgoing work, for the actor ending its turn: a long casting that
 * must fail, end-of-turn repeat saves and damage, what expires at the end of
 * that turn, and suffocating. The next participant isn't chosen yet.
 */
function finishOutgoingTurn(fills: OutgoingTurnFills): BattleState {
  const actorId = currentActorId(fills.state);
  const round = fills.state.initiative.round;
  const state = outgoingLongCastMustFail(fills.state, { actorId, round })
    ? breakBattleConcentration(fills.state, actorId)
    : fills.state;
  const stateAfterHitPointBudgetConditionRepeatSaves =
    applyHitPointBudgetConditionRepeatSaveFills(
      {
        ...state,
        combatants: expireEndOfTurnOngoingFeatures(
          state.combatants,
          actorId,
          round,
        ),
      },
      actorId,
      round,
      fills.hitPointBudgetConditionRepeatSaves,
    );
  const combatantsAfterConditionEndTurnSaves = applyConditionEndTurnSaveFills(
    stateAfterHitPointBudgetConditionRepeatSaves.combatants,
    actorId,
    fills.conditionEndTurnSaves,
  );
  const combatantsAfterConditionCountedEndTurnSaves =
    applyConditionCountedEndTurnSaveFills(
      combatantsAfterConditionEndTurnSaves,
      actorId,
      fills.conditionCountedEndTurnSaves,
    );
  const combatantsAfterSaveGatedTurnConstraintRepeatSaves =
    applyTurnConstraintEndTurnSaveFills(
      { ...state, combatants: combatantsAfterConditionCountedEndTurnSaves },
      combatantsAfterConditionCountedEndTurnSaves,
      actorId,
      fills.turnConstraintEndTurnSaves,
    );
  const combatantsAfterAbilityD20TestRepeatSaves =
    applyD20RollModeEndTurnSaveFills(
      combatantsAfterSaveGatedTurnConstraintRepeatSaves,
      actorId,
      fills.abilityD20TestRollModeEndTurnSaves,
    );
  const combatantsAfterSpellTurnEndDamage = applyEndTurnSpellDamageFills(
    {
      ...state,
      combatants: combatantsAfterAbilityD20TestRepeatSaves,
    },
    actorId,
    round,
    fills,
  ).combatants;
  return battleAfterTurnSuffocating(
    battleAfterOwnPlaceOfMount(
      expireEndOfTurnTimings(
        battleAfterHeadsGrow(
          {
            ...stateAfterHitPointBudgetConditionRepeatSaves,
            combatants: combatantsAfterSpellTurnEndDamage,
          },
          actorId,
        ),
        { actorId, round },
      ),
      actorId,
    ),
    actorId,
  );
}

/** Heads grow after the turn's last damage, which can kill one more. */
function battleAfterHeadsGrow(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const actor = state.combatants.get(actorId);
  return actor === undefined
    ? state
    : battleWithCreature(state, creatureAfterHeadsGrow(state, actor));
}

/**
 * What ends at the end of a participant's turn without asking anything: its
 * end-of-turn effects and light. End Turn runs it after the outgoing turn's
 * saves and damage; a dead participant's passed turn runs it on its own.
 */
function expireEndOfTurnTimings(
  state: BattleState,
  turn: ParticipantTurn,
): BattleState {
  return expireBattleLightEmitters(
    {
      ...state,
      combatants: combatantsAfterOrdersForTurn(
        expireEndOfTurnEffects(state.combatants, turn.actorId, turn.round),
        turn.actorId,
      ),
    },
    (emitter) =>
      emitter.expiresAt.kind === "endOfTurn" &&
      emitter.expiresAt.combatantId === turn.actorId &&
      emitter.expiresAt.round === turn.round,
  );
}

/**
 * What ends at the start of a participant's turn without asking anything:
 * readied spells and responses that expire then (a readied spell's
 * concentration breaks), Help given to or by it, effects and ongoing features
 * that last "until the start of" its turn, and its time on the Ethereal Plane.
 * A starting turn and a dead participant's passed turn both run it.
 */
function expireStartOfTurnTimings(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const expiringReadiedSpellCasterIds = [...state.readiedSpells]
    .filter(
      ([, readiedSpell]) => readiedSpell.expiresAt.combatantId === actorId,
    )
    .map(([casterId]) => casterId);
  const readiedSpells = new Map(state.readiedSpells);
  for (const casterId of expiringReadiedSpellCasterIds) {
    readiedSpells.delete(casterId);
  }
  const readiedResponses = new Map(state.readiedResponses);
  for (const [readierId, readiedResponse] of state.readiedResponses) {
    if (readiedResponse.expiresAt.combatantId === actorId) {
      readiedResponses.delete(readierId);
    }
  }
  const grantedFlightEndFallCleanupFrames: BattleFlySpeedGrantEndFallCleanupFrame[] =
    [];
  let combatantsAfterExpiredReadiedSpells: ReadonlyMap<
    CombatantId,
    BattleCreatureState
  > = state.combatants;
  for (const casterId of expiringReadiedSpellCasterIds) {
    const broken = breakCombatantConcentration(
      { ...state, combatants: combatantsAfterExpiredReadiedSpells },
      combatantsAfterExpiredReadiedSpells,
      casterId,
    );
    combatantsAfterExpiredReadiedSpells = broken.value;
    grantedFlightEndFallCleanupFrames.push(
      ...broken.grantedFlightEndFallCleanupFrames,
    );
  }
  return battleStateWithFlySpeedGrantEndFallCleanupFrames(
    {
      ...state,
      combatants: combatantsWithActorBackFromEtherealPlane(
        expireStartOfTurnEffects(
          expireStartOfTurnOngoingFeatures(
            combatantsAfterExpiredReadiedSpells,
            actorId,
          ),
          actorId,
        ),
        actorId,
      ),
      readiedSpells,
      readiedResponses,
      helpAttacks: state.helpAttacks.filter(
        (help) => help.expiresAt.combatantId !== actorId,
      ),
      helpAbilityChecks: state.helpAbilityChecks.filter(
        (help) => help.helperId !== actorId,
      ),
    },
    grantedFlightEndFallCleanupFrames,
  );
}

/**
 * The current actor's turn as it starts, before its start-turn occurrences:
 * the creature's per-turn state and the turn's resources reset, and what lasts
 * "until the start of" its turn ends. Both the battle's opening turn and every
 * turn End Turn reaches start here.
 */
function prepareStartingTurn(state: BattleState): BattleState {
  const actorId = currentActorId(state);
  const stateAfterStartTimings = battleWithMountsAtTurnStart(
    state,
    expireStartOfTurnTimings(
      { ...state, combatants: resetStartingTurnCombatants(state, actorId) },
      actorId,
    ),
    actorId,
  );
  const combatantsAfterPersistentAreaSaveResets =
    resetAllOriginAttachedPersistentAreaSavedThisTurn(
      resetAllTranslatingPersistentAreaSavedThisTurn(
        resetAllStationaryPersistentAreaSavedThisTurn(
          resetAllPersistentAreaSaveCompositeSavedThisTurn(
            resetAllPersistentAreaSaveConditionEscapeSavedThisTurn(
              resetAllMovablePersistentAreaSavedThisTurn(
                resetAllSpatialManifestationPersistentAreaSavedThisTurn(
                  resetAllCasterMoveRepositionPersistentAreasForTurn(
                    resetAllSourceTurnStrikesForTurn(
                      stateAfterStartTimings.combatants,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  const combatantsAfterDamageReductionReset =
    resetSpellDamageReductionsForNewTurn(
      combatantsAfterPersistentAreaSaveResets,
    );
  const stateAfterCompelledHalt = applyCompelledHaltAtTurnStart({
    ...stateAfterStartTimings,
    combatants: combatantsAfterDamageReductionReset,
    currentTurnResources: spellGrantedActionResourceTurnResources(
      resetBattleTurnResources(state.currentTurnResources),
      combatantsAfterDamageReductionReset.get(actorId),
    ),
  });
  const actor = stateAfterCompelledHalt.combatants.get(actorId);
  return {
    ...stateAfterCompelledHalt,
    currentTurnResources: moveActionOrBonusActionTurnResources(
      stateAfterCompelledHalt,
      rolledTurnBehaviorTurnResources(
        saveGatedTurnConstraintActionOrBonusActionTurnResources(
          stateAfterCompelledHalt,
          stateAfterCompelledHalt.currentTurnResources,
          actor,
        ),
        actor,
      ),
      actor,
    ),
    currentTurnStart: "started",
  };
}

/**
 * The turn of a participant that takes none, being dead (ASSUMPTIONS.md A73)
 * or on another plane for good, passed without being taken:
 * only what its turn's start and end end without asking anything, so an effect
 * that lasts until the start or end of its turn still ends then. Nothing is
 * rolled, saved or chosen for it.
 */
function passParticipantTurn(
  state: BattleState,
  turn: ParticipantTurn,
): BattleState {
  return expireParticipantEndOfTurn(
    expireStartOfTurnTimings(state, turn.actorId),
    turn,
  );
}

function expireParticipantEndOfTurn(
  state: BattleState,
  turn: ParticipantTurn,
): BattleState {
  return expireEndOfTurnTimings(
    {
      ...state,
      combatants: expireEndOfTurnOngoingFeatures(
        state.combatants,
        turn.actorId,
        turn.round,
      ),
    },
    turn,
  );
}

/** Move Initiative after the outgoing turn has settled. */
function advanceInitiative(
  outgoing: BattleState,
  nextTurn: LivingTurnAdvance,
): BattleState {
  const endingActorId = currentActorId(outgoing);
  const afterPassedTurns = nextTurn.passedTurns.reduce(
    passParticipantTurn,
    battleStateWithRecordedDeaths(outgoing),
  );
  return {
    ...afterPassedTurns,
    initiative: nextTurn.initiative,
    legendaryActionWindow: {
      afterTurnActorId: endingActorId,
      consumed: false,
    },
  };
}

/**
 * Pass an actor that takes no more turns, being dead or on another plane for
 * good, after its current resolution has completed.
 */
export function advancePastActorWithoutTurns(state: BattleState): BattleState {
  const actorId = currentActorId(state);
  if (!participantTakesNoTurns(state, actorId)) return state;
  const nextTurn = endTurnAdvance(state);
  if (nextTurn.tag === "noLivingParticipant") return state;

  const turn = { actorId, round: state.initiative.round };
  const afterPassedTurn =
    state.currentTurnStart === "started"
      ? expireParticipantEndOfTurn(state, turn)
      : passParticipantTurn(state, turn);
  const pendingCohort = pendingRoundDurationCohort(state);
  const wraps = nextTurn.initiative.round !== state.initiative.round;
  const afterPreviousRoundTick = wraps
    ? applyRoundDurationTickAfterStartTurnOccurrences(
        afterPassedTurn,
        pendingCohort,
      )
    : afterPassedTurn;
  return {
    ...advanceInitiative(afterPreviousRoundTick, nextTurn),
    currentTurnResources: resetBattleTurnResources(
      afterPreviousRoundTick.currentTurnResources,
    ),
    currentTurnStart: {
      kind: "pendingAfterDeath",
      roundDurationCohort: wraps
        ? roundDurationCohort(afterPreviousRoundTick, nextTurn)
        : pendingCohort,
    },
  };
}

function roundDurationCohort(
  state: BattleState,
  nextTurn: LivingTurnAdvance,
): BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"] {
  const wrapsRound =
    Number(nextTurn.initiative.round) > Number(state.initiative.round);
  if (!wrapsRound) return { activeEffectRefs: [], lightEmitterRefs: [] };
  return {
    activeEffectRefs: [...state.combatants].flatMap(([, combatant]) =>
      combatant.activeEffects
        .filter(isTickingDurationActiveEffect)
        .map((effect) => effect.effectRef),
    ),
    lightEmitterRefs: state.lightEmitters.flatMap((emitter) =>
      emitter.kind !== "objectInvisibleRevealLightEmitter" &&
      emitter.expiresAt.kind === "duration"
        ? [emitter.effectRef]
        : [],
    ),
  };
}

/**
 * What follows once a turn's start has asked everything it asks: the round's
 * end counts down, and a creature that waits for orders Dodges.
 */
function battleOnceTurnStarted(
  state: BattleState,
  cohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"],
): BattleState {
  return battleAfterDodgeWithoutOrders(
    applyRoundDurationTickAfterStartTurnOccurrences(state, cohort),
  );
}

/**
 * The round that just ended counts down the effects that last some rounds. The
 * first turn of the new round has started by now, so what an effect that ends
 * here did to that turn's resources is undone.
 */
function applyRoundDurationTickAfterStartTurnOccurrences(
  state: BattleState,
  cohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"],
): BattleState {
  if (
    cohort.activeEffectRefs.length === 0 &&
    cohort.lightEmitterRefs.length === 0
  )
    return state;
  const activeEffectRefs = new Set(cohort.activeEffectRefs);
  const durationTick = tickDurationEffects(
    state.combatants,
    {
      state,
      spellEndTargetStatePromotionTiming:
        END_OF_NEXT_TURN_NEW_ROUND_DURATION_TICK,
    },
    activeEffectRefs,
  );
  const lightEmitterRefs = new Set(cohort.lightEmitterRefs);
  const stateAfterTick = battleStateWithFlySpeedGrantEndFallCleanupFrames(
    {
      ...state,
      combatants: durationTick.value,
      lightEmitters: state.lightEmitters.flatMap((emitter) =>
        lightEmitterRefs.has(emitter.effectRef)
          ? tickDurationBattleLightEmitters([emitter])
          : [emitter],
      ),
    },
    durationTick.grantedFlightEndFallCleanupFrames,
  );
  return battleStateWithReconciledCurrentActorTurnConstraint(
    battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
      battleStateWithoutSpellGrantedActionsEndedSince(state, stateAfterTick),
      durationTick.spellEndTargetStatePromotionIds,
    ),
  );
}

function resetSpellDamageReductionsForNewTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return new Map(
    [...combatants].map(([id, combatant]) => {
      const activeEffects = combatant.activeEffects.map((effect) =>
        (effect.kind === "spellDamageReduction" ||
          effect.kind === "fixedCostMovementReplacement") &&
        effect.usedThisTurn
          ? { ...effect, usedThisTurn: false }
          : effect,
      );
      return activeEffects.some(
        (effect, index) => effect !== combatant.activeEffects[index],
      )
        ? [id, { ...combatant, activeEffects }]
        : [id, combatant];
    }),
  );
}

function combatantsWithActorBackFromEtherealPlane(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = combatants.get(actorId);
  return actor === undefined || !combatantIsOnEtherealPlane(actor)
    ? combatants
    : new Map(combatants).set(actorId, combatantBackFromEtherealPlane(actor));
}

function expireStartOfTurnEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const shouldExpire = (effect: BattleActiveEffect) =>
    "expiresAt" in effect &&
    (effect.expiresAt.kind === "startOfSourceTurn"
      ? effect.sourceCombatantId === actorId
      : effect.expiresAt.kind === "startOfTurn" &&
        effect.expiresAt.combatantId === actorId);
  const expiringSpellSources = [...combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.filter(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        { readonly kind: "nextAttackRollBySelf" }
      > => effect.kind === "nextAttackRollBySelf" && shouldExpire(effect),
    ),
  );
  return combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
    expireActiveEffects(combatants, shouldExpire),
    expiringSpellSources.flatMap((effect) => {
      const source = spellConcentrationEffectSourceFromEffect(effect);
      return source === null ? [] : [source];
    }),
  );
}

function spellTurnStartDamageEffects(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): readonly SpellTurnStartDamageEffect[] {
  /* v8 ignore start -- @preserve -- Defensive inconsistent-state guard: end-turn routing derives the next actor from admitted initiative entries, whose combatants remain in the battle map. */
  if (combatant === undefined) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  return [
    ...combatant.activeEffects.filter(
      (effect): effect is SpellTurnStartDamageEffect =>
        (effect.kind === "condition" &&
          effect.turnStartDamage !== null &&
          effect.conditions.some((condition) =>
            hasCondition(combatantConditions(state, combatant), condition),
          )) ||
        effect.kind === "spellTurnStartDamageAndSave" ||
        effect.kind === "smotheringGrapple" ||
        isBurningEffect(effect),
    ),
    ...attachmentsOf(state, combatant.combatantId)
      .map(({ effect }) => effect)
      .filter(attachedMonsterEffectDealsDamage),
  ];
}

/** An attachment that hurts its target at the monster's turn starts. */
type AttachedMonsterDamageEffect = AttachedMonsterActiveEffect & {
  readonly turnStartDamage: SpellTurnStartDamage;
};

function attachedMonsterEffectDealsDamage(
  effect: AttachedMonsterActiveEffect,
): effect is AttachedMonsterDamageEffect {
  return effect.turnStartDamage !== undefined;
}

/**
 * The creature that an effect hurts at the start of this creature's turn: the
 * creature itself, or the one that it is attached to.
 */
function spellTurnStartDamageTarget(
  state: BattleState,
  actorId: CombatantId,
  effect: SpellTurnStartDamageEffect,
): BattleCreatureState | undefined {
  return state.combatants.get(
    effect.kind === "attachedMonster"
      ? (attachmentsOf(state, actorId).find(
          (attachment) => attachment.effect.effectRef === effect.effectRef,
        )?.hostId ?? actorId)
      : actorId,
  );
}

/**
 * An effect that deals its damage at the start of a creature's turns: to that
 * creature, or from it to the one it is attached to.
 */
type SpellTurnStartDamageEffect =
  | BurningActiveEffect
  | AttachedMonsterDamageEffect
  | SmotheringGrappleActiveEffect
  | (Extract<
      ConditionActiveEffect,
      { readonly conditions: readonly [unknown, ...unknown[]] }
    > & {
      readonly turnStartDamage: ConditionTurnStartDamage;
    })
  | Extract<
      BattleActiveEffect,
      { readonly kind: "spellTurnStartDamageAndSave" }
    >;

function spellTurnStartDamageOccurrenceHandle(
  effect: SpellTurnStartDamageEffect,
): Extract<
  StartTurnOccurrenceHandle,
  { readonly effect: SpellTurnStartDamageEffect }
> {
  return Match.value(effect).pipe(
    Match.when({ kind: "condition" }, (condition) => ({
      kind: "conditionTurnStartDamage" as const,
      effect: condition,
    })),
    Match.when({ kind: "burning" }, (burning) => ({
      kind: "burningDamage" as const,
      effect: burning,
    })),
    Match.when({ kind: "attachedMonster" }, (attached) => ({
      kind: "attachedMonsterDamage" as const,
      effect: attached,
    })),
    Match.when({ kind: "smotheringGrapple" }, (smothering) => ({
      kind: "smotheringGrappleDamage" as const,
      effect: smothering,
    })),
    Match.when({ kind: "spellTurnStartDamageAndSave" }, (spell) => ({
      kind: "spellTurnStartDamageAndSave" as const,
      effect: spell,
    })),
    Match.exhaustive,
  );
}

function spellTurnStartDamageOccurrenceOption(
  effect: SpellTurnStartDamageEffect,
): StartTurnOccurrenceOption {
  return startTurnOccurrenceOption(
    spellTurnStartDamageOccurrenceHandle(effect).kind,
    { effectRef: effect.effectRef },
    "Resolve start-turn damage",
  );
}

function spellTurnStartDamageConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: SpellTurnStartDamageEffect;
  readonly damageAmount: number;
  readonly sourceTurn: {
    readonly actorId: CombatantId;
    readonly round: RoundType;
  };
}): readonly BattleConcentrationSavingThrowHole[] {
  const occurrenceId = spellTurnStartDamageOccurrenceOption(
    input.effect,
  ).occurrenceId;
  return damageLifecycleConcentrationSavingThrowHoles({
    state: input.state,
    target: input.target,
    damageAmount: input.damageAmount,
  }).map((hole) => {
    const key = `battle:spell-turn-start-damage-concentration:${input.sourceTurn.actorId}:${Number(input.sourceTurn.round)}:${occurrenceId}:${hole.combatantId}`;
    return {
      ...hole,
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
    };
  });
}

function spellTurnEndDamageEffects(
  combatant: BattleCreatureState | undefined,
  actorId: CombatantId,
  round: RoundType,
): readonly SpellTurnEndDamageOnceEffect[] {
  /* v8 ignore start -- @preserve -- Defensive inconsistent-state guard: the dispatcher rejects a missing current actor before turn-end damage discovery. */
  if (combatant === undefined) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  return combatant.activeEffects.filter(
    (effect): effect is SpellTurnEndDamageOnceEffect =>
      effect.kind === "spellTurnEndDamage" &&
      effect.expiresAt.combatantId === actorId &&
      effect.expiresAt.round === round,
  );
}

/** Damage due once, at the end of one turn (Acid Arrow). */
type SpellTurnEndDamageOnceEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellTurnEndDamage" }
>;

/**
 * An effect that deals spell damage at the end of its holder's turn: once, or
 * after each failed end-turn save.
 */
type SpellTurnEndDamageEffect =
  | SpellTurnEndDamageOnceEffect
  | EndTurnSaveOrDamageEffect;

/** The damage an effect deals its creature as the turn ends. */
function spellTurnEndDamageRoll(
  effect: SpellTurnEndDamageEffect,
  targetId: CombatantId,
): LaterSpellDamageRoll {
  return { source: effect, damage: effect.damage, targetIds: [targetId] };
}

function spellTurnEndDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: SpellTurnEndDamageEffect,
): BattleSpellTurnEndDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  const key = `battle:spell-turn-end-damage:${targetId}:${effect.effectRef}:${expr}`;
  return laterSpellDamageRollHole<BattleSpellTurnEndDamageRollHole>(
    state,
    spellTurnEndDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Spell turn-end damage (${expr})`,
      spellTurnEndDamage: {
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        damage: effect.damage,
      },
    },
  );
}

function spellTurnEndDamageRollFor(
  fills: readonly BattleFill[],
  hole: BattleSpellTurnEndDamageRollHole,
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  return fills.find(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && fill.holeId === hole.holeId,
  );
}

function spellTurnEndDamage(
  state: BattleState,
  target: BattleCreatureState,
  effect: SpellTurnEndDamageEffect,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  reductionRolls: readonly BattleRolledDiceFill[],
): LoweredDamageTaken {
  return laterSpellDamage({
    state,
    target,
    damageRoll: spellTurnEndDamageRoll(effect, target.combatantId),
    fill: roll,
    reductionRolls,
  });
}

/**
 * The dice that lower each damage at the end of a turn whose dice are right:
 * an enfeebled source's 1d8 (spells.md:4499), then the Resistance spell's die.
 * The spell helps once per turn (spells.md:4632), so a die that an earlier
 * damage already asks for or uses isn't asked again; the 1d8 still is.
 */
function endTurnDamageReductions<
  Request extends {
    readonly effect: SpellTurnEndDamageEffect;
    readonly roll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  },
>(
  state: BattleState,
  actor: BattleCreatureState,
  requests: readonly Request[],
  fills: readonly BattleFill[],
) {
  const seen = new Set<BattleHoleId>();
  return requests.map((request) => {
    const damageRoll = spellTurnEndDamageRoll(
      request.effect,
      actor.combatantId,
    );
    if (laterSpellDamageRollIssue(state, damageRoll, request.roll) !== null)
      return {
        ...request,
        step: { tag: "none" as const, holes: [] as const },
        asked: [],
      };
    const damage = {
      state,
      target: actor,
      damageRoll,
      fill: request.roll,
      fills,
    };
    const step = laterSpellDamageReductionStep(damage);
    const penalty = laterSpellDamagePenaltyStep(damage);
    const id = spellDamageReductionHoleOf(step)?.holeId;
    const asked = [...loweringDiceOf(penalty), ...loweringDiceOf(step)];
    if (id === undefined) return { ...request, step, asked };
    if (seen.has(id))
      return { ...request, step: penalty, asked: loweringDiceOf(penalty) };
    seen.add(id);
    return { ...request, step, asked };
  });
}

/** The dice that a step has asked, answered or not. */
function loweringDiceOf(
  step: LaterSpellDamageReductionStep,
): readonly LoweringDieHole[] {
  return step.tag === "answered" || step.tag === "none"
    ? step.holes
    : [step.hole];
}

/**
 * The end-of-turn damages to the creature ending its turn, with the
 * Resistance dice still to ask and the dice answered.
 */
function endTurnDamageOccurrences<
  Request extends {
    readonly effect: SpellTurnEndDamageEffect;
    readonly roll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  },
>(
  state: BattleState,
  actor: BattleCreatureState | undefined,
  requests: readonly Request[],
  fills: readonly BattleFill[],
) {
  if (actor === undefined)
    return {
      occurrences: [],
      missingReductionHoles: [],
      reductionHoleIds: [],
      askedReductionHoles: [],
      reductionIssue: null,
    };
  const reductions = endTurnDamageReductions(state, actor, requests, fills);
  const reductionRolls = spellDamageReductionRolls(fills);
  return {
    occurrences: reductions.map(({ effect, roll, step }) =>
      projectEndTurnSpellDamageOccurrence(
        state,
        actor,
        effect,
        roll,
        answeredLoweringDice(step, reductionRolls),
      ),
    ),
    missingReductionHoles: reductions.flatMap(({ step }) =>
      step.tag === "needsHole" ? [step.hole] : [],
    ),
    reductionHoleIds: reductions.flatMap(({ step }) =>
      step.tag === "answered" ? step.holes.map((hole) => hole.holeId) : [],
    ),
    askedReductionHoles: reductions.flatMap(({ asked }) => asked),
    reductionIssue:
      reductions.flatMap(({ step }) =>
        step.tag === "invalid" ? [step.issue] : [],
      )[0] ?? null,
  };
}

function spellTurnEndDamageDownstreamHoles<
  Hole extends {
    readonly holeId: BattleHoleId;
    readonly holeInstanceKey: HoleInstanceKey;
  },
>(effect: SpellTurnEndDamageEffect, holes: readonly Hole[]): readonly Hole[] {
  return holes.map((hole) => {
    const key = `battle:spell-turn-end-damage-downstream:${effect.effectRef}:${hole.holeId}`;
    return {
      ...hole,
      damageOccurrence: {
        kind: "spellTurnEndDamage" as const,
        effectRef: effect.effectRef,
      },
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
    };
  });
}

function spellTurnEndDamageDownstreamFillsForRawHoles<
  Hole extends {
    readonly holeId: BattleHoleId;
    readonly holeInstanceKey: HoleInstanceKey;
  },
  Fill extends { readonly holeId: BattleHoleId },
>(
  effect: SpellTurnEndDamageEffect,
  rawHoles: readonly Hole[],
  fills: readonly Fill[],
): readonly Fill[] {
  const exactHoles = spellTurnEndDamageDownstreamHoles(effect, rawHoles);
  return rawHoles.flatMap((rawHole, index) => {
    const exactHole = exactHoles[index];
    const fill = fills.find(
      (candidate) => candidate.holeId === exactHole?.holeId,
    );
    return fill === undefined ? [] : [{ ...fill, holeId: rawHole.holeId }];
  });
}

function spellTurnStartDamageForEffect(
  effect: SpellTurnStartDamageEffect,
): SpellTurnStartDamage {
  if (effect.kind === "burning") return BURNING_TURN_START_DAMAGE;
  if (
    effect.kind === "attachedMonster" ||
    effect.kind === "smotheringGrapple"
  ) {
    return effect.turnStartDamage;
  }
  if (effect.kind !== "condition") return effect.damage;
  const { expr, damageType } = effect.turnStartDamage;
  return { expr, damageType };
}

function spellTurnStartDamageOrigin(
  effect: SpellTurnStartDamageEffect,
): SpellTurnStartDamageOrigin {
  // The Burning hazard's damage is no creature's (ASSUMPTIONS A144).
  if (effect.kind === "burning") return { trigger: { kind: "burning" } };
  const { sourceProcedureRef, sourceCombatantId } = effect;
  const source = { sourceProcedureRef, sourceCombatantId };
  if (effect.kind === "condition") {
    return {
      ...source,
      trigger: { kind: "condition", conditions: effect.conditions },
    };
  }
  if (
    effect.kind === "attachedMonster" ||
    effect.kind === "smotheringGrapple"
  ) {
    return { ...source, trigger: { kind: effect.kind } };
  }
  return {
    ...source,
    trigger: {
      kind: "saveToEnd",
      ability: effect.save.ability,
      dc: effect.save.dc,
    },
  };
}

/**
 * The casting a spell's start-of-turn damage roll belongs to, whose unused
 * spell damage roll modifiers the roll offers: Searing Smite's burning, or a
 * spell condition's damage (Ensnaring Strike's), with the turn it was cast on.
 * A monster attack's damage (the Pit Fiend's Bite, the Stirge's Proboscis) and
 * the Burning hazard's belong to none.
 */
function spellTurnStartDamageLaterSource(
  effect: SpellTurnStartDamageEffect,
): LaterSpellDamageRollSource | null {
  if (
    effect.kind === "burning" ||
    effect.kind === "attachedMonster" ||
    effect.kind === "smotheringGrapple"
  ) {
    return null;
  }
  if (effect.kind !== "condition") return effect;
  const { castOn } = effect.turnStartDamage;
  return castOn === null
    ? null
    : {
        sourceCombatantId: effect.sourceCombatantId,
        sourceProcedureRef: effect.sourceProcedureRef,
        castOn,
      };
}

/** The damage an effect deals its creature as the turn starts. */
function spellTurnStartDamageRoll(
  effect: SpellTurnStartDamageEffect,
  targetId: CombatantId,
): LaterSpellDamageRoll {
  return {
    source: spellTurnStartDamageLaterSource(effect),
    damage: spellTurnStartDamageForEffect(effect),
    targetIds: [targetId],
  };
}

function stateWithSpellTurnStartDamageModifierUses(
  state: BattleState,
  effect: SpellTurnStartDamageEffect,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): BattleState {
  return stateWithLaterSpellDamageRollAbilityModifierUses(
    state,
    spellTurnStartDamageLaterSource(effect),
    roll,
  );
}

function spellTurnStartDamageRollHole(
  state: BattleState,
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  effect: SpellTurnStartDamageEffect,
  targetId: CombatantId,
): BattleSpellTurnStartDamageRollHole {
  const damage = spellTurnStartDamageForEffect(effect);
  const expr = `${damage.expr.dice}d${damage.expr.dieSize}`;
  const occurrenceId =
    spellTurnStartDamageOccurrenceOption(effect).occurrenceId;
  const key = `battle:spell-turn-start-damage:${sourceTurn.actorId}:${Number(sourceTurn.round)}:${occurrenceId}`;
  return laterSpellDamageRollHole<BattleSpellTurnStartDamageRollHole>(
    state,
    spellTurnStartDamageRoll(effect, sourceTurn.actorId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Turn-start damage (${expr})`,
      spellTurnStartDamage: {
        targetId,
        effectRef: effect.effectRef,
        ...spellTurnStartDamageOrigin(effect),
        damage,
      },
    },
  );
}

function spellTurnStartDamage(
  state: BattleState,
  target: BattleCreatureState,
  effect: SpellTurnStartDamageEffect,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  fills: readonly BattleFill[],
): LoweredDamageTaken {
  return laterSpellDamage({
    state,
    target,
    damageRoll: spellTurnStartDamageRoll(effect, target.combatantId),
    fill: roll,
    reductionRolls: spellDamageReductionRolls(fills),
  });
}

function applySpellTurnStartDamage(
  state: BattleState,
  target: BattleCreatureState,
  effect: SpellTurnStartDamageEffect,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  concentrationSavingThrow:
    | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
    | undefined,
  linkedDefenseResistanceDamageShareConcentrationSavingThrows: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[],
  damageDisposition: ReturnType<typeof damageDispositionForTarget>,
  sharedDispositions: SharedDamageDispositions,
  saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  saveGatedConditionWithRepeatDamageRepeatSaveOccurrenceKey: SaveGatedConditionDamageOccurrenceKey,
  fills: readonly BattleFill[],
): BattleState {
  return applyPreparedSlotSpellDamage(
    stateWithSpellTurnStartDamageModifierUses(state, effect, roll),
    target.combatantId,
    spellTurnStartDamage(state, target, effect, roll, fills),
    {
      concentrationSavingThrow,
      linkedDefenseResistanceDamageShareConcentrationSavingThrows,
      damageDisposition,
      sharedDamageDispositions: sharedDispositions,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: saveGatedConditionWithRepeatDamageRepeatSaves,
        occurrenceKey:
          saveGatedConditionWithRepeatDamageRepeatSaveOccurrenceKey,
      },
      damageSourceId: spellTurnStartDamageSourceId(effect),
      spatialFacts: [],
    },
  );
}

/** The Burning hazard's damage is no creature's (ASSUMPTIONS A144). */
function spellTurnStartDamageSourceId(
  effect: SpellTurnStartDamageEffect,
): CombatantId | undefined {
  return isBurningEffect(effect) ? undefined : effect.sourceCombatantId;
}

/** A save that a spell effect asks of its creature as the turn starts. */
type SpellTurnStartSave = Pick<
  BattleSpellTurnStartSavingThrowOutcomeHole["spellTurnStartSave"],
  "effectRef" | "sourceProcedureRef" | "sourceCombatantId" | "save"
> &
  Pick<StartTurnOccurrenceOption, "occurrenceId">;

function turnStartDamageEndingSave(
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "spellTurnStartDamageAndSave" }
  >,
): SpellTurnStartSave {
  return {
    ...effect,
    occurrenceId: spellTurnStartDamageOccurrenceOption(effect).occurrenceId,
  };
}

function turnStartDodgeCurseSave(
  effect: TurnStartDodgeCurseEffect,
): SpellTurnStartSave {
  return {
    ...effect,
    save: effect.curse.save,
    occurrenceId: spellCurseTurnStartSaveOccurrenceOption(effect).occurrenceId,
  };
}

function spellTurnStartSavingThrowOutcomeHole(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  asked: SpellTurnStartSave,
  state?: BattleState,
): BattleSpellTurnStartSavingThrowOutcomeHole {
  const key = spellTurnStartSavingThrowOutcomeHoleKey(sourceTurn, asked);
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Turn-start ${asked.save.ability.toUpperCase()} save`,
    spellTurnStartSave: {
      targetId: sourceTurn.actorId,
      effectRef: asked.effectRef,
      sourceProcedureRef: asked.sourceProcedureRef,
      sourceCombatantId: asked.sourceCombatantId,
      save: asked.save,
    },
    ability: asked.save.ability,
    dc: saveDcForQuestion(state, asked, asked.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      { ability: asked.save.ability, against: SPELL_MAGICAL_EFFECT_SOURCE },
      [sourceTurn.actorId],
    ),
  };
}

function spellTurnStartSavingThrowOutcomeHoleKey(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  { occurrenceId }: Pick<SpellTurnStartSave, "occurrenceId">,
): string {
  return `battle:spell-turn-start-save:${sourceTurn.actorId}:${Number(sourceTurn.round)}:${occurrenceId}`;
}

/** The holes of every save a spell effect asks of the creature on that turn. */
export function spellTurnStartSavingThrowOutcomeHoleIds(
  creature: BattleCreatureState,
  round: RoundType,
): readonly BattleHoleId[] {
  const sourceTurn = { actorId: creature.combatantId, round };
  return [
    ...creature.activeEffects
      .filter((effect) => effect.kind === "spellTurnStartDamageAndSave")
      .map(turnStartDamageEndingSave),
    ...turnStartDodgeCurses(creature).map(turnStartDodgeCurseSave),
  ].map((asked) =>
    holeId(spellTurnStartSavingThrowOutcomeHoleKey(sourceTurn, asked)),
  );
}

/** The saving throw fill for a hole, as the roll that stands after its rerolls. */
function savingThrowOutcomeFillThatStandsFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: { readonly holeId: BattleHoleId },
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  const fill = fills.find((candidate) => candidate.holeId === hole.holeId);
  return fill === undefined
    ? undefined
    : savingThrowOutcomeFillThatStands(fill);
}

function spellTurnStartSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleSpellTurnStartSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

function validateSpellTurnStartSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a turn-start spell save hole is single-target and cannot carry area geometry. */
  if ("area" in value) {
    return "Turn-start spell Saving Throw outcome must not include area facts.";
  }
  /* v8 ignore stop -- @preserve */
  if (value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId) {
    return null;
  }
  /* v8 ignore next -- @preserve -- Malformed fill: the discovered turn-start spell save hole names exactly the combatant whose turn is starting. */
  return "Turn-start spell Saving Throw outcome must match the starting-turn target.";
}

type StagedSaveConditionPendingRepeatEffect =
  | (Omit<ConditionActiveEffectEndingBy<"shake">, "end"> & {
      readonly end: ConditionActiveEffectEndingBy<"shake">["end"] & {
        readonly followUpSave: ConditionEffectFollowUpSave;
      };
    })
  | ConditionActiveEffectEndingBy<"followUpSave">;

type ConditionEndTurnSaveEffect = ConditionActiveEffectEndingBy<"endTurnSave">;

type ConditionCountedEndTurnSaveEffect =
  ConditionActiveEffectEndingBy<"countedEndTurnSave">;

type EndTurnSaveOrDamageEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "attackAndAbilityCheckRollModeEndTurnSave" }
>;
/** A roll mode the creature can end with a save at the end of its turn. */
type D20RollModeEndTurnSaveEffect =
  | AbilityD20TestRollModeEndTurnSaveEffect
  | EndTurnSaveOrDamageEffect;
type AbilityD20TestRollModeEndTurnSaveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "abilityD20TestRollModeEndTurnSave" }
>;

type DurationActiveEffect = Extract<
  Exclude<
    BattleActiveEffect,
    | Extract<
        BattleActiveEffect,
        { readonly kind: "spellBonusActionStandardAction" }
      >
    | Extract<
        BattleActiveEffect,
        { readonly kind: "compelledNextTurnBehavior" }
      >
  >,
  { readonly expiresAt: BattleActiveEffectExpiration }
> & {
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
};

function activeEffectsMatching<Effect extends BattleActiveEffect>(
  combatant: BattleCreatureState | undefined,
  isEffect: (effect: BattleActiveEffect) => effect is Effect,
): readonly Effect[] {
  return combatant?.activeEffects.filter(isEffect) ?? [];
}

function stagedSaveConditionPendingRepeatEffects(
  combatant: BattleCreatureState | undefined,
  actorId: CombatantId,
  round: RoundType,
): readonly StagedSaveConditionPendingRepeatEffect[] {
  return combatant === undefined
    ? []
    : combatant.activeEffects.flatMap(withPendingFollowUpSave).filter(
        ({
          end: {
            followUpSave: { at },
          },
        }) =>
          // A dead creature's turn passes without the save (ASSUMPTIONS A73), so
          // the first turn it takes after that one asks for it.
          at.combatantId === actorId && Number(at.round) <= Number(round),
      );
}

function withPendingFollowUpSave(
  effect: BattleActiveEffect,
): readonly StagedSaveConditionPendingRepeatEffect[] {
  if (isConditionActiveEffectEndingBy(effect, "followUpSave")) return [effect];
  if (!isConditionActiveEffectEndingBy(effect, "shake")) return [];
  const { followUpSave } = effect.end;
  return followUpSave === null
    ? []
    : [{ ...effect, end: { ...effect.end, followUpSave } }];
}

function hitPointBudgetConditionRepeatSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: StagedSaveConditionPendingRepeatEffect,
  state?: BattleState,
): BattleStagedConditionRepeatSavingThrowOutcomeHole {
  const { save } = effect.end.followUpSave;
  const key = `battle:hit-point-budget-condition-repeat-save:${targetId}:${effect.sourceCombatantId}:${effect.sourceProcedureRef}:${effect.effectRef}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Repeat ${save.ability.toUpperCase()} save`,
    stagedConditionRepeatSave: {
      targetId,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      save,
    },
    ability: save.ability,
    dc: saveDcForQuestion(state, effect, save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      {
        ability: save.ability,
        against: { kind: "activeEffect", effect },
        avoidsConditions: effect.end.followUpSave.failedSaveConditions,
      },
      [targetId],
    ),
  };
}

function hitPointBudgetConditionRepeatSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleStagedConditionRepeatSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

export function hitPointBudgetConditionRepeatSaveSavingThrowHoleIds(
  state: BattleState,
  actorId: CombatantId,
): ReadonlySet<BattleHoleId> {
  const actor = state.combatants.get(actorId);
  return new Set(
    [
      ...stagedSaveConditionPendingRepeatEffects(
        actor,
        actorId,
        state.initiative.round,
      ).map((effect) =>
        hitPointBudgetConditionRepeatSavingThrowOutcomeHole(
          actorId,
          effect,
          state,
        ),
      ),
    ].map((hole) => hole.holeId),
  );
}

export function conditionEndTurnRepeatSaveHoleIds(
  state: BattleState,
  actorId: CombatantId,
): ReadonlySet<BattleHoleId> {
  const actor = state.combatants.get(actorId);
  return new Set(
    [
      ...conditionEndTurnSaveEffects(actor).map((effect) =>
        conditionEndTurnSavingThrowOutcomeHole(actorId, effect, state),
      ),
      ...conditionCountedEndTurnSaveEffects(actor).map((effect) =>
        conditionCountedEndTurnSavingThrowOutcomeHole(actorId, effect, state),
      ),
    ].map((hole) => hole.holeId),
  );
}

function conditionEndTurnSaveEffects(
  combatant: BattleCreatureState | undefined,
): readonly ConditionEndTurnSaveEffect[] {
  return activeEffectsMatching(
    combatant,
    (effect): effect is BattleActiveEffect & ConditionEndTurnSaveEffect =>
      isConditionActiveEffectEndingBy(effect, "endTurnSave"),
  );
}

function conditionCountedEndTurnSaveEffects(
  combatant: BattleCreatureState | undefined,
): readonly ConditionCountedEndTurnSaveEffect[] {
  return activeEffectsMatching(
    combatant,
    (
      effect,
    ): effect is BattleActiveEffect & ConditionCountedEndTurnSaveEffect =>
      isConditionActiveEffectEndingBy(effect, "countedEndTurnSave") &&
      !effect.end.lockedIn,
  );
}

function conditionEndTurnSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: ConditionEndTurnSaveEffect,
  state?: BattleState,
): BattleConditionEndTurnSavingThrowOutcomeHole {
  return {
    ...conditionSaveHoleFields({
      state,
      targetId,
      effect,
      keyPrefix: "battle:condition-end-turn-save",
      occasion: "end-turn save",
    }),
    conditionEndTurnSave: {
      targetId,
      ...(activeEffectOutlivesSource(effect)
        ? { effectRef: effect.effectRef }
        : {
            sourceProcedureRef: effect.sourceProcedureRef,
            sourceCombatantId: effect.sourceCombatantId,
          }),
      conditions: effect.conditions,
      save: effect.end.save,
      ...optionalProperty(
        "onlyWithoutLineOfSightToSource",
        // A source out of everyone's sight leaves the table nothing to rule on.
        state === undefined ||
          canBeWithinLineOfSight(state, targetId, effect.sourceCombatantId)
          ? effect.end.onlyWithoutLineOfSightToSource
          : undefined,
      ),
    },
  };
}

function conditionEndTurnSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleConditionEndTurnSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

function conditionCountedEndTurnSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: ConditionCountedEndTurnSaveEffect,
  state?: BattleState,
): BattleConditionCountedEndTurnSavingThrowOutcomeHole {
  const key = [
    "battle:condition-counted-end-turn-save",
    targetId,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
    effect.conditions.join("+"),
    effect.effectRef,
  ]
    .map(String)
    .join(":");
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${effect.conditions.join(" and ")} counted end-turn save`,
    conditionCountedEndTurnSave: {
      targetId,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      conditions: effect.conditions,
      save: effect.end.save,
      successes: effect.end.successes,
      failures: effect.end.failures,
      successThreshold: effect.end.successThreshold,
      failureThreshold: effect.end.failureThreshold,
    },
    ability: effect.end.save.ability,
    dc: saveDcForQuestion(state, effect, effect.end.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      {
        ability: effect.end.save.ability,
        against: { kind: "activeEffect", effect },
        avoidsConditions: effect.conditions,
      },
      [targetId],
    ),
  };
}

function conditionCountedEndTurnSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleConditionCountedEndTurnSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

/** An effect that limits its creature's turns until a save at a turn's end. */
type TurnConstraintRepeatSaveEffect =
  | SaveGatedTurnConstraintBundleEffect
  | BoundRolledTurnBehaviorEffect;

function turnConstraintRepeatSaveEffects(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): readonly TurnConstraintRepeatSaveEffect[] {
  return [
    ...saveGatedTurnConstraintBundleEffects(state, combatant),
    ...rolledTurnBehaviorEffects(state, combatant),
  ];
}

function turnConstraintEndTurnSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: TurnConstraintRepeatSaveEffect,
  state?: BattleState,
): BattleTurnConstraintEndTurnSavingThrowOutcomeHole {
  const key = [
    effect.kind === "saveGatedTurnConstraintBundle"
      ? "battle:slow-active-penalties-end-turn-save"
      : "battle:rolled-turn-behavior-end-turn-save",
    targetId,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
  ]
    .map(String)
    .join(":");
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "End-turn WIS save",
    turnConstraintEndTurnSave: {
      targetId,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      save: effect.save,
    },
    ability: effect.save.ability,
    dc: saveDcForQuestion(state, effect, effect.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      { ability: effect.save.ability, against: SPELL_MAGICAL_EFFECT_SOURCE },
      [targetId],
    ),
  };
}

function turnConstraintEndTurnSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleTurnConstraintEndTurnSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

function d20RollModeEndTurnSaveEffects(
  combatant: BattleCreatureState | undefined,
): readonly D20RollModeEndTurnSaveEffect[] {
  const recurring = new Set(
    endTurnSaveOrDamageEffects(combatant).map(({ effectRef }) => effectRef),
  );
  return activeEffectsMatching(
    combatant,
    (effect): effect is D20RollModeEndTurnSaveEffect =>
      effect.kind === "abilityD20TestRollModeEndTurnSave" ||
      (effect.kind === "attackAndAbilityCheckRollModeEndTurnSave" &&
        recurring.has(effect.effectRef)),
  );
}

/**
 * The effects whose damage comes again. Read this once the turn's end-turn
 * saves are applied: a success ends the effect, so each one left was failed.
 */
function endTurnSaveOrDamageEffects(
  combatant: BattleCreatureState | undefined,
): readonly EndTurnSaveOrDamageEffect[] {
  return combinedSpellEffects(
    activeEffectsMatching(
      combatant,
      (effect): effect is EndTurnSaveOrDamageEffect =>
        effect.kind === "attackAndAbilityCheckRollModeEndTurnSave",
    ),
    (effect) =>
      Number(effect.damage.expr.dice) *
        (Number(effect.damage.expr.dieSize) + 1) +
      2 * (effect.damage.expr.flat ?? 0),
  );
}

function affectedD20Rolls(effect: D20RollModeEndTurnSaveEffect): {
  readonly affectedAbility: BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole["abilityD20TestRollModeEndTurnSave"]["affectedAbility"];
  readonly rollsLabel: string;
} {
  return effect.kind === "abilityD20TestRollModeEndTurnSave"
    ? {
        affectedAbility: effect.ability,
        rollsLabel: `${effect.ability.toUpperCase()} D20 Test`,
      }
    : {
        affectedAbility: "attackRollsAndAbilityChecks",
        rollsLabel: "Attack roll and ability check",
      };
}

function d20RollModeEndTurnSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: D20RollModeEndTurnSaveEffect,
  state?: BattleState,
): BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole {
  const { affectedAbility, rollsLabel } = affectedD20Rolls(effect);
  const key = [
    "battle:ability-d20-test-end-turn-save",
    targetId,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
    affectedAbility,
  ]
    .map(String)
    .join(":");
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${rollsLabel} end-turn save`,
    abilityD20TestRollModeEndTurnSave: {
      targetId,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      affectedAbility,
      save: effect.save,
    },
    ability: effect.save.ability,
    dc: saveDcForQuestion(state, effect, effect.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      { ability: effect.save.ability, against: SPELL_MAGICAL_EFFECT_SOURCE },
      [targetId],
    ),
  };
}

function d20RollModeEndTurnSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return savingThrowOutcomeFillThatStandsFor(fills, hole);
}

function validateSingleTargetSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a single-target save hole cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "Single-target Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "Single-target Saving Throw outcome must match the expected target.";
  /* v8 ignore stop -- @preserve */
}

function validateConditionEndTurnSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a spell-condition end-turn save is single-target and cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "Spell condition end-turn Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "Spell condition end-turn Saving Throw outcome must match the ending-turn target.";
  /* v8 ignore stop -- @preserve */
}

/**
 * A save made only without line of sight to the effect's source (Fear) comes
 * with the table's ruling on that sight: within it, there is no save to report.
 */
function validateConditionEndTurnSaveForHole(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): string | null {
  const lineOfSightIssue = savingThrowLineOfSightIssue({ value, hole });
  if (lineOfSightIssue !== null) return lineOfSightIssue;
  if (
    "lineOfSightToSource" in value &&
    value.lineOfSightToSource === "withinLineOfSight"
  ) {
    return value.outcomes.length === 0
      ? null
      : "A creature within line of sight of the source makes no end-turn Saving Throw.";
  }
  return validateConditionEndTurnSavingThrowOutcome(value, targetId);
}

function validateTurnConstraintEndTurnSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a Slow end-turn save is single-target and cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "turn-hindering effect end-turn Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "turn-hindering effect end-turn Saving Throw outcome must match the ending-turn target.";
  /* v8 ignore stop -- @preserve */
}

function applyHitPointBudgetConditionRepeatSaveFills(
  state: BattleState,
  actorId: CombatantId,
  round: RoundType,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
): BattleState {
  const actor = state.combatants.get(actorId);
  const effects = stagedSaveConditionPendingRepeatEffects(
    actor,
    actorId,
    round,
  );
  if (actor === undefined || effects.length === 0) {
    return state;
  }
  return effects.reduce((nextState, effect) => {
    const nextCombatants = nextState.combatants;
    const target = nextCombatants.get(actorId);
    if (target === undefined) {
      return nextState;
    }
    const hole = hitPointBudgetConditionRepeatSavingThrowOutcomeHole(
      actorId,
      effect,
    );
    const save = hitPointBudgetConditionRepeatSavingThrowOutcomeFor(
      saves,
      hole,
    );
    if (save === undefined) {
      return nextState;
    }
    return applyStagedEndTurnRepeatSaveOccurrence(
      nextState,
      target,
      effect,
      save,
    );
  }, state);
}

function applyStagedEndTurnRepeatSaveOccurrence(
  nextState: BattleState,
  target: BattleCreatureState,
  effect: StagedSaveConditionPendingRepeatEffect,
  save: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): BattleState {
  const actorId = target.combatantId;
  const nextCombatants = nextState.combatants;
  const activeEffectsWithoutPending = target.activeEffects.filter(
    (candidate) => candidate.effectRef !== effect.effectRef,
  );
  const succeeded = save.value.outcomes[0]?.succeeded === true;
  if (succeeded || failedFollowUpSaveGivesNothing(nextState, target, effect)) {
    return {
      ...nextState,
      combatants: combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        new Map(nextCombatants).set(
          actorId,
          battleCreatureWithActiveEffects(target, activeEffectsWithoutPending),
        ),
        effect,
      ),
    };
  }
  const settledEffect = effectAfterFailedFollowUpSave(effect);
  const activeEffects = target.activeEffects.map((candidate) =>
    candidate.effectRef === effect.effectRef ? settledEffect : candidate,
  );
  const nextMap = new Map(nextCombatants).set(
    actorId,
    battleCreatureWithActiveEffects(target, activeEffects),
  );
  const stateWithHitPointBudgetConditionFailure = {
    ...nextState,
    combatants: nextMap,
  };
  const broken = breakCombatantConcentration(
    stateWithHitPointBudgetConditionFailure,
    nextMap,
    actorId,
  );
  const brokenState = battleStateWithFlySpeedGrantEndFallCleanupFrames(
    {
      ...stateWithHitPointBudgetConditionFailure,
      combatants: broken.value,
    },
    broken.grantedFlightEndFallCleanupFrames,
  );
  return battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
    brokenState,
    broken.spellEndTargetStatePromotionIds,
  );
}

/**
 * The effect keeps its occurrence, now giving the conditions a failed
 * follow-up save leaves, with no save to come: for the rest of its duration, or
 * for a time of their own.
 */
function effectAfterFailedFollowUpSave(
  effect: StagedSaveConditionPendingRepeatEffect,
): BattleActiveEffect {
  const conditions = effect.end.followUpSave.failedSaveConditions;
  return effect.end.kind === "shake"
    ? { ...effect, conditions, end: { ...effect.end, followUpSave: null } }
    : {
        ...effect,
        conditions,
        end: { kind: "expiry" },
        expiresAt: {
          kind: "duration",
          durationTicks: effect.end.failedSaveDurationTicks,
        },
      };
}

/**
 * Whether the conditions that take the first ones' place don't affect the
 * creature: "The target has the Petrified condition, instead of the Restrained
 * condition".
 */
function failedFollowUpSaveGivesNothing(
  state: BattleState,
  target: BattleCreatureState,
  effect: StagedSaveConditionPendingRepeatEffect,
): boolean {
  return (
    effect.end.kind === "followUpSave" &&
    effect.end.followUpSave.failedSaveConditions.every((condition) =>
      conditionIsKeptFromCreature(
        state,
        effect.sourceCombatantId,
        target,
        condition,
      ),
    )
  );
}

function applyConditionEndTurnSaveFills(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = combatants.get(actorId);
  const effects = conditionEndTurnSaveEffects(actor);
  if (actor === undefined || effects.length === 0) {
    return combatants;
  }
  return effects.reduce((nextCombatants, effect) => {
    const hole = conditionEndTurnSavingThrowOutcomeHole(actorId, effect);
    const save = conditionEndTurnSavingThrowOutcomeFor(saves, hole);
    return save === undefined
      ? nextCombatants
      : applyConditionEndTurnSaveOccurrence(
          nextCombatants,
          actorId,
          effect,
          save,
        );
  }, combatants);
}

function applyConditionEndTurnSaveOccurrence(
  nextCombatants: BattleState["combatants"],
  actorId: CombatantId,
  effect: ConditionEndTurnSaveEffect,
  save: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): BattleState["combatants"] {
  if (save.value.outcomes[0]?.succeeded !== true) {
    return nextCombatants;
  }
  return removeConditionEffectFromCombatants(nextCombatants, actorId, effect);
}

function applyConditionCountedEndTurnSaveFills(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = combatants.get(actorId);
  const effects = conditionCountedEndTurnSaveEffects(actor);
  if (actor === undefined || effects.length === 0) {
    return combatants;
  }
  return effects.reduce((nextCombatants, effect) => {
    const hole = conditionCountedEndTurnSavingThrowOutcomeHole(actorId, effect);
    const save = conditionCountedEndTurnSavingThrowOutcomeFor(saves, hole);
    return save === undefined
      ? nextCombatants
      : applyCountedConditionEndTurnSaveOccurrence(
          nextCombatants,
          actorId,
          effect,
          save,
        );
  }, combatants);
}

function applyCountedConditionEndTurnSaveOccurrence(
  nextCombatants: BattleState["combatants"],
  actorId: CombatantId,
  effect: ConditionCountedEndTurnSaveEffect,
  save: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): BattleState["combatants"] {
  const succeeded = save.value.outcomes[0]?.succeeded;
  if (succeeded === undefined) {
    return nextCombatants;
  }
  if (succeeded) {
    const successes = effect.end.successes + 1;
    return successes >= effect.end.successThreshold
      ? removeConditionEffectFromCombatants(nextCombatants, actorId, effect)
      : updateConditionCountedEndTurnSaveEffect(
          nextCombatants,
          actorId,
          effect,
          { successes },
        );
  }
  const failures = effect.end.failures + 1;
  return updateConditionCountedEndTurnSaveEffect(
    nextCombatants,
    actorId,
    effect,
    {
      failures,
      lockedIn: failures >= effect.end.failureThreshold,
    },
  );
}

function applyTurnConstraintEndTurnSaveFills(
  state: BattleState,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = combatants.get(actorId);
  const effects = turnConstraintRepeatSaveEffects(
    { ...state, combatants },
    actor,
  );
  if (actor === undefined || effects.length === 0) {
    return combatants;
  }
  return effects.reduce((nextCombatants, effect) => {
    const hole = turnConstraintEndTurnSavingThrowOutcomeHole(actorId, effect);
    const save = turnConstraintEndTurnSavingThrowOutcomeFor(saves, hole);
    return save === undefined
      ? nextCombatants
      : applyTurnConstraintEndTurnSaveOccurrence(
          nextCombatants,
          actorId,
          effect,
          save,
        );
  }, combatants);
}

function applyTurnConstraintEndTurnSaveOccurrence(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  effect: TurnConstraintRepeatSaveEffect,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return fill.value.outcomes[0]?.succeeded === true
    ? removeTurnConstraintEffectFromCombatants(combatants, actorId, effect)
    : combatants;
}

function applyD20RollModeEndTurnSaveFills(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = combatants.get(actorId);
  const effects = d20RollModeEndTurnSaveEffects(actor);
  if (actor === undefined || effects.length === 0) {
    return combatants;
  }
  return effects.reduce((nextCombatants, effect) => {
    const hole = d20RollModeEndTurnSavingThrowOutcomeHole(actorId, effect);
    const save = d20RollModeEndTurnSavingThrowOutcomeFor(saves, hole);
    return save === undefined
      ? nextCombatants
      : applyD20RollModeEndTurnSaveOccurrence(
          nextCombatants,
          actorId,
          effect,
          save,
        );
  }, combatants);
}

function applyD20RollModeEndTurnSaveOccurrence(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  effect: D20RollModeEndTurnSaveEffect,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return fill.value.outcomes[0]?.succeeded === true
    ? removeD20RollModeEffectFromCombatants(combatants, actorId, effect)
    : combatants;
}

function removeD20RollModeEffectFromCombatants(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  targetId: CombatantId,
  expiringEffect: D20RollModeEndTurnSaveEffect,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return afterActiveEffectOccurrenceUpdate(
    updateCombatantWithActiveEffectOccurrence(
      combatants,
      targetId,
      expiringEffect,
      (target) => ({
        ...target,
        activeEffects: target.activeEffects.filter(
          (effect) =>
            effect.effectRef !== expiringEffect.effectRef &&
            !(
              effect.kind === "sourceDamageRollPenalty" &&
              effect.sourceProcedureRef === expiringEffect.sourceProcedureRef &&
              effect.sourceCombatantId === expiringEffect.sourceCombatantId
            ),
        ),
      }),
    ),
    (updatedCombatants) =>
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        updatedCombatants,
        expiringEffect,
      ),
  );
}

function removeConditionEffectFromCombatants(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  targetId: CombatantId,
  expiringEffect:
    | ConditionEndTurnSaveEffect
    | ConditionCountedEndTurnSaveEffect,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return afterActiveEffectOccurrenceUpdate(
    updateCombatantWithActiveEffectOccurrence(
      combatants,
      targetId,
      expiringEffect,
      (target) => {
        const activeEffects = target.activeEffects.filter(
          (effect) => effect.effectRef !== expiringEffect.effectRef,
        );
        return battleCreatureWithActiveEffects(target, activeEffects);
      },
    ),
    (updatedCombatants) =>
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        updatedCombatants,
        expiringEffect,
      ),
  );
}

function updateConditionCountedEndTurnSaveEffect(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  targetId: CombatantId,
  effect: ConditionCountedEndTurnSaveEffect,
  patch: Partial<
    Pick<
      ConditionCountedEndTurnSaveEffect["end"],
      "successes" | "failures" | "lockedIn"
    >
  >,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return updateCombatantWithActiveEffectOccurrence(
    combatants,
    targetId,
    effect,
    (target) => ({
      ...target,
      activeEffects: target.activeEffects.map((candidate) =>
        candidate.effectRef === effect.effectRef
          ? { ...effect, end: { ...effect.end, ...patch } }
          : candidate,
      ),
    }),
  ).combatants;
}

function removeTurnConstraintEffectFromCombatants(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  targetId: CombatantId,
  expiringEffect: TurnConstraintRepeatSaveEffect,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return afterActiveEffectOccurrenceUpdate(
    updateCombatantWithActiveEffectOccurrence(
      combatants,
      targetId,
      expiringEffect,
      (target) => ({
        ...target,
        activeEffects: target.activeEffects.filter(
          (effect) => effect.effectRef !== expiringEffect.effectRef,
        ),
      }),
    ),
    (updatedCombatants) =>
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        updatedCombatants,
        expiringEffect,
      ),
  );
}

export type ActiveEffectOccurrenceUpdate =
  | {
      readonly tag: "updated";
      readonly combatants: ReadonlyMap<CombatantId, BattleCreatureState>;
    }
  | {
      readonly tag: "unchanged";
      readonly combatants: ReadonlyMap<CombatantId, BattleCreatureState>;
    };

export function afterActiveEffectOccurrenceUpdate(
  result: ActiveEffectOccurrenceUpdate,
  onUpdated: (
    combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  ) => ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  if (result.tag === "unchanged") {
    return result.combatants;
  }
  return onUpdated(result.combatants);
}

export function updateCombatantWithActiveEffectOccurrence<
  Effect extends BattleActiveEffect,
>(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  targetId: CombatantId,
  effectOccurrence: Effect,
  update: (target: BattleCreatureState) => BattleCreatureState,
): ActiveEffectOccurrenceUpdate {
  const target = combatants.get(targetId);
  if (
    target === undefined ||
    !target.activeEffects.some(
      (effect) => effect.effectRef === effectOccurrence.effectRef,
    )
  ) {
    return { tag: "unchanged", combatants };
  }
  return {
    tag: "updated",
    combatants: new Map(combatants).set(targetId, update(target)),
  };
}

function removeSpellTurnStartDamageAndSaveEffect(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "spellTurnStartDamageAndSave" }
  >,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: target.activeEffects.filter(
        (candidate) => candidate.effectRef !== effect.effectRef,
      ),
    }),
  };
}

type StartTurnOccurrenceStep =
  | {
      readonly tag: "advanced";
      readonly state: BattleState;
      readonly acceptedFills: readonly EndTurnFillIdentity[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

function activeSpellTurnStartDamageEffect(
  state: BattleState,
  actorId: CombatantId,
  offered: SpellTurnStartDamageEffect,
): SpellTurnStartDamageEffect | undefined {
  const actor = state.combatants.get(actorId);
  return spellTurnStartDamageEffects(state, actor).find(
    (candidate) => candidate.effectRef === offered.effectRef,
  );
}

function startTurnDamageOccurrenceKey(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  effect: SpellTurnStartDamageEffect,
): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKeyForStartTurn({
    actorId: sourceTurn.actorId,
    round: sourceTurn.round,
    occurrenceId: spellTurnStartDamageOccurrenceOption(effect).occurrenceId,
  });
}

function resolveSpellTurnStartDamageOccurrence(input: {
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly subject: BattleSubject;
  readonly entry: BattleTurnStartEntry;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
  readonly offeredEffect: SpellTurnStartDamageEffect;
  readonly fills: readonly BattleFill[];
}): StartTurnOccurrenceStep {
  const effect = activeSpellTurnStartDamageEffect(
    input.state,
    input.sourceTurn.actorId,
    input.offeredEffect,
  );
  if (effect === undefined) {
    return { tag: "advanced", state: input.state, acceptedFills: [] };
  }
  const target = spellTurnStartDamageTarget(
    input.state,
    input.sourceTurn.actorId,
    effect,
  );
  if (target === undefined) {
    return { tag: "advanced", state: input.state, acceptedFills: [] };
  }
  const rollStage = resolveStartTurnDamageRoll({ input, effect, target });
  if (rollStage.tag === "result") return rollStage;
  const concentrationStage = resolveStartTurnDamageConcentrationFills({
    input,
    effect,
    target,
    damageAmount: rollStage.value.damageAmount,
  });
  if (concentrationStage.tag === "result") return concentrationStage;
  const dispositionStage = resolveStartTurnDamageDispositionFills({
    input,
    effect,
    target,
    roll: rollStage.value.roll,
  });
  if (dispositionStage.tag === "result") return dispositionStage;
  const hideousStage = resolveStartTurnDamageSaveGatedConditionWithRepeatFills({
    input,
    effect,
    target,
    damageAmount: rollStage.value.damageAmount,
  });
  if (hideousStage.tag === "result") return hideousStage;
  const endingSaveStage = resolveStartTurnDamageEndingSave({
    input,
    effect,
    savingThrowFills: hideousStage.value.savingThrowFills,
  });
  if (endingSaveStage.tag === "result") return endingSaveStage;
  return applyResolvedStartTurnDamageOccurrence({
    input,
    effectResolution: endingSaveStage.value,
    target,
    ...rollStage.value,
    ...concentrationStage.value,
    ...dispositionStage.value,
    ...hideousStage.value,
  });
}

type StartTurnDamageStage<Value> =
  | { readonly tag: "resolved"; readonly value: Value }
  | Extract<StartTurnOccurrenceStep, { readonly tag: "result" }>;

type StartTurnDamageRollFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;
type StartTurnDamageConcentrationFill = Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>;
type StartTurnDamageDispositionFill = Extract<
  BattleFill,
  { readonly kind: "attackDamageDisposition" }
>;
type StartTurnDamageSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

type StartTurnDamageEffectResolution =
  | {
      readonly tag: "damageOnly";
      readonly effect: Extract<
        SpellTurnStartDamageEffect,
        {
          readonly kind:
            | "condition"
            | "burning"
            | "attachedMonster"
            | "smotheringGrapple";
        }
      >;
    }
  | {
      readonly tag: "damageAndEndingSave";
      readonly effect: Extract<
        SpellTurnStartDamageEffect,
        { readonly kind: "spellTurnStartDamageAndSave" }
      >;
      readonly hole: BattleSpellTurnStartSavingThrowOutcomeHole;
      readonly fill: StartTurnDamageSavingThrowFill;
    };

type StartTurnDamageOccurrenceInput = Parameters<
  typeof resolveSpellTurnStartDamageOccurrence
>[0];

function resolveStartTurnDamageRoll(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effect: SpellTurnStartDamageEffect;
  readonly target: BattleCreatureState;
}): StartTurnDamageStage<{
  readonly rollHole: BattleSpellTurnStartDamageRollHole;
  readonly roll: StartTurnDamageRollFill;
  readonly reductionHoles: readonly LoweringDieHole[];
  readonly damageAmount: number;
}> {
  const rollHole = spellTurnStartDamageRollHole(
    input.input.state,
    input.input.sourceTurn,
    input.effect,
    input.target.combatantId,
  );
  const rollFills = input.input.fills.filter(
    (fill): fill is StartTurnDamageRollFill =>
      fill.kind === "rolledDice" && fill.holeId === rollHole.holeId,
  );
  if (rollFills.length === 0) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.input.occurrence,
        holes: [rollHole],
      }),
    };
  }
  if (rollFills.length !== 1) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.resultState,
        "invalidFill",
        "Start-turn damage roll must answer its exact occurrence once.",
      ),
    };
  }
  const roll = rollFills[0];
  const issue = laterSpellDamageRollIssue(
    input.input.state,
    spellTurnStartDamageRoll(input.effect, input.target.combatantId),
    roll,
  );
  if (issue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.resultState, "invalidFill", issue),
    };
  }
  const reduction = resolveStartTurnDamageReduction(input, roll);
  if (reduction.tag === "result") return reduction;
  return {
    tag: "resolved",
    value: {
      rollHole,
      roll,
      reductionHoles: reduction.value,
      damageAmount: spellTurnStartDamage(
        input.input.state,
        input.target,
        input.effect,
        roll,
        input.input.fills,
      ).damageAmount,
    },
  };
}

/**
 * The 1d8 of an enfeebled source (spells.md:4499), then the die of the
 * creature's Resistance spell against the damage, if the spell protects it
 * (spells.md:4632).
 */
function resolveStartTurnDamageReduction(
  input: {
    readonly input: StartTurnDamageOccurrenceInput;
    readonly effect: SpellTurnStartDamageEffect;
    readonly target: BattleCreatureState;
  },
  roll: StartTurnDamageRollFill,
): StartTurnDamageStage<readonly LoweringDieHole[]> {
  const step = laterSpellDamageReductionStep({
    state: input.input.state,
    target: input.target,
    damageRoll: spellTurnStartDamageRoll(
      input.effect,
      input.target.combatantId,
    ),
    fill: roll,
    fills: input.input.fills,
  });
  if (step.tag === "needsHole")
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.input.occurrence,
        holes: [step.hole],
      }),
    };
  if (step.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(input.input.resultState, "invalidFill", step.issue),
    };
  return { tag: "resolved", value: step.holes };
}

function resolveStartTurnDamageConcentrationFills(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effect: SpellTurnStartDamageEffect;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): StartTurnDamageStage<{
  readonly concentrationHoles: readonly BattleConcentrationSavingThrowHole[];
  readonly exactConcentrationFills: readonly StartTurnDamageConcentrationFill[];
}> {
  const concentrationHoles = spellTurnStartDamageConcentrationSavingThrowHoles({
    state: input.input.state,
    target: input.target,
    effect: input.effect,
    damageAmount: input.damageAmount,
    sourceTurn: input.input.sourceTurn,
  });
  const concentrationFills = input.input.fills.filter(
    (fill): fill is StartTurnDamageConcentrationFill =>
      fill.kind === "concentrationSavingThrow",
  );
  const exactConcentrationFills = fillsMatchingHoleIds(
    concentrationFills,
    concentrationHoles,
  );
  const missingHoles = concentrationHoles.filter(
    (hole) =>
      concentrationSavingThrowFillFor(exactConcentrationFills, hole) ===
      undefined,
  );
  if (isReadonlyArrayNonEmpty(missingHoles)) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.input.occurrence,
        holes: missingHoles,
      }),
    };
  }
  if (exactConcentrationFills.length !== concentrationHoles.length) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.resultState,
        "invalidFill",
        "Start-turn damage Concentration fills must answer each exact occurrence once.",
      ),
    };
  }
  return {
    tag: "resolved",
    value: { concentrationHoles, exactConcentrationFills },
  };
}

function resolveStartTurnDamageDispositionFills(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effect: SpellTurnStartDamageEffect;
  readonly target: BattleCreatureState;
  readonly roll: StartTurnDamageRollFill;
}): StartTurnDamageStage<{
  readonly dispositionHoles: readonly BattleAttackDamageDispositionHole[];
  readonly exactDispositionFills: readonly StartTurnDamageDispositionFill[];
}> {
  const dispositionHoles = startTurnDamageDispositionHoles(
    input.input.state,
    input.input.sourceTurn,
    { ...input, fills: input.input.fills },
  );
  const fills = input.input.fills.filter(
    (fill): fill is StartTurnDamageDispositionFill =>
      fill.kind === "attackDamageDisposition",
  );
  const exactDispositionFills = fillsMatchingHoleIds(fills, dispositionHoles);
  const issue = damageDispositionFillsValidation({
    holes: dispositionHoles,
    fills: exactDispositionFills,
  });
  if (issue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.resultState, "invalidFill", issue),
    };
  }
  const missingHoles = dispositionHoles.filter(
    (hole) =>
      damageDispositionFillFor(exactDispositionFills, hole) === undefined,
  );
  if (isReadonlyArrayNonEmpty(missingHoles)) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.input.occurrence,
        holes: missingHoles,
      }),
    };
  }
  return {
    tag: "resolved",
    value: { dispositionHoles, exactDispositionFills },
  };
}

function resolveStartTurnDamageSaveGatedConditionWithRepeatFills(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effect: SpellTurnStartDamageEffect;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): StartTurnDamageStage<{
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
  readonly hideousHoles: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
  readonly exactHideousFills: readonly StartTurnDamageSavingThrowFill[];
  readonly savingThrowFills: readonly StartTurnDamageSavingThrowFill[];
}> {
  const damageOccurrenceKey = startTurnDamageOccurrenceKey(
    input.input.sourceTurn,
    input.effect,
  );
  const hideousHoles =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
      state: input.input.state,
      target: input.target,
      damageAmount: input.damageAmount,
      damageOccurrenceKey,
    });
  const savingThrowFills = input.input.fills.filter(
    (fill): fill is StartTurnDamageSavingThrowFill =>
      fill.kind === "savingThrowOutcome",
  );
  const exactHideousFills = fillsMatchingHoleIds(
    savingThrowFills,
    hideousHoles,
  );
  const check =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: input.input.state,
      target: input.target,
      damageAmount: input.damageAmount,
      fills: exactHideousFills,
      damageOccurrenceKey,
    });
  return Match.value(check).pipe(
    Match.when({ tag: "invalid" }, ({ message }) => ({
      tag: "result" as const,
      result: invalidResult(input.input.resultState, "invalidFill", message),
    })),
    Match.when({ tag: "needsHoles" }, ({ holes }) => {
      if (!isReadonlyArrayNonEmpty(holes)) {
        return {
          tag: "result" as const,
          result: invalidResult(
            input.input.resultState,
            "invalidFill",
            "Start-turn damage repeat-save check produced no missing holes.",
          ),
        };
      }
      return {
        tag: "result" as const,
        result: turnBoundaryNeedsHolesResult({
          kind: "incomingStartTurnOccurrence",
          state: input.input.resultState,
          subject: input.input.subject,
          entry: input.input.entry,
          sourceTurn: input.input.sourceTurn,
          occurrence: input.input.occurrence,
          holes,
        }),
      };
    }),
    Match.when({ tag: "ok" }, () => ({
      tag: "resolved" as const,
      value: {
        damageOccurrenceKey,
        hideousHoles,
        exactHideousFills,
        savingThrowFills,
      },
    })),
    Match.exhaustive,
  );
}

function resolveStartTurnDamageEndingSave(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effect: SpellTurnStartDamageEffect;
  readonly savingThrowFills: readonly StartTurnDamageSavingThrowFill[];
}): StartTurnDamageStage<StartTurnDamageEffectResolution> {
  if (input.effect.kind !== "spellTurnStartDamageAndSave") {
    return {
      tag: "resolved",
      value: { tag: "damageOnly", effect: input.effect },
    };
  }
  const hole = spellTurnStartSavingThrowOutcomeHole(
    input.input.sourceTurn,
    turnStartDamageEndingSave(input.effect),
    input.input.state,
  );
  const save = resolveSpellTurnStartSave({
    input: input.input,
    hole,
    savingThrowFills: input.savingThrowFills,
  });
  return save.tag === "result"
    ? save
    : {
        tag: "resolved",
        value: {
          tag: "damageAndEndingSave",
          effect: input.effect,
          hole,
          fill: save.value,
        },
      };
}

/** Asks for a spell's turn-start save, or reads the one fill that answers it. */
function resolveSpellTurnStartSave(input: {
  readonly input: Pick<
    StartTurnDamageOccurrenceInput,
    "resultState" | "subject" | "entry" | "sourceTurn" | "occurrence"
  >;
  readonly hole: BattleSpellTurnStartSavingThrowOutcomeHole;
  readonly savingThrowFills: readonly StartTurnDamageSavingThrowFill[];
}): StartTurnDamageStage<StartTurnDamageSavingThrowFill> {
  const exactSaveFills = input.savingThrowFills.filter(
    (fill) => fill.holeId === input.hole.holeId,
  );
  if (exactSaveFills.length > 1) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.resultState,
        "invalidFill",
        "A spell's start-turn save must answer its exact occurrence once.",
      ),
    };
  }
  const fill = spellTurnStartSavingThrowOutcomeFor(exactSaveFills, input.hole);
  if (fill === undefined) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.input.occurrence,
        holes: [input.hole],
      }),
    };
  }
  const issue = validateSpellTurnStartSavingThrowOutcome(
    fill.value,
    input.input.sourceTurn.actorId,
  );
  return issue === null
    ? { tag: "resolved", value: fill }
    : {
        tag: "result",
        result: invalidResult(input.input.resultState, "invalidFill", issue),
      };
}

function applyResolvedStartTurnDamageOccurrence(input: {
  readonly input: StartTurnDamageOccurrenceInput;
  readonly effectResolution: StartTurnDamageEffectResolution;
  readonly target: BattleCreatureState;
  readonly rollHole: BattleSpellTurnStartDamageRollHole;
  readonly roll: StartTurnDamageRollFill;
  readonly reductionHoles: readonly LoweringDieHole[];
  readonly damageAmount: number;
  readonly concentrationHoles: readonly BattleConcentrationSavingThrowHole[];
  readonly exactConcentrationFills: readonly StartTurnDamageConcentrationFill[];
  readonly dispositionHoles: readonly BattleAttackDamageDispositionHole[];
  readonly exactDispositionFills: readonly StartTurnDamageDispositionFill[];
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
  readonly hideousHoles: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
  readonly exactHideousFills: readonly StartTurnDamageSavingThrowFill[];
}): StartTurnOccurrenceStep {
  const effect = startTurnDamageEffectForResolution(input.effectResolution);
  const rawConcentrationHoles = damageLifecycleConcentrationSavingThrowHoles({
    state: input.input.state,
    target: input.target,
    damageAmount: input.damageAmount,
  });
  const rawConcentrationFills = rawConcentrationHoles.flatMap((rawHole) => {
    const exactHole = input.concentrationHoles.find(
      (hole) => hole.combatantId === rawHole.combatantId,
    );
    const fill =
      exactHole === undefined
        ? undefined
        : concentrationSavingThrowFillFor(
            input.exactConcentrationFills,
            exactHole,
          );
    return fill === undefined ? [] : [{ ...fill, holeId: rawHole.holeId }];
  });
  const mainConcentrationHole = rawConcentrationHoles.find(
    (hole) => hole.combatantId === input.target.combatantId,
  );
  const damaged = applySpellTurnStartDamage(
    input.input.state,
    input.target,
    effect,
    input.roll,
    mainConcentrationHole === undefined
      ? undefined
      : concentrationSavingThrowFillFor(
          rawConcentrationFills,
          mainConcentrationHole,
        ),
    rawConcentrationFills,
    damageDispositionForTarget(
      input.dispositionHoles,
      input.exactDispositionFills,
      input.target.combatantId,
    ),
    sharedDamageDispositions({
      state: input.input.state,
      target: input.target,
      damageAmount: input.damageAmount,
      damageEventHoleId: input.roll.holeId,
      fills: input.exactDispositionFills,
    }),
    input.exactHideousFills,
    input.damageOccurrenceKey,
    input.input.fills,
  );
  const nextState = startTurnDamageStateAfterEndingSave(
    damaged,
    input.input.sourceTurn.actorId,
    input.effectResolution,
  );
  const acceptedFills: EndTurnFillIdentity[] = [
    input.rollHole,
    ...input.reductionHoles,
    ...input.concentrationHoles,
    ...input.dispositionHoles,
    ...input.hideousHoles,
  ];
  if (input.effectResolution.tag === "damageAndEndingSave") {
    acceptedFills.push(input.effectResolution.hole);
  }
  return { tag: "advanced", state: nextState, acceptedFills };
}

function startTurnDamageStateAfterEndingSave(
  damaged: BattleState,
  actorId: CombatantId,
  resolution: StartTurnDamageEffectResolution,
): BattleState {
  return Match.value(resolution).pipe(
    Match.when({ tag: "damageOnly" }, () => damaged),
    Match.when({ tag: "damageAndEndingSave" }, ({ effect, fill }) =>
      fill.value.outcomes[0]?.succeeded === true
        ? removeSpellTurnStartDamageAndSaveEffect(damaged, actorId, effect)
        : damaged,
    ),
    Match.exhaustive,
  );
}

function startTurnDamageEffectForResolution(
  resolution: StartTurnDamageEffectResolution,
): SpellTurnStartDamageEffect {
  return Match.value(resolution).pipe(
    Match.when({ tag: "damageOnly" }, ({ effect }) => effect),
    Match.when({ tag: "damageAndEndingSave" }, ({ effect }) => effect),
    Match.exhaustive,
  );
}

type EndTurnDamageFills = Pick<
  OutgoingTurnFills,
  | "spellTurnEndDamageRolls"
  | "spellDamageReductionRolls"
  | "concentrationSavingThrows"
  | "damageDispositions"
  | "endTurnSaveGatedConditionWithRepeatDamageRepeatSaves"
>;

function applyEndTurnSpellDamageFills(
  state: BattleState,
  actorId: CombatantId,
  round: RoundType,
  fills: EndTurnDamageFills,
): BattleState {
  const actor = state.combatants.get(actorId);
  const effects: readonly SpellTurnEndDamageEffect[] = [
    ...spellTurnEndDamageEffects(actor, actorId, round),
    ...endTurnSaveOrDamageEffects(actor),
  ];
  return effects.reduce((nextState, effect) => {
    const hole = spellTurnEndDamageRollHole(nextState, actorId, effect);
    const roll = spellTurnEndDamageRollFor(fills.spellTurnEndDamageRolls, hole);
    const target = nextState.combatants.get(actorId);
    return roll === undefined || target === undefined
      ? nextState
      : applyEndTurnSpellDamageOccurrence(
          actorId,
          projectEndTurnSpellDamageOccurrence(
            nextState,
            target,
            effect,
            roll,
            fills.spellDamageReductionRolls,
          ),
          fills,
        );
  }, state);
}

function projectEndTurnSpellDamageOccurrence(
  state: BattleState,
  target: BattleCreatureState,
  effect: SpellTurnEndDamageEffect,
  roll: EndTurnDamageFills["spellTurnEndDamageRolls"][number],
  reductionRolls: readonly BattleRolledDiceFill[],
) {
  const damage = spellTurnEndDamage(
    state,
    target,
    effect,
    roll,
    reductionRolls,
  );
  const { damageAmount } = damage;
  const damageOccurrenceKey = saveGatedConditionDamageOccurrenceKeyForHole(
    roll.holeId,
  );
  const disposition = zeroHitPointReplacementDispositionHole({
    state,
    damageSourceId: effect.sourceCombatantId,
    target,
    damageAmount,
  });
  return {
    state,
    target,
    effect,
    roll,
    damage,
    damageOccurrenceKey,
    concentration: concentrationSavingThrowHole(state, target, damageAmount),
    concentrationHoles: damageLifecycleConcentrationSavingThrowHoles({
      state,
      target,
      damageAmount,
    }),
    repeatSaveHoles:
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
        state,
        target,
        damageAmount,
        damageOccurrenceKey,
      }),
    dispositionHoles: [
      ...(disposition === null ? [] : [disposition]),
      ...sharedDamageDispositionHoles({
        state,
        target,
        damageAmount,
        damageEventHoleId: roll.holeId,
      }),
    ],
  };
}

function applyEndTurnSpellDamageOccurrence(
  actorId: CombatantId,
  occurrence: ReturnType<typeof projectEndTurnSpellDamageOccurrence>,
  {
    concentrationSavingThrows,
    damageDispositions,
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaves,
  }: EndTurnDamageFills,
): BattleState {
  const { state, effect, damage, damageOccurrenceKey } = occurrence;
  const concentrationHole = occurrence.concentration;
  const exactConcentrationHole =
    concentrationHole === null
      ? null
      : spellTurnEndDamageDownstreamHoles(effect, [concentrationHole])[0]!;
  const concentrationLifecycleFills =
    spellTurnEndDamageDownstreamFillsForRawHoles(
      effect,
      occurrence.concentrationHoles,
      concentrationSavingThrows,
    );
  const saveGatedConditionWithRepeatLifecycleFills =
    spellTurnEndDamageDownstreamFillsForRawHoles(
      effect,
      occurrence.repeatSaveHoles,
      endTurnSaveGatedConditionWithRepeatDamageRepeatSaves,
    );
  const exactConcentrationFill =
    exactConcentrationHole === null
      ? undefined
      : concentrationSavingThrowFillFor(
          concentrationSavingThrows,
          exactConcentrationHole,
        );
  const concentrationFill =
    exactConcentrationFill === undefined || concentrationHole === null
      ? undefined
      : { ...exactConcentrationFill, holeId: concentrationHole.holeId };
  const rawDispositionFills = spellTurnEndDamageDownstreamFillsForRawHoles(
    effect,
    occurrence.dispositionHoles,
    damageDispositions,
  );
  const recorded = stateWithLaterSpellDamageRollAbilityModifierUses(
    state,
    effect,
    occurrence.roll,
  );
  return applyPreparedSlotSpellDamage(recorded, actorId, damage, {
    concentrationSavingThrow: concentrationFill,
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      concentrationLifecycleFills,
    damageDisposition: damageDispositionForTarget(
      occurrence.dispositionHoles,
      rawDispositionFills,
      actorId,
    ),
    sharedDamageDispositions: sharedDamageDispositions({
      state,
      target: occurrence.target,
      damageAmount: damage.damageAmount,
      damageEventHoleId: occurrence.roll.holeId,
      fills: rawDispositionFills,
    }),
    saveGatedConditionDamageRepeatSave: {
      kind: "repeatSave",
      fills: saveGatedConditionWithRepeatLifecycleFills,
      occurrenceKey: damageOccurrenceKey,
    },
    damageSourceId: effect.sourceCombatantId,
    spatialFacts: [],
  });
}

type OrderedStartTurnOccurrenceSequenceResult =
  | {
      readonly tag: "advanced";
      readonly state: BattleState;
      readonly acceptedFills: readonly EndTurnFillIdentity[];
      readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

function resolveOrderedStartTurnOccurrences(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly entry: BattleTurnStartEntry;
  readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
  readonly roundDurationCohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"];
  readonly traversal: StartTurnOccurrenceTraversal;
  readonly fills: readonly BattleFill[];
  readonly parent: ReplayParentContinuation;
  readonly context:
    | {
        readonly kind: "root";
        readonly resultState: BattleState;
        readonly offeredHandles: readonly StartTurnOccurrenceHandle[];
      }
    | {
        readonly kind: "replay";
        readonly resultState: BattleState;
        /** The whole start of the turn's order, not only what is left of it. */
        readonly sequence: BattleStartTurnOccurrenceSequenceCheckpoint["sequence"];
        /** The answers taken before what is left of the order. */
        readonly acceptedPrefixFills: readonly BattleFill[];
      };
}): OrderedStartTurnOccurrenceSequenceResult {
  const accumulation = orderedStartTurnOccurrenceAccumulation(input);
  const areaFills = input.fills.filter(isStartTurnAreaFill);
  for (const occurrenceId of startTurnOccurrenceTraversalIds(input.traversal)) {
    if (participantIsDead(accumulation.state, input.sourceTurn.actorId)) break;
    const handle = startTurnOccurrenceHandleForId(
      input,
      accumulation.state,
      occurrenceId,
    );
    if (handle === undefined) continue;
    const step = resolveOrderedStartTurnOccurrenceHandle({
      input,
      state: accumulation.state,
      resultState: input.context.resultState,
      handle,
      areaFills,
      acceptedFills: accumulation.acceptedFills,
      matchedAreaFillHoleIds: accumulation.matchedAreaFillHoleIds,
    });
    if (step.tag === "result") return step;
    accumulation.state = step.state;
    mergeOrderedStartTurnOccurrenceStep(accumulation, step);
  }
  return accumulation;
}

type OrderedStartTurnOccurrenceInput = Parameters<
  typeof resolveOrderedStartTurnOccurrences
>[0];
type OrderedStartTurnOccurrenceAdvanced = Extract<
  OrderedStartTurnOccurrenceSequenceResult,
  { readonly tag: "advanced" }
>;
type OrderedStartTurnOccurrenceAccumulation = {
  tag: "advanced";
  state: BattleState;
  acceptedFills: EndTurnFillIdentity[];
  matchedAreaFillHoleIds: Set<BattleHoleId>;
};

function orderedStartTurnOccurrenceAccumulation(
  input: OrderedStartTurnOccurrenceInput,
): OrderedStartTurnOccurrenceAccumulation {
  const acceptedFills: EndTurnFillIdentity[] = [];
  const matchedAreaFillHoleIds = new Set<BattleHoleId>();
  if (input.context.kind === "replay") {
    for (const fill of input.context.acceptedPrefixFills) {
      acceptedFills.push(fill);
      if (isStartTurnAreaFill(fill)) {
        matchedAreaFillHoleIds.add(fill.holeId);
      }
    }
  }
  return {
    tag: "advanced",
    state: input.state,
    acceptedFills,
    matchedAreaFillHoleIds,
  };
}

function startTurnOccurrenceTraversalIds(
  traversal: StartTurnOccurrenceTraversal,
): readonly BattleStartTurnOccurrenceId[] {
  return Match.value(traversal).pipe(
    Match.when({ kind: "none" }, () => []),
    Match.when({ kind: "single" }, ({ occurrenceId }) => [occurrenceId]),
    Match.when({ kind: "ordered" }, ({ occurrenceIds }) => occurrenceIds),
    Match.exhaustive,
  );
}

function startTurnOccurrenceHandleForId(
  input: OrderedStartTurnOccurrenceInput,
  state: BattleState,
  occurrenceId: BattleStartTurnOccurrenceId,
): StartTurnOccurrenceHandle | undefined {
  const offeredHandle =
    input.context.kind === "root"
      ? input.context.offeredHandles.find(
          (candidate) =>
            startTurnOccurrenceOptionForHandle(candidate).occurrenceId ===
            occurrenceId,
        )
      : undefined;
  return (
    offeredHandle ??
    startTurnOccurrenceHandlesForState(state, input.sourceTurn.actorId).find(
      (candidate) =>
        startTurnOccurrenceOptionForHandle(candidate).occurrenceId ===
        occurrenceId,
    )
  );
}

function ordinaryStartTurnOccurrenceAdvance(
  state: BattleState,
  acceptedFills: readonly EndTurnFillIdentity[] = [],
): OrderedStartTurnOccurrenceAdvanced {
  return {
    tag: "advanced",
    state,
    acceptedFills,
    matchedAreaFillHoleIds: new Set(),
  };
}

function resolveOrderedStartTurnOccurrenceHandle(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly handle: StartTurnOccurrenceHandle;
  readonly areaFills: readonly StartTurnAreaFill[];
  readonly acceptedFills: readonly EndTurnFillIdentity[];
  readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
}): OrderedStartTurnOccurrenceSequenceResult {
  const occurrence = startTurnOccurrenceProjectionForHandle(input.handle);
  return Match.value(input.handle).pipe(
    Match.when({ kind: "deathSavingThrow" }, () =>
      resolveOrderedDeathSavingThrowOccurrence({ ...input, occurrence }),
    ),
    Match.when({ kind: "statBlockRecharge" }, () =>
      resolveOrderedStatBlockRechargeOccurrence({ ...input, occurrence }),
    ),
    Match.when({ kind: "turnStartTemporaryHitPoints" }, (handle) =>
      resolveOrderedTemporaryHitPointOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "turnStartHeroicInspiration" }, () =>
      resolveOrderedTurnStartHeroicInspirationOccurrence({
        ...input,
        occurrence,
      }),
    ),
    Match.when({ kind: "spellAuraTurnStartHealing" }, () =>
      resolveOrderedSpellAuraTurnStartHealingOccurrence(input),
    ),
    Match.when({ kind: "conditionTurnStartDamage" }, (handle) =>
      resolveOrderedSpellTurnStartDamageOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "spellTurnStartDamageAndSave" }, (handle) =>
      resolveOrderedSpellTurnStartDamageOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "burningDamage" }, (handle) =>
      resolveOrderedSpellTurnStartDamageOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "attachedMonsterDamage" }, (handle) =>
      resolveOrderedSpellTurnStartDamageOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "smotheringGrappleDamage" }, (handle) =>
      resolveOrderedSpellTurnStartDamageOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "woundHitPointLoss" }, (handle) =>
      resolveOrderedWoundHitPointLossOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "spellCurseTurnStartSave" }, (handle) =>
      resolveOrderedSpellCurseTurnStartSaveOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "rolledTurnBehavior" }, ({ effect }) =>
      resolveOrderedRolledTurnBehaviorOccurrence({
        ...input,
        effectRef: effect.effectRef,
        occurrence,
      }),
    ),
    Match.when({ kind: "persistentAreaSourceTurnTranslation" }, (handle) =>
      resolveOrderedTranslatingPersistentAreaMovementOccurrence({
        ...input,
        handle,
        occurrence,
      }),
    ),
    Match.when({ kind: "persistentAreaSourceTurnStrike" }, ({ striker }) =>
      resolveOrderedSourceTurnStrikeOccurrence({
        ...input,
        effectRef: striker.effect.effectRef,
        occurrence,
      }),
    ),
    Match.exhaustive,
  );
}

// SRD 5.2.1 playing-the-game.md "Death Saving Throws":
// "Whenever you start your turn with 0 Hit Points, you must make a Death Saving Throw"
// End Turn advances to the next actor; sourceTurn identifies that actor's
// starting turn, so this roll belongs to them, not the actor ending their turn.
function resolveOrderedDeathSavingThrowOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
}): OrderedStartTurnOccurrenceSequenceResult {
  const actor = input.state.combatants.get(input.input.sourceTurn.actorId);
  if (!startTurnDeathSavingThrowRequired(actor)) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  const hole = deathSavingThrowHole(input.state, actor);
  const fills = input.input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "deathSavingThrow" }> =>
      fill.kind === "deathSavingThrow" && fill.holeId === hole.holeId,
  );
  if (fills.length === 0) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  if (fills.length !== 1) {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "invalidFill",
        "Death Saving Throw must answer its exact ordered occurrence once.",
      ),
    };
  }
  const fill = fills[0]!;
  // The start-turn occurrence resolves in one step with the turn boundary, so
  // a reroll's or an added die's spend needs no replay record.
  const afterRoll = deathSavingThrowAfterRollDecisions({
    state: input.state,
    scope: { kind: "oneStep" },
    roll: { rollerId: input.input.sourceTurn.actorId, holeId: hole.holeId },
    fill,
    rollModifiers: hole.d20RollModifiers ?? [],
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [savingThrowHoleAskedAfterRoll(hole, afterRoll.ask)],
      }),
    };
  }
  if (afterRoll.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(input.resultState, "invalidFill", afterRoll.issue),
    };
  }
  const spent = battleStateAfterSavingThrowAfterRollUses(input.state, [
    afterRoll.uses,
  ]);
  return ordinaryStartTurnOccurrenceAdvance(
    {
      ...spent,
      combatants: applyStartTurnDeathSavingThrow(
        spent,
        input.input.sourceTurn.actorId,
        afterRoll.roll,
      ),
    },
    [hole],
  );
}

// SRD 5.2.1 spells.md "Bestow Curse": "In combat, the target must succeed on a
// Wisdom saving throw at the start of each of its turns or be forced to take
// the Dodge action on that turn." The Dodge is taken at once, so the creature
// keeps whatever else its turn gives it. A creature that can't take the action
// has nothing at stake, so it isn't asked for the save.
function resolveOrderedSpellCurseTurnStartSaveOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly kind: "spellCurseTurnStartSave" }
  >;
}): OrderedStartTurnOccurrenceSequenceResult {
  const { sourceTurn } = input.input;
  const actor = input.state.combatants.get(sourceTurn.actorId);
  if (!combatantCanTakeActions(input.state, actor)) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  const effect = turnStartDodgeCurses(actor).find(
    ({ effectRef }) => effectRef === input.handle.effect.effectRef,
  );
  const dodged = battleStateAfterDodgeAction(input.state, actor);
  if (effect === undefined || Result.isFailure(dodged)) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  const hole = spellTurnStartSavingThrowOutcomeHole(
    sourceTurn,
    turnStartDodgeCurseSave(effect),
    input.state,
  );
  const save = resolveSpellTurnStartSave({
    input: {
      resultState: input.resultState,
      subject: input.input.subject,
      entry: input.input.entry,
      sourceTurn,
      occurrence: input.occurrence,
    },
    hole,
    savingThrowFills: input.input.fills.filter(
      (fill) => fill.kind === "savingThrowOutcome",
    ),
  });
  if (save.tag === "result") return save;
  const failed =
    failedSavingThrowTargetIds(save.value.value.outcomes).length > 0;
  return ordinaryStartTurnOccurrenceAdvance(
    failed ? dodged.success : input.state,
    [hole],
  );
}

function resolveOrderedStatBlockRechargeOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
}): OrderedStartTurnOccurrenceSequenceResult {
  const hole = statBlockRechargeRollHole(
    input.state,
    input.state.combatants.get(input.input.sourceTurn.actorId),
  );
  if (hole === null) return ordinaryStartTurnOccurrenceAdvance(input.state);
  const fills = input.input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "statBlockRechargeRoll" }
    > => fill.kind === "statBlockRechargeRoll" && fill.holeId === hole.holeId,
  );
  if (fills.length === 0) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  if (
    fills.length !== 1 ||
    !statBlockRechargeRollFillMatchesHole(fills[0]!.value, hole)
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "invalidFill",
        "Stat Block Recharge roll must match its exact ordered occurrence once.",
      ),
    };
  }
  return ordinaryStartTurnOccurrenceAdvance(
    {
      ...input.state,
      combatants: processStatBlockRechargeRolls(
        input.state,
        input.input.sourceTurn.actorId,
        fills[0]!.value,
      ),
    },
    [hole],
  );
}

function resolveOrderedTemporaryHitPointOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly kind: "turnStartTemporaryHitPoints" }
  >;
}): OrderedStartTurnOccurrenceSequenceResult {
  const actor = input.state.combatants.get(input.input.sourceTurn.actorId);
  const exactEffect = actor?.activeEffects.find(
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "turnStartTemporaryHitPoints" }
    > =>
      effect.kind === "turnStartTemporaryHitPoints" &&
      effect.effectRef === input.handle.effect.effectRef,
  );
  if (exactEffect === undefined || actor === undefined) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  const grantedTemporaryHitPoints = Math.max(0, exactEffect.amount);
  if (grantedTemporaryHitPoints === 0) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  if (Number(actor.tempHp) === 0) {
    return ordinaryStartTurnOccurrenceAdvance({
      ...input.state,
      combatants: new Map(input.state.combatants).set(
        input.input.sourceTurn.actorId,
        applyTemporaryHitPoints(actor, grantedTemporaryHitPoints),
      ),
    });
  }
  const hole = temporaryHitPointChoiceHole({
    sourceTurn: input.input.sourceTurn,
    occurrenceId: input.occurrence.occurrenceId,
    sourceProcedureRef: exactEffect.sourceProcedureRef,
    effectRef: exactEffect.effectRef,
    sourceCombatantId: exactEffect.sourceCombatantId,
    existingTemporaryHitPoints: Number(actor.tempHp),
    grantedTemporaryHitPoints,
  });
  const fills = input.input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "temporaryHitPointChoice" }
    > => fill.kind === "temporaryHitPointChoice" && fill.holeId === hole.holeId,
  );
  if (fills.length === 0) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  if (fills.length !== 1) {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "invalidFill",
        "Temporary Hit Point choice must answer its exact occurrence once.",
      ),
    };
  }
  const state = temporaryHitPointStateAfterOrderedChoice({
    state: input.state,
    actor,
    actorId: input.input.sourceTurn.actorId,
    grantedTemporaryHitPoints,
    choice: fills[0]!.value,
  });
  return ordinaryStartTurnOccurrenceAdvance(state, [hole]);
}

// The Hit Points the creature regains as it starts its turn with 0 Hit Points
// in a spell's aura, none when it has Hit Points, is dead, can't regain Hit
// Points, or is in no such aura. RAW: spells.md, "Aura of Life": "If an ally with 0 Hit Points starts
// its turn in the aura, that ally regains 1 Hit Point."
function spellAuraTurnStartHealingHitPoints(
  state: BattleState,
  actor: BattleCreatureState | undefined,
): number {
  return actor === undefined ||
    Number(actor.hp) > 0 ||
    zeroHpLifecycleIsTerminal(actor) ||
    hitPointRegainPrevented(state, actor)
    ? 0
    : emanationAuraZeroHitPointTurnStartHitPoints(state, actor.combatantId);
}

// Checked again when it resolves, since an occurrence ordered before it may
// already have brought the creature above 0 Hit Points.
function resolveOrderedSpellAuraTurnStartHealingOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
}): OrderedStartTurnOccurrenceSequenceResult {
  const actor = input.state.combatants.get(input.input.sourceTurn.actorId);
  const hitPoints = spellAuraTurnStartHealingHitPoints(input.state, actor);
  return actor === undefined || hitPoints === 0
    ? ordinaryStartTurnOccurrenceAdvance(input.state)
    : ordinaryStartTurnOccurrenceAdvance({
        ...input.state,
        combatants: new Map(input.state.combatants).set(
          actor.combatantId,
          applySpellHpHealing(input.state, actor, hitPoints),
        ),
      });
}

// Whether a creature has Hit Points to lose: at 0 it loses no more (ASSUMPTIONS
// A124).
function woundsThatLoseHitPoints(
  creature: BattleCreatureState | undefined,
): readonly WoundActiveEffect[] {
  return Number(creature?.hp ?? 0) > 0 ? woundEffects(creature) : [];
}

function woundHitPointLossRollHole(
  { actorId, round }: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  wound: WoundActiveEffect,
): BattleWoundHitPointLossRollHole {
  const { dice, dieSize } = wound.turnStartHitPointLoss;
  const key = `battle:wound-hit-point-loss:${actorId}:${Number(round)}:${wound.effectRef}`;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Hit Points lost to a wound (${dice}d${dieSize})`,
    woundHitPointLoss: {
      targetId: actorId,
      effectRef: wound.effectRef,
      expr: wound.turnStartHitPointLoss,
    },
  };
}

/**
 * What can answer a drop to 0 Hit Points from the wound, if anything can. The
 * loss is no creature's, so the question names none (ASSUMPTIONS A124).
 */
function woundDropToZeroDispositionHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly rollHole: BattleWoundHitPointLossRollHole;
  readonly hitPoints: number;
}): readonly BattleAttackDamageDispositionHole[] {
  const { state, target, rollHole, hitPoints } = input;
  const key = `${rollHole.holeId}:disposition`;
  const hole = zeroHitPointReplacementDispositionHoleForProjection({
    state,
    target,
    projection: hitPointLossProjection(target, hitPoints),
    holeKey: {
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: "Dropping to 0 Hit Points from a wound",
    },
  });
  return hole === null ? [] : [hole];
}

// Checked again when it resolves, since an occurrence ordered before it may
// have closed the wound or taken the creature's last Hit Points.
function resolveOrderedWoundHitPointLossOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly kind: "woundHitPointLoss" }
  >;
}): OrderedStartTurnOccurrenceSequenceResult {
  const { state, resultState, occurrence } = input;
  const { sourceTurn, subject, entry, fills } = input.input;
  const target = state.combatants.get(sourceTurn.actorId);
  const wound = woundsThatLoseHitPoints(target).find(
    ({ effectRef }) => effectRef === input.handle.wound.effectRef,
  );
  if (target === undefined || wound === undefined) {
    return ordinaryStartTurnOccurrenceAdvance(state);
  }
  const needsHole = (
    hole: BattleWoundHitPointLossRollHole | BattleAttackDamageDispositionHole,
  ): OrderedStartTurnOccurrenceSequenceResult => ({
    tag: "result",
    result: turnBoundaryNeedsHolesResult({
      kind: "incomingStartTurnOccurrence",
      state: resultState,
      subject,
      entry,
      sourceTurn,
      occurrence,
      holes: [hole],
    }),
  });
  const invalid = (
    message: string,
  ): OrderedStartTurnOccurrenceSequenceResult => ({
    tag: "result",
    result: invalidResult(resultState, "invalidFill", message),
  });
  const rollHole = woundHitPointLossRollHole(sourceTurn, wound);
  const roll = singleDiceRollForHole(
    fills,
    rollHole,
    wound.turnStartHitPointLoss,
    "A wound's Hit Point loss is rolled once.",
  );
  if (roll.tag === "missing") return needsHole(rollHole);
  if (roll.tag === "invalid") return invalid(roll.message);
  const hitPoints = roll.total;
  const dispositionHoles = woundDropToZeroDispositionHoles({
    state,
    target,
    rollHole,
    hitPoints,
  });
  const [dispositionHole] = dispositionHoles;
  const dispositionFills = fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "attackDamageDisposition" }
    > =>
      fill.kind === "attackDamageDisposition" &&
      fill.holeId === dispositionHole?.holeId,
  );
  const dispositionIssue = damageDispositionFillsValidation({
    holes: dispositionHoles,
    fills: dispositionFills,
  });
  if (dispositionIssue !== null) return invalid(dispositionIssue);
  if (dispositionHole !== undefined && dispositionFills.length === 0) {
    return needsHole(dispositionHole);
  }
  return ordinaryStartTurnOccurrenceAdvance(
    applyBattleHitPointLoss({
      state,
      target,
      hitPoints,
      disposition: damageDispositionForTarget(
        dispositionHoles,
        dispositionFills,
        target.combatantId,
      ),
    }),
    [rollHole, ...dispositionHoles],
  );
}

// SRD 5.2.1 classes.md, Champion, Heroic Warrior: "During combat, you can give
// yourself Heroic Inspiration whenever you start your turn without it."
// The offer is taken from the creature as earlier ordered occurrences left it,
// so the choice applies to that creature.
function resolveOrderedTurnStartHeroicInspirationOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
}): OrderedStartTurnOccurrenceSequenceResult {
  const actorId = input.input.sourceTurn.actorId;
  const offer = turnStartHeroicInspirationOffer(
    input.state.combatants.get(actorId),
  );
  /* v8 ignore start -- @preserve -- The occurrence is listed only with the offer, and no start-turn occurrence gives Heroic Inspiration or removes the feature before it. */
  if (offer === undefined) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  /* v8 ignore stop -- @preserve */
  const hole = turnStartHeroicInspirationChoiceHole({
    sourceTurn: input.input.sourceTurn,
    occurrenceId: input.occurrence.occurrenceId,
    sourceProcedureRef: offer.sourceProcedureRef,
  });
  const fills = input.input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "turnStartHeroicInspirationChoice" }
    > =>
      fill.kind === "turnStartHeroicInspirationChoice" &&
      fill.holeId === hole.holeId,
  );
  const [fill, ...extraFills] = fills;
  if (fill === undefined) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  if (extraFills.length > 0) {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "invalidFill",
        "Heroic Inspiration choice must answer its exact occurrence once.",
      ),
    };
  }
  return ordinaryStartTurnOccurrenceAdvance(
    battleStateAfterTurnStartHeroicInspirationChoice({
      state: input.state,
      offer,
      choice: fill.value,
    }),
    [hole],
  );
}

function rolledTurnBehaviorRollHole(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  occurrence: StartTurnOccurrenceProjection,
  effect: BoundRolledTurnBehaviorEffect,
  roll: RolledTurnBehaviorRoll,
): BattleRolledTurnBehaviorRollHole {
  const { dice, dieSize } = roll.expr;
  const key = `battle:rolled-turn-behavior:${roll.kind}:${sourceTurn.actorId}:${Number(sourceTurn.round)}:${occurrence.occurrenceId}`;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Turn ${roll.kind} (${dice}d${dieSize})`,
    rolledTurnBehavior: {
      targetId: sourceTurn.actorId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      roll,
    },
  };
}

type RolledTurnBehaviorOccurrenceInput = {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly effectRef: BattleEffectExecutionRef;
  readonly occurrence: StartTurnOccurrenceProjection;
};

/** The total a start-turn roll was filled with, or what asks for it. */
function rolledTurnBehaviorRoll(
  input: RolledTurnBehaviorOccurrenceInput,
  hole: BattleRolledTurnBehaviorRollHole,
): number | OrderedStartTurnOccurrenceSequenceResult {
  const [fill, ...extraFills] = input.input.fills.filter(
    (candidate): candidate is BattleRolledDiceFill =>
      candidate.kind === "rolledDice" && candidate.holeId === hole.holeId,
  );
  if (fill === undefined) {
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: input.resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  const issue =
    extraFills.length > 0
      ? "A roll for the turn's behavior must be filled once."
      : validateRolledDiceFillForDiceExpr(
          fill,
          hole.rolledTurnBehavior.roll.expr,
        );
  return issue === null
    ? rolledDiceTotal(fill.value)
    : {
        tag: "result",
        result: invalidResult(input.resultState, "invalidFill", issue),
      };
}

/** SRD 5.2.1 "Confusion": 1d10 for the turn, and 1d4 for a direction on a 1. */
function resolveOrderedRolledTurnBehaviorOccurrence(
  input: RolledTurnBehaviorOccurrenceInput,
): OrderedStartTurnOccurrenceSequenceResult {
  const { sourceTurn } = input.input;
  const effect = rolledTurnBehaviorEffects(
    input.state,
    input.state.combatants.get(sourceTurn.actorId),
  ).find(({ effectRef }) => effectRef === input.effectRef);
  // An occurrence ordered before this one can end the spell.
  if (effect === undefined) {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  const { turnBehavior } = effect;
  const behaviorHole = rolledTurnBehaviorRollHole(
    sourceTurn,
    input.occurrence,
    effect,
    { kind: "behavior", expr: turnBehavior.roll },
  );
  const behaviorRoll = rolledTurnBehaviorRoll(input, behaviorHole);
  if (typeof behaviorRoll !== "number") return behaviorRoll;
  const row = rolledTurnBehaviorRow(turnBehavior, behaviorRoll);
  if (row.kind !== "moveInRolledDirection") {
    return ordinaryStartTurnOccurrenceAdvance(
      battleStateWithRolledTurnBehavior(input.state, {
        kind: row.kind,
      }),
      [behaviorHole],
    );
  }
  const directionHole = rolledTurnBehaviorRollHole(
    sourceTurn,
    input.occurrence,
    effect,
    { kind: "direction", expr: row.direction.roll },
  );
  const directionRoll = rolledTurnBehaviorRoll(input, directionHole);
  if (typeof directionRoll !== "number") return directionRoll;
  return ordinaryStartTurnOccurrenceAdvance(
    battleStateWithRolledTurnBehavior(input.state, {
      kind: row.kind,
      direction: rolledTurnDirection(row.direction, directionRoll),
    }),
    [behaviorHole, directionHole],
  );
}

function temporaryHitPointStateAfterOrderedChoice(input: {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly actorId: CombatantId;
  readonly grantedTemporaryHitPoints: number;
  readonly choice: Extract<
    BattleFill,
    { readonly kind: "temporaryHitPointChoice" }
  >["value"];
}): BattleState {
  return input.choice === "replaceWithGranted"
    ? {
        ...input.state,
        combatants: new Map(input.state.combatants).set(
          input.actorId,
          creatureWithOtherTemporaryHitPoints(
            input.actor,
            Hp(input.grantedTemporaryHitPoints),
          ),
        ),
      }
    : input.state;
}

function resolveOrderedSpellTurnStartDamageOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly effect: SpellTurnStartDamageEffect }
  >;
}): OrderedStartTurnOccurrenceSequenceResult {
  const step = resolveSpellTurnStartDamageOccurrence({
    state: input.state,
    resultState: input.resultState,
    subject: input.input.subject,
    entry: input.input.entry,
    occurrence: input.occurrence,
    sourceTurn: input.input.sourceTurn,
    offeredEffect: input.handle.effect,
    fills: input.input.fills,
  });
  return step.tag === "result"
    ? step
    : ordinaryStartTurnOccurrenceAdvance(step.state, step.acceptedFills);
}

/**
 * The one answer among those the start of the turn took to its next question
 * about an area or a manifestation, or the question itself.
 */
function startTurnAreaFillForHole<Fill extends StartTurnAreaFill>(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly areaFills: readonly StartTurnAreaFill[];
  readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
  readonly hole:
    | BattlePersistentAreaSourceTurnTranslationHole
    | BattlePersistentAreaSourceTurnStrikeHole;
  readonly answers: (fill: StartTurnAreaFill) => fill is Fill;
}):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "answered"; readonly fill: Fill } {
  const { hole, resultState } = input;
  const matchingFills = input.areaFills
    .filter((fill) => fill.holeId === hole.holeId)
    .filter(input.answers);
  const [fill, ...otherFills] = matchingFills;
  if (fill === undefined) {
    if (
      input.areaFills.some(
        ({ holeId: answeredHoleId }) =>
          !input.matchedAreaFillHoleIds.has(answeredHoleId),
      )
    ) {
      return {
        tag: "result",
        result: invalidResult(
          resultState,
          "invalidFill",
          "A start-of-turn area fill does not match the next ordered occurrence.",
        ),
      };
    }
    return {
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "incomingStartTurnOccurrence",
        state: resultState,
        subject: input.input.subject,
        entry: input.input.entry,
        sourceTurn: input.input.sourceTurn,
        occurrence: input.occurrence,
        holes: [hole],
      }),
    };
  }
  return otherFills.length === 0
    ? { tag: "answered", fill }
    : {
        tag: "result",
        result: invalidResult(
          resultState,
          "invalidFill",
          "Start-of-turn area fills must match each ordered occurrence exactly once.",
        ),
      };
}

type OrderedTranslatingPersistentAreaMovementFillStage =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "skipped" }
  | {
      readonly tag: "resolved";
      readonly effect: TranslatingPersistentAreaMovementBoundary["effect"];
      readonly hole: BattlePersistentAreaSourceTurnTranslationHole;
      readonly fill: TranslatingPersistentAreaMovementFill;
    };

function resolveOrderedTranslatingPersistentAreaMovementFill(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly kind: "persistentAreaSourceTurnTranslation" }
  >;
  readonly areaFills: readonly StartTurnAreaFill[];
  readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
}): OrderedTranslatingPersistentAreaMovementFillStage {
  const movement = translatingPersistentAreaStartTurnMovementEffects(
    input.state,
    input.input.sourceTurn.actorId,
  ).find(
    (candidate) =>
      candidate.effect.effectRef === input.handle.movement.effect.effectRef,
  );
  if (movement === undefined) return { tag: "skipped" };
  const { effect } = movement;
  const hole = translatingPersistentAreaStartTurnMovementHole(
    input.input.sourceTurn,
    movement,
  );
  const answer = startTurnAreaFillForHole({
    ...input,
    hole,
    answers: (fill) => fill.kind === "persistentAreaSourceTurnTranslation",
  });
  if (answer.tag === "result") return answer;
  const { fill } = answer;
  const affectedIssue =
    persistentAreaSourceTurnTranslationAffectedCombatantIssue(input.state, [
      fill,
    ]);
  if (affectedIssue !== null) {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "invalidFill",
        persistentAreaSourceTurnTranslationAffectedCombatantMessage(
          affectedIssue,
        ),
      ),
    };
  }
  return { tag: "resolved", effect, hole, fill };
}

function resolveOrderedTranslatingPersistentAreaMovementOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly handle: Extract<
    StartTurnOccurrenceHandle,
    { readonly kind: "persistentAreaSourceTurnTranslation" }
  >;
  readonly areaFills: readonly StartTurnAreaFill[];
  readonly acceptedFills: readonly EndTurnFillIdentity[];
  readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
}): OrderedStartTurnOccurrenceSequenceResult {
  const movement = resolveOrderedTranslatingPersistentAreaMovementFill(input);
  if (movement.tag === "result") return movement;
  if (movement.tag === "skipped") {
    return ordinaryStartTurnOccurrenceAdvance(input.state);
  }
  return resolveStartTurnSaveDamageRequests({
    ...input,
    fill: movement.fill,
    requests: persistentAreaSourceTurnTranslationSaveDamageRequests([movement]),
  });
}

/** The saves and damage that the table's answer at the start of a turn asks for. */
function resolveStartTurnSaveDamageRequests(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly acceptedFills: readonly EndTurnFillIdentity[];
  readonly fill: StartTurnAreaFill;
  readonly requests: readonly StartTurnPersistentAreaSaveDamageRequest[];
}): OrderedStartTurnOccurrenceSequenceResult {
  const { context, traversal } = input.input;
  const sequence = context.kind === "replay" ? context.sequence : traversal;
  if (sequence.kind === "none") {
    return {
      tag: "result",
      result: invalidResult(
        input.resultState,
        "staleSubject",
        "A start-of-turn area's saves lost their owning start-turn occurrence sequence.",
      ),
    };
  }
  const resolution = resolveStartTurnSaveDamageSequence({
    advancedState: input.state,
    parent: input.input.parent,
    requests: input.requests,
    turnBoundaryRequest: {
      occurrence: input.occurrence,
    },
    replayPlan: {
      kind: "turnBoundaryReplay",
      entry: input.input.entry,
      sourceTurn: input.input.sourceTurn,
      sequence,
      completedPrefixHoleIds: [
        ...new Set(input.acceptedFills.map(({ holeId }) => holeId)),
      ].sort(),
      roundDurationCohort: input.input.roundDurationCohort,
    },
  });
  if (resolution.tag === "result") return resolution;
  return startTurnSaveDamageOccurrenceAdvance(input.fill, resolution);
}

// What strikes at the start of its caster's turn, once the table says which
// enemy near it it strikes, if any (ASSUMPTIONS A219).
function resolveOrderedSourceTurnStrikeOccurrence(input: {
  readonly input: OrderedStartTurnOccurrenceInput;
  readonly state: BattleState;
  readonly resultState: BattleState;
  readonly occurrence: StartTurnOccurrenceProjection;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaFills: readonly StartTurnAreaFill[];
  readonly acceptedFills: readonly EndTurnFillIdentity[];
  readonly matchedAreaFillHoleIds: ReadonlySet<BattleHoleId>;
}): OrderedStartTurnOccurrenceSequenceResult {
  const { state, input: sequence } = input;
  const striker = sourceTurnStrikers(state, sequence.sourceTurn.actorId).find(
    ({ effect }) => effect.effectRef === input.effectRef,
  );
  if (striker === undefined) return ordinaryStartTurnOccurrenceAdvance(state);
  const hole = sourceTurnStrikeHole(state, sequence.sourceTurn, striker);
  const answer = startTurnAreaFillForHole({
    ...input,
    hole,
    answers: (fill) => fill.kind === "persistentAreaSourceTurnStrike",
  });
  if (answer.tag === "result") return answer;
  const { fill } = answer;
  const issue = sourceTurnStrikeFillIssue(fill, hole);
  if (issue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.resultState, "invalidFill", issue),
    };
  }
  if (fill.value.kind !== "strikesEnemyWithinReach") {
    return {
      ...ordinaryStartTurnOccurrenceAdvance(
        fill.value.kind === "casterTooFarAway"
          ? battleWithoutSourceTurnStriker(state, striker)
          : state,
        [fill],
      ),
      matchedAreaFillHoleIds: new Set([fill.holeId]),
    };
  }
  return resolveStartTurnSaveDamageRequests({
    ...input,
    fill,
    requests: [
      {
        kind: "strike",
        effect: striker.effect,
        targetId: fill.value.targetId,
      },
    ],
  });
}

function startTurnSaveDamageOccurrenceAdvance(
  fill: StartTurnAreaFill,
  resolution: Extract<
    StartTurnSaveDamageSequenceResult,
    { readonly tag: "resolved" }
  >,
): OrderedStartTurnOccurrenceAdvanced {
  const acceptedFills: readonly EndTurnFillIdentity[] = [
    fill,
    ...endTurnFillIdentities("savingThrowOutcome", resolution.saveHoleIds),
    ...endTurnFillIdentities("rolledDice", resolution.damageHoleIds),
    ...endTurnFillIdentities(
      "concentrationSavingThrow",
      resolution.concentrationHoleIds,
    ),
    ...endTurnFillIdentities(
      "attackDamageDisposition",
      resolution.dispositionHoleIds,
    ),
    ...endTurnFillIdentities(
      "savingThrowOutcome",
      resolution.damageRepeatSaveHoleIds,
    ),
  ];
  return {
    tag: "advanced",
    state: resolution.state,
    acceptedFills,
    matchedAreaFillHoleIds: new Set([fill.holeId]),
  };
}

function mergeOrderedStartTurnOccurrenceStep(
  target: OrderedStartTurnOccurrenceAccumulation,
  step: OrderedStartTurnOccurrenceAdvanced,
): void {
  target.acceptedFills.push(...step.acceptedFills);
  for (const id of step.matchedAreaFillHoleIds) {
    target.matchedAreaFillHoleIds.add(id);
  }
}

function startTurnDamageDispositionHoles(
  state: BattleState,
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  {
    effect,
    target,
    roll,
    fills,
  }: {
    readonly effect: SpellTurnStartDamageEffect;
    readonly target: BattleCreatureState;
    readonly roll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
    readonly fills: readonly BattleFill[];
  },
): readonly BattleAttackDamageDispositionHole[] {
  const occurrenceId =
    spellTurnStartDamageOccurrenceOption(effect).occurrenceId;
  const key = `battle:spell-turn-start-damage-disposition:${sourceTurn.actorId}:${Number(sourceTurn.round)}:${occurrenceId}`;
  const { damageAmount } = spellTurnStartDamage(
    state,
    target,
    effect,
    roll,
    fills,
  );
  const hole = zeroHitPointReplacementDispositionHole({
    state,
    ...optionalProperty("damageSourceId", spellTurnStartDamageSourceId(effect)),
    target,
    damageAmount,
    holeKey: {
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: "Start-turn damage disposition",
    },
  });
  return [
    ...(hole === null ? [] : [hole]),
    ...sharedDamageDispositionHoles({
      state,
      target,
      damageAmount,
      damageEventHoleId: roll.holeId,
    }),
  ];
}

function expireEndOfTurnEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  round: RoundType,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return expireActiveEffects(
    combatants,
    (effect) =>
      "expiresAt" in effect &&
      effect.expiresAt.kind === "endOfTurn" &&
      effect.expiresAt.combatantId === actorId &&
      effect.expiresAt.round === round,
  );
}

export type BattleStateDurationTickContext = {
  readonly spellEndTargetStatePromotionTiming: EndOfNextTurnExpirationTiming;
};

export function tickBattleStateDurationEffects(
  state: BattleState,
  context?: BattleStateDurationTickContext,
): {
  readonly value: BattleState;
  readonly flySpeedGrantEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
} {
  const ticked = tickDurationEffects(
    state.combatants,
    context === undefined
      ? undefined
      : {
          state,
          spellEndTargetStatePromotionTiming:
            context.spellEndTargetStatePromotionTiming,
        },
  );
  return {
    value: battleStateWithReconciledCurrentActorTurnConstraint({
      ...state,
      combatants: ticked.value,
    }),
    flySpeedGrantEndFallCleanupFrames: ticked.grantedFlightEndFallCleanupFrames,
    spellEndTargetStatePromotionIds: ticked.spellEndTargetStatePromotionIds,
  };
}

type DurationTickContext = {
  readonly state: BattleState;
  readonly spellEndTargetStatePromotionTiming: EndOfNextTurnExpirationTiming;
};

export function tickDurationEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  context?: DurationTickContext,
  cohortEffectRefs?: ReadonlySet<BattleEffectExecutionRef>,
): {
  readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
} {
  const expiredConcentrationSources: ConcentrationEffectSource[] = [];
  const grantedFlightEndFallCleanupFrames: BattleFlySpeedGrantEndFallCleanupFrame[] =
    [];
  const spellEndTargetStatePromotionIds: CombatantId[] = [];
  const tickedCombatants = new Map<CombatantId, BattleCreatureState>();
  for (const [id, combatant] of combatants) {
    const ticked = tickCombatantDurationEffects({
      id,
      combatant,
      context,
      cohortEffectRefs,
    });
    tickedCombatants.set(id, ticked.combatant);
    expiredConcentrationSources.push(...ticked.expiredConcentrationSources);
    grantedFlightEndFallCleanupFrames.push(
      ...ticked.grantedFlightEndFallCleanupFrames,
    );
    spellEndTargetStatePromotionIds.push(
      ...ticked.spellEndTargetStatePromotionIds,
    );
  }
  const concentrationExpired =
    expireConcentrationDurationSourcesWithFlySpeedGrantEndFallCleanupFrames(
      tickedCombatants,
      expiredConcentrationSources,
      context,
    );
  return {
    value: combatantsWithoutEndedAreaRestraints(concentrationExpired.value),
    grantedFlightEndFallCleanupFrames: [
      ...grantedFlightEndFallCleanupFrames,
      ...concentrationExpired.grantedFlightEndFallCleanupFrames,
    ],
    spellEndTargetStatePromotionIds: [
      ...spellEndTargetStatePromotionIds,
      ...concentrationExpired.spellEndTargetStatePromotionIds,
    ],
  };
}

type TickedDurationEffectPartition = {
  readonly activeEffects: readonly BattleActiveEffect[];
  readonly expiringEffects: readonly BattleActiveEffect[];
  readonly expiredConcentrationSources: readonly ConcentrationEffectSource[];
};

function partitionTickingDurationEffects(
  combatant: BattleCreatureState,
  cohortEffectRefs: ReadonlySet<BattleEffectExecutionRef> | undefined,
): TickedDurationEffectPartition {
  const activeEffects: BattleActiveEffect[] = [];
  const expiringEffects: BattleActiveEffect[] = [];
  const expiredConcentrationSources: ConcentrationEffectSource[] = [];
  for (const effect of combatant.activeEffects) {
    if (
      !isTickingDurationActiveEffect(effect) ||
      (cohortEffectRefs !== undefined &&
        !cohortEffectRefs.has(effect.effectRef))
    ) {
      activeEffects.push(effect);
      continue;
    }
    const remainingTicks = Number(effect.expiresAt.durationTicks) - 1;
    if (remainingTicks <= 0) {
      expiringEffects.push(effect);
      const source = expiredConcentrationSourceForDurationEffect(effect);
      if (source !== null) expiredConcentrationSources.push(source);
      continue;
    }
    // `isTickingDurationActiveEffect` proves this is a BattleActiveEffect whose
    // expiration can be ticked. Replacing only the branded duration count
    // preserves the original discriminant and variant fields; TS cannot
    // re-correlate that nested update across the union, so this cast restores
    // the already-proven union type.
    const ticked = {
      ...effect,
      expiresAt: {
        ...effect.expiresAt,
        durationTicks: elapsedTimeTicks(remainingTicks),
      },
    } as BattleActiveEffect;
    activeEffects.push(ticked);
  }
  return { activeEffects, expiringEffects, expiredConcentrationSources };
}

function expiredConcentrationSourceForDurationEffect(
  effect: BattleActiveEffect,
): ConcentrationEffectSource | null {
  if (
    "sourceProcedureRef" in effect &&
    "expiresAt" in effect &&
    effect.expiresAt.kind === "concentration"
  ) {
    return {
      combatantId: effect.expiresAt.combatantId,
      sourceProcedureRef: effect.sourceProcedureRef,
    };
  }
  return null;
}

function tickCombatantDurationEffects(input: {
  readonly id: CombatantId;
  readonly combatant: BattleCreatureState;
  readonly context: DurationTickContext | undefined;
  readonly cohortEffectRefs: ReadonlySet<BattleEffectExecutionRef> | undefined;
}): {
  readonly combatant: BattleCreatureState;
  readonly expiredConcentrationSources: readonly ConcentrationEffectSource[];
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
} {
  const partition = partitionTickingDurationEffects(
    input.combatant,
    input.cohortEffectRefs,
  );
  const nextCombatantBase: BattleCreatureState = {
    ...input.combatant,
    activeEffects: partition.activeEffects,
  };
  const nextCombatantWithHeldObjectState =
    battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
      nextCombatantBase,
    );
  const nextCombatantWithEndState =
    input.context === undefined
      ? nextCombatantWithHeldObjectState
      : battleCreatureWithSpellEndTargetStatePromotions({
          state: input.context.state,
          combatant: nextCombatantWithHeldObjectState,
          expiringEffects: partition.expiringEffects,
          timing: input.context.spellEndTargetStatePromotionTiming,
        });
  return {
    combatant: combatantAfterTransportsLastedFullDuration(
      applyHitPointMaximumIncreaseExpiration(
        nextCombatantWithEndState,
        partition.expiringEffects,
      ),
      partition.expiringEffects,
    ),
    expiredConcentrationSources: partition.expiredConcentrationSources,
    grantedFlightEndFallCleanupFrames:
      grantedFlightEndFallCleanupFramesForExpiredEffects(
        input.id,
        partition.expiringEffects,
        partition.activeEffects,
      ),
    spellEndTargetStatePromotionIds:
      input.context !== undefined &&
      partition.expiringEffects.some(spellEndTargetStatePromotesIncapacitated)
        ? [input.id]
        : [],
  };
}

type ConcentrationEffectSource = {
  readonly combatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

function activeEffectDurationTicks(
  effect: BattleActiveEffect,
): DurationActiveEffect["expiresAt"]["durationTicks"] | null {
  if (!("expiresAt" in effect)) {
    return null;
  }
  if (effect.expiresAt.kind === "duration") {
    return effect.expiresAt.durationTicks;
  }
  return effect.expiresAt.kind === "concentration" &&
    effect.expiresAt.durationTicks !== undefined
    ? effect.expiresAt.durationTicks
    : null;
}

type TickingDurationActiveEffect = BattleActiveEffect & {
  readonly expiresAt:
    | DurationActiveEffect["expiresAt"]
    | (Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & {
        readonly durationTicks: DurationActiveEffect["expiresAt"]["durationTicks"];
      });
};

function isTickingDurationActiveEffect(
  effect: BattleActiveEffect,
): effect is TickingDurationActiveEffect {
  return activeEffectDurationTicks(effect) !== null;
}

function expireConcentrationDurationSourcesWithFlySpeedGrantEndFallCleanupFrames(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  sources: readonly ConcentrationEffectSource[],
  context?: DurationTickContext,
): {
  readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
} {
  const uniqueSources = [
    ...new Map(
      sources.map((source) => [
        `${source.combatantId}\u0000${source.sourceProcedureRef}`,
        source,
      ]),
    ).values(),
  ];
  const initial: {
    readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
    readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
    readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
  } = {
    value: combatants,
    grantedFlightEndFallCleanupFrames: [],
    spellEndTargetStatePromotionIds: [],
  };
  return uniqueSources.reduce((current, source) => {
    const expired =
      expireConcentrationDurationSourceWithFlySpeedGrantEndFallCleanupFrames(
        current.value,
        source,
        context,
      );
    return {
      value: expired.value,
      grantedFlightEndFallCleanupFrames: [
        ...current.grantedFlightEndFallCleanupFrames,
        ...expired.grantedFlightEndFallCleanupFrames,
      ],
      spellEndTargetStatePromotionIds: [
        ...current.spellEndTargetStatePromotionIds,
        ...expired.spellEndTargetStatePromotionIds,
      ],
    };
  }, initial);
}

function expireConcentrationDurationSourceWithFlySpeedGrantEndFallCleanupFrames(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  source: ConcentrationEffectSource,
  context?: DurationTickContext,
): {
  readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
} {
  const grantedFlightEndFallCleanupFrames: BattleFlySpeedGrantEndFallCleanupFrame[] =
    [];
  const spellEndTargetStatePromotionIds: CombatantId[] = [];
  const value = new Map(
    [...combatants].map(([id, combatant]) => {
      const expiring = combatant.activeEffects.filter((effect) =>
        activeEffectExpiresWithConcentrationSource(effect, source),
      );
      if (
        context !== undefined &&
        expiring.some(spellEndTargetStatePromotesIncapacitated)
      ) {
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
      const concentrationExpired =
        id === source.combatantId &&
        combatant.concentration?.effectKind === "spellEffect" &&
        combatant.concentration.sourceProcedureRef ===
          source.sourceProcedureRef;
      const nextCombatantBase: BattleCreatureState = {
        ...combatant,
        concentration: concentrationExpired ? null : combatant.concentration,
        activeEffects,
      };
      const nextCombatantWithHeldObjectState =
        battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
          nextCombatantBase,
        );
      const nextCombatantWithEndState =
        context === undefined
          ? nextCombatantWithHeldObjectState
          : battleCreatureWithSpellEndTargetStatePromotions({
              state: context.state,
              combatant: nextCombatantWithHeldObjectState,
              expiringEffects: expiring,
              timing: context.spellEndTargetStatePromotionTiming,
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

function activeEffectExpiresWithConcentrationSource(
  effect: BattleActiveEffect,
  source: ConcentrationEffectSource,
): boolean {
  if (
    effect.sourceCombatantId !== source.combatantId ||
    !("sourceProcedureRef" in effect) ||
    effect.sourceProcedureRef !== source.sourceProcedureRef
  ) {
    return false;
  }
  return (
    ("expiresAt" in effect && effect.expiresAt.kind === "concentration") ||
    effect.kind === "selfAttackRollAndAbilityCheckRollMode"
  );
}

function expireActiveEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  shouldExpire: (effect: BattleActiveEffect) => boolean,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return new Map(
    [...combatants].map(([id, combatant]) => {
      const expiring = combatant.activeEffects.filter(shouldExpire);
      const activeEffects = combatant.activeEffects.filter(
        (effect) => !shouldExpire(effect),
      );
      const nextCombatantBase: BattleCreatureState = {
        ...combatant,
        activeEffects,
      };
      const nextCombatant = applyHitPointMaximumIncreaseExpiration(
        battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
          nextCombatantBase,
        ),
        expiring,
      );
      return [id, nextCombatant];
    }),
  );
}

function expireStartOfTurnOngoingFeatures(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return expireOngoingFeatures(
    combatants,
    (ongoingFeature) =>
      ongoingFeature.expiresAt.kind === "startOfTurn" &&
      ongoingFeature.expiresAt.combatantId === actorId,
  );
}

function expireEndOfTurnOngoingFeatures(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  round: RoundType,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return expireOngoingFeatures(
    combatants,
    (ongoingFeature) =>
      ongoingFeature.expiresAt.kind === "endOfTurn" &&
      ongoingFeature.expiresAt.combatantId === actorId &&
      ongoingFeature.expiresAt.round === round,
  );
}

function expireOngoingFeatures(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  shouldExpire: (occurrence: ActiveOngoingFeatureOccurrence) => boolean,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return new Map(
    [...combatants].map(([id, combatant]) => [
      id,
      {
        ...combatant,
        activeOngoingFeatureOccurrences: new Map(
          [...combatant.activeOngoingFeatureOccurrences].filter(
            ([, occurrence]) => !shouldExpire(occurrence),
          ),
        ),
      },
    ]),
  );
}

type EndTurnResolutionInput = BattleResolutionInput & {
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
};

type DelegatedEndTurnParentInput = BattleResolutionInput & {
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
  readonly replayObjectOutcomes?: BattleObjectOutcomeAccumulation;
};

export function resolveEndTurnCommand(
  input: EndTurnResolutionInput,
): BattleResolutionResult {
  const parent = replayParentContinuationFor(input);
  const result = resolveEndTurnForParent(input, parent);
  return input.replayParentPosition === undefined
    ? projectReplayChildResult(parent, result)
    : result;
}

export function resolveDelegatedEndTurnCommand(
  parentInput: DelegatedEndTurnParentInput,
  endTurnInput: BattleResolutionInput,
): BattleResolutionResult {
  return resolveDelegatedEndTurnCommandWithReplayState(
    parentInput,
    endTurnInput,
    endTurnInput.state,
  );
}

export function resolveStagedDelegatedEndTurnCommand(
  parentInput: DelegatedEndTurnParentInput,
  endTurnInput: BattleResolutionInput,
): BattleResolutionResult {
  return resolveDelegatedEndTurnCommandWithReplayState(
    parentInput,
    endTurnInput,
    parentInput.state,
  );
}

function resolveDelegatedEndTurnCommandWithReplayState(
  parentInput: DelegatedEndTurnParentInput,
  endTurnInput: BattleResolutionInput,
  ordinaryReplayState: BattleState,
): BattleResolutionResult {
  const parent = replayParentContinuationFor({
    state: ordinaryReplayState,
    subject: parentInput.subject,
    fills: parentInput.fills,
    ...(parentInput.replayObjectOutcomes === undefined
      ? {}
      : { objectOutcomes: parentInput.replayObjectOutcomes }),
  });
  const result = resolveEndTurnForParent(
    {
      ...endTurnInput,
      ...(parentInput.replayParentPosition === undefined
        ? {}
        : { replayParentPosition: parentInput.replayParentPosition }),
    },
    parent,
  );
  return parentInput.replayParentPosition === undefined
    ? projectReplayChildResult(parent, result)
    : result;
}

type StartTurnOccurrenceCohort =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ordered";
      readonly handles: readonly StartTurnOccurrenceHandle[];
      readonly orderHoleIds: readonly BattleHoleId[];
    };

/**
 * The starting turn's start-turn occurrences, read once from the state before
 * the turn starts, in the order its player chose. SRD 5.2.1 rules-glossary.md
 * "Simultaneous Effects": "if two effects occur at the start of a player
 * character's turn, the player decides which of the effects happens first."
 * The cohort stays fixed for the whole sequence, so an earlier occurrence
 * can't make a later one eligible a second time.
 */
function startTurnOccurrenceCohort(input: {
  readonly state: BattleState;
  readonly rootState: BattleState;
  readonly subject: BattleSubject;
  readonly entry: BattleTurnStartEntry;
  readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
  readonly fills: readonly BattleFill[];
}): StartTurnOccurrenceCohort {
  const invalid = (
    reason: "invalidFill" | "staleSubject",
    message: string,
  ): StartTurnOccurrenceCohort => ({
    tag: "result",
    result: invalidResult(input.rootState, reason, message),
  });
  const handles = startTurnOccurrenceHandlesForState(
    input.state,
    input.sourceTurn.actorId,
  );
  const occurrences = handles.map(startTurnOccurrenceOptionForHandle);
  if (
    new Set(occurrences.map(({ occurrenceId }) => occurrenceId)).size !==
    occurrences.length
  ) {
    return invalid(
      "staleSubject",
      "Start-turn occurrences must have unique execution identities.",
    );
  }
  const orderHoles = startTurnOccurrenceOrderHoles(
    input.sourceTurn,
    occurrences,
  );
  const orderFills = input.fills.filter(isStartTurnOccurrenceOrderFill);
  if (!startTurnOccurrenceOrderFillsAnswerOnce(orderFills, orderHoles)) {
    return invalid(
      "invalidFill",
      "Start-turn occurrence ordering fills must match the current turn boundary exactly once.",
    );
  }
  const [orderFill] = orderFills;
  if (
    orderFill !== undefined &&
    !listsEachOnce(
      orderFill.value.occurrenceIds,
      occurrences.map(({ occurrenceId }) => occurrenceId),
    )
  ) {
    return invalid(
      "invalidFill",
      "Start-turn occurrence order must be an exact permutation of the offered occurrences.",
    );
  }
  if (orderFill === undefined && isReadonlyArrayNonEmpty(orderHoles)) {
    return input.fills.some(isStartTurnAreaFill)
      ? invalid(
          "invalidFill",
          "Start-of-turn area fills need the exact occurrence order first.",
        )
      : {
          tag: "result",
          result: turnBoundaryNeedsHolesResult({
            kind: "startTurnOccurrenceOrder",
            state: input.rootState,
            subject: input.subject,
            entry: input.entry,
            sourceTurn: input.sourceTurn,
            holes: orderHoles,
          }),
        };
  }
  return orderedStartTurnOccurrenceCohort(handles, occurrences, orderFill);
}

type StartTurnOccurrenceOrderFill = Extract<
  BattleFill,
  { readonly kind: "startTurnOccurrenceOrder" }
>;

function isStartTurnOccurrenceOrderFill(
  fill: BattleFill,
): fill is StartTurnOccurrenceOrderFill {
  return fill.kind === "startTurnOccurrenceOrder";
}

/** Two or more same-timing occurrences ask their player for an order. */
function startTurnOccurrenceOrderHoles(
  sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  occurrences: readonly StartTurnOccurrenceOption[],
): readonly BattleStartTurnOccurrenceOrderHole[] {
  const [first, second, ...rest] = occurrences;
  return first === undefined || second === undefined
    ? []
    : [startTurnOccurrenceOrderHole(sourceTurn, [first, second, ...rest])];
}

function startTurnOccurrenceOrderFillsAnswerOnce(
  fills: readonly StartTurnOccurrenceOrderFill[],
  holes: readonly BattleStartTurnOccurrenceOrderHole[],
): boolean {
  return (
    fills.every((fill) => holes.some((hole) => hole.holeId === fill.holeId)) &&
    holes.every(
      (hole) => fills.filter((fill) => fill.holeId === hole.holeId).length <= 1,
    )
  );
}

/**
 * The occurrence handles in the player's chosen order. An order is accepted
 * only as an exact permutation of the offered occurrences, so each submitted
 * id finds its handle.
 */
function orderedStartTurnOccurrenceCohort(
  handles: readonly StartTurnOccurrenceHandle[],
  occurrences: readonly StartTurnOccurrenceOption[],
  orderFill: StartTurnOccurrenceOrderFill | undefined,
): StartTurnOccurrenceCohort {
  if (orderFill === undefined) {
    return { tag: "ordered", handles, orderHoleIds: [] };
  }
  return {
    tag: "ordered",
    handles: orderFill.value.occurrenceIds.flatMap((occurrenceId) => {
      const handle =
        handles[
          occurrences.findIndex(
            (occurrence) => occurrence.occurrenceId === occurrenceId,
          )
        ];
      return handle === undefined ? [] : [handle];
    }),
    orderHoleIds: [orderFill.holeId],
  };
}

/**
 * End Turn for its replay parent: an unrelated fill is refused, a resumed
 * start-turn sequence continues, and otherwise the turn ends toward the next
 * participant alive. With nobody left alive, the table decides how the battle ends.
 */
function resolveEndTurnForParent(
  input: EndTurnResolutionInput,
  parent: ReplayParentContinuation,
): BattleResolutionResult {
  const unsupportedFill = input.fills.find(
    (fill) => !isEndTurnFillKind(fill.kind),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unsupportedFill !== undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn does not accept battle fills for unrelated subjects.",
    );
  }
  /* v8 ignore stop -- @preserve */

  if (input.replayParentPosition !== undefined) {
    return resolveStartTurnSaveDamageResume({
      resolution: input,
      parent,
      checkpoint: input.replayParentPosition,
    });
  }

  return Match.value(endTurnAdvance(input.state)).pipe(
    Match.when({ tag: "living" }, (nextTurn) =>
      resolveEndTurnCommandForParent(input, parent, nextTurn),
    ),
    Match.when({ tag: "noLivingParticipant" }, () =>
      resolveEndTurnWithNobodyAlive(input),
    ),
    Match.exhaustive,
  );
}

function resolveEndTurnWithNobodyAlive(
  input: EndTurnResolutionInput,
): BattleResolutionResult {
  return invalidResult(
    input.state,
    "staleSubject",
    "End Turn requires a living participant.",
  );
}

const ANSWERED_TWICE = "End Turn received two answers to one question.";
const UNRELATED_END_TURN_FILL =
  "End Turn received a fill unrelated to its current turn-boundary holes.";
const WRONG_END_TURN_ORDER =
  "The order of the effects that end with the turn must name each of them once.";
const DUPLICATE_END_TURN_SAVES =
  "End Turn received duplicate Saving Throw outcome fills.";
const DUPLICATE_END_TURN_DICE =
  "End Turn received duplicate rolled dice fills for turn-boundary damage.";
const DUPLICATE_END_TURN_CONCENTRATION_SAVES =
  "End Turn received duplicate Concentration Saving Throw fills for turn-boundary damage.";
const UNASKED_RELATIONSHIP_FACTS =
  "Turn-boundary Saving Throw relationship facts were not requested.";

type SeededEndTurnResolution = {
  readonly resolution: EndTurnResolutionInput;
  readonly parent: ReplayParentContinuation;
  readonly actor: BattleCreatureState | undefined;
  readonly sourceTurn: BattleSelfRestorationChoiceHole["sourceTurn"];
  readonly frontierSource: BattleSelfRestorationChoiceHole["sourceTurn"];
  readonly stagedRepeatSaves: readonly StagedSaveConditionPendingRepeatEffect[];
  readonly repeatSaves: readonly ConditionEndTurnSaveEffect[];
  readonly countedRepeatSaves: readonly ConditionCountedEndTurnSaveEffect[];
  readonly turnConstraintRepeatSaves: readonly TurnConstraintRepeatSaveEffect[];
  readonly abilityD20RollModeRepeatSaves: readonly D20RollModeEndTurnSaveEffect[];
  readonly damageEffects: readonly SpellTurnEndDamageOnceEffect[];
};

function seededSelfRestorationChoice(
  input: SeededEndTurnResolution,
): BattleSelfRestorationChoiceHole | undefined {
  const { actor, sourceTurn } = input;
  if (actor?.origin.kind !== "character") return undefined;
  const sourceProcedureRef = characterUnitProcedureBindings(
    actor.origin.execution,
  ).find(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      procedure.execution === "selfRestorationAtTurnEnd",
  )?.procedureRef;
  if (sourceProcedureRef === undefined) return undefined;
  const { actorId, round } = sourceTurn;
  // A condition an aura suppresses is still on the creature, so it can be
  // removed.
  const stored = combatantOwnConditions(actor);
  const conditions = SELF_RESTORATION_CONDITIONS.filter((condition) =>
    hasCondition(stored, condition),
  );
  if (!isReadonlyArrayNonEmpty(conditions)) return undefined;
  const choiceKey = JSON.stringify([
    "selfRestorationChoice",
    actorId,
    round,
    sourceProcedureRef,
  ]);
  return {
    kind: "selfRestorationChoice",
    holeId: holeId(choiceKey),
    holeInstanceKey: holeInstanceKey(choiceKey),
    label: "Choose a condition to end or decline Self-Restoration",
    sourceTurn,
    sourceProcedureRef,
    conditions,
  };
}

function resolveSeededSelfRestorationEndTurn(
  input: SeededEndTurnResolution,
): BattleResolutionResult | undefined {
  const { resolution, sourceTurn } = input;
  const { state, subject, fills } = resolution;
  const { actorId } = sourceTurn;
  const choice = seededSelfRestorationChoice(input);
  if (choice === undefined) return undefined;
  const expiries = seededOutgoingExpiries(input);
  if (expiries === null) {
    return invalidResult(
      state,
      "staleSubject",
      "This Self-Restoration procedure does not support the other outgoing effects.",
    );
  }

  const accepted: EndTurnFillIdentity[] = [];
  const withRoutes = (
    result: BattleResolutionResult,
    routes: BattleReducerRouteEvents | undefined,
  ): BattleResolutionResult => {
    if (result.tag === "invalid") return result;
    const routeEvents = nonEmptyRouteEvents([
      ...(result.routeEvents ?? []),
      ...(routes ?? []),
    ]);
    return routeEvents === undefined ? result : { ...result, routeEvents };
  };
  const request = (hole: BattleOrdinaryHole): BattleResolutionResult =>
    fills.every((fill) => accepted.some(acceptsEndTurnFill(fill)))
      ? withRoutes(
          turnBoundaryNeedsHolesResult({
            kind: "outgoingEndTurn",
            state,
            subject,
            endingActorId: actorId,
            sourceTurn: input.frontierSource,
            holes: [hole],
          }),
          repeatSaveConditionEffectDiscoveredRoutes([hole]),
        )
      : reject(UNRELATED_END_TURN_FILL);
  const reject = (message: string) =>
    invalidResult(state, "invalidFill", message);
  const effectOccurrences = seededOutgoingEffectOccurrences(input, expiries);
  const order = resolveSeededOutgoingOrder(choice, effectOccurrences, fills);
  if (order.kind === "invalid") return reject(order.message);
  if (order.kind === "needsHole") return request(order.hole);
  accepted.push(...order.accepted);
  const orderedIds = order.orderedIds;

  const traversal = traverseSeededOutgoingOccurrences({
    state,
    choice,
    effectOccurrences,
    orderedIds,
    fills,
    accepted,
  });
  if (traversal.kind === "invalid") return reject(traversal.message);
  if (traversal.kind === "needsHole") return request(traversal.hole);
  const result = resolveStartTurnAfterEndTurn(
    resolution,
    input.parent,
    traversal.state,
    accepted,
  );
  return battleResolutionResultCommitsState(result)
    ? withRoutes(result, traversal.routeEvents)
    : result;
}

function traverseSeededOutgoingOccurrences(input: {
  readonly state: BattleState;
  readonly choice: BattleSelfRestorationChoiceHole;
  readonly effectOccurrences: readonly SeededOutgoingEffectOccurrence[];
  readonly orderedIds: readonly BattleHoleId[];
  readonly fills: readonly BattleFill[];
  readonly accepted: EndTurnFillIdentity[];
}): SeededOutgoingEffectStep {
  const { choice, effectOccurrences, fills, accepted } = input;
  const choiceFills = fills.filter(
    (fill) => fill.kind === "selfRestorationChoice",
  );
  const settledRoutes: BattleReducerRouteEvent[] = [];
  let state = input.state;
  for (const occurrenceId of input.orderedIds) {
    const step =
      occurrenceId === choice.holeId
        ? resolveSeededSelfRestorationChoice(state, choice, choiceFills)
        : resolveSeededOutgoingNonChoice(
            state,
            choice.sourceTurn,
            effectOccurrences,
            occurrenceId,
            fills,
          );
    if (step.kind === "invalid") return step;
    accepted.push(...step.accepted);
    if (step.kind === "needsHole") return step;
    settledRoutes.push(...(step.routeEvents ?? []));
    state = step.state;
  }
  const routeEvents = nonEmptyRouteEvents(settledRoutes);
  return {
    kind: "resolved",
    state,
    accepted,
    ...(routeEvents === undefined ? {} : { routeEvents }),
  };
}

function resolveSeededOutgoingNonChoice(
  state: BattleState,
  sourceTurn: ParticipantTurn,
  occurrences: readonly SeededOutgoingEffectOccurrence[],
  occurrenceId: BattleHoleId,
  fills: readonly BattleFill[],
): SeededOutgoingEffectStep {
  const occurrence = occurrences.find(
    (option) => option.occurrenceId === occurrenceId,
  );
  return occurrence === undefined
    ? { kind: "invalid", message: WRONG_END_TURN_ORDER }
    : resolveSeededOutgoingEffectOccurrence(
        state,
        sourceTurn,
        occurrence,
        fills,
      );
}

function seededOutgoingExpiries(input: SeededEndTurnResolution) {
  const {
    sourceTurn,
    resolution: { state },
  } = input;
  const independentExpiries = timedOutgoingIndependentExpiries(
    state,
    sourceTurn,
  );
  const conditionExpiries = timedOutgoingConditionExpiries(state, sourceTurn);
  const singleEffectExpiries = timedOutgoingSingleEffectExpiries(
    state,
    sourceTurn,
  );
  return seededEndTurnHasNoCompetingExpiration(state, sourceTurn, [
    ...input.damageEffects.map(({ effectRef }) => effectRef),
    ...conditionExpiries.flatMap(({ effectRefs }) => effectRefs),
    ...singleEffectExpiries.flatMap(({ expiry }) => expiry.effectRefs),
    ...independentExpiries.flatMap((expiry) =>
      expiry.kind === "steadyAimTurnEndExpiry" ||
      expiry.kind === "creatureRevealTurnEndExpiry"
        ? expiry.effectRefs
        : [],
    ),
  ])
    ? { independentExpiries, conditionExpiries, singleEffectExpiries }
    : null;
}

function seededOutgoingEffectOccurrences(
  input: SeededEndTurnResolution,
  {
    independentExpiries,
    conditionExpiries,
    singleEffectExpiries,
  }: NonNullable<ReturnType<typeof seededOutgoingExpiries>>,
): readonly SeededOutgoingEffectOccurrence[] {
  const { sourceTurn } = input;
  const { actorId, round } = sourceTurn;
  return [
    ...input.stagedRepeatSaves.map((effect) => ({
      kind: "stagedConditionRepeatSave" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "stagedConditionRepeatSave",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
    ...input.repeatSaves.map((effect) => ({
      kind: "conditionRepeatSave" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "conditionRepeatSave",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
    ...input.countedRepeatSaves.map((effect) => ({
      kind: "conditionCountedRepeatSave" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "conditionCountedRepeatSave",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
    ...input.turnConstraintRepeatSaves.map((effect) => ({
      kind: "turnConstraintRepeatSave" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "turnConstraintRepeatSave",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
    ...input.abilityD20RollModeRepeatSaves.map((effect) => ({
      kind: "abilityD20RollModeRepeatSave" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "abilityD20RollModeRepeatSave",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
    ...independentExpiries,
    ...singleEffectExpiries,
    ...conditionExpiries.map((expiry) => ({
      kind: "conditionTurnEndExpiry" as const,
      occurrenceId: holeId(
        JSON.stringify([
          "conditionTurnEndExpiry",
          actorId,
          round,
          expiry.holderId,
          ...expiry.effectRefs,
        ]),
      ),
      expiry,
    })),
    ...input.damageEffects.map((effect) => ({
      kind: "spellTurnEndDamage" as const,
      occurrenceId: seededOutgoingEffectOccurrenceId(
        "spellTurnEndDamage",
        sourceTurn,
        effect.effectRef,
      ),
      effect,
    })),
  ];
}

function seededOutgoingOrderHole(
  choice: BattleSelfRestorationChoiceHole,
  firstEffectOccurrence: SeededOutgoingEffectOccurrence,
  otherEffects: readonly SeededOutgoingEffectOccurrence[],
): BattleEndTurnOccurrenceOrderHole {
  const { sourceTurn, sourceProcedureRef } = choice;
  const { actorId, round } = sourceTurn;
  const key = JSON.stringify([
    "endTurnOccurrenceOrder",
    actorId,
    round,
    sourceProcedureRef,
  ]);
  return {
    kind: "endTurnOccurrenceOrder",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose the order of simultaneous end-turn effects",
    sourceTurn,
    occurrences: [
      { kind: "selfRestoration", occurrenceId: choice.holeId },
      seededOutgoingEffectOccurrenceOption(firstEffectOccurrence),
      ...otherEffects.map(seededOutgoingEffectOccurrenceOption),
    ],
  };
}

function resolveSeededOutgoingOrder(
  choice: BattleSelfRestorationChoiceHole,
  effects: readonly SeededOutgoingEffectOccurrence[],
  fills: readonly BattleFill[],
):
  | Extract<SeededOutgoingEffectStep, { kind: "invalid" }>
  | {
      readonly kind: "needsHole";
      readonly hole: BattleEndTurnOccurrenceOrderHole;
    }
  | {
      readonly kind: "ordered";
      readonly orderedIds: readonly BattleHoleId[];
      readonly accepted: readonly EndTurnFillIdentity[];
    } {
  const orderFills = fills.filter(
    (fill) => fill.kind === "endTurnOccurrenceOrder",
  );
  const [firstEffect, ...otherEffects] = effects;
  if (firstEffect === undefined) {
    return orderFills.length === 0
      ? { kind: "ordered", orderedIds: [choice.holeId], accepted: [] }
      : { kind: "invalid", message: UNRELATED_END_TURN_FILL };
  }
  const hole = seededOutgoingOrderHole(choice, firstEffect, otherEffects);
  const [fill] = orderFills;
  if (fill === undefined) return { kind: "needsHole", hole };
  const answerIssue = oneAnswerIssue(orderFills, hole.holeId);
  if (answerIssue !== null) return { kind: "invalid", message: answerIssue };
  const orderedIds = fill.value.occurrenceIds;
  return isExactSeededOutgoingOrder(hole, orderedIds)
    ? { kind: "ordered", orderedIds, accepted: [hole] }
    : { kind: "invalid", message: WRONG_END_TURN_ORDER };
}

function oneAnswerIssue(
  fills: readonly Pick<BattleFill, "holeId">[],
  holeId: BattleHoleId,
): string | null {
  if (fills.length > 1) return ANSWERED_TWICE;
  return fills.every((fill) => fill.holeId === holeId)
    ? null
    : UNRELATED_END_TURN_FILL;
}

function isExactSeededOutgoingOrder(
  order: BattleEndTurnOccurrenceOrderHole,
  orderedIds: readonly BattleHoleId[],
): boolean {
  const offeredIds = new Set(
    order.occurrences.map(({ occurrenceId }) => occurrenceId),
  );
  return (
    offeredIds.size === order.occurrences.length &&
    orderedIds.length === offeredIds.size &&
    new Set(orderedIds).size === offeredIds.size &&
    orderedIds.every((id) => offeredIds.has(id))
  );
}

function resolveSeededSelfRestorationChoice(
  state: BattleState,
  choice: BattleSelfRestorationChoiceHole,
  fills: readonly Extract<BattleFill, { kind: "selfRestorationChoice" }>[],
): SeededOutgoingEffectStep {
  const { actorId } = choice.sourceTurn;
  const target = state.combatants.get(actorId);
  const current =
    target === undefined
      ? []
      : SELF_RESTORATION_CONDITIONS.filter((condition) =>
          hasCondition(combatantOwnConditions(target), condition),
        );
  if (!isReadonlyArrayNonEmpty(current)) {
    return fills.length === 0
      ? { kind: "resolved", state, accepted: [] }
      : { kind: "invalid", message: UNRELATED_END_TURN_FILL };
  }
  const [fill] = fills;
  if (fill === undefined)
    return {
      kind: "needsHole",
      hole: { ...choice, conditions: current },
      accepted: [],
    };
  const answerIssue = oneAnswerIssue(fills, choice.holeId);
  if (answerIssue !== null) return { kind: "invalid", message: answerIssue };
  return settleSeededSelfRestorationChoice(state, choice, current, fill.value);
}

function settleSeededSelfRestorationChoice(
  state: BattleState,
  choice: BattleSelfRestorationChoiceHole,
  conditions: BattleSelfRestorationChoiceHole["conditions"],
  value: Extract<BattleFill, { kind: "selfRestorationChoice" }>["value"],
): SeededOutgoingEffectStep {
  if (value.kind !== "remove")
    return { kind: "resolved", state, accepted: [choice] };
  if (!conditions.includes(value.condition))
    return {
      kind: "invalid",
      message: `Self-Restoration can end only ${conditions.map(conditionName).join(" or ")} now.`,
    };
  return {
    kind: "resolved",
    state: battleAfterConditionRemoval(
      state,
      choice.sourceTurn.actorId,
      value.condition,
    ),
    accepted: [choice],
  };
}

type SeededOutgoingEffectOccurrence =
  | TimedOutgoingIndependentExpiry
  | TimedOutgoingSingleEffectExpiry
  | {
      readonly kind: "stagedConditionRepeatSave";
      readonly occurrenceId: BattleHoleId;
      readonly effect: StagedSaveConditionPendingRepeatEffect;
    }
  | {
      readonly kind: "conditionRepeatSave";
      readonly occurrenceId: BattleHoleId;
      readonly effect: ConditionEndTurnSaveEffect;
    }
  | {
      readonly kind: "conditionCountedRepeatSave";
      readonly occurrenceId: BattleHoleId;
      readonly effect: ConditionCountedEndTurnSaveEffect;
    }
  | {
      readonly kind: "turnConstraintRepeatSave";
      readonly occurrenceId: BattleHoleId;
      readonly effect: TurnConstraintRepeatSaveEffect;
    }
  | {
      readonly kind: "abilityD20RollModeRepeatSave";
      readonly occurrenceId: BattleHoleId;
      readonly effect: D20RollModeEndTurnSaveEffect;
    }
  | {
      readonly kind: "conditionTurnEndExpiry";
      readonly occurrenceId: BattleHoleId;
      readonly expiry: TimedOutgoingEffectExpiry;
    }
  | {
      readonly kind: "spellTurnEndDamage";
      readonly occurrenceId: BattleHoleId;
      readonly effect: SpellTurnEndDamageOnceEffect;
    };

function seededOutgoingEffectOccurrenceId(
  kind: SeededOutgoingEffectOccurrence["kind"],
  turn: ParticipantTurn,
  effectRef: BattleEffectExecutionRef,
): BattleHoleId {
  return holeId(JSON.stringify([kind, turn.actorId, turn.round, effectRef]));
}

function seededOutgoingEffectOccurrenceOption({
  kind,
  occurrenceId,
}: SeededOutgoingEffectOccurrence) {
  return { kind, occurrenceId };
}

type SeededOutgoingEffectStep =
  | { readonly kind: "invalid"; readonly message: string }
  | {
      readonly kind: "needsHole";
      readonly hole: BattleOrdinaryHole;
      readonly accepted: readonly EndTurnFillIdentity[];
    }
  | {
      readonly kind: "resolved";
      readonly state: BattleState;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly accepted: readonly EndTurnFillIdentity[];
    };

function resolveSeededOutgoingEffectOccurrence(
  state: BattleState,
  turn: ParticipantTurn,
  occurrence: SeededOutgoingEffectOccurrence,
  fills: readonly BattleFill[],
): SeededOutgoingEffectStep {
  return Match.value(occurrence).pipe(
    Match.when(
      { kind: "stagedConditionRepeatSave" },
      ({ effect, occurrenceId }) =>
        resolveSeededOutgoingRepeatSave(
          state,
          turn,
          effect.effectRef,
          occurrenceId,
          fills,
          {
            discover: (combatant) =>
              stagedSaveConditionPendingRepeatEffects(
                combatant,
                turn.actorId,
                turn.round,
              ),
            hole: hitPointBudgetConditionRepeatSavingThrowOutcomeHole,
            validate: validateSingleTargetSavingThrowOutcome,
            apply: applyStagedEndTurnRepeatSaveOccurrence,
          },
        ),
    ),
    Match.when({ kind: "conditionRepeatSave" }, ({ effect, occurrenceId }) =>
      resolveSeededOutgoingRepeatSave(
        state,
        turn,
        effect.effectRef,
        occurrenceId,
        fills,
        {
          discover: conditionEndTurnSaveEffects,
          hole: conditionEndTurnSavingThrowOutcomeHole,
          apply: applyOrderedRepeatSaveCombatants(
            applyConditionEndTurnSaveOccurrence,
          ),
          validate: validateConditionEndTurnSaveForHole,
        },
      ),
    ),
    Match.when(
      { kind: "conditionCountedRepeatSave" },
      ({ effect, occurrenceId }) =>
        resolveSeededOutgoingRepeatSave(
          state,
          turn,
          effect.effectRef,
          occurrenceId,
          fills,
          {
            discover: conditionCountedEndTurnSaveEffects,
            hole: conditionCountedEndTurnSavingThrowOutcomeHole,
            apply: applyOrderedRepeatSaveCombatants(
              applyCountedConditionEndTurnSaveOccurrence,
            ),
            validate: validateConditionEndTurnSavingThrowOutcome,
          },
        ),
    ),
    Match.when(
      { kind: "turnConstraintRepeatSave" },
      ({ effect, occurrenceId }) =>
        resolveSeededOutgoingRepeatSave(
          state,
          turn,
          effect.effectRef,
          occurrenceId,
          fills,
          {
            discover: (combatant, state) =>
              turnConstraintRepeatSaveEffects(state, combatant),
            hole: turnConstraintEndTurnSavingThrowOutcomeHole,
            apply: applyOrderedRepeatSaveCombatants(
              applyTurnConstraintEndTurnSaveOccurrence,
            ),
            validate: validateTurnConstraintEndTurnSavingThrowOutcome,
          },
        ),
    ),
    Match.when(
      { kind: "abilityD20RollModeRepeatSave" },
      ({ effect, occurrenceId }) =>
        resolveSeededOutgoingDamageAfterFailedSave(
          resolveSeededOutgoingRepeatSave(
            state,
            turn,
            effect.effectRef,
            occurrenceId,
            fills,
            {
              discover: d20RollModeEndTurnSaveEffects,
              hole: d20RollModeEndTurnSavingThrowOutcomeHole,
              apply: applyOrderedRepeatSaveCombatants(
                applyD20RollModeEndTurnSaveOccurrence,
              ),
              validate: validateConditionEndTurnSavingThrowOutcome,
            },
          ),
          turn,
          effect.effectRef,
          fills,
        ),
    ),
    Match.whenOr(
      { kind: "ongoingFeatureTurnEndExpiry" },
      { kind: "emitterTurnEndExpiry" },
      { kind: "creatureRevealTurnEndExpiry" },
      { kind: "steadyAimTurnEndExpiry" },
      (expiry) => ({
        kind: "resolved" as const,
        state: applyTimedOutgoingIndependentExpiry(state, turn, expiry),
        accepted: [],
      }),
    ),
    Match.whenOr(
      { kind: "conditionTurnEndExpiry" },
      { kind: "compelledBehaviorTurnEndExpiry" },
      { kind: "attackRollPenaltyTurnEndExpiry" },
      { kind: "spellAttackRiderTurnEndExpiry" },
      ({ expiry }) => resolveTimedOutgoingEffectExpiry(state, turn, expiry),
    ),
    Match.when({ kind: "spellTurnEndDamage" }, ({ effect }) =>
      resolveSeededOutgoingDamage(state, turn, effect.effectRef, fills),
    ),
    Match.exhaustive,
  );
}

type OrderedRepeatSaveOwner<Effect> = {
  readonly discover: (
    combatant: BattleCreatureState | undefined,
    state: BattleState,
  ) => readonly Effect[];
  readonly hole: (
    actorId: CombatantId,
    effect: Effect,
    state: BattleState,
  ) => Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>;
  readonly validate: (
    value: BattleSavingThrowOutcomeValue,
    combatantId: CombatantId,
    hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  ) => string | null;
  readonly apply: (
    state: BattleState,
    target: BattleCreatureState,
    effect: Effect,
    fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  ) => BattleState;
};

function applyOrderedRepeatSaveCombatants<Effect>(
  settle: (
    combatants: BattleState["combatants"],
    actorId: CombatantId,
    effect: Effect,
    fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  ) => BattleState["combatants"],
): OrderedRepeatSaveOwner<Effect>["apply"] {
  return (state, target, effect, fill) => ({
    ...state,
    combatants: settle(state.combatants, target.combatantId, effect, fill),
  });
}

function resolveSeededOutgoingRepeatSave<
  Effect extends { readonly effectRef: BattleEffectExecutionRef },
>(
  state: BattleState,
  { actorId }: ParticipantTurn,
  effectRef: BattleEffectExecutionRef,
  occurrenceId: BattleHoleId,
  fills: readonly BattleFill[],
  owner: OrderedRepeatSaveOwner<Effect>,
): SeededOutgoingEffectStep {
  const target = state.combatants.get(actorId);
  const effect = owner
    .discover(target, state)
    .find((candidate) => candidate.effectRef === effectRef);
  if (effect === undefined || target === undefined)
    return { kind: "resolved", state, accepted: [] };
  const hole = {
    ...owner.hole(actorId, effect, state),
    holeId: occurrenceId,
    holeInstanceKey: holeInstanceKey(occurrenceId),
  };
  const admission = admitOrderedRepeatSave(
    fills,
    hole,
    actorId,
    owner.validate,
  );
  if (admission.kind !== "admitted") return admission;
  const { fill } = admission;
  const next = owner.apply(state, target, effect, fill);
  const routeEvents = isRepeatSaveConditionEffectHole(hole)
    ? repeatSaveConditionEffectSettledRoutes(
        state,
        next,
        "stagedConditionRepeatSave" in hole,
      )
    : undefined;
  return {
    kind: "resolved",
    state: next,
    accepted: [fill],
    ...(routeEvents === undefined ? {} : { routeEvents }),
  };
}

function admitOrderedRepeatSave(
  fills: readonly BattleFill[],
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  actorId: CombatantId,
  validate: OrderedRepeatSaveOwner<{
    readonly effectRef: BattleEffectExecutionRef;
  }>["validate"],
):
  | Extract<SeededOutgoingEffectStep, { kind: "invalid" | "needsHole" }>
  | {
      readonly kind: "admitted";
      readonly fill: Extract<BattleFill, { kind: "savingThrowOutcome" }>;
    } {
  const matching = fills.filter(
    (fill) => fill.kind === "savingThrowOutcome" && fill.holeId === hole.holeId,
  );
  const savingThrows = matching.filter(
    (fill) => fill.kind === "savingThrowOutcome",
  );
  const fill = savingThrowOutcomeFillThatStandsFor(savingThrows, hole);
  if (fill === undefined) return { kind: "needsHole", hole, accepted: [] };
  if (matching.length !== 1)
    return { kind: "invalid", message: DUPLICATE_END_TURN_SAVES };
  if (fill.relationshipFacts !== undefined)
    return { kind: "invalid", message: UNASKED_RELATIONSHIP_FACTS };
  const issue = validate(fill.value, actorId, hole);
  return issue === null
    ? { kind: "admitted", fill }
    : { kind: "invalid", message: issue };
}

function resolveSeededOutgoingDamage(
  state: BattleState,
  { actorId, round }: ParticipantTurn,
  effectRef: BattleEffectExecutionRef,
  fills: readonly BattleFill[],
): SeededOutgoingEffectStep {
  const target = state.combatants.get(actorId);
  const effect = spellTurnEndDamageEffects(target, actorId, round).find(
    (candidate) => candidate.effectRef === effectRef,
  );
  if (target === undefined || effect === undefined)
    return { kind: "resolved", state, accepted: [] };

  const play = admitSeededOutgoingDamageRoll(state, actorId, effect, fills);
  if (play.kind !== "admitted") return play;
  return settleSeededOutgoingDamage(
    state,
    { actorId, round },
    target,
    effect,
    play,
    fills,
  );
}

/**
 * An end-turn save effect still on the creature after its save was resolved
 * failed it, so its damage comes next. Any other save has none to deal.
 */
function resolveSeededOutgoingDamageAfterFailedSave(
  save: SeededOutgoingEffectStep,
  turn: ParticipantTurn,
  effectRef: BattleEffectExecutionRef,
  fills: readonly BattleFill[],
): SeededOutgoingEffectStep {
  if (save.kind !== "resolved") return save;
  const target = save.state.combatants.get(turn.actorId);
  const effect = endTurnSaveOrDamageEffects(target).find(
    (candidate) => candidate.effectRef === effectRef,
  );
  if (target === undefined || effect === undefined) return save;
  const play = admitSeededOutgoingDamageRoll(
    save.state,
    turn.actorId,
    effect,
    fills,
  );
  const damage =
    play.kind === "admitted"
      ? settleSeededOutgoingDamage(
          save.state,
          turn,
          target,
          effect,
          play,
          fills,
        )
      : play;
  return damage.kind === "invalid"
    ? damage
    : { ...damage, accepted: [...save.accepted, ...damage.accepted] };
}

function admitSeededOutgoingDamageRoll(
  state: BattleState,
  actorId: CombatantId,
  effect: SpellTurnEndDamageEffect,
  fills: readonly BattleFill[],
) {
  const rollHole = spellTurnEndDamageRollHole(state, actorId, effect);
  const rollFills = fills
    .filter((fill) => fill.kind === "rolledDice")
    .filter((fill) => fill.holeId === rollHole.holeId);
  const [roll] = rollFills;
  if (roll === undefined)
    return { kind: "needsHole" as const, hole: rollHole, accepted: [] };
  if (rollFills.length !== 1)
    return { kind: "invalid" as const, message: DUPLICATE_END_TURN_DICE };
  const issue = laterSpellDamageRollIssue(
    state,
    spellTurnEndDamageRoll(effect, actorId),
    roll,
  );
  if (issue !== null) return { kind: "invalid" as const, message: issue };

  return admitSeededOutgoingDamageReduction(
    state,
    actorId,
    effect,
    roll,
    fills,
  );
}

/** The die of the creature's Resistance spell against a seeded damage. */
function admitSeededOutgoingDamageReduction(
  state: BattleState,
  actorId: CombatantId,
  effect: SpellTurnEndDamageEffect,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  fills: readonly BattleFill[],
) {
  const target = state.combatants.get(actorId);
  const step =
    target === undefined
      ? ({ tag: "none", holes: [] } as const)
      : laterSpellDamageReductionStep({
          state,
          target,
          damageRoll: spellTurnEndDamageRoll(effect, actorId),
          fill: roll,
          fills,
        });
  if (step.tag === "needsHole")
    return {
      kind: "needsHole" as const,
      hole: step.hole,
      accepted: [roll],
    };
  if (step.tag === "invalid")
    return { kind: "invalid" as const, message: step.issue };
  return { kind: "admitted" as const, roll, accepted: step.holes };
}

function settleSeededOutgoingDamage(
  state: BattleState,
  { actorId, round }: ParticipantTurn,
  target: BattleCreatureState,
  effect: SpellTurnEndDamageEffect,
  {
    roll,
    accepted: reductionHoles,
  }: {
    readonly roll: Extract<BattleFill, { kind: "rolledDice" }>;
    readonly accepted: readonly EndTurnFillIdentity[];
  },
  fills: readonly BattleFill[],
): SeededOutgoingEffectStep {
  const reductionRolls = spellDamageReductionRolls(fills);
  const occurrence = projectEndTurnSpellDamageOccurrence(
    state,
    target,
    effect,
    roll,
    reductionRolls,
  );
  const accepted: EndTurnFillIdentity[] = [roll, ...reductionHoles];
  const repeatSave = admitSeededOutgoingDamageRepeatSave(
    effect,
    occurrence,
    fills,
  );
  if (repeatSave.kind === "invalid") return repeatSave;
  accepted.push(...repeatSave.accepted);
  if (repeatSave.kind === "needsHole") return { ...repeatSave, accepted };
  const concentration = admitSeededOutgoingDamageConcentration(
    effect,
    occurrence,
    fills,
  );
  if (concentration.kind === "invalid") return concentration;
  accepted.push(...concentration.accepted);
  if (concentration.kind === "needsHole") return { ...concentration, accepted };

  const disposition = admitSeededOutgoingDamageDisposition(
    effect,
    occurrence,
    fills,
  );
  if (disposition.kind === "invalid") return disposition;
  accepted.push(...disposition.accepted);
  if (disposition.kind === "needsHole") return { ...disposition, accepted };

  const settled = applyEndTurnSpellDamageOccurrence(actorId, occurrence, {
    spellTurnEndDamageRolls: [roll],
    spellDamageReductionRolls: reductionRolls,
    concentrationSavingThrows: concentration.accepted,
    damageDispositions: disposition.accepted,
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaves: repeatSave.accepted,
  });
  return effect.kind === "spellTurnEndDamage"
    ? resolveTimedOutgoingEffectExpiry(
        settled,
        { actorId, round },
        {
          holderId: actorId,
          effectRefs: [effect.effectRef],
        },
        accepted,
      )
    : { kind: "resolved", state: settled, accepted };
}

function admitSeededOutgoingDamageRepeatSave(
  effect: SpellTurnEndDamageEffect,
  occurrence: ReturnType<typeof projectEndTurnSpellDamageOccurrence>,
  fills: readonly BattleFill[],
) {
  const savingThrows = fills.filter(
    (fill) => fill.kind === "savingThrowOutcome",
  );
  const repeatHoles = spellTurnEndDamageDownstreamHoles(
    effect,
    occurrence.repeatSaveHoles,
  );
  const repeatFills = fillsMatchingHoleIds(savingThrows, repeatHoles);
  if (!distinctEndTurnFillIds(repeatFills))
    return { kind: "invalid" as const, message: DUPLICATE_END_TURN_SAVES };
  if (repeatFills.some((fill) => fill.relationshipFacts !== undefined))
    return { kind: "invalid" as const, message: UNASKED_RELATIONSHIP_FACTS };
  const repeatCheck = checkSaveGatedConditionWithRepeatDamageRepeatSaveFills({
    holes: occurrence.repeatSaveHoles,
    fills: spellTurnEndDamageDownstreamFillsForRawHoles(
      effect,
      occurrence.repeatSaveHoles,
      savingThrows,
    ),
  });
  if (repeatCheck.tag === "invalid")
    return { kind: "invalid" as const, message: repeatCheck.message };
  if (repeatCheck.tag === "needsHoles") {
    const [missingHole] = spellTurnEndDamageDownstreamHoles(
      effect,
      repeatCheck.holes,
    );
    return missingHole === undefined
      ? { kind: "invalid" as const, message: UNRELATED_END_TURN_FILL }
      : {
          kind: "needsHole" as const,
          hole: missingHole,
          accepted: repeatFills,
        };
  }

  return { kind: "admitted" as const, accepted: repeatFills };
}

function admitSeededOutgoingDamageConcentration(
  effect: SpellTurnEndDamageEffect,
  occurrence: ReturnType<typeof projectEndTurnSpellDamageOccurrence>,
  fills: readonly BattleFill[],
) {
  const concentrationHoles = spellTurnEndDamageDownstreamHoles(
    effect,
    occurrence.concentrationHoles,
  );
  const concentrationSavingThrows = fillsMatchingHoleIds(
    fills.filter((fill) => fill.kind === "concentrationSavingThrow"),
    concentrationHoles,
  );
  if (!distinctEndTurnFillIds(concentrationSavingThrows))
    return {
      kind: "invalid" as const,
      message: DUPLICATE_END_TURN_CONCENTRATION_SAVES,
    };
  const missingConcentration = concentrationHoles.find(
    (hole) =>
      concentrationSavingThrowFillFor(concentrationSavingThrows, hole) ===
      undefined,
  );
  if (missingConcentration !== undefined)
    return {
      kind: "needsHole" as const,
      hole: missingConcentration,
      accepted: concentrationSavingThrows,
    };
  if (concentrationSavingThrows.length !== concentrationHoles.length)
    return {
      kind: "invalid" as const,
      message: DUPLICATE_END_TURN_CONCENTRATION_SAVES,
    };

  return { kind: "admitted" as const, accepted: concentrationSavingThrows };
}

function admitSeededOutgoingDamageDisposition(
  effect: SpellTurnEndDamageEffect,
  occurrence: ReturnType<typeof projectEndTurnSpellDamageOccurrence>,
  fills: readonly BattleFill[],
) {
  const dispositionHoles = spellTurnEndDamageDownstreamHoles(
    effect,
    occurrence.dispositionHoles,
  );
  const damageDispositions = fillsMatchingHoleIds(
    fills.filter((fill) => fill.kind === "attackDamageDisposition"),
    dispositionHoles,
  );
  const issue = damageDispositionFillsValidation({
    holes: dispositionHoles,
    fills: damageDispositions,
  });
  if (issue !== null) return { kind: "invalid" as const, message: issue };
  const missingDisposition = dispositionHoles.find(
    (hole) => damageDispositionFillFor(damageDispositions, hole) === undefined,
  );
  if (missingDisposition !== undefined)
    return {
      kind: "needsHole" as const,
      hole: missingDisposition,
      accepted: damageDispositions,
    };

  return { kind: "admitted" as const, accepted: damageDispositions };
}

function distinctEndTurnFillIds(
  fills: readonly EndTurnFillIdentity[],
): boolean {
  return new Set(fills.map(({ holeId }) => holeId)).size === fills.length;
}

type TimedOutgoingEffectExpiry = {
  readonly holderId: CombatantId;
  readonly effectRefs:
    | readonly [BattleEffectExecutionRef]
    | readonly [BattleEffectExecutionRef, BattleEffectExecutionRef];
};

function activeEffectExpiresAtOutgoingTurn(
  effect: BattleActiveEffect,
  turn: ParticipantTurn,
): boolean {
  return (
    "expiresAt" in effect &&
    effect.expiresAt.kind === "endOfTurn" &&
    effect.expiresAt.combatantId === turn.actorId &&
    effect.expiresAt.round === turn.round
  );
}

function timedOutgoingConditionExpiries(
  state: BattleState,
  turn: ParticipantTurn,
): readonly TimedOutgoingEffectExpiry[] {
  return [...state.combatants.values()].flatMap((holder) => {
    const due = holder.activeEffects.filter((effect) =>
      activeEffectExpiresAtOutgoingTurn(effect, turn),
    );
    const conditions = due.filter((effect) => effect.kind === "condition");
    const speedLimits = due.filter(isSpellLethargySpeedModifier);
    const pairedConditionRefs = new Set(
      speedLimits.map(
        ({ lethargyConditionEffectRef }) => lethargyConditionEffectRef,
      ),
    );
    const holderId = holder.combatantId;
    const lethargyExpiries = speedLimits.map(
      (speed): TimedOutgoingEffectExpiry => ({
        holderId,
        effectRefs: [speed.lethargyConditionEffectRef, speed.effectRef],
      }),
    );
    const conditionExpiries = conditions
      .filter((condition) => !pairedConditionRefs.has(condition.effectRef))
      .map(
        (condition): TimedOutgoingEffectExpiry => ({
          holderId,
          effectRefs: [condition.effectRef],
        }),
      );
    return [...conditionExpiries, ...lethargyExpiries];
  });
}

type TimedOutgoingSingleEffectExpiry = {
  readonly kind:
    | "compelledBehaviorTurnEndExpiry"
    | "attackRollPenaltyTurnEndExpiry"
    | "spellAttackRiderTurnEndExpiry";
  readonly occurrenceId: BattleHoleId;
  readonly expiry: {
    readonly holderId: CombatantId;
    readonly effectRefs: readonly [BattleEffectExecutionRef];
  };
};

// SRD 5.2.1 spells.md, Command, Vicious Mockery, Chill Touch and Guiding Bolt.
function timedOutgoingSingleEffectKind(
  effect: BattleActiveEffect,
  holderId: CombatantId,
  turn: ParticipantTurn,
): TimedOutgoingSingleEffectExpiry["kind"] | undefined {
  if (!activeEffectExpiresAtOutgoingTurn(effect, turn)) return undefined;
  return Match.value(effect).pipe(
    Match.when({ kind: "compelledNextTurnBehavior" }, () =>
      holderId === turn.actorId ? "compelledBehaviorTurnEndExpiry" : undefined,
    ),
    Match.when({ kind: "nextAttackRollBySelf", mode: "disadvantage" }, () =>
      holderId === turn.actorId ? "attackRollPenaltyTurnEndExpiry" : undefined,
    ),
    Match.whenOr(
      { kind: "hitPointRegainPrevented" },
      { kind: "nextAttackRollAgainstSelf", mode: "advantage" },
      (rider) =>
        rider.sourceCombatantId === turn.actorId
          ? "spellAttackRiderTurnEndExpiry"
          : undefined,
    ),
    Match.orElse(() => undefined),
  );
}

function timedOutgoingSingleEffectExpiries(
  state: BattleState,
  turn: ParticipantTurn,
): readonly TimedOutgoingSingleEffectExpiry[] {
  return [...state.combatants.values()].flatMap((holder) =>
    holder.activeEffects.flatMap(
      (effect): readonly TimedOutgoingSingleEffectExpiry[] => {
        const kind = timedOutgoingSingleEffectKind(
          effect,
          holder.combatantId,
          turn,
        );
        if (kind === undefined) return [];
        return [
          {
            kind,
            occurrenceId: seededOutgoingEffectOccurrenceId(
              kind,
              turn,
              effect.effectRef,
            ),
            expiry: {
              holderId: holder.combatantId,
              effectRefs: [effect.effectRef],
            },
          },
        ];
      },
    ),
  );
}

function resolveTimedOutgoingEffectExpiry(
  state: BattleState,
  turn: ParticipantTurn,
  expiry: TimedOutgoingEffectExpiry,
  accepted: readonly EndTurnFillIdentity[] = [],
): Extract<SeededOutgoingEffectStep, { readonly kind: "resolved" }> {
  const holder = state.combatants.get(expiry.holderId);
  const expiring = new Set(
    holder?.activeEffects.filter(
      (effect) =>
        expiry.effectRefs.some((effectRef) => effectRef === effect.effectRef) &&
        activeEffectExpiresAtOutgoingTurn(effect, turn),
    ),
  );
  return {
    kind: "resolved",
    state:
      expiring.size === 0
        ? state
        : {
            ...state,
            combatants: expireActiveEffects(state.combatants, (effect) =>
              expiring.has(effect),
            ),
          },
    accepted,
  };
}

type TimedOutgoingIndependentExpiry =
  | {
      readonly kind: "steadyAimTurnEndExpiry";
      readonly occurrenceId: BattleHoleId;
      readonly holderId: CombatantId;
      readonly effectRefs: readonly [
        BattleEffectExecutionRef,
        ...BattleEffectExecutionRef[],
      ];
    }
  | {
      readonly kind: "ongoingFeatureTurnEndExpiry";
      readonly occurrenceId: BattleHoleId;
      readonly holderId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "creatureRevealTurnEndExpiry";
      readonly occurrenceId: BattleHoleId;
      readonly effectRef: BattleEffectExecutionRef;
      readonly holderId: CombatantId;
      readonly effectRefs: readonly [BattleEffectExecutionRef];
    }
  | {
      readonly kind: "emitterTurnEndExpiry";
      readonly occurrenceId: BattleHoleId;
      readonly effectRef: BattleEffectExecutionRef;
    };

function outgoingOngoingFeatureExpires(
  occurrence: ActiveOngoingFeatureOccurrence,
  turn: ParticipantTurn,
): boolean {
  return (
    occurrence.expiresAt.kind === "endOfTurn" &&
    occurrence.expiresAt.combatantId === turn.actorId &&
    occurrence.expiresAt.round === turn.round
  );
}

// SRD 5.2.1 classes.md, Steady Aim; rules-glossary.md, Simultaneous Effects.
function steadyAimTurnEndExpiries(
  holder: BattleCreatureState,
  turn: ParticipantTurn,
): readonly TimedOutgoingIndependentExpiry[] {
  return holder.activeEffects.flatMap(
    (speed): readonly TimedOutgoingIndependentExpiry[] => {
      if (
        speed.kind !== "speedModifier" ||
        speed.overlap.kind !== "mostRecentOnly" ||
        speed.overlap.feature !== "steadyAim" ||
        speed.sourceCombatantId !== holder.combatantId ||
        holder.combatantId !== turn.actorId ||
        !activeEffectExpiresAtOutgoingTurn(speed, turn)
      )
        return [];
      const advantage = holder.activeEffects.find(
        (effect) =>
          effect.kind === "nextAttackRollBySelf" &&
          effect.mode === "advantage" &&
          effect.sourceCombatantId === holder.combatantId &&
          effect.sourceProcedureRef === speed.sourceProcedureRef &&
          activeEffectExpiresAtOutgoingTurn(effect, turn),
      );
      return [
        {
          kind: "steadyAimTurnEndExpiry",
          occurrenceId: seededOutgoingEffectOccurrenceId(
            "steadyAimTurnEndExpiry",
            turn,
            speed.effectRef,
          ),
          holderId: holder.combatantId,
          effectRefs:
            advantage === undefined
              ? [speed.effectRef]
              : [speed.effectRef, advantage.effectRef],
        },
      ];
    },
  );
}

function timedOutgoingIndependentExpiries(
  state: BattleState,
  { actorId, round }: ParticipantTurn,
): readonly TimedOutgoingIndependentExpiry[] {
  return [
    ...[...state.combatants.values()].flatMap((holder) =>
      [...holder.activeOngoingFeatureOccurrences.entries()].flatMap(
        ([
          procedureRef,
          occurrence,
        ]): readonly TimedOutgoingIndependentExpiry[] =>
          outgoingOngoingFeatureExpires(occurrence, { actorId, round })
            ? [
                {
                  kind: "ongoingFeatureTurnEndExpiry",
                  occurrenceId: holeId(
                    JSON.stringify([
                      "ongoingFeatureTurnEndExpiry",
                      actorId,
                      round,
                      holder.combatantId,
                      procedureRef,
                    ]),
                  ),
                  holderId: holder.combatantId,
                  procedureRef,
                },
              ]
            : [],
      ),
    ),
    ...[...state.combatants.values()].flatMap((holder) =>
      steadyAimTurnEndExpiries(holder, { actorId, round }),
    ),
    ...state.lightEmitters.flatMap(
      (emitter): readonly TimedOutgoingIndependentExpiry[] => {
        if (
          emitter.expiresAt.kind !== "endOfTurn" ||
          emitter.expiresAt.combatantId !== actorId ||
          emitter.expiresAt.round !== round
        )
          return [];
        const turn = { actorId, round };
        if (
          emitter.kind === "spellLightEmitter" &&
          emitter.revealEffectRef !== undefined
        ) {
          return [
            {
              kind: "creatureRevealTurnEndExpiry",
              occurrenceId: seededOutgoingEffectOccurrenceId(
                "creatureRevealTurnEndExpiry",
                turn,
                emitter.effectRef,
              ),
              effectRef: emitter.effectRef,
              holderId: emitter.attachment.combatantId,
              effectRefs: [emitter.revealEffectRef],
            },
          ];
        }
        return [
          {
            kind: "emitterTurnEndExpiry",
            occurrenceId: seededOutgoingEffectOccurrenceId(
              "emitterTurnEndExpiry",
              turn,
              emitter.effectRef,
            ),
            effectRef: emitter.effectRef,
          },
        ];
      },
    ),
  ];
}

function applyTimedOutgoingIndependentExpiry(
  state: BattleState,
  turn: ParticipantTurn,
  expiry: TimedOutgoingIndependentExpiry,
): BattleState {
  return Match.value(expiry).pipe(
    Match.when(
      { kind: "ongoingFeatureTurnEndExpiry" },
      ({ holderId, procedureRef }) => {
        const holder = state.combatants.get(holderId);
        const occurrence =
          holder?.activeOngoingFeatureOccurrences.get(procedureRef);
        if (
          holder === undefined ||
          occurrence === undefined ||
          !outgoingOngoingFeatureExpires(occurrence, turn)
        )
          return state;
        const activeOngoingFeatureOccurrences = new Map(
          holder.activeOngoingFeatureOccurrences,
        );
        activeOngoingFeatureOccurrences.delete(procedureRef);
        return {
          ...state,
          combatants: new Map(state.combatants).set(holderId, {
            ...holder,
            activeOngoingFeatureOccurrences,
          }),
        };
      },
    ),
    Match.when(
      { kind: "steadyAimTurnEndExpiry" },
      ({ holderId, effectRefs }) => {
        const holder = state.combatants.get(holderId);
        if (holder === undefined) return state;
        const activeEffects = holder.activeEffects.filter(
          (effect) =>
            !effectRefs.includes(effect.effectRef) ||
            !activeEffectExpiresAtOutgoingTurn(effect, turn),
        );
        return {
          ...state,
          combatants: new Map(state.combatants).set(holderId, {
            ...holder,
            activeEffects,
          }),
        };
      },
    ),
    Match.whenOr(
      { kind: "emitterTurnEndExpiry" },
      { kind: "creatureRevealTurnEndExpiry" },
      (expiry) => {
        const { effectRef } = expiry;
        const afterReveal =
          expiry.kind === "creatureRevealTurnEndExpiry"
            ? resolveTimedOutgoingEffectExpiry(state, turn, expiry).state
            : state;
        return expireBattleLightEmitters(
          afterReveal,
          (emitter) =>
            emitter.effectRef === effectRef &&
            emitter.expiresAt.kind === "endOfTurn" &&
            emitter.expiresAt.combatantId === turn.actorId &&
            emitter.expiresAt.round === turn.round,
        );
      },
    ),
    Match.exhaustive,
  );
}

function seededEndTurnHasNoCompetingExpiration(
  state: BattleState,
  turn: BattleSelfRestorationChoiceHole["sourceTurn"],
  admittedExpirationRefs: readonly BattleEffectExecutionRef[],
): boolean {
  const admitted = new Set(admittedExpirationRefs);
  return (
    !outgoingLongCastMustFail(state, turn) &&
    ![...state.combatants.values()].some((actor) =>
      actor.activeEffects.some(
        (effect) =>
          !admitted.has(effect.effectRef) &&
          activeEffectExpiresAtOutgoingTurn(effect, turn),
      ),
    )
  );
}

function discoverOutgoingTurnRequests(
  state: BattleState,
  actorId: CombatantId,
  actor: BattleCreatureState | undefined,
) {
  const hitPointBudgetConditionRepeatSaveRequests =
    stagedSaveConditionPendingRepeatEffects(
      actor,
      actorId,
      state.initiative.round,
    ).map((effect) => ({
      effect,
      hole: hitPointBudgetConditionRepeatSavingThrowOutcomeHole(
        actorId,
        effect,
        state,
      ),
    }));
  const hitPointBudgetConditionRepeatSaveHoles =
    hitPointBudgetConditionRepeatSaveRequests.map((request) => request.hole);
  const conditionEndTurnSaveRequests = conditionEndTurnSaveEffects(actor).map(
    (effect) => ({
      effect,
      hole: conditionEndTurnSavingThrowOutcomeHole(actorId, effect, state),
    }),
  );
  const conditionEndTurnSaveHoles = conditionEndTurnSaveRequests.map(
    (request) => request.hole,
  );
  const conditionCountedEndTurnSaveRequests =
    conditionCountedEndTurnSaveEffects(actor).map((effect) => ({
      effect,
      hole: conditionCountedEndTurnSavingThrowOutcomeHole(
        actorId,
        effect,
        state,
      ),
    }));
  const turnConstraintEndTurnSaveRequests = turnConstraintRepeatSaveEffects(
    state,
    actor,
  ).map((effect) => ({
    effect,
    hole: turnConstraintEndTurnSavingThrowOutcomeHole(actorId, effect, state),
  }));
  const turnConstraintEndTurnSaveHoles = turnConstraintEndTurnSaveRequests.map(
    (request) => request.hole,
  );
  const abilityD20TestEndTurnSaveRequests = d20RollModeEndTurnSaveEffects(
    actor,
  ).map((effect) => ({
    effect,
    hole: d20RollModeEndTurnSavingThrowOutcomeHole(actorId, effect, state),
  }));
  const abilityD20TestEndTurnSaveHoles = abilityD20TestEndTurnSaveRequests.map(
    (request) => request.hole,
  );
  const endTurnDamageEffects = spellTurnEndDamageEffects(
    actor,
    actorId,
    state.initiative.round,
  );
  const endTurnDamageRequests = endTurnDamageEffects.map((effect) => ({
    effect,
    hole: spellTurnEndDamageRollHole(state, actorId, effect),
  }));
  const endTurnDamageHoles = endTurnDamageRequests.map(
    (request) => request.hole,
  );
  return {
    hitPointBudgetConditionRepeatSaveRequests,
    hitPointBudgetConditionRepeatSaveHoles,
    conditionEndTurnSaveRequests,
    conditionEndTurnSaveHoles,
    conditionCountedEndTurnSaveRequests,
    turnConstraintEndTurnSaveRequests,
    turnConstraintEndTurnSaveHoles,
    abilityD20TestEndTurnSaveRequests,
    abilityD20TestEndTurnSaveHoles,
    endTurnDamageRequests,
    endTurnDamageHoles,
  };
}

// The damage rolls that this turn's failed end-turn saves call for.
function failedEndTurnSaveDamageRequests(
  state: BattleState,
  actorId: CombatantId,
  saves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
) {
  const combatants = applyD20RollModeEndTurnSaveFills(
    state.combatants,
    actorId,
    saves,
  );
  return endTurnSaveOrDamageEffects(state.combatants.get(actorId))
    .filter((effect) => {
      const hole = d20RollModeEndTurnSavingThrowOutcomeHole(actorId, effect);
      return (
        d20RollModeEndTurnSavingThrowOutcomeFor(saves, hole)?.value.outcomes[0]
          ?.succeeded === false &&
        combatants
          .get(actorId)
          ?.activeEffects.some(
            (remaining) => remaining.effectRef === effect.effectRef,
          )
      );
    })
    .map((effect) => ({
      effect,
      hole: spellTurnEndDamageRollHole(state, actorId, effect),
    }));
}

function resolveEndTurnCommandForParent(
  input: EndTurnResolutionInput,
  parent: ReplayParentContinuation,
  nextTurn: LivingTurnAdvance,
): BattleResolutionResult {
  const initiative = nextTurn.initiative;
  const nextActorId = currentActing(initiative);
  const actorId = currentActorId(input.state);
  const actor = input.state.combatants.get(actorId);
  const {
    hitPointBudgetConditionRepeatSaveRequests,
    hitPointBudgetConditionRepeatSaveHoles,
    conditionEndTurnSaveRequests,
    conditionEndTurnSaveHoles,
    conditionCountedEndTurnSaveRequests,
    turnConstraintEndTurnSaveRequests,
    turnConstraintEndTurnSaveHoles,
    abilityD20TestEndTurnSaveRequests,
    abilityD20TestEndTurnSaveHoles,
    endTurnDamageRequests,
    endTurnDamageHoles,
  } = discoverOutgoingTurnRequests(input.state, actorId, actor);
  const outgoingFrontierSource = {
    actorId: nextActorId,
    round: initiative.round,
  };
  const initialHoles = [
    ...hitPointBudgetConditionRepeatSaveHoles,
    ...conditionEndTurnSaveHoles,
    ...turnConstraintEndTurnSaveHoles,
    ...abilityD20TestEndTurnSaveHoles,
    ...endTurnDamageHoles,
  ];
  const seeded = resolveSeededSelfRestorationEndTurn({
    resolution: input,
    parent,
    actor,
    sourceTurn: { actorId, round: input.state.initiative.round },
    frontierSource: outgoingFrontierSource,
    damageEffects: endTurnDamageRequests.map(({ effect }) => effect),
    repeatSaves: conditionEndTurnSaveRequests.map(({ effect }) => effect),
    countedRepeatSaves: conditionCountedEndTurnSaveRequests.map(
      ({ effect }) => effect,
    ),
    turnConstraintRepeatSaves: turnConstraintEndTurnSaveRequests.map(
      ({ effect }) => effect,
    ),
    abilityD20RollModeRepeatSaves: abilityD20TestEndTurnSaveRequests.map(
      ({ effect }) => effect,
    ),
    stagedRepeatSaves: hitPointBudgetConditionRepeatSaveRequests.map(
      ({ effect }) => effect,
    ),
  });
  if (seeded !== undefined) return seeded;
  if (
    input.fills.some(
      (fill) =>
        fill.kind === "selfRestorationChoice" ||
        fill.kind === "endTurnOccurrenceOrder",
    )
  )
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn did not issue a Self-Restoration choice.",
    );
  const savingThrowOutcomeFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    savingThrowOutcomeFills.some((fill) => fill.relationshipFacts !== undefined)
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      UNASKED_RELATIONSHIP_FACTS,
    );
  }
  /* v8 ignore stop -- @preserve */
  const hitPointBudgetConditionRepeatSaveCollection =
    collectTurnBoundaryHoleFills(
      hitPointBudgetConditionRepeatSaveRequests,
      (hole) =>
        hitPointBudgetConditionRepeatSavingThrowOutcomeFor(
          savingThrowOutcomeFills,
          hole,
        ),
    );
  const hitPointBudgetConditionRepeatSaves =
    hitPointBudgetConditionRepeatSaveCollection.resolved.map(
      ({ fill }) => fill,
    );
  const conditionEndTurnSaveCollection = collectTurnBoundaryHoleFills(
    conditionEndTurnSaveRequests,
    (hole) =>
      conditionEndTurnSavingThrowOutcomeFor(savingThrowOutcomeFills, hole),
  );
  const conditionEndTurnSaves = conditionEndTurnSaveCollection.resolved.map(
    ({ fill }) => fill,
  );
  const conditionCountedEndTurnSaveCollection = collectTurnBoundaryHoleFills(
    conditionCountedEndTurnSaveRequests,
    (hole) =>
      conditionCountedEndTurnSavingThrowOutcomeFor(
        savingThrowOutcomeFills,
        hole,
      ),
  );
  const conditionCountedEndTurnSaves =
    conditionCountedEndTurnSaveCollection.resolved.map(({ fill }) => fill);
  const turnConstraintEndTurnSaveCollection = collectTurnBoundaryHoleFills(
    turnConstraintEndTurnSaveRequests,
    (hole) =>
      turnConstraintEndTurnSavingThrowOutcomeFor(savingThrowOutcomeFills, hole),
  );
  const turnConstraintEndTurnSaves =
    turnConstraintEndTurnSaveCollection.resolved.map(({ fill }) => fill);
  const abilityD20TestEndTurnSaveCollection = collectTurnBoundaryHoleFills(
    abilityD20TestEndTurnSaveRequests,
    (hole) =>
      d20RollModeEndTurnSavingThrowOutcomeFor(savingThrowOutcomeFills, hole),
  );
  const abilityD20TestEndTurnSaves =
    abilityD20TestEndTurnSaveCollection.resolved.map(({ fill }) => fill);
  // Each answer is checked when it is sent: a wrong one kept while another
  // question is open would make every later answer wrong.
  const sentAnswerIssue =
    endTurnSaveAnswersIssue({
      actorId,
      hitPointBudgetConditionRepeat:
        hitPointBudgetConditionRepeatSaveCollection.resolved,
      condition: conditionEndTurnSaveCollection.resolved,
      countedCondition: conditionCountedEndTurnSaveCollection.resolved,
      turnConstraint: turnConstraintEndTurnSaveCollection.resolved,
      abilityD20TestRollMode: abilityD20TestEndTurnSaveCollection.resolved,
    }) ??
    endTurnDamageRollsIssue(
      input.state,
      actorId,
      collectTurnBoundaryHoleFills(endTurnDamageRequests, (hole) =>
        spellTurnEndDamageRollFor(input.fills, hole),
      ).resolved.map(({ request, fill: roll }) => ({ ...request, roll })),
      null,
    );
  if (sentAnswerIssue !== null) {
    return invalidResult(input.state, "invalidFill", sentAnswerIssue);
  }
  const missingInitialHoles = initialHoles.filter(
    (hole) => !input.fills.some((fill) => fill.holeId === hole.holeId),
  );
  if (isReadonlyArrayNonEmpty(missingInitialHoles)) {
    return endTurnAsksAgain(input, initialHoles, {
      kind: "outgoingEndTurn",
      state: input.state,
      subject: input.subject,
      endingActorId: actorId,
      sourceTurn: outgoingFrontierSource,
      holes: missingInitialHoles,
    });
  }

  const deathSavingThrowFill = input.fills.find(
    (fill) => fill.kind === "deathSavingThrow",
  );
  const rechargeRollFill = input.fills.find(
    (fill) => fill.kind === "statBlockRechargeRoll",
  );
  const concentrationSavingThrowFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    > => fill.kind === "concentrationSavingThrow",
  );
  const damageDispositionFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "attackDamageDisposition" }
    > => fill.kind === "attackDamageDisposition",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.filter((fill) => fill.kind === "deathSavingThrow").length > 1 ||
    input.fills.filter((fill) => fill.kind === "statBlockRechargeRoll").length >
      1
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn received duplicate fills for a single requested hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingEndTurnSaveHoles = firstMissingEndTurnSaveHoleFrontier({
    hitPointBudgetConditionRepeat:
      hitPointBudgetConditionRepeatSaveCollection.missingHoles,
    condition: conditionEndTurnSaveCollection.missingHoles,
    countedCondition: conditionCountedEndTurnSaveCollection.missingHoles,
    turnConstraint: turnConstraintEndTurnSaveCollection.missingHoles,
    abilityD20TestRollMode: abilityD20TestEndTurnSaveCollection.missingHoles,
  });
  const savesAsked: readonly EndTurnFillIdentity[] = [
    ...initialHoles,
    ...conditionCountedEndTurnSaveRequests.map(({ hole }) => hole),
  ];
  if (isReadonlyArrayNonEmpty(missingEndTurnSaveHoles)) {
    return endTurnAsksAgain(input, savesAsked, {
      kind: "outgoingEndTurn",
      state: input.state,
      subject: input.subject,
      endingActorId: actorId,
      sourceTurn: outgoingFrontierSource,
      holes: missingEndTurnSaveHoles,
    });
  }
  const dueEndTurnDamageRequests = [
    ...endTurnDamageRequests,
    ...failedEndTurnSaveDamageRequests(
      input.state,
      actorId,
      abilityD20TestEndTurnSaves,
    ),
  ];
  const endTurnDamageRollCollection = collectTurnBoundaryHoleFills(
    dueEndTurnDamageRequests,
    (hole) => spellTurnEndDamageRollFor(input.fills, hole),
  );
  const endTurnDamageRolls = endTurnDamageRollCollection.resolved.map(
    ({ fill }) => fill,
  );
  const endTurnDamageRollRequests = endTurnDamageRollCollection.resolved.map(
    ({ request, fill: roll }) => ({ ...request, roll }),
  );
  const endTurnDamage = endTurnDamageOccurrences(
    input.state,
    actor,
    endTurnDamageRollRequests,
    input.fills,
  );
  // A wrong die is refused while other dice are still to ask: kept, it would
  // make every later answer wrong.
  const endTurnDamageRollIssue = endTurnDamageRollsIssue(
    input.state,
    actorId,
    endTurnDamageRollRequests,
    endTurnDamage.reductionIssue,
  );
  if (endTurnDamageRollIssue !== null) {
    return invalidResult(input.state, "invalidFill", endTurnDamageRollIssue);
  }
  const missingTurnBoundaryDamageHoles =
    firstMissingTurnBoundaryDamageHoleFrontier({
      endTurn: [
        ...endTurnDamageRollCollection.missingHoles,
        ...endTurnDamage.missingReductionHoles,
      ],
      startTurn: [],
    });
  const damageAsked: readonly EndTurnFillIdentity[] = [
    ...savesAsked,
    ...dueEndTurnDamageRequests.map(({ hole }) => hole),
    ...endTurnDamage.askedReductionHoles,
  ];
  if (isReadonlyArrayNonEmpty(missingTurnBoundaryDamageHoles)) {
    return endTurnAsksAgain(input, damageAsked, {
      kind: "outgoingEndTurn",
      state: input.state,
      subject: input.subject,
      endingActorId: actorId,
      sourceTurn: outgoingFrontierSource,
      holes: missingTurnBoundaryDamageHoles,
    });
  }
  const turnBoundaryDamageHoleIds = new Set<BattleHoleId>(
    dueEndTurnDamageRequests.map(({ hole }) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.filter(
      (fill) =>
        fill.kind === "rolledDice" &&
        turnBoundaryDamageHoleIds.has(fill.holeId),
    ).length !== endTurnDamageRolls.length
  ) {
    return invalidResult(input.state, "invalidFill", DUPLICATE_END_TURN_DICE);
  }
  /* v8 ignore stop -- @preserve */
  const damageOccurrences = endTurnDamage.occurrences;
  const endTurnSaveGatedConditionWithRepeatDamageRepeatSaveChecks =
    damageOccurrences.map((occurrence) => {
      const { state, target, effect, damage, damageOccurrenceKey } = occurrence;
      const { damageAmount } = damage;
      const check =
        damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
          state,
          target,
          damageAmount,
          fills: spellTurnEndDamageDownstreamFillsForRawHoles(
            effect,
            occurrence.repeatSaveHoles,
            savingThrowOutcomeFills,
          ),
          damageOccurrenceKey,
        });
      return check.tag === "invalid"
        ? check
        : {
            ...check,
            holes: spellTurnEndDamageDownstreamHoles(effect, check.holes),
          };
    });
  const invalidEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveCheck =
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaveChecks.find(
      (check) => check.tag === "invalid",
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    invalidEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveCheck?.tag ===
    "invalid"
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      invalidEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const endTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles =
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaveChecks.flatMap(
      (check) =>
        check.tag === "needsHoles" || check.tag === "ok"
          ? [...check.holes]
          : [],
    );
  const missingEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles =
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaveChecks.flatMap(
      (check) => (check.tag === "needsHoles" ? [...check.holes] : []),
    );
  const repeatSavesAsked: readonly EndTurnFillIdentity[] = [
    ...damageAsked,
    ...damageOccurrences.flatMap(({ effect, repeatSaveHoles }) =>
      spellTurnEndDamageDownstreamHoles(effect, repeatSaveHoles),
    ),
  ];
  if (
    isReadonlyArrayNonEmpty(
      missingEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
    )
  ) {
    return endTurnAsksAgain(input, repeatSavesAsked, {
      kind: "outgoingEndTurn",
      state: input.state,
      subject: input.subject,
      endingActorId: actorId,
      sourceTurn: outgoingFrontierSource,
      holes: missingEndTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
    });
  }
  const endTurnSaveGatedConditionWithRepeatDamageRepeatSaves =
    fillsMatchingHoleIds(
      savingThrowOutcomeFills,
      endTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
    );
  const savingThrowOutcomeHoleIds = new Set<BattleHoleId>(
    [
      ...hitPointBudgetConditionRepeatSaveHoles,
      ...conditionEndTurnSaveHoles,
      ...conditionCountedEndTurnSaveRequests.map((request) => request.hole),
      ...turnConstraintEndTurnSaveHoles,
      ...abilityD20TestEndTurnSaveHoles,
      ...endTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
    ].map((hole) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    savingThrowOutcomeFills.filter((fill) =>
      savingThrowOutcomeHoleIds.has(fill.holeId),
    ).length !==
    hitPointBudgetConditionRepeatSaves.length +
      conditionEndTurnSaves.length +
      conditionCountedEndTurnSaves.length +
      turnConstraintEndTurnSaves.length +
      abilityD20TestEndTurnSaves.length +
      endTurnSaveGatedConditionWithRepeatDamageRepeatSaves.length
  ) {
    return invalidResult(input.state, "invalidFill", DUPLICATE_END_TURN_SAVES);
  }
  /* v8 ignore stop -- @preserve */
  for (const fill of endTurnSaveGatedConditionWithRepeatDamageRepeatSaves) {
    const hole = endTurnSaveGatedConditionWithRepeatDamageRepeatSaveHoles.find(
      (candidate) => candidate.holeId === fill.holeId,
    );
    const validation = validateSingleTargetSavingThrowOutcome(
      fill.value,
      hole?.saveGatedConditionRepeatSave.targetId ?? actorId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (validation !== null) {
      return invalidResult(input.state, "invalidFill", validation);
    }
    /* v8 ignore stop -- @preserve */
  }
  const turnBoundaryConcentrationHoles = damageOccurrences.flatMap(
    ({ effect, concentrationHoles }) =>
      spellTurnEndDamageDownstreamHoles(effect, concentrationHoles),
  );
  const missingConcentrationHoles = turnBoundaryConcentrationHoles.filter(
    (hole) =>
      concentrationSavingThrowFillFor(concentrationSavingThrowFills, hole) ===
      undefined,
  );
  const concentrationAsked: readonly EndTurnFillIdentity[] = [
    ...repeatSavesAsked,
    ...turnBoundaryConcentrationHoles,
  ];
  if (isReadonlyArrayNonEmpty(missingConcentrationHoles)) {
    return endTurnAsksAgain(input, concentrationAsked, {
      kind: "outgoingEndTurn",
      state: input.state,
      subject: input.subject,
      endingActorId: actorId,
      sourceTurn: outgoingFrontierSource,
      holes: missingConcentrationHoles,
    });
  }
  const concentrationHoleIds = new Set<BattleHoleId>(
    turnBoundaryConcentrationHoles.map((hole) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    concentrationSavingThrowFills.filter((fill) =>
      concentrationHoleIds.has(fill.holeId),
    ).length !== turnBoundaryConcentrationHoles.length
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      DUPLICATE_END_TURN_CONCENTRATION_SAVES,
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDispositionHoles = damageOccurrences.flatMap(
    ({ effect, dispositionHoles }) =>
      spellTurnEndDamageDownstreamHoles(effect, dispositionHoles),
  );
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
    fills: fillsMatchingHoleIds(damageDispositionFills, damageDispositionHoles),
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    return invalidResult(
      input.state,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingDamageDispositionHoles = damageDispositionHoles.filter(
    (hole) =>
      damageDispositionFillFor(damageDispositionFills, hole) === undefined,
  );
  if (isReadonlyArrayNonEmpty(missingDamageDispositionHoles)) {
    return endTurnAsksAgain(
      input,
      [...concentrationAsked, ...damageDispositionHoles],
      {
        kind: "outgoingEndTurn",
        state: input.state,
        subject: input.subject,
        endingActorId: actorId,
        sourceTurn: outgoingFrontierSource,
        holes: missingDamageDispositionHoles,
      },
    );
  }
  const incomingFillIssue = validateEndTurnFixedIncomingFillIdentities(
    input.state,
    deathSavingThrowFill,
    rechargeRollFill,
  );
  if (incomingFillIssue !== undefined) return incomingFillIssue;
  const outgoing = finishOutgoingTurn({
    state: input.state,
    hitPointBudgetConditionRepeatSaves,
    conditionEndTurnSaves,
    conditionCountedEndTurnSaves,
    turnConstraintEndTurnSaves,
    abilityD20TestRollModeEndTurnSaves: abilityD20TestEndTurnSaves,
    spellTurnEndDamageRolls: endTurnDamageRolls,
    spellDamageReductionRolls: spellDamageReductionRolls(input.fills),
    endTurnSaveGatedConditionWithRepeatDamageRepeatSaves,
    concentrationSavingThrows: concentrationSavingThrowFills.filter((fill) =>
      concentrationHoleIds.has(fill.holeId),
    ),
    damageDispositions: damageDispositionFills,
  });
  const outgoingFills: EndTurnFillIdentity[] = [
    ...endTurnFillIdentities("savingThrowOutcome", savingThrowOutcomeHoleIds),
    ...endTurnFillIdentities("rolledDice", turnBoundaryDamageHoleIds),
    ...endTurnFillIdentities("rolledDice", endTurnDamage.reductionHoleIds),
    ...endTurnFillIdentities("concentrationSavingThrow", concentrationHoleIds),
    ...endTurnFillIdentities(
      "attackDamageDisposition",
      damageDispositionHoles.map((hole) => hole.holeId),
    ),
  ];
  return resolveStartTurnAfterEndTurn(input, parent, outgoing, outgoingFills);
}

/**
 * End Turn asks its open questions again. Until they are answered, nothing
 * else has been asked: an answer to a question that is not among them, or a
 * second answer to one of them, is refused when it is sent. Kept, it would make
 * the last right answer wrong.
 */
function endTurnAsksAgain(
  input: EndTurnResolutionInput,
  asked: readonly EndTurnFillIdentity[],
  frontier: Parameters<typeof turnBoundaryNeedsHolesResult>[0],
): BattleResolutionResult {
  const isAsked = (fill: BattleFill) => asked.some(acceptsEndTurnFill(fill));
  const answered = input.fills.map(({ holeId }) => holeId);
  if (!input.fills.every(isAsked))
    return invalidResult(input.state, "invalidFill", UNRELATED_END_TURN_FILL);
  return new Set(answered).size === answered.length
    ? turnBoundaryNeedsHolesResult(frontier)
    : invalidResult(input.state, "invalidFill", ANSWERED_TWICE);
}

type ResolvedEndTurnSave = {
  readonly fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
};

/** Why a save answered at End Turn is wrong. */
function endTurnSaveAnswersIssue(input: {
  readonly actorId: CombatantId;
  readonly hitPointBudgetConditionRepeat: readonly ResolvedEndTurnSave[];
  readonly condition: readonly (ResolvedEndTurnSave & {
    readonly request: {
      readonly hole: Extract<
        BattleHole,
        { readonly kind: "savingThrowOutcome" }
      >;
    };
  })[];
  readonly countedCondition: readonly ResolvedEndTurnSave[];
  readonly turnConstraint: readonly ResolvedEndTurnSave[];
  readonly abilityD20TestRollMode: readonly ResolvedEndTurnSave[];
}): string | null {
  const { actorId } = input;
  const issues = [
    ...input.hitPointBudgetConditionRepeat.map(({ fill }) =>
      validateSingleTargetSavingThrowOutcome(fill.value, actorId),
    ),
    ...input.turnConstraint.map(({ fill }) =>
      validateTurnConstraintEndTurnSavingThrowOutcome(fill.value, actorId),
    ),
    ...input.condition.map(({ fill, request }) =>
      validateConditionEndTurnSaveForHole(fill.value, actorId, request.hole),
    ),
    ...[...input.countedCondition, ...input.abilityD20TestRollMode].map(
      ({ fill }) =>
        validateConditionEndTurnSavingThrowOutcome(fill.value, actorId),
    ),
  ];
  return issues.find((issue) => issue !== null) ?? null;
}

/** Why the end-of-turn damage dice, or a Resistance die against them, are wrong. */
function endTurnDamageRollsIssue(
  state: BattleState,
  actorId: CombatantId,
  requests: readonly {
    readonly effect: SpellTurnEndDamageEffect;
    readonly roll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  }[],
  reductionIssue: string | null,
): string | null {
  return (
    laterSpellDamageRollsIssue(
      state,
      requests.map(({ effect, roll }) => ({
        damageRoll: spellTurnEndDamageRoll(effect, actorId),
        fill: roll,
      })),
    ) ?? reductionIssue
  );
}

function validateEndTurnFixedIncomingFillIdentities(
  state: BattleState,
  deathSavingThrowFill:
    | Extract<BattleFill, { kind: "deathSavingThrow" }>
    | undefined,
  rechargeRollFill:
    | Extract<BattleFill, { kind: "statBlockRechargeRoll" }>
    | undefined,
) {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    deathSavingThrowFill?.kind === "deathSavingThrow" &&
    deathSavingThrowFill.holeId !== DEATH_SAVING_THROW_HOLE_ID
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Death Saving Throw fill does not match the requested hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    rechargeRollFill?.kind === "statBlockRechargeRoll" &&
    rechargeRollFill.holeId !== STAT_BLOCK_RECHARGE_ROLL_HOLE_ID
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Stat Block Recharge roll fill does not match the requested hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
}

type EndTurnFillIdentity = Pick<BattleFill, "kind" | "holeId">;

function acceptsEndTurnFill(fill: EndTurnFillIdentity) {
  return (accepted: EndTurnFillIdentity): boolean =>
    accepted.kind === fill.kind && accepted.holeId === fill.holeId;
}

function endTurnFillIdentities(
  kind: EndTurnFillIdentity["kind"],
  holeIds: Iterable<BattleHoleId>,
): readonly EndTurnFillIdentity[] {
  return Array.from(holeIds, (holeId) => ({ kind, holeId }));
}

type EndedTurn =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ended";
      readonly state: BattleState;
      readonly acceptedFills: readonly EndTurnFillIdentity[];
    };

/**
 * The ending turn's last roll, once everything else that ends with the turn has
 * settled: the one that may take the creature to the Ethereal Plane until its
 * next turn or the end of the spell. Where nobody has a next turn, nothing is rolled.
 */
function resolveEndingTurnEtherealPhase(
  input: EndTurnResolutionInput,
  outgoing: BattleState,
  outgoingFills: readonly EndTurnFillIdentity[],
): EndedTurn {
  const endingActorId = currentActorId(input.state);
  const nextTurn = endTurnAdvance(outgoing);
  const withoutRoll: EndedTurn = {
    tag: "ended",
    state: outgoing,
    acceptedFills: outgoingFills,
  };
  if (nextTurn.tag === "noLivingParticipant") return withoutRoll;
  const phase = resolveTurnEndEtherealPhase(
    outgoing,
    { actorId: endingActorId, round: input.state.initiative.round },
    input.fills,
  );
  return Match.value(phase).pipe(
    Match.withReturnType<EndedTurn>(),
    Match.when({ tag: "notDue" }, () => withoutRoll),
    Match.when({ tag: "needsRoll" }, ({ hole }) => ({
      tag: "result",
      result: turnBoundaryNeedsHolesResult({
        kind: "outgoingEndTurn",
        state: input.state,
        subject: input.subject,
        endingActorId,
        sourceTurn: {
          actorId: currentActing(nextTurn.initiative),
          round: nextTurn.initiative.round,
        },
        holes: [hole],
      }),
    })),
    Match.when({ tag: "invalid" }, ({ message }) => ({
      tag: "result",
      result: invalidResult(input.state, "invalidFill", message),
    })),
    Match.when({ tag: "rolled" }, ({ hole, state }) => ({
      tag: "ended",
      state,
      acceptedFills: [
        ...outgoingFills,
        ...endTurnFillIdentities(hole.kind, [hole.holeId]),
      ],
    })),
    Match.exhaustive,
  );
}

/**
 * What follows the ending turn's own questions: Blink's die, then the start of
 * the next turn. An answer that nothing has asked for is refused while one of
 * these is open: without it, the battle would ask exactly the same.
 */
function resolveStartTurnAfterEndTurn(
  ...[input, parent, outgoing, outgoingFills]: Parameters<
    typeof startNextTurnAfterEndTurn
  >
): BattleResolutionResult {
  const start = (fills: readonly BattleFill[]) =>
    startNextTurnAfterEndTurn(
      { ...input, fills },
      parent,
      outgoing,
      outgoingFills,
    );
  const result = start(input.fills);
  // An area that moves or strikes as the turn starts (Cloudkill, Faithful Hound)
  // asks the same after a save against it as before, so nothing shows a stray.
  if (
    result.tag !== "needsHoles" ||
    result.frontier.kind !== "holes" ||
    input.fills.some(isStartTurnAreaFill)
  )
    return result;
  const { holes } = result.frontier;
  const asked = canonicalStructuralKey(result.frontier);
  const isStray = (fill: BattleFill, index: number) => {
    if (
      outgoingFills.some(acceptsEndTurnFill(fill)) ||
      holes.some(({ holeId }) => holeId === fill.holeId)
    )
      return false;
    const without = start(input.fills.filter((_, other) => other !== index));
    return (
      without.tag === "needsHoles" &&
      canonicalStructuralKey(without.frontier) === asked
    );
  };
  return input.fills.some(isStray)
    ? invalidResult(input.state, "invalidFill", UNRELATED_END_TURN_FILL)
    : result;
}

function startNextTurnAfterEndTurn(
  input: EndTurnResolutionInput,
  parent: ReplayParentContinuation,
  settledOutgoing: BattleState,
  settledOutgoingFills: readonly EndTurnFillIdentity[],
): BattleResolutionResult {
  const endedTurn = resolveEndingTurnEtherealPhase(
    input,
    settledOutgoing,
    settledOutgoingFills,
  );
  if (endedTurn.tag === "result") return endedTurn.result;
  const { state: outgoing, acceptedFills: outgoingFills } = endedTurn;
  const settledNextTurn = endTurnAdvance(outgoing);
  if (settledNextTurn.tag === "noLivingParticipant") {
    return input.fills.some(
      (fill) => !outgoingFills.some(acceptsEndTurnFill(fill)),
    )
      ? invalidResult(
          input.state,
          "invalidFill",
          "No living participant has a turn to start.",
        )
      : {
          tag: "resolved",
          state: outgoing,
          snapshot: snapshotBattle(outgoing),
        };
  }
  const advanced = advanceInitiative(outgoing, settledNextTurn);
  const nextSourceTurn = {
    actorId: currentActorId(advanced),
    round: advanced.initiative.round,
  };
  const rechargeRollFill = input.fills.find(
    (fill) => fill.kind === "statBlockRechargeRoll",
  );
  const rechargeError = invalidRechargeRollFill(
    input.state,
    advanced,
    rechargeRollFill,
  );
  if (rechargeError !== undefined) return rechargeError;
  const boundaryRoundDurationCohort = roundDurationCohort(
    input.state,
    settledNextTurn,
  );
  const advancedTurnState = prepareStartingTurn(advanced);
  const startTurnCohort = startTurnOccurrenceCohort({
    state: advancedTurnState,
    rootState: input.state,
    subject: input.subject,
    entry: { kind: "endTurn", endingActorId: currentActorId(input.state) },
    sourceTurn: nextSourceTurn,
    fills: input.fills,
  });
  if (startTurnCohort.tag === "result") return startTurnCohort.result;
  const startedTurn = resolveStartTurnOccurrences({
    startingTurnState: advancedTurnState,
    rootState: input.state,
    subject: input.subject,
    entry: { kind: "endTurn", endingActorId: currentActorId(input.state) },
    sourceTurn: nextSourceTurn,
    roundDurationCohort: boundaryRoundDurationCohort,
    cohort: startTurnCohort,
    fills: input.fills,
    parent,
  });
  if (startedTurn.tag === "result") return startedTurn.result;
  if (
    input.fills.some((fill) => {
      const matchesFill = acceptsEndTurnFill(fill);
      return (
        !outgoingFills.some(matchesFill) &&
        !startedTurn.acceptedFills.some(matchesFill)
      );
    })
  ) {
    return invalidResult(input.state, "invalidFill", UNRELATED_END_TURN_FILL);
  }
  const finalState = battleOnceTurnStarted(
    startedTurn.state,
    boundaryRoundDurationCohort,
  );
  return {
    tag: "resolved",
    state: finalState,
    snapshot: snapshotBattle(finalState),
  };
}

function invalidRechargeRollFill(
  rootState: BattleState,
  advanced: BattleState,
  fill:
    | Extract<BattleFill, { readonly kind: "statBlockRechargeRoll" }>
    | undefined,
): BattleResolutionResult | undefined {
  const hole = statBlockRechargeRollHole(
    advanced,
    advanced.combatants.get(currentActorId(advanced)),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fill !== undefined &&
    !statBlockRechargeRollFillMatchesHole(fill.value, hole)
  ) {
    return invalidResult(
      rootState,
      "invalidFill",
      "Stat Block Recharge roll fill must provide one d6 result for each requested target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return undefined;
}

type StartedTurn =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "started";
      readonly state: BattleState;
      readonly acceptedFills: readonly EndTurnFillIdentity[];
    };

/**
 * Resolve the starting turn's occurrence cohort in its order, on the turn as
 * `prepareStartingTurn` left it. Holes are asked against `rootState`, the
 * state the replay root started from, so an open start-turn procedure commits
 * nothing. The accepted holes include the order hole.
 */
function resolveStartTurnOccurrences(input: {
  readonly startingTurnState: BattleState;
  readonly rootState: BattleState;
  readonly subject: BattleSubject;
  readonly entry: BattleTurnStartEntry;
  readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
  readonly roundDurationCohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"];
  readonly cohort: Extract<
    StartTurnOccurrenceCohort,
    { readonly tag: "ordered" }
  >;
  readonly fills: readonly BattleFill[];
  readonly parent: ReplayParentContinuation;
}): StartedTurn {
  const ordered = resolveOrderedStartTurnOccurrences({
    state: input.startingTurnState,
    subject: input.subject,
    entry: input.entry,
    sourceTurn: input.sourceTurn,
    roundDurationCohort: input.roundDurationCohort,
    traversal: startTurnOccurrenceTraversal(
      input.cohort.handles.map(
        (handle) => startTurnOccurrenceOptionForHandle(handle).occurrenceId,
      ),
    ),
    context: {
      kind: "root",
      resultState: input.rootState,
      offeredHandles: input.cohort.handles,
    },
    fills: input.fills,
    parent: input.parent,
  });
  if (ordered.tag === "result") return ordered;
  if (
    input.fills.some(
      (fill) =>
        isStartTurnAreaFill(fill) &&
        !ordered.matchedAreaFillHoleIds.has(fill.holeId),
    )
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.rootState,
        "invalidFill",
        "A start-of-turn area fill does not belong to an applicable ordered occurrence.",
      ),
    };
  }
  return {
    tag: "started",
    state: ordered.state,
    acceptedFills: [
      ...ordered.acceptedFills,
      ...endTurnFillIdentities(
        "startTurnOccurrenceOrder",
        input.cohort.orderHoleIds,
      ),
    ],
  };
}

/** The opening turn ticks no durations: no round ends before it. */
const OPENING_TURN_ROUND_DURATION_COHORT: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"] =
  { activeEffectRefs: [], lightEmitterRefs: [] };

type StartTurnResolutionInput = BattleResolutionInput & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "startTurn" }
  >;
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
};

/**
 * Start the battle's opening turn. The first participant's turn starts from
 * battle start, with no earlier actor, through the same start of turn End
 * Turn runs for every later turn: no outgoing work, no round advance and no
 * duration tick.
 */
export function resolveStartTurnCommand(
  input: StartTurnResolutionInput,
): BattleResolutionResult {
  const parent = replayParentContinuationFor(input);
  const result = resolveStartTurnCommandForParent(input, parent);
  return input.replayParentPosition === undefined
    ? projectReplayChildResult(parent, result)
    : result;
}

function resolveStartTurnCommandForParent(
  input: StartTurnResolutionInput,
  parent: ReplayParentContinuation,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.some((fill) => !isEndTurnFillKind(fill.kind))) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Start Turn does not accept battle fills for unrelated subjects.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.replayParentPosition !== undefined) {
    return resolveStartTurnSaveDamageResume({
      resolution: input,
      parent,
      checkpoint: input.replayParentPosition,
    });
  }
  const actorId = currentActorId(input.state);
  if (!pendingStartTurnMatches(input, actorId)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Only the current actor's turn that has not started yet can start.",
    );
  }
  const entry = { kind: "battleStart" } as const;
  const roundDuration = pendingRoundDurationCohort(input.state);
  const sourceTurn = { actorId, round: input.state.initiative.round };
  const startingTurnState = prepareStartingTurn(input.state);
  const cohort = startTurnOccurrenceCohort({
    state: startingTurnState,
    rootState: input.state,
    subject: input.subject,
    entry,
    sourceTurn,
    fills: input.fills,
  });
  if (cohort.tag === "result") return cohort.result;
  const startedTurn = resolveStartTurnOccurrences({
    startingTurnState,
    rootState: input.state,
    subject: input.subject,
    entry,
    sourceTurn,
    roundDurationCohort: roundDuration,
    cohort,
    fills: input.fills,
    parent,
  });
  if (startedTurn.tag === "result") return startedTurn.result;
  if (
    input.fills.some(
      (fill) => !startedTurn.acceptedFills.some(acceptsEndTurnFill(fill)),
    )
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Start Turn received a fill unrelated to its start-turn holes.",
    );
  }
  const finalState = battleOnceTurnStarted(startedTurn.state, roundDuration);
  return {
    tag: "resolved",
    state: finalState,
    snapshot: snapshotBattle(finalState),
  };
}

function pendingStartTurnMatches(
  input: StartTurnResolutionInput,
  actorId: CombatantId,
): boolean {
  return (
    input.state.currentTurnStart !== "started" &&
    input.subject.actorId === actorId &&
    !participantTakesNoTurns(input.state, actorId)
  );
}

function pendingRoundDurationCohort(state: BattleState) {
  return typeof state.currentTurnStart === "object"
    ? state.currentTurnStart.roundDurationCohort
    : OPENING_TURN_ROUND_DURATION_COHORT;
}

const END_TURN_FILL_KINDS = [
  "selfRestorationChoice",
  "endTurnOccurrenceOrder",
  "attackDamageDisposition",
  "persistentAreaSourceTurnTranslation",
  "persistentAreaSourceTurnStrike",
  "startTurnOccurrenceOrder",
  "temporaryHitPointChoice",
  "turnStartHeroicInspirationChoice",
  "concentrationSavingThrow",
  "deathSavingThrow",
  "rolledDice",
  "savingThrowOutcome",
  "statBlockRechargeRoll",
] as const satisfies ReadonlyArray<BattleFill["kind"]>;

const END_TURN_FILL_KIND_SET: ReadonlySet<BattleFill["kind"]> = new Set(
  END_TURN_FILL_KINDS,
);

export function isEndTurnFillKind(kind: BattleFill["kind"]): boolean {
  return END_TURN_FILL_KIND_SET.has(kind);
}

export function statBlockRechargeRollFillMatchesHole(
  value: readonly BattleStatBlockRechargeRollResult[],
  rechargeHole: BattleStatBlockRechargeRollHole | null,
): boolean {
  if (rechargeHole === null) return value.length === 0;
  if (value.length !== rechargeHole.rechargeTargets.length) return false;

  const matchedTargetIndexes = new Set<number>();
  for (const result of value) {
    const targetIndex = rechargeHole.rechargeTargets.findIndex(
      (target, index) =>
        !matchedTargetIndexes.has(index) && target === result.target,
    );
    if (targetIndex === -1) return false;
    matchedTargetIndexes.add(targetIndex);
  }
  return true;
}

function resetStartOfTurnCombatant(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleCreatureState {
  const resetCombatant = {
    ...creatureWithTrueFormTurnStarted(combatant),
    dodging: false,
    reactionAvailable: true,
    movementSpentFeet: movementFeet(0),
    attackRollMissToHitReplacementsUsedSinceTurnStart: [],
  };
  const wildShape = activeDruidWildShape(state, resetCombatant);
  if (wildShape !== null) {
    return refreshActiveDruidWildShapeStartTurnExecution(state, resetCombatant);
  }
  if (resetCombatant.origin.kind !== "statBlock") {
    return resetCombatant;
  }
  return {
    ...resetCombatant,
    origin: {
      ...resetCombatant.origin,
      execution: refreshStatBlockStartTurnExecution(
        resetCombatant.origin.execution,
      ),
    },
  };
}

function resetPerTurnCharacterResources(
  combatant: BattleCreatureState,
): BattleCreatureState {
  if (combatant.origin.kind !== "character") {
    return combatant;
  }

  return {
    ...combatant,
    origin: {
      ...combatant.origin,
      resources: combatant.origin.resources.map((resource) =>
        characterBattleResourceIsUseCount(resource)
          ? { ...resource, usedThisTurn: false }
          : resource,
      ),
    },
  };
}
