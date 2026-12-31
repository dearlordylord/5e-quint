import {
  executeCompelledBehavior,
  type OwnedCompelledMovementCaller,
} from "./compelled-movement-execution.ts";
import { paidAttackBurstCast } from "./attack-burst-progress.ts";
import { resolveWithFrightenedRollQualification } from "./frightened-roll-qualification.ts";
import {
  continueWithObjectOutcomes,
  stateWithCurrentInterruptFrame,
} from "./retained-object-outcomes.ts";
import {
  awayFromBattlefieldFillIssue,
  awayFromBattlefieldSubjectIssue,
  combatantIsAwayFromBattlefield,
} from "./away-from-battlefield.ts";
import { mistCloudFormSubjectIssue } from "./mist-cloud-form.ts";
import {
  resolveEndMistCloudForm,
  resolveEndMistCloudFormWithBonusAction,
} from "./mist-cloud-form-action.ts";
import {
  enclosingBarrierFillIssue,
  enclosingBarrierSubjectIssue,
} from "./enclosing-barrier-acts.ts";
import { resolveRollEnclosingBarrier } from "./enclosing-barrier-roll.ts";
import { castResultWithSpellDamageRollAbilityModifierUses } from "./spell-damage-roll-ability-modifier-uses.ts";
import { answersWeaponAttackDamageRollHole } from "./attack-damage-apply.ts";
import {
  breakBattleConcentration,
  combatantIsIncapacitated,
} from "./damage-apply.ts";
import { resolveHeldPotion } from "./held-potion.ts";
import { resolveHeldItemChargeActivation } from "./held-item-charge-activation.ts";
import type { BattleObserverSenses } from "../battle-state-execution.ts";
export { interruptedProcedureSubject } from "./subject-continuation-phase.ts";
import { resolveLongCastingCommand } from "./long-casting-lifecycle.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.retaliation-reaction-attack
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-conjure-woodland-beings-moving-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-transformation-mode
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard spell.invocation-spike-growth-movement-hazard spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-granted-action
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-action-interdiction
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LEVITATED_CREATURE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_ACTION_INTERDICTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-flaming-sphere-hazard-ram
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.monk-focus-battle-options
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike-option-grant
// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-after-hit-damage-illumination spell.invocation-after-hit-timed-damage-save spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-command-approach-route spell.invocation-command-drop-held-object spell.invocation-command-flee-route spell.invocation-command-halt-grovel spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.invocation-feather-fall-mitigation spell.invocation-mirror-image-hit-interception spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-counterspell spell.reaction-hellish-rebuke spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_GRANTED_ACTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.FEATHER_FALL_MITIGATION_LIFECYCLE BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner CHARACTER.LIFECYCLE.LAYER_PROJECTION BATTLE.COMPOSITION.REDUCER_SPINE_CONTRACT BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.multiattack
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MULTIATTACK

import { Match } from "effect";
import {
  resolveCreatureTypeWardedAreaCrossingSave,
  resolveCreatureTypeWardedAreaOccupantsReport,
  isCreatureTypeWardedAreaCrossingSaveSubject,
} from "./creature-type-warded-area-commands.ts";
import { resolveSoundlessAreaOccupantsReport } from "./soundless-area-report.ts";
import { resolveEmanationAuraMembersReport } from "./emanation-aura-report.ts";
import { resolveLightExposureReport } from "./light-exposure-report.ts";
import { resolveReportReadyTriggerCommand } from "./ready-trigger.ts";
import { optionalProperty } from "../optional-property.ts";

import {
  resolveFallDamageLandingSubject,
  resolveGrantedFlightEndSubject,
} from "./environmental-fall-procedures.ts";
import {
  currentInterruptCheckpoint,
  currentInterruptFrame,
  isActiveInterruptSubject,
  snapshotBattle,
} from "./battle-snapshot.ts";
import { resolveMeleeHitRetaliatoryDamage } from "./melee-hit-retaliatory-damage.ts";
import { withEndedOngoingFeatureFlightFallCleanup } from "./ended-ongoing-feature-flight-fall-cleanup.ts";
export {
  attackDamageContinuationConcentrationFrame,
  interruptCheckpointFrame,
  interruptChoices,
  interruptWindowProgress,
  interruptedProcedureReplaysItsAct,
  maybeOpenInterruptWindow,
  maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices,
  openAfterDamageSequenceInterruptWindow,
  openBattleInterruptWindow,
  opportunityAttackReactionChoices,
  readiedMovementReactionChoices,
  readiedSpellReactionChoices,
  retaliationReactionAttackChoices,
  spendReaction,
  type BattleInterruptWindowProgress,
  type BattleOpenedInterruptWindowResult,
} from "./interrupt-execution.ts";
export {
  battleSnapshotProjection,
  battleTurnSnapshot,
  currentInterruptCheckpoint,
  currentInterruptFrame,
  interruptDecisionHole,
  interruptTriggerLabel,
  interruptDecisionFrontier,
  snapshotBattle,
  unofferedEligibleResponders,
} from "./battle-snapshot.ts";
import {
  isCharacterExtraAttackSubject,
  sameBattleSubject,
  type CharacterExtraAttackSubjectShape,
  type BattleSubject,
  type BattleSubjectAction,
  type BattleInterruptSubject,
  type ActionHideSubject,
  type ActionSearchSubject,
} from "../battle-subjects.ts";
import { CombatantId } from "../identity.ts";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { currentActorId } from "./creature-state-leaves.ts";
import { endTurnAdvance } from "./turn-order-advance.ts";
import {
  battleSubjectActorId,
  combatantCanTakeActions,
  isLegendaryAttackSubject,
  normalizeEarlyEndedOngoingFeatures,
  statBlockLegendaryActionWindowIsOpen,
} from "./creature-state-execution.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { resolveWeaponBoltThrow } from "./thrown-weapon-bolt-resolution.ts";
import { resolveWornItemChargeThrow } from "./worn-item-detonation.ts";
import { consumeOrCloseLegendaryActionWindow } from "./legendary-action-window.ts";
import {
  CompanionLifecycleProcedureExecution,
  resolveCompanionLifecycleSubject,
  resolveSpawnedCompanionSharedSensesSubject,
  resolveSpawnedCompanionTouchSpellSubject,
} from "./companion-lifecycle-procedures.ts";
import {
  type AdmittedReplayContinuationSubject,
  ReplayContinuationExecution,
} from "./replay-continuation.ts";
import {
  InterruptContinuationExecution,
  resolveActiveInterruptContinuation,
  resolveInterruptContinuation,
} from "./interrupt-continuation.ts";
import {
  type AdmittedActiveInterruptProcedure,
  completeResolvedActiveInterruptForSubject,
  InterruptLifecycleExecution,
  resolveActiveInterruptProcedure,
  resolveInterruptLifecycleDecision,
} from "./interrupt-lifecycle.ts";
import { resolveCastTriggeredReactionSpellCommand } from "./triggered-reaction-spell-procedures.ts";
import { resolveRetaliationDamage } from "./storms-thunder.ts";
import {
  resolveControlledVerticalSuspensionAltitudeControlCommand,
  resolveReplaceSelfTransformationModeCommand,
} from "./active-spell-control-procedures.ts";
import {
  resolveDisperseTranslatingPersistentAreaCommand,
  resolveDispersePersistentAreaCommand,
  resolveLinkedDefenseResistanceDamageShareSeparationCommand,
} from "./spell-effect-cleanup-procedures.ts";
import {
  resolveCreatureTypeProtectionConditionAttemptCommand,
  resolveCreatureTypeProtectionPossessionAttemptCommand,
  resolveProtectionRelevantEffectSaveCommand,
} from "./protection-charm-procedures.ts";
import { resolveD20TestRerollFills } from "./d20-test-reroll-fills.ts";
import { invalidResult } from "./result-helpers.ts";
import { battleReducerRouteForInterrupt } from "./interrupt-route-projection.ts";
import { battleReducerRouteForResolution } from "./reducer-route.ts";
import {
  magicSuppressionInterdictionMessage,
  battleSubjectInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-action-interdiction.ts";
import type { SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
import {
  currentActorHasOpenStatBlockMultiattackDispatch,
  subjectAllowedDuringStatBlockMultiattackDispatch,
  isStatBlockBattleCreatureState,
} from "./battle-discovery.ts";
import {
  resolveBonusActionDashSpellAct,
  resolveBonusActionSpellAct,
  resolveSpellAct,
} from "./spells-resolve.ts";
import { resolveReleaseSpellCreatedHeldObjectCommand } from "./spells-resolve-release.ts";
import { resolveGrantedAreaSaveDamageActionCommand } from "./granted-area-save-damage.ts";
import { resolveCompleteSuggestedActivity } from "./suggested-activity.ts";
import type { BattleAttackRouteResolvers } from "./attack-resolvers.ts";
import {
  resolveBonusActionDash,
  resolveBonusActionDisengage,
  resolveDash,
  resolveDisengage,
  resolveDodge,
  resolveEscapeGrapple,
  resolveEscapeSpellRestraint,
  resolveGrappleWithWeaponChange,
  resolveHelpAttack,
  resolveHide,
  resolveMultiattack,
  resolveReady,
  resolveReleaseGrappleCommand,
  resolveSearch,
  resolveShakeAwakeFromSaveGatedAreaControl,
  resolveShakeAwakeFromHitPointBudgetCondition,
  resolveShoveWithWeaponChange,
  resolveStatBlockBonusActionOption,
} from "./attack-resolution.ts";
import {
  resolveEndBurningForEnvironment,
  resolveExtinguishFire,
} from "./extinguish-fire.ts";
import {
  resolveDetachMonster,
  resolveEndAttachment,
} from "./detach-monster.ts";
import { resolveDealPhantasmDamage } from "./phantasm.ts";
import {
  resolveIllusoryImageDiscernersReport,
  resolveMoveIllusoryImage,
} from "./illusory-image-commands.ts";
import {
  resolveStudyIllusoryImage,
  resolveStudyPhantasm,
} from "./study-illusion.ts";
import { resolveStanchWound } from "./stanch-wound.ts";
import { resolveHelpAbilityCheck } from "./help-ability-check.ts";
import {
  statBlockBonusActionOptionBindings,
  statBlockMultiattackBindings,
  statBlockProcedureResourcesAvailable,
} from "../stat-block-execution-state.ts";
import {
  resolveAttackActionOffHandAttack,
  resolveMartialArtsBonusUnarmedStrike,
  resolveOffHandAttack,
} from "./attack-offhand.ts";
import {
  resolveReleaseReadiedActionCommand,
  resolveReleaseReadiedMovementCommand,
  resolveReleaseReadiedSpellCommand,
} from "./readied-release.ts";
import { isCompelledBehaviorFollowUpSubject } from "./compelled-behavior-follow-up.ts";
import {
  pendingCompelledBehaviorObligationIssue,
  resolveCompelledHaltEndTurn,
} from "./compelled-behavior-procedures.ts";
import { turnSuppressionIssue } from "./compelled-behavior-halt.ts";
import {
  isFallSaveSubject,
  mountedCombatSubjectIssue,
} from "./mounted-combat.ts";
import {
  isMountedCombatSubject,
  resolveMountedCombat,
  resolveSaveToStayMounted,
  type MountedCombatSubject,
} from "./mounted-combat-procedures.ts";
import {
  isSharedHealingSubject,
  resolveSharedHealing,
  sharedHealingSubjectIssue,
} from "./shared-spell-healing.ts";
import {
  isStatBlockBonusActionSubject,
  resolveStatBlockBonusActionEffect,
  type StatBlockBonusActionSubject,
} from "./stat-block-bonus-action-effects.ts";
import { pendingDirectedMoveObligationIssue } from "./directed-move-discovery.ts";
import {
  isHeldItemDestructionRollSubject,
  owedDestructionRollIssue,
  resolveHeldItemDestructionRoll,
} from "./held-item-spell-destruction.ts";
import {
  type DirectedMoveSubject,
  isDirectedMoveSubject,
  resolveDirectedMoveSubject,
} from "./directed-move-procedures.ts";
import {
  isMovementProcedureSubject,
  resolveMovementProcedure,
} from "./movement-procedures.ts";
import {
  isChangeWeaponAfterAttackSubject,
  resolveChangeWeaponAfterAttack,
} from "./attack-weapon-change.ts";
import {
  isStartTurnSubject,
  isTurnBoundarySubject,
  type TurnBoundarySubject,
} from "./reducer-route-subject-query.ts";
import {
  isObjectInteractionSubject,
  resolveObjectInteraction,
} from "./object-interaction.ts";
import {
  isWeaponGripChangeSubject,
  resolveWeaponGripChange,
  type WeaponGripChangeSubject,
} from "./weapon-grip.ts";
import {
  isSpellSlotFeatureUseExchangeSubject,
  resolveSpellSlotFeatureUseExchange,
  type SpellSlotFeatureUseExchangeSubject,
} from "./spell-slot-feature-use-exchange.ts";
import {
  resolveEndTurnCommand,
  resolveDelegatedEndTurnCommand,
  resolveStartTurnCommand,
} from "./turn-boundary-lifecycle.ts";
import {
  isPersistentSpatialSpellProcedureSubject,
  isPersistentAreaSubjectAllowedOutsideCurrentActorTurn,
  resolvePersistentSpatialSpellProcedureCommand,
} from "./persistent-spatial-spell-procedures.ts";
import { resolveEndConcentrationCommand } from "./concentration-procedures.ts";
import { resolveEndOngoingFeatureCommand } from "./ongoing-feature-dismissal.ts";
import {
  resolveDruidWildShapeUnitFeature,
  resolveUnitFeature,
  resolveUnitFeatureHeldWeaponActivation,
} from "./unit-features.ts";
import { resolveMonkFocusOption } from "./monk-focus.ts";
import { resolveOpportunityAttackCommand } from "./opportunity-attacks.ts";
import type {
  AdmittedBattleResolutionInput,
  AdmittedBonusActionStandardActionBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleFill,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleMeleeHitRetaliatoryDamageFrame,
  BattleState,
} from "../battle-state-execution.ts";
import { bonusActionDashTemporaryHitPointsProfilesForActor } from "./hole-helpers.ts";
import { admitBattleResolutionInput } from "./resolution-admission.ts";
import { stateWithAcceptedThrowInHand } from "./thrown-weapon-release.ts";
import { battleSubjectActionEligibilityIssue } from "./action-eligibility.ts";
import {
  creatureWithoutOrdersSubjectIssue,
  resolveOrderSummonedCreatures,
} from "./summoned-creature-orders.ts";
import { rolledTurnBehaviorSuppressionIssue } from "./rolled-turn-behavior-suppression.ts";

type ResolveBattleSubjectInternalOptions = {
  readonly executionRegistry: SpellProcedureExecutionRegistry;
  readonly attackResolvers: BattleAttackRouteResolvers;
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
  readonly readiedActionActorId?: CombatantId;
  readonly settledAttackHitContinuation?: AdmittedReplayContinuationSubject;
  readonly movementCaller?: OwnedCompelledMovementCaller;
};

type OwnEffectEndingCommandSubject =
  | Parameters<typeof resolveEndConcentrationCommand>[0]["subject"]
  | Parameters<typeof resolveEndOngoingFeatureCommand>[0]["subject"]
  | Parameters<typeof resolveEndMistCloudFormWithBonusAction>[0]["subject"];

/**
 * The fills whose modifiers a cast records for its casting: a weapon attack's
 * damage roll the spell hosts (True Strike's) records its spell rolls' uses
 * for their own castings.
 */
function spellOwnDamageRollFills(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  return fills.filter((fill) => !answersWeaponAttackDamageRollHole(fill));
}

/**
 * A creature ending its own Concentration or ongoing feature with no action, or
 * the form a potion gave it with a Bonus Action.
 */
function isOwnEffectEndingCommandSubject(
  subject: BattleSubject,
): subject is OwnEffectEndingCommandSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "endConcentration" ||
      subject.command === "endOngoingFeature" ||
      subject.command === "endMistCloudFormWithBonusAction")
  );
}

type TableReportedEffectEndSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command:
      | "linkedDefenseResistanceDamageShareSeparation"
      | "completeSuggestedActivity";
  }
>;

/** Whether the table reports what ends an effect: a distance, or a deed done. */
function isTableReportedEffectEndSubject(
  subject: BattleSubject,
): subject is TableReportedEffectEndSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "linkedDefenseResistanceDamageShareSeparation" ||
      subject.command === "completeSuggestedActivity")
  );
}

function resolveTableReportedEffectEnd(
  input: AdmittedBattleResolutionInput,
  subject: TableReportedEffectEndSubject,
): BattleResolutionResult {
  return subject.command === "completeSuggestedActivity"
    ? resolveCompleteSuggestedActivity({ ...input, subject })
    : resolveLinkedDefenseResistanceDamageShareSeparationCommand({
        ...input,
        subject,
      });
}

function resolveOwnEffectEndingCommand(
  input: AdmittedBattleResolutionInput,
  subject: OwnEffectEndingCommandSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.when({ command: "endConcentration" }, (endConcentration) =>
      resolveEndConcentrationCommand({ ...input, subject: endConcentration }),
    ),
    Match.when({ command: "endOngoingFeature" }, (endOngoingFeature) =>
      resolveEndOngoingFeatureCommand({ ...input, subject: endOngoingFeature }),
    ),
    Match.when({ command: "endMistCloudFormWithBonusAction" }, (endForm) =>
      resolveEndMistCloudFormWithBonusAction({ ...input, subject: endForm }),
    ),
    Match.exhaustive,
  );
}

/** Help's two options, Assist an Attack Roll and Assist an Ability Check. */
const HELP_ACTIONS = [
  "helpAttack",
  "helpAbilityCheck",
] as const satisfies readonly BattleSubjectAction[];

type HelpActionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "action";
    readonly action: (typeof HELP_ACTIONS)[number];
  }
>;

function isHelpActionSubject(
  subject: BattleSubject,
): subject is HelpActionSubject {
  return (
    subject.tag === "action" &&
    HELP_ACTIONS.some((action) => action === subject.action)
  );
}

function resolveHelpAction(
  input: AdmittedBattleResolutionInput,
  subject: HelpActionSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.when({ action: "helpAttack" }, (helpAttack) =>
      resolveHelpAttack({ ...input, subject: helpAttack }),
    ),
    Match.when({ action: "helpAbilityCheck" }, (helpAbilityCheck) =>
      resolveHelpAbilityCheck({ ...input, subject: helpAbilityCheck }),
    ),
    Match.exhaustive,
  );
}

/** The actions that can end an effect, or what it does to the actor. */
const ACTIVE_EFFECT_ENDING_ACTIONS = [
  "escapeSpellRestraint",
  "shakeAwakeFromStagedCondition",
  "shakeAwakeFromAreaControl",
  "stanchWound",
  "studyPhantasm",
  "studyIllusoryImage",
  "detachCreature",
  "extinguishFire",
  "endMistCloudForm",
  "rollEnclosingBarrier",
] as const;

/**
 * What the table can rule that wind, water or the like has ended, or a push or
 * teleportation for a monster attached to a creature.
 */
const COMMANDS_FOR_WHAT_ENVIRONMENT_ENDS = [
  "endPersistentAreaTraitForEnvironment",
  "endBurningForEnvironment",
  "endAttachment",
  "endPersistentAreaSaveDamageForEnvironment",
] as const;

type EndedByEnvironmentSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof COMMANDS_FOR_WHAT_ENVIRONMENT_ENDS)[number];
  }
>;

function isEndedByEnvironmentSubject(
  subject: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): subject is EndedByEnvironmentSubject {
  return COMMANDS_FOR_WHAT_ENVIRONMENT_ENDS.some(
    (command) => command === subject.command,
  );
}

function resolveEndedByEnvironment(
  input: AdmittedBattleResolutionInput,
  subject: EndedByEnvironmentSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.when(
      { command: "endPersistentAreaTraitForEnvironment" },
      (areaTrait) =>
        resolveDispersePersistentAreaCommand({
          ...input,
          subject: areaTrait,
        }),
    ),
    Match.when({ command: "endBurningForEnvironment" }, (burning) =>
      resolveEndBurningForEnvironment({ ...input, subject: burning }),
    ),
    Match.when({ command: "endAttachment" }, (attachment) =>
      resolveEndAttachment({ ...input, subject: attachment }),
    ),
    Match.when(
      { command: "endPersistentAreaSaveDamageForEnvironment" },
      (area) =>
        resolveDisperseTranslatingPersistentAreaCommand({
          ...input,
          subject: area,
        }),
    ),
    Match.exhaustive,
  );
}

type ActiveEffectEndingActionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "action";
    readonly action: (typeof ACTIVE_EFFECT_ENDING_ACTIONS)[number];
  }
>;

function isActiveEffectEndingActionSubject(
  subject: BattleSubject,
): subject is ActiveEffectEndingActionSubject {
  return (
    subject.tag === "action" &&
    ACTIVE_EFFECT_ENDING_ACTIONS.some((action) => action === subject.action)
  );
}

function resolveActiveEffectEndingAction(
  input: AdmittedBattleResolutionInput,
  subject: ActiveEffectEndingActionSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.when({ action: "escapeSpellRestraint" }, (escape) =>
      resolveEscapeSpellRestraint({ ...input, subject: escape }),
    ),
    Match.when({ action: "shakeAwakeFromStagedCondition" }, (shake) =>
      resolveShakeAwakeFromHitPointBudgetCondition({
        ...input,
        subject: shake,
      }),
    ),
    Match.when({ action: "shakeAwakeFromAreaControl" }, (shake) =>
      resolveShakeAwakeFromSaveGatedAreaControl({ ...input, subject: shake }),
    ),
    Match.when({ action: "stanchWound" }, (stanch) =>
      resolveStanchWound({ ...input, subject: stanch }),
    ),
    Match.when({ action: "studyPhantasm" }, (study) =>
      resolveStudyPhantasm({ ...input, subject: study }),
    ),
    Match.when({ action: "studyIllusoryImage" }, (study) =>
      resolveStudyIllusoryImage({ ...input, subject: study }),
    ),
    Match.when({ action: "detachCreature" }, (detach) =>
      resolveDetachMonster({ ...input, subject: detach }),
    ),
    Match.when({ action: "extinguishFire" }, (extinguish) =>
      resolveExtinguishFire({ ...input, subject: extinguish }),
    ),
    Match.when({ action: "endMistCloudForm" }, (end) =>
      resolveEndMistCloudForm({ ...input, subject: end }),
    ),
    Match.when({ action: "rollEnclosingBarrier" }, (roll) =>
      resolveRollEnclosingBarrier({ ...input, subject: roll }),
    ),
    Match.exhaustive,
  );
}

function isLongCastingCommandSubject(
  subject: BattleSubject,
): subject is Parameters<typeof resolveLongCastingCommand>[0]["subject"] {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "startSpellCasting" ||
      subject.command === "continueSpellCasting")
  );
}

export function resolveAdmittedBattleSubject(
  input: AdmittedBattleResolutionInput,
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  interruptRouteOptions: BattleInterruptRouteOptions = {},
  movementCaller?: OwnedCompelledMovementCaller,
): BattleResolutionResult {
  return resolveBattleSubjectInternal(input, {
    executionRegistry,
    attackResolvers,
    interruptRouteOptions,
    ...optionalProperty("movementCaller", movementCaller),
  });
}

/**
 * The result of a subject that went on by itself. If it was a Reaction, what it
 * interrupted goes on as well.
 */
export function resolveContinuedSubjectCompletion(input: {
  readonly result: BattleResolutionResult;
  readonly subject: BattleSubject;
  readonly executionRegistry: SpellProcedureExecutionRegistry;
  readonly attackResolvers: BattleAttackRouteResolvers;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  return completeResolvedActiveInterruptForSubject(
    input.result,
    interruptLifecycleExecution(
      input.executionRegistry,
      input.attackResolvers,
      input.battleObserverSenses,
    ),
    input.subject,
  );
}

export function resolveAdmittedReplayContinuationSubject(
  admitted: AdmittedReplayContinuationSubject,
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleObserverSenses?: BattleObserverSenses,
  movementCaller?: OwnedCompelledMovementCaller,
): BattleResolutionResult {
  return withoutConcentrationOfIncapacitated(
    admitted.input.state,
    resolveBattleSubjectInternal(
      {
        ...admitted.input,
        ...optionalProperty("battleObserverSenses", battleObserverSenses),
      },
      {
        executionRegistry,
        attackResolvers,
        interruptRouteOptions: admitted.interruptRouteOptions,
        ...optionalProperty("movementCaller", movementCaller),
        ...optionalProperty(
          "settledAttackHitContinuation",
          admitted.interruptRouteOptions.attackHitOrderProgress === undefined
            ? undefined
            : admitted,
        ),
      },
    ),
  );
}

/**
 * A spell that goes on after its caster dropped (ASSUMPTIONS.md A190) can start
 * Concentration that the drop has broken, even if the spell then wakes the
 * caster. It ends once the spell is done, not before a window that the spell
 * replays from.
 */
function withoutConcentrationOfIncapacitated(
  resumedFrom: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag === "invalid" || !interruptedProcedureIsDone(result))
    return result;
  const state = [...result.state.combatants.values()]
    .filter(
      ({ combatantId, concentration }) =>
        concentration !== null &&
        [resumedFrom, result.state].some((battle) =>
          combatantIsIncapacitated(battle, combatantId),
        ),
    )
    .map(({ combatantId }) => combatantId)
    .reduce(breakBattleConcentration, result.state);
  return state === result.state
    ? result
    : { ...result, state, snapshot: snapshotBattle(state) };
}

/** Whether nothing of the procedure is left, or only the Reactions to it. */
function interruptedProcedureIsDone(
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
): boolean {
  if (result.tag === "resolved") return true;
  const window = currentInterruptCheckpoint(result.state);
  return (
    result.frontier.kind === "interruptDecision" &&
    window !== null &&
    window.continuation.kind !== "replay"
  );
}

function resolveAdmittedActiveInterruptSubject(
  admitted: AdmittedActiveInterruptProcedure,
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleObserverSenses?: BattleObserverSenses,
  movementCaller?: OwnedCompelledMovementCaller,
): BattleResolutionResult {
  return resolveBattleSubjectInternal(
    {
      ...admitted.input,
      ...optionalProperty("battleObserverSenses", battleObserverSenses),
    },
    {
      executionRegistry,
      attackResolvers,
      interruptRouteOptions: admitted.interruptRouteOptions,
      ...optionalProperty("movementCaller", movementCaller),
    },
  );
}

function interruptLifecycleExecution(
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleObserverSenses?: BattleObserverSenses,
  movementCaller?: OwnedCompelledMovementCaller,
): InterruptLifecycleExecution {
  return InterruptLifecycleExecution.fromResolvers(
    (admitted) =>
      resolveAdmittedActiveInterruptSubject(
        admitted,
        executionRegistry,
        attackResolvers,
        battleObserverSenses,
        movementCaller,
      ),
    ({ state, continuation, handledInterruptOccurrence }) =>
      resolveInterruptContinuation({
        state,
        continuation,
        handledInterruptOccurrence,
        execution: interruptContinuationExecution(
          executionRegistry,
          attackResolvers,
          battleObserverSenses,
          movementCaller,
        ),
      }),
    battleObserverSenses,
  );
}

function interruptContinuationExecution(
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleObserverSenses?: BattleObserverSenses,
  movementCaller?: OwnedCompelledMovementCaller,
): InterruptContinuationExecution {
  return InterruptContinuationExecution.fromExecution(
    replayContinuationExecution(
      executionRegistry,
      attackResolvers,
      battleObserverSenses,
      movementCaller,
    ),
    { resolvers: attackResolvers, battleObserverSenses },
  );
}

function replayContinuationExecution(
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleObserverSenses?: BattleObserverSenses,
  movementCaller?: OwnedCompelledMovementCaller,
): ReplayContinuationExecution {
  return ReplayContinuationExecution.fromExecutionRegistry(
    executionRegistry,
    (admitted, boundExecutionRegistry) =>
      resolveAdmittedReplayContinuationSubject(
        admitted,
        boundExecutionRegistry,
        attackResolvers,
        battleObserverSenses,
        movementCaller,
      ),
  );
}

function resolveBattleSubjectInternal(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): BattleResolutionResult {
  if (interruptSubjectRequiresCheckpoint(input, options)) {
    return withEndedOngoingFeatureFlightFallCleanup(
      input.state,
      resolveNormalizedBattleSubject(input, options),
    );
  }
  return resolveWithFrightenedRollQualification(input, (qualified) =>
    withEndedOngoingFeatureFlightFallCleanup(
      qualified.state,
      resolveNormalizedBattleSubject(qualified, options),
    ),
  );
}

function resolveNormalizedBattleSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): BattleResolutionResult {
  const normalizedInputState = normalizeEarlyEndedOngoingFeatures(input.state);
  if (normalizedInputState !== input.state) {
    const normalizedAdmission = admitBattleResolutionInput({
      ...input,
      state: normalizedInputState,
    });
    /* v8 ignore start -- @preserve -- Normalization changes only active-effect lifecycle state and preserves every admitted procedure binding. */
    if (normalizedAdmission.tag === "staleCharacterProcedure") {
      return invalidResult(
        normalizedInputState,
        "staleSubject",
        "The selected character procedure reference is no longer bound to this actor.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return resolveBattleSubjectInternal(normalizedAdmission.input, options);
  }
  const replayState = stateWithAcceptedThrowInHand(input.state, input.subject);
  if (replayState !== input.state) {
    const replayAdmission = admitBattleResolutionInput({
      ...input,
      state: replayState,
    });
    /* v8 ignore start -- @preserve -- Putting a thrown weapon back in hand changes only ground objects and preserves every admitted procedure binding. */
    if (replayAdmission.tag === "staleCharacterProcedure") {
      return invalidResult(
        input.state,
        "staleSubject",
        "The selected character procedure reference is no longer bound to this actor.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return resolveBattleSubjectInternal(replayAdmission.input, options);
  }
  return resolveBattleSubjectThroughD20TestRerolls(input, options);
}

/** Fold the subject's after-roll decisions, then resolve it with the state they leave. */
function resolveBattleSubjectThroughD20TestRerolls(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): BattleResolutionResult {
  if (
    subjectResumesActiveReplay(input, options) ||
    // The release of a readied action folds the decisions on the action's rolls.
    options.readiedActionActorId !== undefined
  ) {
    return resolveBattleSubjectAfterD20TestRerolls(input, options);
  }
  const d20TestRerolls = resolveD20TestRerollFills({
    resolutionInput: input,
    resolvePrefix: (prefixInput) =>
      resolveBattleSubjectAfterD20TestRerolls(prefixInput, options),
    interruptRouteOptions: options.interruptRouteOptions,
  });
  if (d20TestRerolls.tag === "settled") {
    return d20TestRerolls.result;
  }
  if (d20TestRerolls.state === input.state) {
    return resolveBattleSubjectAfterD20TestRerolls(input, options);
  }
  const rerolledAdmission = admitBattleResolutionInput({
    ...input,
    state: d20TestRerolls.state,
  });
  /* v8 ignore start -- @preserve -- Spending a reroll's cost changes only the roller's Heroic Inspiration or resource uses and the subject's accepted rolls; procedure bindings come from the roller's execution, which the spend preserves. */
  if (rerolledAdmission.tag === "staleCharacterProcedure") {
    return invalidResult(
      input.state,
      "staleSubject",
      "The selected character procedure reference is no longer bound to this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveBattleSubjectAfterD20TestRerolls(
    rerolledAdmission.input,
    options,
  );
}

const INTERRUPT_COMMAND_REQUIRES_CHECKPOINT = {
  // Discovery also exposes direct release; its owner validates and consumes the held spell.
  releaseReadiedSpell: false,
  releaseReadiedMovement: true,
  releaseReadiedAction: true,
  releaseReadiedAttack: true,
  castTriggeredReactionSpell: true,
  opportunityAttack: true,
  retaliationAttack: true,
  retaliationDamage: true,
} as const satisfies Record<BattleInterruptSubject["command"], boolean>;

// Table reports: facts the table tells the battle, which settle at once.
const TABLE_REPORT_COMMANDS = [
  "reportReadyTrigger",
  "reportEmanationAuraMembers",
  "reportLightExposure",
  "reportCreatureTypeWardedAreaOccupants",
  "reportSoundlessAreaOccupants",
  "reportIllusoryImageDiscerners",
] as const;

type TableReportSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof TABLE_REPORT_COMMANDS)[number];
  }
>;

// Reactions with their own resolver, which take the checkpoint's trigger.
const OWN_REACTION_COMMANDS = [
  "castTriggeredReactionSpell",
  "retaliationDamage",
] as const;

type OwnReactionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof OWN_REACTION_COMMANDS)[number];
  }
>;

function isOwnReactionSubject(
  subject: BattleSubject,
): subject is OwnReactionSubject {
  return (
    subject.tag === "runtimeCommand" &&
    OWN_REACTION_COMMANDS.some((command) => command === subject.command)
  );
}

function resolveOwnReaction(
  input: Omit<AdmittedBattleResolutionInput, "subject"> & {
    readonly subject: OwnReactionSubject;
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  },
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.discriminatorsExhaustive("command")({
      castTriggeredReactionSpell: (subject) =>
        resolveCastTriggeredReactionSpellCommand(
          { ...input, subject },
          executionRegistry,
        ),
      retaliationDamage: (subject) =>
        resolveRetaliationDamage({ ...input, subject }),
    }),
  );
}

function isTableReportSubject(
  subject: BattleSubject,
): subject is TableReportSubject {
  return (
    subject.tag === "runtimeCommand" &&
    TABLE_REPORT_COMMANDS.some((command) => command === subject.command)
  );
}

function resolveTableReport(
  input: AdmittedBattleResolutionInput,
  subject: TableReportSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      reportReadyTrigger: (report) =>
        resolveReportReadyTriggerCommand({ ...input, subject: report }),
      reportEmanationAuraMembers: (report) =>
        resolveEmanationAuraMembersReport({ ...input, subject: report }),
      reportLightExposure: (report) =>
        resolveLightExposureReport({ ...input, subject: report }),
      reportCreatureTypeWardedAreaOccupants: (report) =>
        resolveCreatureTypeWardedAreaOccupantsReport({
          ...input,
          subject: report,
        }),
      reportSoundlessAreaOccupants: (report) =>
        resolveSoundlessAreaOccupantsReport({ ...input, subject: report }),
      reportIllusoryImageDiscerners: (report) =>
        resolveIllusoryImageDiscernersReport({ ...input, subject: report }),
    }),
  );
}

// What a creature tries against a target, or a boundary, that is warded
// against its type.
const CREATURE_TYPE_WARD_COMMANDS = [
  "protectionRelevantEffectSave",
  "creatureTypeProtectionConditionAttempt",
  "creatureTypeProtectionPossessionAttempt",
  "creatureTypeWardedAreaCrossingSave",
] as const;

type CreatureTypeWardSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof CREATURE_TYPE_WARD_COMMANDS)[number];
  }
>;

function isCreatureTypeWardSubject(
  subject: BattleSubject,
): subject is CreatureTypeWardSubject {
  return (
    subject.tag === "runtimeCommand" &&
    CREATURE_TYPE_WARD_COMMANDS.some((command) => command === subject.command)
  );
}

function resolveCreatureTypeWard(
  input: AdmittedBattleResolutionInput,
  subject: CreatureTypeWardSubject,
): BattleResolutionResult {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      protectionRelevantEffectSave: (save) =>
        resolveProtectionRelevantEffectSaveCommand({ ...input, subject: save }),
      creatureTypeProtectionConditionAttempt: (attempt) =>
        resolveCreatureTypeProtectionConditionAttemptCommand({
          ...input,
          subject: attempt,
        }),
      creatureTypeProtectionPossessionAttempt: (attempt) =>
        resolveCreatureTypeProtectionPossessionAttemptCommand({
          ...input,
          subject: attempt,
        }),
      creatureTypeWardedAreaCrossingSave: (save) =>
        resolveCreatureTypeWardedAreaCrossingSave({ ...input, subject: save }),
    }),
  );
}

function interruptSubjectRequiresCheckpoint(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  const subject = input.subject;
  const commandRequiresCheckpoint =
    subject.tag === "runtimeCommand" &&
    Object.entries(INTERRUPT_COMMAND_REQUIRES_CHECKPOINT).some(
      ([command, required]) => required && command === subject.command,
    );
  return (
    (input.state.interruptStack.length > 0 || commandRequiresCheckpoint) &&
    options.interruptRouteOptions.replayingInterruptedProcedure !== true &&
    options.readiedActionActorId === undefined &&
    !(
      subject.tag === "runtimeCommand" &&
      subject.command === "reportReadyTrigger"
    )
  );
}

/**
 * A subject that answers a replay's holes: the replay restores the subject's
 * own evidence and folds its after-roll decisions itself, so folding them here
 * too would spend each decision's cost twice.
 */
function subjectResumesActiveReplay(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  return (
    interruptSubjectRequiresCheckpoint(input, options) &&
    currentInterruptFrame(input.state)?.kind === "replayContinuation"
  );
}

function resolvePendingInterruptSubject(input: {
  readonly input: AdmittedBattleResolutionInput;
  readonly options: ResolveBattleSubjectInternalOptions;
}): BattleResolutionResult | null {
  if (!interruptSubjectRequiresCheckpoint(input.input, input.options)) {
    return null;
  }
  const activeFrame = currentInterruptFrame(input.input.state);
  if (activeFrame !== null) {
    const activeContinuation = resolveActiveInterruptContinuation({
      state: input.input.state,
      frame: activeFrame,
      subject: input.input.subject,
      fills: input.input.fills,
      execution: interruptContinuationExecution(
        input.options.executionRegistry,
        input.options.attackResolvers,
        input.input.battleObserverSenses,
        input.options.movementCaller,
      ),
    });
    if (activeContinuation.tag === "resolved") {
      return completeResolvedActiveInterruptForSubject(
        activeContinuation.result,
        interruptLifecycleExecution(
          input.options.executionRegistry,
          input.options.attackResolvers,
          input.input.battleObserverSenses,
          input.options.movementCaller,
        ),
        input.input.subject,
      );
    }
    const nonContinuationFrame = activeContinuation.frame;
    if (nonContinuationFrame.kind !== "interruptCheckpoint") {
      return resolveStandaloneFrameCheckpoint(
        input.input,
        nonContinuationFrame,
      );
    }
    if (nonContinuationFrame.frame.activeInterrupt !== undefined) {
      return resolveActiveInterruptProcedure({
        resolution: input.input,
        execution: interruptLifecycleExecution(
          input.options.executionRegistry,
          input.options.attackResolvers,
          input.input.battleObserverSenses,
          input.options.movementCaller,
        ),
      });
    }
  }
  return invalidResult(
    input.input.state,
    "staleSubject",
    "A pending interrupt checkpoint must be resolved before the interrupted procedure can continue.",
  );
}

function resolveStandaloneFrameCheckpoint(
  input: AdmittedBattleResolutionInput,
  frame:
    | BattleMeleeHitRetaliatoryDamageFrame
    | Parameters<typeof resolveFallInterruptCheckpoint>[1],
): BattleResolutionResult {
  if (frame.kind !== "meleeHitRetaliatoryDamage") {
    return resolveFallInterruptCheckpoint(input, frame);
  }
  const { state, subject, fills } = input;
  return subject.tag === "runtimeCommand" &&
    subject.command === "resolveMeleeHitRetaliatoryDamage"
    ? resolveMeleeHitRetaliatoryDamage({ state, subject, fills, frame })
    : invalidResult(
        state,
        "staleSubject",
        "The damage dealt back for a melee hit must be resolved before other battle subjects.",
      );
}

function resolveFallInterruptCheckpoint(
  input: AdmittedBattleResolutionInput,
  frame: Extract<
    NonNullable<ReturnType<typeof currentInterruptFrame>>,
    { kind: "grantedFlightEndFallCleanup" | "fallDamageLanding" }
  >,
): BattleResolutionResult {
  if (frame.objectOutcomes === undefined) {
    return resolveFallInterruptCheckpointWork(input, frame);
  }
  const { objectOutcomes, ...work } = frame;
  const result = resolveFallInterruptCheckpointWork(
    { ...input, state: stateWithCurrentInterruptFrame(input.state, work) },
    work,
  );
  return result.tag === "invalid"
    ? invalidResult(input.state, result.reason, result.message)
    : continueWithObjectOutcomes(result, objectOutcomes);
}

function resolveFallInterruptCheckpointWork(
  { state, subject, fills }: AdmittedBattleResolutionInput,
  frame: Extract<
    NonNullable<ReturnType<typeof currentInterruptFrame>>,
    { kind: "grantedFlightEndFallCleanup" | "fallDamageLanding" }
  >,
): BattleResolutionResult {
  if (frame.kind === "grantedFlightEndFallCleanup") {
    if (
      subject.tag === "runtimeCommand" &&
      subject.command === "resolveGrantedFlightEnd"
    ) {
      return resolveGrantedFlightEndSubject({ state, subject, fills, frame });
    }
    return invalidResult(
      state,
      "staleSubject",
      "Fly Speed end-fall witness must be resolved before other battle subjects.",
    );
  }
  if (
    subject.tag === "runtimeCommand" &&
    subject.command === "resolveFallDamageLanding"
  ) {
    return resolveFallDamageLandingSubject({ state, subject, fills, frame });
  }
  if (
    subject.tag === "runtimeCommand" &&
    subject.command === "linkedDefenseResistanceDamageShareSeparation"
  ) {
    return resolveLinkedDefenseResistanceDamageShareSeparationCommand({
      state,
      subject,
      fills,
    });
  }
  return invalidResult(
    state,
    "staleSubject",
    "The creature that fell must land before anything else happens.",
  );
}

function handledInterruptOccurrenceForRoute(
  options: BattleInterruptRouteOptions,
) {
  return options.replayingInterruptedProcedure === true
    ? options.handledInterruptOccurrence
    : undefined;
}

function handledInterruptTriggerForRoute(
  options: BattleInterruptRouteOptions,
  occurrence: ReturnType<typeof handledInterruptOccurrenceForRoute>,
) {
  return options.replayingInterruptedProcedure === true
    ? occurrence?.trigger
    : options.handledInterruptTrigger;
}

function replayObjectOutcomesRouteOption(options: BattleInterruptRouteOptions) {
  return options.replayingInterruptedProcedure === true
    ? optionalProperty("replayObjectOutcomes", options.objectOutcomes)
    : {};
}

type CharacterExtraAttackSubject = Extract<
  BattleSubject,
  CharacterExtraAttackSubjectShape
>;

function resolveCharacterExtraAttackSubject(
  input: AdmittedBattleResolutionInput,
  subject: CharacterExtraAttackSubject,
  interruptConsumerOptions: ReturnType<typeof interruptConsumerRouteOptions>,
): BattleResolutionResult {
  if (subject.tag === "attackActionOffHandAttack")
    return resolveAttackActionOffHandAttack({
      ...input,
      subject,
      ...interruptConsumerOptions,
    });
  return subject.action === "offHandAttack"
    ? resolveOffHandAttack({ ...input, subject, ...interruptConsumerOptions })
    : resolveMartialArtsBonusUnarmedStrike({
        ...input,
        subject,
        ...interruptConsumerOptions,
      });
}

function interruptConsumerRouteOptions(
  options: BattleInterruptRouteOptions,
  occurrence: ReturnType<typeof handledInterruptOccurrenceForRoute>,
  handledInterruptRouteOption: ReturnType<
    typeof optionalProperty<
      "handledInterruptTrigger",
      ReturnType<typeof handledInterruptTriggerForRoute>
    >
  >,
  replayParentRouteOption: ReturnType<
    typeof optionalProperty<
      "replayParentPosition",
      BattleInterruptRouteOptions["replayParentPosition"]
    >
  >,
) {
  if (
    options.replayingInterruptedProcedure === true &&
    occurrence !== undefined
  ) {
    return {
      replayingInterruptedProcedure: true as const,
      handledInterruptTrigger: occurrence.trigger,
      ...replayParentRouteOption,
      ...optionalProperty(
        "spellAttackSequenceProgress",
        options.spellAttackSequenceProgress,
      ),
      ...optionalProperty(
        "attackHitOrderProgress",
        options.attackHitOrderProgress,
      ),
      ...optionalProperty(
        "pendingAttackDamageReductions",
        options.pendingAttackDamageReductions,
      ),
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyCommitCheckpoint",
        options.spatialMeleeSpellAttackProxyCommitCheckpoint ??
          (occurrence.trigger === "attackHit"
            ? occurrence.spatialMeleeSpellAttackProxyCommitCheckpoint
            : undefined),
      ),
      ...optionalProperty(
        "siphoningSpellCastCommitCheckpoint",
        options.siphoningSpellCastCommitCheckpoint ??
          (occurrence.trigger === "attackHit"
            ? occurrence.siphoningSpellCastCommitCheckpoint
            : undefined),
      ),
    };
  }
  return handledInterruptRouteOption;
}

function handledSaveFailedOccurrenceForRoute(
  occurrence: ReturnType<typeof handledInterruptOccurrenceForRoute>,
) {
  return occurrence?.trigger === "saveFailed" ? occurrence : undefined;
}

function battleSubjectInterruptRouteProjection(
  options: BattleInterruptRouteOptions,
) {
  const handledInterruptOccurrence =
    handledInterruptOccurrenceForRoute(options);
  const handledInterruptTrigger = handledInterruptTriggerForRoute(
    options,
    handledInterruptOccurrence,
  );
  const handledInterruptRouteOption = optionalProperty(
    "handledInterruptTrigger",
    handledInterruptTrigger,
  );
  const replayParentRouteOption = optionalProperty(
    "replayParentPosition",
    options.replayParentPosition,
  );
  const handledSaveFailedOccurrence = handledSaveFailedOccurrenceForRoute(
    handledInterruptOccurrence,
  );
  return {
    handledInterruptOccurrence,
    handledInterruptTrigger,
    handledInterruptRouteOption,
    replayParentRouteOption,
    replayObjectOutcomesOption: replayObjectOutcomesRouteOption(options),
    interruptConsumerOptions: interruptConsumerRouteOptions(
      options,
      handledInterruptOccurrence,
      handledInterruptRouteOption,
      replayParentRouteOption,
    ),
    persistentSpatialReplayRouteOption: {
      ...optionalProperty(
        "handledSaveFailedOccurrence",
        handledSaveFailedOccurrence,
      ),
      ...replayParentRouteOption,
    },
  };
}

function battleSubjectActorAdmissionResult(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const actorId = battleSubjectActorId(input.subject);
  if (battleSubjectHasWrongActor(input, options, actorId)) {
    return invalidResult(
      input.state,
      "wrongActor",
      "Subject actor is not the current actor.",
    );
  }
  /* v8 ignore start -- @preserve -- Defensive stale-subject rejection: rediscovery omits Legendary Actions once their post-turn window has closed. */
  if (
    isLegendaryAttackSubject(input.state, input.subject) &&
    !statBlockLegendaryActionWindowIsOpen(input.state, actorId)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Legendary Actions are available only after another creature's turn ends.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Defensive malformed/stale subject rejection: admitted and rediscovered subjects always name a combatant still present in the battle. */
  if (!input.state.combatants.has(actorId)) {
    return invalidResult(
      input.state,
      "missingCombatant",
      "Subject actor is not in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function battleSubjectHasWrongActor(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
  actorId: CombatantId,
): boolean {
  return (
    actorId !== currentActorId(input.state) &&
    actorId !== options.readiedActionActorId &&
    options.interruptRouteOptions.replayParentPosition === undefined &&
    !isLegendaryAttackSubject(input.state, input.subject) &&
    !isReleaseGrappleSubject(input.subject) &&
    !isOwedRollSubject(input.subject) &&
    !isCreatureTypeWardedAreaCrossingSaveSubject(input.subject) &&
    !isPersistentAreaSubjectAllowedOutsideCurrentActorTurn(input.subject)
  );
}

function resolveTurnBoundarySubject(
  input: Parameters<typeof resolveEndTurnCommand>[0] & {
    readonly subject: TurnBoundarySubject;
  },
): BattleResolutionResult {
  const { subject } = input;
  if (isStartTurnSubject(subject)) {
    return resolveStartTurnCommand({ ...input, subject });
  }
  return input.state.currentTurnResources.compelledHalt === null
    ? resolveEndTurnCommand(input)
    : resolveCompelledHaltEndTurn({ ...input, subject });
}

/** While the current turn's start is pending, only Start Turn is admitted. */
function pendingTurnStartIssue(
  input: AdmittedBattleResolutionInput,
): string | null {
  return input.state.currentTurnStart !== "started" &&
    !isStartTurnSubject(input.subject)
    ? "The current turn must start before other battle subjects."
    : null;
}

/** The creatures whose turn the subject ends or starts: End Turn does both. */
function turnActorIdsOf({
  state,
  subject,
}: AdmittedBattleResolutionInput): readonly CombatantId[] {
  if (isStartTurnSubject(subject)) return [subject.actorId];
  if (subject.tag !== "runtimeCommand" || subject.command !== "endTurn")
    return [];
  const next = endTurnAdvance(state);
  return next.tag === "living"
    ? [subject.actorId, currentActing(next.initiative)]
    : [subject.actorId];
}

function reachAdmissionResult(
  input: AdmittedBattleResolutionInput,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const subjectIssue =
    awayFromBattlefieldSubjectIssue(input.state, input.subject) ??
    enclosingBarrierSubjectIssue(input.state, input.subject);
  if (subjectIssue !== null) {
    return invalidResult(input.state, "staleSubject", subjectIssue);
  }
  const fillIssue =
    awayFromBattlefieldFillIssue({
      state: input.state,
      fills: input.fills,
      turnActorIds: turnActorIdsOf(input),
    }) ?? enclosingBarrierFillIssue(input);
  return fillIssue === null
    ? null
    : invalidResult(input.state, "invalidFill", fillIssue);
}

type MovementProcedureInput = Parameters<typeof resolveMovementProcedure>[0];
type MovementSubject =
  | DirectedMoveSubject
  | MountedCombatSubject
  | MovementProcedureInput["subject"];

function isMovementSubject(subject: BattleSubject): subject is MovementSubject {
  return (
    isDirectedMoveSubject(subject) ||
    isMountedCombatSubject(subject) ||
    isMovementProcedureSubject(subject)
  );
}

function resolveMovementSubject(
  input: Omit<MovementProcedureInput, "subject"> & {
    readonly subject: MovementSubject;
  },
): BattleResolutionResult {
  const { subject } = input;
  if (isMountedCombatSubject(subject)) {
    return resolveMountedCombat({ ...input, subject });
  }
  return isDirectedMoveSubject(subject)
    ? resolveDirectedMoveSubject({ ...input, subject })
    : resolveMovementProcedure({ ...input, subject });
}

/** Why a directed move that is owed, or a Halt, keeps this subject back. */
function compelledTurnSuppressionIssue({
  state,
  subject,
}: AdmittedBattleResolutionInput): string | null {
  return (
    pendingDirectedMoveObligationIssue(state, subject) ??
    turnSuppressionIssue(state, subject)
  );
}

function battleSubjectObligationAdmissionResult(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  if (isOwedRollSubject(input.subject)) return null;
  const turnIssue =
    sharedHealingSubjectIssue(input.state, input.subject) ??
    mountedCombatSubjectIssue(input.state, input.subject) ??
    pendingTurnStartIssue(input) ??
    owedDestructionRollIssue(input.state, input.subject);
  if (turnIssue !== null) {
    return invalidResult(input.state, "staleSubject", turnIssue);
  }
  const reachIssue = reachAdmissionResult(input);
  if (reachIssue !== null) return reachIssue;
  // What a creature can still do off the battlefield waits for no obligation
  // it had there.
  if (
    combatantIsAwayFromBattlefield(
      input.state.combatants.get(battleSubjectActorId(input.subject)),
    )
  ) {
    return null;
  }
  return battlefieldObligationAdmissionResult(input, options);
}

/** What a creature on the battlefield must do before this subject. */
function battlefieldObligationAdmissionResult(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const compelledBehaviorObligationIssue =
    pendingCompelledBehaviorObligationIssue(input.state, input.subject);
  /* v8 ignore start -- @preserve -- Defensive stale-subject rejection: rediscovery exposes only the pending compelled follow-up and the side subjects it leaves free. */
  if (compelledBehaviorObligationIssue !== null) {
    return invalidResult(
      input.state,
      "staleSubject",
      compelledBehaviorObligationIssue,
    );
  }
  /* v8 ignore stop -- @preserve */
  const compelledTurnIssue = compelledTurnSuppressionIssue(input);
  if (compelledTurnIssue !== null) {
    return invalidResult(input.state, "staleSubject", compelledTurnIssue);
  }
  if (statBlockMultiattackObligationBlocksSubject(input, options)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Pending Stat Block Multiattack dispatches must be resolved, Movement or Drop Prone may be taken between attacks, or the turn must end before other battle subjects.",
    );
  }
  if (committedBattleSubjectContinuationMatchesSubject(input, options)) {
    return null;
  }
  return uncommittedBattleSubjectAdmissionResult(input);
}

/** What rules out a subject that the turn hasn't already committed to. */
function uncommittedBattleSubjectAdmissionResult(
  input: AdmittedBattleResolutionInput,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const rolledTurnBehaviorIssue = rolledTurnBehaviorSuppressionIssue(
    input.state,
    input.subject,
  );
  if (rolledTurnBehaviorIssue !== null) {
    return invalidResult(input.state, "staleSubject", rolledTurnBehaviorIssue);
  }
  const withoutOrdersIssue = creatureWithoutOrdersSubjectIssue(
    input.state,
    input.subject,
  );
  if (withoutOrdersIssue !== null) {
    return invalidResult(input.state, "staleSubject", withoutOrdersIssue);
  }
  if (
    battleSubjectInterdictedByMagicSuppressionEmanation(
      input.state,
      input.subject,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      magicSuppressionInterdictionMessage(input.state, input.subject),
    );
  }
  const mistCloudFormIssue = mistCloudFormSubjectIssue(
    input.state,
    input.subject,
  );
  if (mistCloudFormIssue !== null) {
    return invalidResult(input.state, "staleSubject", mistCloudFormIssue);
  }
  const actionEligibilityIssue = battleSubjectActionEligibilityIssue(
    input.state,
    input.subject,
  );
  return actionEligibilityIssue === null
    ? null
    : invalidResult(input.state, "staleSubject", actionEligibilityIssue);
}

function settledAttackHitContinuationMatchesSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  return (
    options.settledAttackHitContinuation !== undefined &&
    sameBattleSubject(
      input.subject,
      options.settledAttackHitContinuation.input.subject,
    )
  );
}

function committedBattleSubjectContinuationMatchesSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  return (
    // A Reaction window interrupted an act that had begun, which goes on even
    // if its actor can't act any more (ASSUMPTIONS.md A190).
    options.interruptRouteOptions.recordedFills !== undefined ||
    spatialMeleeSpellAttackProxyCommitCheckpointMatchesSubject(
      input,
      options,
    ) ||
    siphoningSpellCastCommitCheckpointMatchesSubject(input, options) ||
    paidAttackBurstCast(input.state, input.subject) !== undefined ||
    settledAttackHitContinuationMatchesSubject(input, options)
  );
}

/**
 * An open Multiattack holds back what its monster would start next, not a
 * Reaction taken meanwhile.
 */
function statBlockMultiattackObligationBlocksSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  return (
    options.readiedActionActorId === undefined &&
    !isActiveInterruptSubject(input.state, input.subject) &&
    currentActorHasOpenStatBlockMultiattackDispatch(input.state) &&
    !subjectAllowedDuringStatBlockMultiattackDispatch(
      input.state,
      input.subject,
    )
  );
}

function spatialMeleeSpellAttackProxyCommitCheckpointMatchesSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  const checkpoint = spatialMeleeSpellAttackProxyCommitCheckpoint(options);
  if (checkpoint?.kind !== "spatialMeleeSpellAttackProxyCommitApplied") {
    return false;
  }
  const subject = input.subject;
  if (!isOrdinarySpellAttackSubject(subject)) return false;
  return (
    checkpoint.actorId === subject.actorId &&
    checkpoint.sourceProcedureRef === subject.procedureRef
  );
}

function spatialMeleeSpellAttackProxyCommitCheckpoint(
  options: ResolveBattleSubjectInternalOptions,
) {
  const routeOptions = options.interruptRouteOptions;
  if (routeOptions.spatialMeleeSpellAttackProxyCommitCheckpoint !== undefined) {
    return routeOptions.spatialMeleeSpellAttackProxyCommitCheckpoint;
  }
  if (routeOptions.replayingInterruptedProcedure !== true) return undefined;
  if (routeOptions.handledInterruptOccurrence?.trigger !== "attackHit") {
    return undefined;
  }
  return routeOptions.handledInterruptOccurrence
    .spatialMeleeSpellAttackProxyCommitCheckpoint;
}

function siphoningSpellCastCommitCheckpointMatchesSubject(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): boolean {
  const checkpoint = siphoningSpellCastCommitCheckpoint(options);
  if (checkpoint?.kind !== "siphoningSpellCastCommitApplied") {
    return false;
  }
  const subject = input.subject;
  if (!isOrdinarySpellAttackSubject(subject) || subject.mode.tag !== "cast")
    return false;
  return (
    checkpoint.actorId === subject.actorId &&
    checkpoint.sourceProcedureRef === subject.procedureRef
  );
}

function siphoningSpellCastCommitCheckpoint(
  options: ResolveBattleSubjectInternalOptions,
) {
  const routeOptions = options.interruptRouteOptions;
  if (routeOptions.siphoningSpellCastCommitCheckpoint !== undefined) {
    return routeOptions.siphoningSpellCastCommitCheckpoint;
  }
  if (routeOptions.replayingInterruptedProcedure !== true) return undefined;
  if (routeOptions.handledInterruptOccurrence?.trigger !== "attackHit") {
    return undefined;
  }
  return routeOptions.handledInterruptOccurrence
    .siphoningSpellCastCommitCheckpoint;
}

function isOrdinarySpellAttackSubject(
  subject: BattleSubject,
): subject is Extract<
  BattleSubject,
  { readonly tag: "actionSpell" | "bonusActionSpell" }
> {
  return subject.tag === "actionSpell" || subject.tag === "bonusActionSpell";
}

type ItemUseSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command:
      | "consumeHeldPotion"
      | "activateHeldItemCharge"
      | "throwWornItemCharges"
      | "throwWeaponAsBolt";
  }
>;

function isItemUseSubject(subject: BattleSubject): subject is ItemUseSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "consumeHeldPotion" ||
      subject.command === "activateHeldItemCharge" ||
      subject.command === "throwWornItemCharges" ||
      subject.command === "throwWeaponAsBolt")
  );
}

/** A creature uses up an item, or spends the charges or the use of one. */
function resolveItemUse(
  input: BattleResolutionInputForSubject<ItemUseSubject>,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.when({ command: "consumeHeldPotion" }, (subject) =>
      resolveHeldPotion({ ...input, subject }),
    ),
    Match.when({ command: "activateHeldItemCharge" }, (subject) =>
      resolveHeldItemChargeActivation({ ...input, subject }),
    ),
    Match.when({ command: "throwWornItemCharges" }, (subject) =>
      resolveWornItemChargeThrow({
        ...input,
        subject,
        ...optionalProperty("handledInterruptTrigger", handledInterruptTrigger),
      }),
    ),
    Match.when({ command: "throwWeaponAsBolt" }, (subject) =>
      resolveWeaponBoltThrow({
        ...input,
        subject,
        ...optionalProperty("handledInterruptTrigger", handledInterruptTrigger),
      }),
    ),
    Match.exhaustive,
  );
}

type OwedRollSubject = Extract<
  BattleSubject,
  {
    readonly command:
      | "rollHeldItemDestruction"
      | "saveToStayMounted"
      | "shareRegainedHitPoints";
  }
>;

/**
 * An item rolls for its last charge, a rider saves to stay mounted, and a
 * creature shares its summoner's healing, whatever its holder or the turn owes.
 */
function isOwedRollSubject(subject: BattleSubject): subject is OwedRollSubject {
  return (
    isHeldItemDestructionRollSubject(subject) ||
    isFallSaveSubject(subject) ||
    isSharedHealingSubject(subject)
  );
}

function resolveOwedRoll(
  input: Omit<
    Parameters<typeof resolveHeldItemDestructionRoll>[0],
    "subject"
  > & {
    readonly subject: OwedRollSubject;
  },
): BattleResolutionResult {
  const { subject } = input;
  if (isSharedHealingSubject(subject))
    return resolveSharedHealing({ ...input, subject });
  return isFallSaveSubject(subject)
    ? resolveSaveToStayMounted({ ...input, subject })
    : resolveHeldItemDestructionRoll({ ...input, subject });
}

function routeImmediateBattleSubject(
  input: Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  >,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
) {
  const subject = input.subject;
  if (subject.tag === "runtimeCommand") {
    if (isItemUseSubject(subject)) {
      return {
        kind: "immediate",
        result: consumeOrCloseLegendaryActionWindow(
          subject,
          resolveItemUse({ ...input, subject }, handledInterruptTrigger),
        ),
      } as const;
    }
    if (isOwedRollSubject(subject)) {
      return {
        kind: "immediate",
        result: resolveOwedRoll({ ...input, subject }),
      } as const;
    }
    if (subject.command === "resolveFallDamageLanding") {
      return {
        kind: "immediate",
        result: consumeOrCloseLegendaryActionWindow(
          subject,
          resolveFallDamageLandingSubject({ ...input, subject, frame: null }),
        ),
      } as const;
    }
    if (subject.command === "resolveGrantedFlightEnd") {
      return {
        kind: "immediate",
        result: invalidResult(
          input.state,
          "staleSubject",
          "There is no current granted flight end to resolve.",
        ),
      } as const;
    }
    if (subject.command === "resolveMeleeHitRetaliatoryDamage") {
      return {
        kind: "immediate",
        result: invalidResult(
          input.state,
          "staleSubject",
          "There is no damage dealt back for a melee hit to resolve.",
        ),
      } as const;
    }
  }
  return { kind: "deferred", subject } as const;
}

/**
 * A choice that costs the character nothing on its own turn: a change of
 * weapon grip, or a Spell Slot exchanged for a use of a feature.
 */
function resolveFreeOwnTurnChoice(
  input: AdmittedBattleResolutionInput,
  subject: WeaponGripChangeSubject | SpellSlotFeatureUseExchangeSubject,
): BattleResolutionResult {
  return isWeaponGripChangeSubject(subject)
    ? resolveWeaponGripChange({ ...input, subject })
    : resolveSpellSlotFeatureUseExchange({ ...input, subject });
}

function isFreeOwnTurnChoiceSubject(
  subject: BattleSubject,
): subject is WeaponGripChangeSubject | SpellSlotFeatureUseExchangeSubject {
  return (
    isWeaponGripChangeSubject(subject) ||
    isSpellSlotFeatureUseExchangeSubject(subject)
  );
}

function resolveBattleSubjectAfterD20TestRerolls(
  input: AdmittedBattleResolutionInput,
  options: ResolveBattleSubjectInternalOptions,
): BattleResolutionResult {
  const interruptRouteOptions = options.interruptRouteOptions;
  const route = battleSubjectInterruptRouteProjection(interruptRouteOptions);
  const {
    handledInterruptTrigger,
    handledInterruptRouteOption,
    replayParentRouteOption,
    replayObjectOutcomesOption,
    interruptConsumerOptions,
    persistentSpatialReplayRouteOption,
  } = route;
  const pendingInterruptResult = resolvePendingInterruptSubject({
    input,
    options,
  });
  if (pendingInterruptResult !== null) return pendingInterruptResult;

  const actorAdmission = battleSubjectActorAdmissionResult(input, options);
  if (actorAdmission !== null) return actorAdmission;
  const obligationAdmission = battleSubjectObligationAdmissionResult(
    input,
    options,
  );
  if (obligationAdmission !== null) return obligationAdmission;
  if (input.admissionKind !== "general") {
    return consumeOrCloseLegendaryActionWindow(
      input.subject,
      resolveSpecializedAdmission(input),
    );
  }
  const subjectRoute = routeImmediateBattleSubject(
    input,
    handledInterruptTrigger,
  );
  if (subjectRoute.kind === "immediate") return subjectRoute.result;
  const result = (() => {
    const subject = subjectRoute.subject;
    if (isLongCastingCommandSubject(subject)) {
      return resolveLongCastingCommand(
        { ...input, subject },
        handledInterruptTrigger,
      );
    }
    if (isOwnEffectEndingCommandSubject(subject)) {
      return resolveOwnEffectEndingCommand(input, subject);
    }
    if (subject.tag === "action") {
      if (subject.action === "attack") {
        return options.attackResolvers.resolveAttack({
          ...input,
          subject,
          ...interruptConsumerOptions,
        });
      }
      if (subject.action === "dash") {
        return resolveDash({ ...input, subject });
      }
      if (subject.action === "disengage") {
        return resolveDisengage(input);
      }
      if (subject.action === "dodge") {
        return resolveDodge(input);
      }
      if (isHelpActionSubject(subject)) {
        return resolveHelpAction(input, subject);
      }
      if (subject.action === "hide") {
        return resolveHide({ ...input, subject: actionHideSubject(subject) });
      }
      if (subject.action === "multiattack") {
        return resolveMultiattackSubject(input, subject);
      }
      if (subject.action === "ready") {
        return resolveReady({ ...input, subject });
      }
      if (subject.action === "search") {
        return resolveSearch({
          ...input,
          subject: actionSearchSubject(subject),
        });
      }
      if (subject.action === "grapple") {
        return resolveGrappleWithWeaponChange({ ...input, subject });
      }
      if (subject.action === "shove") {
        return resolveShoveWithWeaponChange({ ...input, subject });
      }
      if (subject.action === "escapeGrapple") {
        return resolveEscapeGrapple({ ...input, subject });
      }
      if (isActiveEffectEndingActionSubject(subject)) {
        return resolveActiveEffectEndingAction(input, subject);
      }
    }
    if (subject.tag === "companionAttack") {
      return options.attackResolvers.resolvePactOfTheChainFamiliarReactionAttack(
        {
          ...input,
          subject,
          ...interruptRouteOptions,
        },
      );
    }
    if (isCharacterExtraAttackSubject(subject)) {
      return resolveCharacterExtraAttackSubject(
        input,
        subject,
        interruptConsumerOptions,
      );
    }
    if (subject.tag === "monkFocusOption") {
      return resolveMonkFocusOption({ ...input, subject });
    }
    if (subject.tag === "monkFocusFlurryOfBlowsStrike") {
      return options.attackResolvers.resolveMonkFocusFlurryOfBlowsStrike({
        ...input,
        subject,
        ...interruptConsumerOptions,
      });
    }
    if (isBonusActionOfStatBlockSubject(subject)) {
      return resolveBonusActionOfStatBlock(input, subject);
    }
    if (subject.tag === "companionLifecycle") {
      return resolveCompanionLifecycleSubject({ ...input, subject });
    }
    if (subject.tag === "spawnedCompanionSharedSenses") {
      return resolveSpawnedCompanionSharedSensesSubject({ ...input, subject });
    }
    if (subject.tag === "spawnedCompanionTouchSpellProxy") {
      return resolveSpawnedCompanionTouchSpellSubject(
        { ...input, subject },
        CompanionLifecycleProcedureExecution.fromResolver((admitted) =>
          resolveBattleSubjectInternal(admitted, options),
        ),
        options.interruptRouteOptions.replayingInterruptedProcedure === true
          ? "committed"
          : "uncommitted",
      );
    }
    if (subject.tag === "actionSpell") {
      return castResultWithSpellDamageRollAbilityModifierUses(
        resolveSpellAct(
          {
            ...input,
            subject,
            ...interruptConsumerOptions,
          },
          options.executionRegistry,
        ),
        { subject, fills: spellOwnDamageRollFills(input.fills) },
      );
    }
    if (subject.tag === "bonusActionSpell") {
      return castResultWithSpellDamageRollAbilityModifierUses(
        resolveBonusActionSpellAct(
          {
            ...input,
            subject,
            ...interruptConsumerOptions,
          },
          options.executionRegistry,
        ),
        { subject, fills: spellOwnDamageRollFills(input.fills) },
      );
    }
    if (subject.tag === "bonusActionDashSpell") {
      return resolveBonusActionDashSpellAct(
        {
          ...input,
          subject,
          ...(handledInterruptTrigger === undefined
            ? {}
            : {
                handledInterruptTrigger,
              }),
        },
        options.executionRegistry,
      );
    }
    if (subject.tag === "unitFeatureHeldWeaponActivation") {
      return resolveUnitFeatureHeldWeaponActivation({ ...input, subject });
    }
    if (isTurnBoundarySubject(subject)) {
      return resolveTurnBoundarySubject({
        ...input,
        subject,
        ...handledInterruptRouteOption,
        ...replayParentRouteOption,
      });
    }
    if (isCompelledBehaviorFollowUpSubject(subject)) {
      return executeCompelledBehavior(
        {
          ...input,
          subject,
          ...handledInterruptRouteOption,
          ...replayParentRouteOption,
          ...replayObjectOutcomesOption,
        },
        (state, fills, outcomes) =>
          resolveDelegatedEndTurnCommand(
            {
              ...input,
              subject,
              ...replayParentRouteOption,
              ...optionalProperty("replayObjectOutcomes", outcomes),
            },
            {
              state,
              subject: {
                tag: "runtimeCommand",
                actorId: subject.actorId,
                command: "endTurn",
              },
              fills,
            },
          ),
        options.movementCaller,
      );
    }
    if (isMovementSubject(subject)) {
      return resolveMovementSubject({
        ...input,
        subject,
        ...handledInterruptRouteOption,
      });
    }
    if (isChangeWeaponAfterAttackSubject(subject)) {
      return resolveChangeWeaponAfterAttack({ ...input, subject });
    }
    if (isObjectInteractionSubject(subject)) {
      return resolveObjectInteraction({ ...input, subject });
    }
    if (isFreeOwnTurnChoiceSubject(subject)) {
      return resolveFreeOwnTurnChoice(input, subject);
    }
    if (isCreatureTypeWardSubject(subject)) {
      return resolveCreatureTypeWard(input, subject);
    }
    if (isPersistentSpatialSpellProcedureSubject(subject)) {
      return resolvePersistentSpatialSpellProcedureCommand({
        ...input,
        subject,
        ...persistentSpatialReplayRouteOption,
      });
    }
    if (subject.tag === "runtimeCommand") {
      if (subject.command === "replaceSelfTransformationMode") {
        return resolveReplaceSelfTransformationModeCommand({
          ...input,
          subject,
        });
      }
      if (subject.command === "controlledVerticalSuspensionAltitudeControl") {
        return resolveControlledVerticalSuspensionAltitudeControlCommand({
          ...input,
          subject,
        });
      }
      if (isEndedByEnvironmentSubject(subject)) {
        return resolveEndedByEnvironment(input, subject);
      }
      if (isTableReportedEffectEndSubject(subject)) {
        return resolveTableReportedEffectEnd(input, subject);
      }
      if (subject.command === "releaseReadiedSpell") {
        return castResultWithSpellDamageRollAbilityModifierUses(
          resolveReleaseReadiedSpellCommand(
            { ...input, subject },
            {
              ...handledInterruptRouteOption,
            },
          ),
          {
            subject: {
              actorId: subject.readiedSpellCasterId,
              procedureRef: subject.procedureRef,
            },
            fills: spellOwnDamageRollFills(input.fills),
          },
        );
      }
      if (subject.command === "releaseReadiedMovement") {
        return resolveReleaseReadiedMovementCommand({ ...input, subject });
      }
      if (subject.command === "releaseReadiedAction") {
        return resolveReleaseReadiedActionCommand(
          { ...input, subject },
          (readiedActionInput) => {
            const admission = admitBattleResolutionInput(readiedActionInput);
            if (admission.tag === "staleCharacterProcedure") {
              return invalidResult(
                readiedActionInput.state,
                "staleSubject",
                "The readied action is no longer bound to its responder.",
              );
            }
            return resolveBattleSubjectInternal(admission.input, {
              ...options,
              readiedActionActorId: subject.reactorId,
            });
          },
        );
      }
      if (isTableReportSubject(subject)) {
        return resolveTableReport(input, subject);
      }
      if (subject.command === "releaseSpellCreatedHeldObject") {
        return resolveReleaseSpellCreatedHeldObjectCommand({
          ...input,
          subject,
        });
      }
      if (isOwnReactionSubject(subject)) {
        return resolveOwnReaction(
          { ...input, subject, ...handledInterruptRouteOption },
          options.executionRegistry,
        );
      }
      if (subject.command === "releaseGrapple") {
        return resolveReleaseGrappleCommand({ ...input, subject });
      }
      if (
        subject.command === "releaseReadiedAttack" ||
        subject.command === "opportunityAttack" ||
        subject.command === "retaliationAttack"
      ) {
        return resolveOpportunityAttackCommand({
          ...input,
          subject,
          ...handledInterruptRouteOption,
          ...(interruptRouteOptions.pendingAttackDamageReductions === undefined
            ? {}
            : {
                pendingAttackDamageReductions:
                  interruptRouteOptions.pendingAttackDamageReductions,
              }),
        });
      }
      /* v8 ignore start -- @preserve -- Exhaustive continuation marker: creature-fall interrupt frames store this subject under a `resolved` continuation, and resumeInterruptedProcedure returns that state before dispatching the marker. Only a forged direct resolution request reaches this arm. */
      if (subject.command === "creatureFalls") {
        return {
          tag: "resolved" as const,
          state: input.state,
          snapshot: snapshotBattle(input.state),
        };
      }
      /* v8 ignore stop -- @preserve */
      return Match.value(subject).pipe(
        Match.when({ command: "dealPhantasmDamage" }, (damage) =>
          resolveDealPhantasmDamage({ ...input, subject: damage }),
        ),
        Match.when({ command: "orderSummonedCreatures" }, (orders) =>
          resolveOrderSummonedCreatures({ ...input, subject: orders }),
        ),
        Match.when({ command: "moveIllusoryImage" }, (move) =>
          resolveMoveIllusoryImage({ ...input, subject: move }),
        ),
        Match.when({ command: "grantedAreaSaveDamageAction" }, (areaDamage) =>
          resolveGrantedAreaSaveDamageActionCommand({
            ...input,
            subject: areaDamage,
          }),
        ),
        Match.exhaustive,
      );
    }
    /* v8 ignore start -- @preserve -- The subject union is exhausted above; this emitted tail is reachable only if a new variant is added without a dispatcher arm, which fails compilation at this assignment. */
    const exhaustive: never = subject;
    return exhaustive;
    /* v8 ignore stop -- @preserve */
  })();
  return consumeOrCloseLegendaryActionWindow(input.subject, result);
}

function resolveSpecializedAdmission(
  input: Exclude<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  >,
): BattleResolutionResult {
  return Match.value(input).pipe(
    Match.when({ admissionKind: "unitFeature" }, resolveUnitFeature),
    Match.when(
      { admissionKind: "druidWildShape" },
      resolveDruidWildShapeUnitFeature,
    ),
    Match.when(
      { admissionKind: "bonusActionStandardAction" },
      resolveBonusActionStandardActionSubject,
    ),
    Match.when(
      { admissionKind: "bonusActionStandardActionRejection" },
      (rejectionInput) =>
        invalidResult(
          rejectionInput.state,
          rejectionInput.bonusActionStandardActionRejection.reason,
          rejectionInput.bonusActionStandardActionRejection.message,
        ),
    ),
    Match.exhaustive,
  );
}

function resolveBonusActionStandardActionSubject(
  input: AdmittedBonusActionStandardActionBattleResolutionInput,
): BattleResolutionResult {
  return Match.value(input).pipe(
    Match.when(
      {
        bonusActionStandardActionAdmission: {
          procedure: { kind: "grantedAlternateActionCost" },
        },
      },
      resolveGrantedAlternateActionCost,
    ),
    Match.when(
      {
        bonusActionStandardActionAdmission: {
          procedure: { kind: "dashTemporaryHitPoints" },
        },
      },
      (dashInput) => {
        const actor = dashInput.bonusActionStandardActionAdmission.actor;
        const resource = bonusActionDashTemporaryHitPointsProfilesForActor(
          actor,
        ).find(
          (entry) => entry.procedureRef === dashInput.subject.procedureRef,
        )?.resource;
        return resolveBonusActionDash({
          ...dashInput,
          actor,
          dashTemporaryHitPoints:
            resource === undefined
              ? { kind: "unavailable" }
              : { kind: "available", resource },
        });
      },
    ),
    Match.when(
      {
        bonusActionStandardActionAdmission: {
          procedure: { kind: "supportedAlternateActionCost" },
        },
      },
      (alternateActionInput) =>
        resolveSupportedAlternateActionCost(alternateActionInput),
    ),
    Match.exhaustive,
  );
}

// The standard action a spell effect lets its caster take as a Bonus Action.
function resolveGrantedAlternateActionCost(
  input: Extract<
    AdmittedBonusActionStandardActionBattleResolutionInput,
    {
      readonly bonusActionStandardActionAdmission: {
        readonly procedure: { readonly kind: "grantedAlternateActionCost" };
      };
    }
  >,
): BattleResolutionResult {
  return resolveBonusActionDashOrDisengage(input, input.subject);
}

function resolveSupportedAlternateActionCost(
  input: Extract<
    AdmittedBonusActionStandardActionBattleResolutionInput,
    {
      readonly bonusActionStandardActionAdmission: {
        readonly procedure: {
          readonly kind: "supportedAlternateActionCost";
        };
      };
    }
  >,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.when({ action: "dash" }, (dashSubject) =>
      resolveBonusActionDashOrDisengage(input, dashSubject),
    ),
    Match.when({ action: "disengage" }, (disengageSubject) =>
      resolveBonusActionDashOrDisengage(input, disengageSubject),
    ),
    Match.when({ action: "hide" }, (hideSubject) =>
      resolveHide({
        ...input,
        subject: hideSubject,
        actor: input.bonusActionStandardActionAdmission.actor,
      }),
    ),
    Match.exhaustive,
  );
}

// The Dash or Disengage action an alternate action cost lets the actor take
// as a Bonus Action: a Dash grants no temporary Hit Points.
function resolveBonusActionDashOrDisengage(
  input: AdmittedBonusActionStandardActionBattleResolutionInput,
  subject:
    | Parameters<typeof resolveBonusActionDash>[0]["subject"]
    | Parameters<typeof resolveBonusActionDisengage>[0]["subject"],
): BattleResolutionResult {
  const actor = input.bonusActionStandardActionAdmission.actor;
  return Match.value(subject).pipe(
    Match.when({ action: "dash" }, (dashSubject) =>
      resolveBonusActionDash({
        ...input,
        subject: dashSubject,
        actor,
        dashTemporaryHitPoints: { kind: "notGranted" },
      }),
    ),
    Match.when({ action: "disengage" }, (disengageSubject) =>
      resolveBonusActionDisengage({
        ...input,
        subject: disengageSubject,
        actor,
      }),
    ),
    Match.exhaustive,
  );
}

function resolveMultiattackSubject(
  input: Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  >,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "multiattack" }
  >,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Multiattack accepts no fills.",
    );
  }
  const actor = input.state.combatants.get(subject.actorId);
  if (
    !isStatBlockBattleCreatureState(actor) ||
    !combatantCanTakeActions(input.state, actor)
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Multiattack requires an admitted Stat Block Multiattack.",
    );
  }
  const multiattackBinding = statBlockMultiattackBindings(
    actor.origin.execution,
  ).find((binding) => binding.procedureRef === subject.procedureRef);
  if (multiattackBinding === undefined) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Multiattack requires an admitted Stat Block Multiattack.",
    );
  }
  return resolveMultiattack({
    ...input,
    subject,
    fills: [],
    actor,
    multiattackBinding,
  });
}

type StatBlockBonusActionOptionSubject = Extract<
  BattleSubject,
  { readonly tag: "bonusAction"; readonly action: "statBlockActionOption" }
>;
type BonusActionOfStatBlockSubject =
  | StatBlockBonusActionOptionSubject
  | StatBlockBonusActionSubject;

function isBonusActionOfStatBlockSubject(
  subject: BattleSubject,
): subject is BonusActionOfStatBlockSubject {
  return (
    isStatBlockBonusActionSubject(subject) ||
    (subject.tag === "bonusAction" &&
      subject.action === "statBlockActionOption")
  );
}

function resolveBonusActionOfStatBlock(
  input: Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  >,
  subject: BonusActionOfStatBlockSubject,
): BattleResolutionResult {
  return isStatBlockBonusActionSubject(subject)
    ? resolveStatBlockBonusActionEffect({ ...input, subject })
    : resolveStatBlockBonusActionOptionSubject(input, subject);
}

function resolveStatBlockBonusActionOptionSubject(
  input: Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  >,
  subject: StatBlockBonusActionOptionSubject,
): BattleResolutionResult {
  const actor = input.state.combatants.get(subject.actorId);
  if (
    !isStatBlockBattleCreatureState(actor) ||
    !combatantCanTakeActions(input.state, actor)
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Stat Block Bonus Action requires an admitted Stat Block action option.",
    );
  }
  const optionBinding = statBlockBonusActionOptionBindings(
    actor.origin.execution,
  ).find((binding) => binding.procedureRef === subject.procedureRef);
  if (optionBinding === undefined) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Stat Block Bonus Action requires an admitted Stat Block action option.",
    );
  }
  const standardAction = optionBinding.procedure.standardActions.find(
    (candidate) => candidate === subject.standardAction,
  );
  if (standardAction === undefined) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Stat Block Bonus Action requires an admitted Stat Block action option.",
    );
  }
  if (
    !statBlockProcedureResourcesAvailable(
      actor.origin.execution,
      optionBinding.procedureRef,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Stat Block Bonus Action resource is no longer available.",
    );
  }
  return resolveStatBlockBonusActionOption({
    ...input,
    subject,
    actor,
    optionBinding,
    standardAction,
  });
}

function actionHideSubject(subject: {
  readonly tag: "action";
  readonly actorId: CombatantId;
  readonly action: "hide";
}): ActionHideSubject {
  return {
    tag: "action",
    actorId: subject.actorId,
    action: "hide",
  };
}

function actionSearchSubject(subject: {
  readonly tag: "action";
  readonly actorId: CombatantId;
  readonly action: "search";
}): ActionSearchSubject {
  return {
    tag: "action",
    actorId: subject.actorId,
    action: "search",
  };
}

function isReleaseGrappleSubject(
  subject: BattleSubject,
): subject is Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "releaseGrapple" }
> {
  return (
    subject.tag === "runtimeCommand" && subject.command === "releaseGrapple"
  );
}

export function resolveBattleInterrupt(
  input: {
    readonly state: BattleState;
    readonly movementCaller?: OwnedCompelledMovementCaller;
    readonly battleObserverSenses?: BattleObserverSenses;
    readonly fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>;
  },
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
): BattleResolutionResult {
  const outcome = resolveInterruptLifecycleDecision({
    ...input,
    execution: interruptLifecycleExecution(
      executionRegistry,
      attackResolvers,
      input.battleObserverSenses,
      input.movementCaller,
    ),
  });
  return outcome.tag === "withoutInterruptRoute"
    ? outcome.result
    : {
        ...outcome.result,
        routeEvents: battleReducerRouteForInterrupt(
          input.state,
          input.fill,
          outcome.result,
        ),
      };
}

export function endTurn(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly fills?: readonly BattleFill[];
  },
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
): BattleResolutionResult {
  const admission = admitBattleResolutionInput({
    state: input.state,
    subject: {
      tag: "runtimeCommand",
      actorId: input.actorId,
      command: "endTurn",
    },
    fills: input.fills ?? [],
  });
  if (admission.tag === "staleCharacterProcedure") {
    return invalidResult(
      input.state,
      "staleSubject",
      "The End Turn procedure is unavailable.",
    );
  }
  const result = resolveAdmittedBattleSubject(
    admission.input,
    executionRegistry,
    attackResolvers,
  );
  const routeEvents = battleReducerRouteForResolution(admission.input, result);
  return routeEvents === undefined ? result : { ...result, routeEvents };
}

export {
  battleAttackHostParticipantId,
  attackDamageInterruptionFrame,
  attackDamageEventAfterPendingReduction,
  attackDamageEventAfterPendingReductions,
  attackDamageEventAmountBeforeTargetAdjustments,
  attackDamageEventAmountForTarget,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackFillsForAttackHitReplay,
  damageAmountByTypeEntriesAfterScalarReduction,
} from "./attack-damage-events.ts";

export {
  attackDamageReductionRedirectResource,
  attackDamageReductionRedirectResourceAvailable,
  attackDamageReductionZeroDamageRedirectHoles,
  attackDamageReductionZeroDamageRedirectSelection,
  attackDamageReductionZeroDamageRedirectTargetChoices,
  hasAttackDamageReductionRedirectTargetSpatialFact,
  resolveAttackDamageReductionZeroDamageRedirectAfterReduction,
  spendAttackDamageReductionRedirectResource,
} from "./attack-damage-redirect.ts";
