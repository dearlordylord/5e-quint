// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import {
  attackSpellDamageRollAbilityModifiersIssue,
  stateWithAttackSpellDamageRollAbilityModifierUses,
} from "./attack-spell-damage-roll-ability-modifier.ts";
import {
  isHeroicInspirationDamageFill,
  retainAcceptedHeroicInspirationDamageReroll,
  resolveHeroicInspirationWeaponDamage,
} from "./heroic-inspiration-weapon-damage.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import { SINGLE_ATTACK_KEY } from "./spell-emanation-target-damage.ts";
import { hitDamageDecisions } from "./hit-damage-type-decisions.ts";

// The attack a weapon's follow-up (Cleave's second target) makes in the act.
const FOLLOW_UP_ATTACK_KEY = "follow-up";
import {
  withMarkedAttackDamage,
  type SettleAttackDamage,
} from "./marked-secondary-damage.ts";
import { qualifiedAttackRollMode } from "./attack-roll.ts";
import * as Result from "effect/Result";
// Main Attack action resolution extracted from attack-resolution.ts.

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ORDINARY_OBJECT_PROCEDURE BATTLE.DAMAGE.ATTACK_BRANCHES BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS BATTLE.SPELL.MARKED_DAMAGE_RIDER_TRANSFER
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.THROWN_WEAPON_ATTACK
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze spell.invocation-conjure-minor-elementals-emanation-aura
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.brutal-strike unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.grappler unit-feature.hunters-prey unit-feature.open-hand-technique unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.stunning-strike unit-feature.weapon-damage-dice-roll-choice unit-feature.weapon-mastery-sap unit-feature.weapon-mastery-topple unit-feature.weapon-mastery-cleave unit-feature.weapon-mastery-push unit-feature.weapon-mastery-slow unit-feature.fighter-tactical-master unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike-option-grant

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import {
  directTargetCover,
  armorClassBehindCover,
  type DirectTargetCover,
} from "@dnd/shared-algebras/cover-algebra";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import { Match } from "effect";

import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { type AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";

import {
  damageAmount as toDamageAmount,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

import {
  attackActionOptionForSubject,
  attackActionOptionsForActor,
  attackDamageDispositionHole,
  attackDamageHole,
  damageDispositionFillValidation,
  offHandWeaponOrdinaryAttackOption,
} from "./attack-damage-apply.ts";
import {
  ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE,
  ATTACK_TARGET_REQUIRED_BEFORE_ROLL_OR_DAMAGE_MESSAGE,
} from "./attack-ordering-messages.ts";
import {
  attackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
  type AttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";

import {
  attackRollHole,
  attackRollModeMatches,
  attackRollModeStands,
  attackRollRerollMode,
  attackRollModeWithOptionalOngoingFeature,
  attackRollOngoingFeatureActivationProfile,
  attackRollOngoingFeatureActivations,
  consumeSelfAttackRollEffects,
  weaponMasteryCleaveAttackRollHole,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE,
  followUpAttackWithSameWeapon,
  type FollowUpAttackSelection,
  weaponMasteryCleaveSelection,
  weaponMasteryCleaveTargetHole,
  weaponMasteryCleaveTargetAdmission,
  huntersPreyHordeBreakerAttackRollHole,
  followUpAttackDamageHole,
  followUpAttackDamageHoleIdentity,
  followUpAttackName,
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE,
  huntersPreyHordeBreakerSelection,
  huntersPreyHordeBreakerTargetHole,
  huntersPreyHordeBreakerTargetAdmission,
  recordHuntersPreyHordeBreakerUsed,
  consumeHelpAttackForAttackRoll,
  recordWeaponMasteryCleaveUsed,
  recordAttackRollOngoingFeatures,
  recordCurrentTurnAttackRoll,
  requiredAttackRollMode,
  requiredOrdinaryObjectAttackRollMode,
  tacticalMasterAttackWithReplacement,
  tacticalMasterReplacementDecisionHole,
} from "./attack-roll.ts";
import {
  resolveWeaponMasteryDamageDealtUses,
  stateAfterVexWeaponDamage,
  vexProcedureForWeaponAttack,
  weaponMasteryDamageDealtUsesWithoutDamageIssue,
} from "./weapon-mastery-uses.ts";
import {
  FOLLOW_UP_ATTACK_PROCEDURES,
  resolveTriggeredUseBodiesAfterAttackDamage,
  resolveTriggeredUsesAfterAttackDamage,
  questionAfterWindow,
  triggeredUseFillsAtPointIssue,
  triggeredUseFillsNameAttack,
  type FollowUpAttackProcedure,
  type FollowUpAttackTurn,
  type OfferedFollowUpAttack,
  type TriggeredUseReactionStep,
  type EarlierTriggeredUses,
  type TriggeredUseDoneAfterWindow,
  type TriggeredUseReactionWindow,
  type TriggeredUseReactionWindows,
  type TriggeredUsesAfterAttackDamage,
} from "./triggered-use-stage.ts";
import { attackHitSpellCastReactionFactsFromFills } from "./spell-cast-reaction-facts-fill.ts";
import { resolveWeaponMasteryGraze } from "./weapon-mastery-graze.ts";

import {
  attackHitPointDamageApplication,
  finishAttackDamageApplication,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  recordAttackDamageUnitsUsed,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";

import {
  activeSpellWeaponDamageRiders,
  applyAvailableSpellDamageReduction,
  applyAvailableSourceDamageRollPenalty,
  attackDamageByTypeEntries,
  damageAmountByTypeAfterTargetAdjustments,
  damageAmountByTypeEntriesToMap,
  damageAmountByTypeMapEntries,
  fixedAttackDamageByTypeEntries,
  isSourceDamageRollPenaltyRollFill,
  ongoingFeatureDamageModifier,
  prospectiveAttackDamageTypes,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  sourceDamageRollPenaltyRollFillMatchesDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  type DamageAmountByTypeEntry,
} from "./damage-helpers.ts";

import {
  attackDamageEventAfterPendingReductions,
  attackDamageEventAmountBeforeTargetAdjustments,
  attackDamageEventAmountForTarget,
  attackDamageEventTakenByTarget,
  attackDamageEventHitPointMaximumDecrease,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackDamageInterruptionFrame,
  battleAttackHostParticipantId,
  attackFillsForAttackHitReplay,
} from "./attack-damage-events.ts";
import {
  redirectRejectionReasons,
  resolveAttackDamageReductionZeroDamageRedirectAfterReduction,
} from "./attack-damage-redirect.ts";
import { resumeInterruptedProcedure } from "./interrupt-continuation.ts";
import {
  resolveAttackFollowUpContinuations,
  type BattleAttackContinuationResolutionInput,
  type BattleAttackResolvers,
} from "./attack-resolvers.ts";
import {
  maybeOpenInterruptWindow,
  maybeOpenAttackHitReactionWindow,
  maybeOpenSightReactionWindow,
  maybeOpenSaveFailedAtPrimaryAttackDamageWindow,
  type SaveFailedAtDamage,
  journaledPrimaryAttackDamageSequence,
  passPrimaryAttackDamageWindows,
  openPrimaryAttackAfterDamageSequenceInterruptWindow,
  primaryAttackAfterDamageWork,
} from "./interrupt-execution.ts";
import { battleKeptAnswersWithSubmitted } from "./battle-fill-equality.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  stateWithThrownWeaponReleased,
  stateWithThrownWeaponReleasedPendingContinuation,
  withThrownWeaponReleased,
} from "./thrown-weapon-release.ts";
import {
  attackDeflectionIssue,
  attackTargetIsLegal,
  qualifyAttackTargetFacts,
} from "./attack-spatial.ts";
import { projectileDeflectionIssue } from "./projectile-deflection.ts";

import {
  attackTargetHole,
  ordinaryAttackTargetHole,
  ordinaryObjectAttackOptionIsSupported,
  revealHidden,
} from "./hole-helpers.ts";
import {
  needsHolesResult,
  needsHolesResultWithProcedure,
} from "./needs-holes-result.ts";
import { distanceAfterPushField } from "./distance-after-push.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";

import { attackKindForDeflectRedirect } from "./movement-speed.ts";

import {
  attackDamageReductionRedirectDamageTypeValue,
  attackFillSet,
  attackTriggeredUseFills,
  selectedAttackFillSet,
} from "./attack-fill-set.ts";
import {
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_INSTANCE,
} from "./domain-constants.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import {
  battleStateAfterTargetActionEarlyEndForActor,
  targetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
} from "./targeting-save-interdiction.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  attackTargetHitFillsArePresent,
  weaponAttackDuplicateHit,
} from "./weapon-attack-duplicate-hit.ts";
import {
  attackHitAfterDamage,
  attackHitUsesAfterDamage,
  attackHitUsesAfterDamageWork,
  resolveFollowUpAttackHitUsesForSubject,
  resolveAttackHitUses,
  HIT_ORDER_WITHOUT_REACTION_WINDOWS,
  NO_HIT_SPELL_CASTING,
  type AttackHitOrder,
} from "./attack-hit-uses.ts";
import { auraSavesOf } from "./emanation-aura-melee-hit-save.ts";
import { weaponAttackMeleeHit } from "./melee-hit-on-creature.ts";
import {
  attackHitDamageSpellCastAt,
  journaledAttackHitDamageSpellCast,
  attackHitDamageSpellInvocation,
  attackHitDamageSpellUses,
  type AttackHitDamageSpellCast,
} from "./attack-hit-damage-spells.ts";
import { attackHitEffectSpellUses } from "./attack-hit-effect-spells.ts";
import {
  cunningStrikeDamageContinuation,
  cunningStrikeOptionAtHit,
  cunningStrikeFailedSave,
  resolveCunningStrikeAfterAttackDamage,
} from "./cunning-strike.ts";
import { attackMovementFactIssue } from "./attack-forced-movement-fact.ts";
import { attackWithSettledAlternativeDamage } from "./stat-block-alternative-damage.ts";
import { attackWithSettledStraightMovementRider } from "./stat-block-straight-movement-rider.ts";
import { attackSmothersInsteadOfDamage } from "./stat-block-smothering.ts";
import { attackHitRiders } from "./stat-block-attack-hit-riders.ts";
import {
  attackRequiresObjectFlammability,
  attackSetsObjectOnFire,
} from "./burning.ts";
import {
  battleWithHitGrantedAttack,
  hitGrantedAttackTargetLimit,
} from "./stat-block-hit-granted-attack.ts";
import { battleWithAttackersNextAttackRollRider } from "./stat-block-next-attack-roll.ts";
import { attackLimit } from "../statblock-attack-limit-support.ts";
import { attackTimedConditions } from "../statblock-attack-timed-condition-support.ts";
import {
  attackRollHoleWithBrutalStrikeForfeiture,
  attackRollModeAfterBrutalStrike,
  battleStateAfterBrutalStrikeAttackCompletion,
  battleStateAfterBrutalStrikeRollSelection,
  brutalStrikeAttackRollIssue,
  brutalStrikeDamageRider,
  brutalStrikeOnAttackRoll,
  brutalStrikeSelection,
  type BrutalStrikePending,
} from "./brutal-strike-attack-roll.ts";
import type { BrutalStrikeSelection } from "./brutal-strike-effect.ts";

import {
  attackDamageComponents,
  attackCanCarryKnockOutChoice,
  attackTargetConstraint,
  eligibleAttackDamageRiders,
  frenzyDamageTypeDecision,
  frenzyAttackDamageRiders,
  eligibleAttackDamageDieFloorProcedureRefs,
  eligibleWeaponDamageDiceRollChoiceProcedureRefs,
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
  attackOutcomeFactsForAttack,
  ADDITIONAL_WEAPON_ATTACK_GRANT,
  attackGrantForHostSubject,
  CREATURE_ATTACK_TARGET,
} from "./statblock-attacks.ts";
import { recordAttackRollDefenseHit } from "./attack-roll-defense.ts";
import {
  spendAmmunitionForAcceptedAttack,
  spendAmmunitionForAcceptedAttackPendingContinuation,
} from "../battle-ammunition.ts";
import { type BattleFollowUpAttack } from "../unit-feature-execution-constants.ts";

import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import {
  spellAttackRerollUnsupportedIssue,
  spellDamageRerollUnsupportedIssue,
} from "./spell-reroll-issues.ts";
import type {
  AttackBattleResolutionInput,
  BattleAttackDamageDisposition,
  BattleAttackDamageDispositionHole,
  BattleAttackHostSubject,
  BattleAttackHitContinuation,
  BattleAttackHitUsesAfterDamage,
  BattlePendingAttackDamageReduction,
  BattlePrimaryAttackFollowUp,
  BattleHordeBreakerHit,
  BattleAttackHitAfterDamage,
  BattleFollowUpAttackFrame,
  BattlePrimaryAttackFollowUpFrame,
  BattleAttackDamageEvent,
  BattleAttackRollHole,
  BattleAttackRollRelationshipFact,
  BattleAttackRollResult,
  BattleAttackHitRecord,
  BattleAttackRollRecord,
  AttackSpellDamageAddition,
  BattleAfterDamageEvent,
  AttackDamageRider,
  OfferedAttackDamageRider,
  BattleCreatureState,
  BattleFill,
  BattleAttackDamageInterruptionContinuationFacts,
  BattleRolledDiceFill,
  BattleHoleId,
  BattleInterruptedProcedure,
  BattleAttackHitOrderProgress,
  BattleHitSpellCastResumePoint,
  BattleObjectIgnitionOutcome,
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleSpellCastReactionFact,
  SpellAttackDamageComponent,
  SpellTargetDamageRider,
  BattleState,
  BattleTargetSpatialFact,
  BattleTerminalResolutionResult,
  BattleUnitFeatureDecisionHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import {
  isCharacterExtraAttackSubject,
  isOffHandExtraAttackSubject,
} from "../battle-subjects.ts";
import type {
  AttackFillSet,
  OrdinaryObjectAttackFillSet,
} from "./battle-runtime-protocol.ts";
import {
  attackExecutionSelectionForOption,
  boundAttackExecutionSelectionMatchesOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { type CombatantId } from "../identity.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import type { DamageType } from "@dnd/surface/surface/types";
import { objectDamageOutcomeFromComponents } from "./object-damage.ts";
import {
  attackRollHitsWithCriticalThreshold,
  attackRollHitIsCritical,
  attackRollIsCriticalHit,
  criticalThresholdForAttack,
  needsAttackDamageConcentrationResult,
  spendAttackAction,
  spendAttackActionForSubject,
  validateAttackDamageDieFloorChoice,
  resolveFollowUpAttackDamageChoice,
  validateAttackDamageFill,
} from "./attack-resolution.ts";
import { resolveAttackWithWeaponChange } from "./attack-weapon-change.ts";
import { ActionJournalRun, type ActionJournalToRun } from "./action-journal.ts";
import { rolledTurnBehaviorAllowsAttackOption } from "./rolled-turn-behavior.ts";

export function resolveAttack(
  input: AttackBattleResolutionInput & JournaledAttack,
): BattleResolutionResult {
  return resolveAttackWithWeaponChange(input, resolveAttackAfterWeaponChange);
}

/** The run of a journaled attack, whose Reaction windows are calls inside it. */
type JournaledAttack = { readonly journalRun?: ActionJournalRun };

function resolveJournaledAttack(
  input: AttackBattleResolutionInput,
  journal: ActionJournalToRun,
): BattleResolutionResult {
  const journalRun = new ActionJournalRun(journal, input.state);
  return journalRun.finish(resolveAttack({ ...input, journalRun }));
}

function resolveAttackAfterWeaponChange(
  input: AttackBattleResolutionInput & JournaledAttack,
): BattleResolutionResult {
  const attack = attackActionOptionForSubject(input.state, input.subject);
  if (attack == null) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Attack resolution requires a supported Attack action option.",
    );
  }
  if (
    !rolledTurnBehaviorAllowsAttackOption(
      input.state,
      input.subject.actorId,
      attack,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The creature rolled to make one melee attack this turn.",
    );
  }
  // The target as chosen: Sanctuary can move the attack to another creature.
  const targetFill = input.fills.find(
    (fill) => fill.holeId === ATTACK_TARGET_HOLE_ID,
  );
  const targetId =
    targetFill?.kind === "targetChoice" ? targetFill.value : undefined;
  if (
    targetFill !== undefined &&
    hitGrantedAttackTargetLimit(
      input.state,
      input.subject.actorId,
      attack,
    )?.some((allowed) => allowed === targetId) === false
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "With no action left, this attack can only be made against the creature whose hit granted it.",
    );
  }
  return resolveSelectedAttackProcedure(
    input,
    attack,
    (state, _actorId, selected, timing) =>
      spendAttackActionForSubject(
        state,
        input.subject,
        selected,
        timing,
        targetId,
      ),
  );
}

type AttackProcedureResolutionInput = JournaledAttack &
  Omit<AttackBattleResolutionInput, "subject"> & {
  readonly subject: BattleAttackHostSubject;
  /**
   * The damage the spell that makes this attack adds to its hit (True
   * Strike's Radiant dice), for a spell's weapon attack.
   */
  readonly hostedSpellDamageAdditions?: ReadonlyNonEmptyArray<AttackSpellDamageAddition>;
};

type SpendAttackProcedure<
  Attack extends SupportedAttackActionOption = SupportedAttackActionOption,
> = (
  state: Parameters<typeof spendAttackAction>[0],
  actorId: Parameters<typeof spendAttackAction>[1],
  attack: Attack,
  timing: { readonly kind: "acceptedAttack" | "attackPreventedBeforeRoll" },
) => ReturnType<typeof spendAttackAction>;

export {
  ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE,
  ATTACK_TARGET_REQUIRED_BEFORE_ROLL_OR_DAMAGE_MESSAGE,
} from "./attack-ordering-messages.ts";

const byKind = Match.discriminator("kind");
const byTag = Match.discriminator("tag");

function resolveOrdinaryObjectAttack<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly fillSet: OrdinaryObjectAttackFillSet;
  readonly spendAttackProcedure: SpendAttackProcedure<Attack>;
}): BattleResolutionResult {
  const { attack, attackerId, fillSet } = input;
  if (ordinaryObjectAttackIsUnsupported(input)) {
    return invalidResult(
      input.input.state,
      "unsupportedActOption",
      "This attack procedure does not support an ordinary object target.",
    );
  }
  const targetAdmission = admitOrdinaryObjectAttackTarget({
    state: input.input.state,
    target: fillSet.target,
    attackerId,
    attack,
  });
  if (Result.isFailure(targetAdmission)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      targetAdmission.failure,
    );
  }
  const { objectFact, targetCover } = targetAdmission.success;
  const rollPreparation = prepareOrdinaryObjectAttackRoll({
    input: input.input,
    attack,
    attackerId,
    fillSet,
    objectFact,
    targetCover,
  });
  if (rollPreparation.tag === "result") return rollPreparation.result;
  const rollOutcome = resolveOrdinaryObjectAttackRoll({
    input: input.input,
    attack,
    attackerId,
    fillSet,
    objectFact,
    rollPreparation,
    targetCover,
  });
  if (rollOutcome.tag === "result") return rollOutcome.result;
  if (rollOutcome.tag === "miss") {
    return input.spendAttackProcedure(rollOutcome.state, attackerId, attack, {
      kind: "acceptedAttack",
    });
  }
  return resolveOrdinaryObjectAttackHit({
    ...input,
    attack: attackWithSettledAlternativeDamage({
      state: rollOutcome.state,
      attackerId,
      target: null,
      attack,
      targetSpatialFacts: [],
    }),
    objectFact,
    attackRolledState: rollOutcome.state,
    effectiveAttackRoll: rollOutcome.effectiveAttackRoll,
  });
}

type OrdinaryObjectAttackTableFact =
  OrdinaryObjectAttackFillSet["target"]["spatialFacts"][number];

function ordinaryObjectAttackIsUnsupported<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
}): boolean {
  return (
    input.input.subject.tag !== "action" ||
    input.input.subject.action !== "attack" ||
    !ordinaryObjectAttackOptionIsSupported(
      input.input.state,
      input.attackerId,
      input.attack,
    )
  );
}

function admitOrdinaryObjectAttackTarget<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly target: OrdinaryObjectAttackFillSet["target"];
  readonly attackerId: CombatantId;
  readonly attack: Attack;
}): Result.Result<
  {
    readonly objectFact: OrdinaryObjectAttackTableFact;
    readonly targetCover: DirectTargetCover;
  },
  string
> {
  const objectFact =
    input.target.spatialFacts.length === 1
      ? input.target.spatialFacts[0]
      : undefined;
  const targetCover = directTargetCover(objectFact?.cover);
  const issues = ordinaryObjectAttackTargetIssues({
    state: input.state,
    objectFact,
    targetCover,
    attackerId: input.attackerId,
    objectId: input.target.objectId,
    attack: input.attack,
  });
  return objectFact === undefined || targetCover === null || issues.length > 0
    ? Result.fail(`Invalid object attack target: ${issues.join("; ")}.`)
    : Result.succeed({ objectFact, targetCover });
}

function ordinaryObjectAttackTargetIssues<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly objectFact: OrdinaryObjectAttackTableFact | undefined;
  readonly targetCover: DirectTargetCover | null;
  readonly attackerId: CombatantId;
  readonly objectId: OrdinaryObjectAttackFillSet["target"]["objectId"];
  readonly attack: Attack;
}): readonly string[] {
  if (input.objectFact === undefined) {
    return ["exactly one object attack table fact is required"];
  }
  return [
    ...(input.objectFact.actorId === input.attackerId
      ? []
      : ["the table fact actor does not match the attacker"]),
    ...(input.objectFact.objectId === input.objectId
      ? []
      : ["the table fact object does not match the selected object"]),
    ...(input.targetCover === null
      ? ["Total Cover prevents direct targeting"]
      : []),
    ...(attackTargetConstraint(input.attack).kind ===
    input.objectFact.range.kind
      ? []
      : ["the table range fact does not satisfy the selected attack"]),
    ...[
      projectileDeflectionIssue(
        input.state,
        input.attack,
        input.objectFact.projectileDeflectedBy,
      ),
      objectFlammabilityIssue(input.attack, input.objectFact),
    ].filter((issue) => issue !== null),
  ];
}

function objectFlammabilityIssue(
  attack: BoundSupportedAttackActionOption,
  { flammability }: OrdinaryObjectAttackTableFact,
): string | null {
  return attackRequiresObjectFlammability(attack) && flammability === undefined
    ? "the attack starts fires, so the table fact must state the object's flammability"
    : null;
}

type OrdinaryObjectAttackRollPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "accepted";
      readonly effectiveAttackRoll: BattleAttackRollResult;
    }
  | {
      readonly tag: "ready";
      readonly roll: BattleAttackRollResult;
      readonly effectiveAttackRoll: BattleAttackRollResult;
      readonly afterRollUses: AttackRollAfterRollUses;
      readonly activation: ReturnType<
        typeof attackRollOngoingFeatureActivationProfile
      >;
    };

type OrdinaryObjectAttackRollContext<
  Attack extends BoundSupportedAttackActionOption,
> = {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly fillSet: OrdinaryObjectAttackFillSet;
  readonly objectFact: OrdinaryObjectAttackTableFact;
  readonly targetCover: DirectTargetCover;
};

function ordinaryObjectAttackRollHits<
  Attack extends BoundSupportedAttackActionOption,
>(
  context: Pick<
    OrdinaryObjectAttackRollContext<Attack>,
    "input" | "attack" | "attackerId" | "objectFact" | "targetCover"
  >,
  attackRoll: BattleAttackRollResult,
): boolean {
  return (
    context.objectFact.projectileDeflectedBy === undefined &&
    attackRollHitsWithCriticalThreshold(
      attackRoll,
      armorClassBehindCover(
        Number(context.objectFact.armorClass),
        context.targetCover,
      ),
      criticalThresholdForAttack(
        context.input.state.combatants.get(context.attackerId),
        context.attack,
      ),
    )
  );
}

function ordinaryObjectAttackRollHole(
  input: OrdinaryObjectAttackRollContext<BoundSupportedAttackActionOption>,
  rollMode: ReturnType<typeof requiredOrdinaryObjectAttackRollMode>,
) {
  const { state } = input.input;
  return attackRollHole(
    state.combatants.get(input.attackerId),
    input.attack,
    rollMode,
    attackRollOngoingFeatureActivations(state, input.attackerId, input.attack),
  );
}

function prepareOrdinaryObjectAttackRoll<
  Attack extends BoundSupportedAttackActionOption,
>(
  input: OrdinaryObjectAttackRollContext<Attack>,
): OrdinaryObjectAttackRollPreparation {
  const attackRoll = input.fillSet.attackRoll;
  const accepted = acceptedOrdinaryObjectAttackPreparation(input);
  if (accepted !== null) return accepted;
  const baselineRollMode = requiredOrdinaryObjectAttackRollMode(
    input.input.state,
    input.attackerId,
    input.attack,
    input.objectFact,
    input.input.battleObserverSenses,
  );
  if (attackRoll === undefined) {
    return input.fillSet.damageRoll !== undefined ||
      input.fillSet.frenzyDamageTypeChoice !== undefined
      ? {
          tag: "result",
          result: invalidResult(
            input.input.state,
            "invalidFill",
            ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE,
          ),
        }
      : {
          tag: "result",
          result: needsHolesResult(input.input.state, input.input.subject, [
            ordinaryObjectAttackRollHole(input, baselineRollMode),
          ]),
        };
  }
  const activation = attackRollOngoingFeatureActivationProfile(
    input.input.state,
    input.attackerId,
    input.attack,
    attackRoll.activatedOngoingFeatureProcedureRef,
    false,
  );
  const requiredRollMode = attackRollModeWithOptionalOngoingFeature(
    baselineRollMode,
    activation,
  );
  const rollIssue = ordinaryObjectAttackRollIssue({
    attackRoll,
    requiredRollMode,
    activation,
  });
  if (rollIssue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", rollIssue),
    };
  }
  const afterRoll = attackRollAfterRollDecisions({
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.attackerId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll,
    requiredRollMode,
    misses: (roll) => !ordinaryObjectAttackRollHits(input, roll),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        attackRollHoleAskedAfterRoll(
          ordinaryObjectAttackRollHole(input, requiredRollMode),
          afterRoll.ask,
        ),
      ]),
    };
  }
  if (afterRoll.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", afterRoll.issue),
    };
  }
  return {
    tag: "ready",
    roll: attackRoll,
    effectiveAttackRoll: afterRoll.roll,
    afterRollUses: afterRoll.uses,
    activation,
  };
}

// Direct reducer resumes carry an admitted BattleState. Public archives must
// replay their submitted operations from a settled root and match the result.
function acceptedOrdinaryObjectAttackPreparation(
  context: OrdinaryObjectAttackRollContext<BoundSupportedAttackActionOption>,
): Extract<
  OrdinaryObjectAttackRollPreparation,
  { readonly tag: "accepted" | "result" }
> | null {
  const { state, subject } = context.input;
  const accepted = subjectContinuationPhaseFor(
    state,
    subject,
  ).acceptedOrdinaryObjectAttackRoll;
  if (accepted === undefined) return null;
  if (
    canonicalStructuralKey(accepted.target) !==
      canonicalStructuralKey(context.objectFact) ||
    canonicalStructuralKey(accepted.roll) !==
      canonicalStructuralKey(context.fillSet.attackRoll)
  ) {
    return {
      tag: "result",
      result: invalidResult(
        state,
        "invalidFill",
        "The accepted object attack target and roll cannot change while it resumes.",
      ),
    };
  }
  return { tag: "accepted", effectiveAttackRoll: accepted.effectiveRoll };
}

function ordinaryObjectAttackRollIssue(input: {
  readonly attackRoll: BattleAttackRollResult;
  readonly activation: ReturnType<
    typeof attackRollOngoingFeatureActivationProfile
  >;
  readonly requiredRollMode: ReturnType<
    typeof requiredOrdinaryObjectAttackRollMode
  >;
}): string | null {
  if (
    !attackRollResultIsValid(input.attackRoll) ||
    input.attackRoll.missToHitReplacementProcedureRef !== undefined ||
    spellAttackRerollUnsupportedIssue(input.attackRoll) !== null
  ) {
    return "Object attack roll does not match the ordinary attack-roll protocol.";
  }
  if (
    input.attackRoll.activatedOngoingFeatureProcedureRef !== undefined &&
    input.activation === null
  ) {
    return "Attack-roll ongoing feature activation is not available for this attack roll.";
  }
  if (!attackRollModeMatches(input.attackRoll, input.requiredRollMode)) {
    return "Attack roll mode does not match the current object attack rule.";
  }
  return null;
}

type OrdinaryObjectAttackRollOutcome =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "miss"; readonly state: BattleState }
  | {
      readonly tag: "hit";
      readonly state: BattleState;
      readonly effectiveAttackRoll: BattleAttackRollResult;
    };

function resolveOrdinaryObjectAttackRoll<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly fillSet: OrdinaryObjectAttackFillSet;
  readonly objectFact: OrdinaryObjectAttackTableFact;
  readonly rollPreparation: Extract<
    OrdinaryObjectAttackRollPreparation,
    { readonly tag: "ready" | "accepted" }
  >;
  readonly targetCover: DirectTargetCover;
}): OrdinaryObjectAttackRollOutcome {
  if (input.rollPreparation.tag === "accepted") {
    return {
      tag: "hit",
      state: input.input.state,
      effectiveAttackRoll: input.rollPreparation.effectiveAttackRoll,
    };
  }
  const hit = ordinaryObjectAttackRollHits(
    input,
    input.rollPreparation.effectiveAttackRoll,
  );
  const attackRollState = battleStateAfterAttackRollAfterRollUses(
    battleStateAfterTargetActionEarlyEndForActor(
      input.input.state,
      input.attackerId,
    ),
    input.rollPreparation.afterRollUses,
  );
  const attackRollObservedState = recordCurrentTurnAttackRoll(
    revealHidden(attackRollState, input.attackerId),
    input.attackerId,
    input.rollPreparation.activation,
  );
  const attackRolledState = consumeSelfAttackRollEffects(
    attackRollObservedState,
    input.attackerId,
  );
  if (!hit) {
    return input.fillSet.damageRoll !== undefined ||
      input.fillSet.frenzyDamageTypeChoice !== undefined
      ? {
          tag: "result",
          result: invalidResult(
            input.input.state,
            "invalidFill",
            "Attack damage can only be filled after a hit.",
          ),
        }
      : { tag: "miss", state: attackRolledState };
  }
  const effectiveAttackRoll = input.rollPreparation.effectiveAttackRoll;
  return {
    tag: "hit",
    state: {
      ...attackRolledState,
      subjectResolutionPhase: {
        ...subjectContinuationPhaseFor(attackRolledState, input.input.subject),
        acceptedOrdinaryObjectAttackRoll: {
          target: input.objectFact,
          roll: input.rollPreparation.roll,
          effectiveRoll: effectiveAttackRoll,
        },
      },
    },
    effectiveAttackRoll,
  };
}

function resolveOrdinaryObjectAttackHit<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly fillSet: OrdinaryObjectAttackFillSet;
  readonly objectFact: OrdinaryObjectAttackTableFact;
  readonly attackRolledState: BattleState;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly spendAttackProcedure: SpendAttackProcedure<Attack>;
}): BattleResolutionResult {
  const frenzyDamageType = frenzyDamageTypeDecision({
    state: input.attackRolledState,
    attackerId: input.attackerId,
    attack: input.attack,
    target: "object",
    grantedBy: attackGrantForHostSubject(input.input.subject),
    hitWithAttackRoll: true,
    selectedDamageType: input.fillSet.frenzyDamageTypeChoice?.value,
  });
  if (frenzyDamageType.tag === "decisionRequired") {
    return needsHolesResult(input.attackRolledState, input.input.subject, [
      frenzyDamageType.hole,
    ]);
  }
  if (frenzyDamageType.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      frenzyDamageType.message,
    );
  }
  const attackDamageRiders = frenzyAttackDamageRiders({
    state: input.attackRolledState,
    attackerId: input.attackerId,
    attack: input.attack,
    frenzyDamageType,
  });
  const spellWeaponDamageRiders = activeSpellWeaponDamageRiders(
    input.attackRolledState,
    input.attackerId,
    input.attack,
    "object",
    attackGrantForHostSubject(input.input.subject),
  );
  const damage = ordinaryObjectAttackDamage({
    input: input.input,
    attack: input.attack,
    attackerId: input.attackerId,
    fillSet: input.fillSet,
    attackRolledState: input.attackRolledState,
    effectiveAttackRoll: input.effectiveAttackRoll,
    spellWeaponDamageRiders,
    attackDamageRiders,
  });
  if (damage.tag === "resolution") return damage.result;
  const primaryDamage = damage.entries[0];
  if (primaryDamage === undefined) {
    return invalidResult(
      input.input.state,
      "unsupportedActOption",
      "The selected attack has no supported object damage component.",
    );
  }
  const objectDamage = objectDamageOutcomeFromComponents({
    objectId: input.fillSet.target.objectId,
    components: [primaryDamage, ...damage.entries.slice(1)],
    disposition: input.objectFact.damageDisposition,
  });
  const { acceptedOrdinaryObjectAttackRoll: _acceptedRoll, ...remainingPhase } =
    subjectContinuationPhaseFor(input.attackRolledState, input.input.subject);
  const spent = input.spendAttackProcedure(
    recordAttackDamageUnitsUsed(
      battleWithAttackersNextAttackRollRider({
        state: {
          ...input.attackRolledState,
          subjectResolutionPhase: remainingPhase,
        },
        attackerId: input.attackerId,
        attack: input.attack,
      }),
      attackDamageRiders,
    ),
    input.attackerId,
    input.attack,
    { kind: "acceptedAttack" },
  );
  return spent.tag === "resolved"
    ? {
        ...spent,
        ...nonEmptyArrayProperty("objectDamages", [objectDamage]),
        ...nonEmptyArrayProperty(
          "objectIgnitions",
          objectIgnitionsFromAttackHit(input),
        ),
      }
    : spent;
}

/** The object a hit sets on fire; what the fire then does is the table's. */
function objectIgnitionsFromAttackHit({
  attack,
  attackerId,
  objectFact,
}: {
  readonly attack: BoundSupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly objectFact: OrdinaryObjectAttackTableFact;
}): readonly BattleObjectIgnitionOutcome[] {
  return attackSetsObjectOnFire(attack, objectFact.flammability)
    ? [
        {
          kind: "startsBurning",
          objectId: objectFact.objectId,
          sourceCombatantId: attackerId,
          sourceProcedureRef: attack.procedureRef,
        },
      ]
    : [];
}

function selectedAttackTargetIsValid(
  target: BattleCreatureState | undefined,
  attackerId: CombatantId,
): target is BattleCreatureState {
  return target !== undefined && target.combatantId !== attackerId;
}

type OrdinaryObjectAttackDamage =
  | Readonly<{
      readonly tag: "entries";
      readonly entries: readonly {
        readonly damageType: DamageType;
        readonly amount: number;
      }[];
    }>
  | Readonly<{
      readonly tag: "resolution";
      readonly result: BattleResolutionResult;
    }>;

function ordinaryObjectAttackDamage<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly fillSet: OrdinaryObjectAttackFillSet;
  readonly attackRolledState: BattleState;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly attackDamageRiders: ReturnType<typeof frenzyAttackDamageRiders>;
  readonly spellWeaponDamageRiders: readonly SpellAttackDamageComponent[];
}): OrdinaryObjectAttackDamage {
  const fixedDamage = fixedAttackDamageByTypeEntries(
    input.attackRolledState,
    input.attackRolledState.combatants.get(input.attackerId),
    input.attack,
    input.effectiveAttackRoll,
  );
  // A rider (Frenzy, Enlarge/Reduce's 1d4) rolls its dice on top of fixed
  // damage, as on a creature hit; only riderless fixed damage skips the roll.
  if (
    fixedDamage !== null &&
    input.attackDamageRiders.length === 0 &&
    input.spellWeaponDamageRiders.length === 0
  ) {
    return input.fillSet.damageRoll === undefined
      ? { tag: "entries", entries: fixedDamage }
      : {
          tag: "resolution",
          result: invalidResult(
            input.input.state,
            "invalidFill",
            "Fixed attack damage does not use a rolled damage fill.",
          ),
        };
  }
  const critical = attackRollIsCriticalHit(
    input.effectiveAttackRoll,
    criticalThresholdForAttack(
      input.attackRolledState.combatants.get(input.attackerId),
      input.attack,
    ),
  );
  if (input.fillSet.damageRoll === undefined) {
    return {
      tag: "resolution",
      result: needsHolesResult(
        spendAmmunitionForAcceptedAttackPendingContinuation({
          state: input.attackRolledState,
          actorId: input.attackerId,
          attack: input.attack,
          subject: input.input.subject,
        }),
        input.input.subject,
        [
          attackDamageHole(
            input.attack,
            critical,
            input.effectiveAttackRoll,
            input.attackDamageRiders,
            input.spellWeaponDamageRiders,
          ),
        ],
      ),
    };
  }
  const damageIssue = validateAttackDamageFill(
    input.fillSet.damageRoll,
    input.attack,
    critical,
    input.effectiveAttackRoll,
    input.attackDamageRiders,
    input.spellWeaponDamageRiders,
  );
  if (Result.isFailure(damageIssue)) {
    return {
      tag: "resolution",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        damageIssue.failure,
      ),
    };
  }
  return {
    tag: "entries",
    entries: attackDamageByTypeEntries(
      input.attackRolledState,
      input.attackRolledState.combatants.get(input.attackerId),
      input.attack,
      input.attack.procedureRef,
      input.fillSet.damageRoll,
      damageIssue.success.abilityModifierChoice,
      critical,
      input.effectiveAttackRoll,
      input.attackDamageRiders,
      input.spellWeaponDamageRiders,
    ),
  };
}
/**
 * The attacks whose damage can carry marked secondary damage: an Attack
 * action attack and a character's extra attacks (the Light property's extra
 * attack and the Martial Arts Bonus Unarmed Strike).
 */
function attackSubjectSupportsMarkedDamage(
  subject: BattleAttackHostSubject,
): boolean {
  return (
    (subject.tag === "action" && subject.action === "attack") ||
    isCharacterExtraAttackSubject(subject)
  );
}

export function resolveSelectedAttackProcedure<
  Attack extends BoundSupportedAttackActionOption,
>(
  input: AttackProcedureResolutionInput,
  selectedAttack: Attack,
  spendSelectedAttackProcedure: SpendAttackProcedure<Attack>,
): BattleResolutionResult {
  if (
    attackSubjectSupportsMarkedDamage(input.subject) &&
    (selectedAttack.kind === "weapon" ||
      selectedAttack.kind === "unarmedStrike")
  )
    return withMarkedAttackDamage(input, (host, settle) =>
      resolveSelectedAttackBeforeDamage(
        host,
        selectedAttack,
        spendSelectedAttackProcedure,
        settle,
      ),
    );
  return resolveSelectedAttackBeforeDamage(
    input,
    selectedAttack,
    spendSelectedAttackProcedure,
    (damage, damageEventHoleId) => {
      const application = attackHitPointDamageApplication(damage);
      if (application === undefined)
        return { tag: "settled", state: damage.state, consumed: 0 };
      const resolved = resolveDamageRelationshipApplication({
        application,
        damageEventHoleId,
        fills: input.fills,
      });
      if (resolved.tag !== "ok") return resolved;
      return {
        tag: "settled",
        state: finishAttackDamageApplication(damage, resolved.state),
        consumed: 0,
        consumedRelationships: resolved.consumedFills,
      };
    },
  );
}

function selectedAttackFillsWithHeroicInspiration(
  input: AttackProcedureResolutionInput,
  attack: BoundSupportedAttackActionOption,
  attackerId: CombatantId,
) {
  const heroicDamageFills = input.fills.filter(isHeroicInspirationDamageFill);
  const allowsHeroicDamage =
    input.subject.tag === "action" &&
    input.subject.action === "attack" &&
    attack.kind === "weapon";
  if (heroicDamageFills.length > 0 && !allowsHeroicDamage) {
    return {
      heroicDamageFills,
      allowsHeroicDamage,
      parsedFillSet: {
        tag: "invalid" as const,
        message: "This attack does not own a Heroic Inspiration damage reroll.",
      },
    };
  }
  const parsedFillSet = selectedAttackFillSet(
    input.fills.filter((fill) => !isHeroicInspirationDamageFill(fill)),
    attackerId,
    input.state,
    false,
    { hordeBreakerTacticalMasterAllowed: true },
  );
  if (
    heroicDamageFills.length > 0 &&
    (parsedFillSet.tag !== "ok" || parsedFillSet.damageRoll === undefined)
  ) {
    return {
      heroicDamageFills,
      allowsHeroicDamage,
      parsedFillSet: {
        tag: "invalid" as const,
        message:
          "Resolve the original weapon damage roll before its Heroic Inspiration reroll.",
      },
    };
  }
  return { heroicDamageFills, allowsHeroicDamage, parsedFillSet };
}

function primaryAttackDamageReroll(input: {
  readonly originalState: BattleState;
  readonly hitAppliedState: BattleState;
  readonly attackRolledState: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly attackerId: CombatantId;
  readonly allowsHeroicDamage: boolean;
  readonly heroicDamageFills: Parameters<
    typeof resolveHeroicInspirationWeaponDamage
  >[0]["fills"];
  readonly components: Parameters<typeof attackDamageComponents>;
  readonly roll: BattleRolledDiceFill;
}) {
  const {
    originalState,
    hitAppliedState,
    attackRolledState,
    subject,
    attackerId,
    allowsHeroicDamage,
    heroicDamageFills,
    components,
    roll,
  } = input;
  const heroicDamage = allowsHeroicDamage
    ? resolveHeroicInspirationWeaponDamage({
        state: hitAppliedState,
        subject,
        attackerId,
        components: attackDamageComponents(...components),
        roll,
        fills: heroicDamageFills,
      })
    : {
        tag: "ready" as const,
        state: hitAppliedState,
        roll,
      };
  if (heroicDamage.tag === "invalid") {
    return {
      tag: "result" as const,
      result: invalidResult(originalState, "invalidFill", heroicDamage.message),
    };
  }
  if (heroicDamage.tag === "needsHole") {
    return {
      tag: "result" as const,
      result: needsHolesResult(hitAppliedState, subject, [heroicDamage.hole]),
    };
  }
  const damageState = heroicDamage.state;
  return {
    ...heroicDamage,
    redirectReplayState:
      damageState === hitAppliedState ? attackRolledState : damageState,
  };
}

function unexpectedPrimaryAttackSourceDamageRollPenalty(
  fills: ReturnType<typeof primaryAttackSourceDamageRollPenaltyRolls>,
  expected: ReturnType<typeof sourceDamageRollPenaltyRollHoleForDamageRoll>,
) {
  return unexpectedSourceDamageRollPenaltyRoll(
    fills,
    expected === null ? [] : [expected],
  );
}

function fillsBeforePrimaryAttackRollIssue(
  fillSet: ParsedAttackFillSet,
): string | null {
  if (
    triggeredUseFillsNameAttack(fillSet.triggeredUseFills, ATTACK_ROLL_HOLE_ID)
  )
    return "An attack outcome use requires its attack roll.";
  /* v8 ignore start -- @preserve -- Malformed resolution input: damage fills require the selected attack roll. */
  return fillSet.damageRoll != null ||
    fillSet.damageDispositionFilled ||
    fillSet.sourceDamageRollPenaltyRolls.length > 0
    ? ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE
    : null;
  /* v8 ignore stop -- @preserve */
}

/**
 * The attack roll's stage of a weapon attack on a creature, once its roll is
 * checked against the attack's roll mode: the after-roll decisions, hit and
 * Critical Hit, the battle the roll leaves, and what the hit offers its damage (its
 * riders, damage dice choices and fixed damage). A question or refusal on the
 * way comes back as the subject's result.
 */
function resolveAttackRollStage<
  Attack extends BoundSupportedAttackActionOption,
>(
  stage: AttackRollStageInput<Attack>,
): AttackRollStage | BattleResolutionResult {
  const settled = settleAttackRoll(stage);
  if (settled.tag !== "settled") return settled;
  const rolled = attackRolledStateAfterRoll(stage, settled);
  const duplicate = duplicateHitResult(stage, settled, rolled);
  return duplicate ?? attackRollStageOfRoll(stage, settled, rolled);
}

/**
 * The attack roll's stage once the Reactions to its hit are done, on the
 * battle they left: the roll is judged against the target as it now is, with
 * the decisions a miss brought it. What the roll itself did to the battle is
 * done already, in this same run.
 */
function attackRollStageAfterHitReactions<
  Attack extends BoundSupportedAttackActionOption,
>(
  stage: AttackRollStageInput<Attack>,
  hiddenBeforeAttack: BattleAttackRollRecord["hiddenBeforeAttack"],
): AttackRollStage | BattleResolutionResult {
  const settled = settleAttackRoll(stage);
  if (settled.tag !== "settled") return settled;
  const { input, attack, attackerId, target, fillSet } = stage;
  const { effectiveAttackRoll, criticalThreshold, hit } = settled;
  const attackRolledState = recordAttackRollMissToHitReplacementUsed(
    recordAttackRollDefenseHit(
      battleStateAfterAttackRollAfterRollUses(
        input.state,
        settled.afterRollUses,
      ),
      attackerId,
      target.combatantId,
      hit,
    ),
    attackerId,
    settled.missToHitReplacement,
    {
      subject: input.subject,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
    },
  );
  return attackRollStageOfRoll(stage, settled, {
    attackRolledState,
    hiddenBeforeAttack,
    critical: attackRollHitIsCritical({
      battle: attackRolledState,
      roll: effectiveAttackRoll,
      criticalThreshold,
      hit,
      attackerId,
      target,
      attack,
      targetSpatialFacts: fillSet.targetSpatialFacts,
    }),
  });
}

/** What the rest of the attack reads of a roll that stands. */
function attackRollStageOfRoll<Attack extends BoundSupportedAttackActionOption>(
  stage: AttackRollStageInput<Attack>,
  settled: SettledAttackRoll,
  rolled: RolledAttack,
): AttackRollStage | BattleResolutionResult {
  const { input, attack, attackerId, target, fillSet, grantedBy } = stage;
  const { attackRolledState } = rolled;
  const { attacker, hit } = settled;
  const offers = hitDamageOffers(stage, settled, attackRolledState);
  if (offers.tag === "result") return offers.result;
  const grazeMissDamage = weaponMasteryGrazeMissDamage({
    invalidFillState: input.state,
    state: attackRolledState,
    subject: input.subject,
    attacker,
    targetId: target.combatantId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attack,
    hit,
    fills: fillSet.triggeredUseFills,
    grantedBy,
  });
  if (grazeMissDamage.tag === "result") return grazeMissDamage.result;
  const record: BattleAttackRollRecord = {
    attackRoll: settled.effectiveAttackRoll,
    criticalHit: rolled.critical,
    hiddenBeforeAttack: rolled.hiddenBeforeAttack,
    ...offers.offers,
  };
  return {
    tag: "rolled",
    attacker,
    attackRolledState,
    hit,
    settled: record,
    // A miss deals damage only through Graze, whose fixed amount takes no riders.
    ...fixedDamageAfterTargetAdjustments(
      attackRolledState,
      target,
      hit
        ? fixedHitDamageByType(attackRolledState, attackerId, attack, record)
        : grazeMissDamage.damageByType,
    ),
  };
}

/** The attack roll as it settled: its after-roll decisions, and hit or miss. */
type SettledAttackRoll = {
  readonly tag: "settled";
  readonly attacker: BattleCreatureState;
  readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
  readonly afterRollUses: AttackRollAfterRollUses;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly missToHitReplacement: ReturnType<
    typeof selectedAttackRollMissToHitReplacement
  >;
  readonly hit: boolean;
};

/**
 * The attack roll with its after-roll decisions, against the target's Armor
 * Class: whether it hits, also by a replacement of a miss.
 */
function settleAttackRoll<Attack extends BoundSupportedAttackActionOption>({
  input,
  attack,
  attackerId,
  target,
  targetAdmission,
  attackRoll,
  resolvedRequiredRollMode,
  brutalStrikeSelected,
}: AttackRollStageInput<Attack>): SettledAttackRoll | BattleResolutionResult {
  const attacker = input.state.combatants.get(attackerId);
  if (attacker === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack actor is no longer in the battle.",
    );
  }
  const criticalThreshold = criticalThresholdForAttack(attacker, attack);
  const targetArmorClass = armorClassAgainstAttack(
    input.state,
    target,
    targetAdmission.cover,
  );
  const hits = (roll: BattleAttackRollResult) =>
    !targetAdmission.projectileDeflected &&
    attackRollHitsWithCriticalThreshold(
      roll,
      targetArmorClass,
      criticalThreshold,
    );
  const afterRoll = attackRollAfterRollDecisions({
    state: input.state,
    subject: input.subject,
    attackerId: attackerId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll: attackRoll,
    requiredRollMode: resolvedRequiredRollMode,
    misses: (roll) => !hits(roll),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return needsHolesResult(input.state, input.subject, [
      attackRollHoleAskedAfterRoll(
        attackRollHoleWithBrutalStrikeForfeiture(
          attackRollHole(
            attacker,
            attack,
            resolvedRequiredRollMode,
            attackRollOngoingFeatureActivations(
              input.state,
              attackerId,
              attack,
            ),
          ),
          brutalStrikeSelected,
        ),
        afterRoll.ask,
      ),
    ]);
  }
  if (afterRoll.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", afterRoll.issue);
  }
  const effectiveAttackRoll = afterRoll.roll;
  const ordinaryHit = hits(effectiveAttackRoll);
  const missToHitReplacement = selectedAttackRollMissToHitReplacement({
    state: input.state,
    subject: input.subject,
    attackerId: attackerId,
    targetId: target.combatantId,
    attackRoll: effectiveAttackRoll,
    ordinaryHit,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    attackRoll.missToHitReplacementProcedureRef !== undefined &&
    missToHitReplacement === null
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      ordinaryHit
        ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
        : "Attack-roll miss-to-hit replacement is not available for this attack roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const hit = ordinaryHit || missToHitReplacement !== null;
  return {
    tag: "settled",
    attacker,
    criticalThreshold,
    afterRollUses: afterRoll.uses,
    effectiveAttackRoll,
    missToHitReplacement,
    hit,
  };
}

/** The battle the attack roll leaves, and whether its hit is a Critical Hit. */
type RolledAttack = {
  readonly attackRolledState: BattleState;
  readonly hiddenBeforeAttack: BattleAttackRollRecord["hiddenBeforeAttack"];
  readonly critical: boolean;
};

function attackRolledStateAfterRoll<
  Attack extends BoundSupportedAttackActionOption,
>(
  {
    input,
    attack,
    attackerId,
    target,
    fillSet,
    activatedOngoingFeatureProfile,
    brutalStrikePending,
  }: AttackRollStageInput<Attack>,
  {
    criticalThreshold,
    afterRollUses,
    effectiveAttackRoll,
    missToHitReplacement,
    hit,
  }: SettledAttackRoll,
): RolledAttack {
  const attackRollState = battleStateAfterAttackRollAfterRollUses(
    battleStateAfterTargetActionEarlyEndForActor(input.state, attackerId),
    afterRollUses,
  );
  const hiddenBeforeAttack =
    attackRollState.combatants.get(attackerId)?.hidden ?? null;
  const attackRolledState = battleStateAfterBrutalStrikeRollSelection(
    recordAttackRollMissToHitReplacementUsed(
      consumeHelpAttackForAttackRoll(
        recordAttackRollOngoingFeatures(
          revealHidden(attackRollState, attackerId),
          attackerId,
          target.combatantId,
          activatedOngoingFeatureProfile,
          fillSet.targetRelationshipFacts,
          hit,
        ),
        attackerId,
        target.combatantId,
      ),
      attackerId,
      missToHitReplacement,
      {
        subject: input.subject,
        targetId: target.combatantId,
        attackRoll: effectiveAttackRoll,
      },
    ),
    brutalStrikePending,
  );
  const critical = attackRollHitIsCritical({
    battle: attackRolledState,
    roll: effectiveAttackRoll,
    criticalThreshold,
    hit,
    attackerId,
    target,
    attack,
    targetSpatialFacts: fillSet.targetSpatialFacts,
  });
  return { attackRolledState, hiddenBeforeAttack, critical };
}

/**
 * The attack's end when a duplicate takes its hit, or a question or refusal on
 * the way; `null` when the attack goes on against its target.
 */
function duplicateHitResult<Attack extends BoundSupportedAttackActionOption>(
  {
    input,
    attack,
    attackerId,
    target,
    fillSet,
    spendAttackProcedure,
    brutalStrikePending,
  }: AttackRollStageInput<Attack>,
  { hit, effectiveAttackRoll, criticalThreshold }: SettledAttackRoll,
  { attackRolledState }: RolledAttack,
): BattleResolutionResult | null {
  const duplicate = weaponAttackDuplicateHit({
    resolution: input,
    attackRolledState,
    attackerId,
    targetId: target.combatantId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit,
    roll: effectiveAttackRoll,
    criticalThreshold,
    duplicateRoll: fillSet.duplicateHitInterceptionRoll,
    triggeredUseFills: fillSet.triggeredUseFills,
    targetHitFillsArePresent:
      attackTargetHitFillsArePresent(fillSet) ||
      !cleaveFillIsAbsent(fillSet) ||
      !hordeBreakerFillIsAbsent(fillSet),
  });
  return Match.value(duplicate).pipe(
    Match.when({ tag: "attackContinues" }, () => null),
    Match.when({ tag: "result" }, ({ result }) => result),
    Match.when({ tag: "hitDuplicate" }, ({ state }) =>
      spendAttackProcedure(
        battleStateAfterBrutalStrikeAttackCompletion(
          state,
          brutalStrikePending,
        ),
        attackerId,
        attack,
        { kind: "acceptedAttack" },
      ),
    ),
    Match.exhaustive,
  );
}

/** What a hit offers its damage, before the hit's uses decide on any of it. */
type HitDamageOffers = Omit<
  BattleAttackRollRecord,
  "attackRoll" | "criticalHit" | "hiddenBeforeAttack"
>;

const NO_HIT_DAMAGE_OFFERS: HitDamageOffers = {
  damageRiders: [],
  weaponDamageDiceRollChoices: [],
  damageDieFloorChoices: [],
  spellWeaponDamageRiders: [],
  spellTargetDamageRiders: [],
  damageSpellUses: [],
  hitEffectSpellUses: [],
};

/**
 * What the hit offers its damage: its riders (with the Frenzy damage type,
 * asked first), its damage dice choices, and the spells' riders. A miss offers
 * none.
 */
function hitDamageOffers<Attack extends BoundSupportedAttackActionOption>(
  {
    input,
    attack,
    attackerId,
    target,
    fillSet,
    grantedBy,
    brutalStrikeSelected,
    brutalStrikeSupportSelection,
    hostedSpellDamageAdditions,
  }: AttackRollStageInput<Attack>,
  { hit, effectiveAttackRoll }: SettledAttackRoll,
  attackRolledState: BattleState,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "offers"; readonly offers: HitDamageOffers } {
  const decisions = hitDamageDecisions({
    resolution: input,
    attack,
    attackerId,
    targetId: target.combatantId,
    selectedFrenzyDamageType: fillSet.frenzyDamageTypeChoice?.value,
    grantedBy,
    hit,
    attackRolledState,
    attackKey: SINGLE_ATTACK_KEY,
  });
  if (decisions.tag === "result") return decisions;
  const { frenzyDamageType, spellTargetDamageRiders } = decisions;
  if (!hit) return { tag: "offers", offers: NO_HIT_DAMAGE_OFFERS };
  return {
    tag: "offers",
    offers: {
      damageRiders: [
        ...eligibleAttackDamageRiders(
          attackRolledState,
          attackerId,
          target.combatantId,
          attack,
          grantedBy,
          effectiveAttackRoll,
          fillSet.targetSpatialFacts,
          frenzyDamageType,
        ),
        ...(brutalStrikeSelected && brutalStrikeSupportSelection !== null
          ? [brutalStrikeDamageRider(brutalStrikeSupportSelection)]
          : []),
      ],
      weaponDamageDiceRollChoices:
        eligibleWeaponDamageDiceRollChoiceProcedureRefs(
          attackRolledState,
          attackerId,
          attack,
          "creature",
          grantedBy,
        ),
      damageDieFloorChoices: eligibleAttackDamageDieFloorProcedureRefs(
        attackRolledState,
        attackerId,
        attack,
        attack.procedureRef,
      ),
      spellWeaponDamageRiders: [
        ...activeSpellWeaponDamageRiders(
          attackRolledState,
          attackerId,
          attack,
          CREATURE_ATTACK_TARGET,
          grantedBy,
        ),
        ...hostedSpellDamageAdditions,
      ],
      spellTargetDamageRiders,
      ...hitSpellUses({
        state: attackRolledState,
        subject: input.subject,
        attackerId,
        attackOutcomeFacts: attackOutcomeFactsForAttack(
          attackRolledState,
          attackerId,
          attack,
          CREATURE_ATTACK_TARGET,
          grantedBy,
        ),
      }),
    },
  };
}

/** The spells the attacker can cast as the hit lands, by what they act on. */
function hitSpellUses(
  input: Parameters<typeof attackHitDamageSpellUses>[0],
): Pick<HitDamageOffers, "damageSpellUses" | "hitEffectSpellUses"> {
  return {
    damageSpellUses: attackHitDamageSpellUses(input),
    hitEffectSpellUses: attackHitEffectSpellUses(input),
  };
}

/**
 * A hit's fixed damage, with the riders the hit took, before the target's
 * adjustments. A hit that offers a spell whose damage joins the attack's has
 * none: the spell's dice would join the damage roll.
 */
function fixedHitDamageByType(
  state: BattleState,
  attackerId: CombatantId,
  attack: BoundSupportedAttackActionOption,
  hit: BattleAttackRollRecord,
): readonly DamageAmountByTypeEntry[] | null {
  if (hit.damageSpellUses.length > 0) return null;
  return eligibleFixedHitDamage({
    baseDamage: fixedAttackDamageByTypeEntries(
      state,
      state.combatants.get(attackerId),
      attack,
      hit.attackRoll,
    ),
    attackDamageRiders: hit.damageRiders,
    spellTargetDamageRiders: hit.spellTargetDamageRiders,
    spellWeaponDamageRiders: hit.spellWeaponDamageRiders,
  });
}

/** Fixed damage by type, and the amount the target takes of it. */
function fixedDamageAfterTargetAdjustments(
  state: BattleState,
  target: BattleCreatureState,
  byType: readonly DamageAmountByTypeEntry[] | null,
): Pick<
  AttackRollStage,
  "fixedDamageByTypeBeforeTargetAdjustments" | "fixedDamageAmount"
> {
  return {
    fixedDamageByTypeBeforeTargetAdjustments: byType,
    fixedDamageAmount:
      byType === null
        ? null
        : damageAmountByTypeAfterTargetAdjustments(
            state,
            target,
            damageAmountByTypeEntriesToMap(byType),
          ),
  };
}

/**
 * The hit's fixed damage. The roll settled it, unless the hit then smothers its
 * target instead of dealing damage.
 */
function fixedDamageOfHit(
  state: BattleState,
  attacker: BattleCreatureState,
  target: BattleCreatureState,
  attack: BoundSupportedAttackActionOption,
  rolled: ReturnType<typeof fixedDamageAfterTargetAdjustments>,
): ReturnType<typeof fixedDamageAfterTargetAdjustments> {
  return attackSmothersInsteadOfDamage(attack)
    ? fixedDamageAfterTargetAdjustments(
        state,
        target,
        fixedAttackDamageByTypeEntries(state, attacker, attack),
      )
    : rolled;
}

type AttackFillSetAttackRoll = Extract<
  AttackFillSet,
  { readonly tag: "ok" }
>["attackRoll"];

/** What the attack roll's stage reads from the attack and its checked roll. */
type AttackRollStageInput<Attack extends BoundSupportedAttackActionOption> = {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly targetAdmission: Exclude<
    ReturnType<typeof qualifyAttackTargetFacts>,
    { readonly tag: string }
  >;
  readonly fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>;
  readonly grantedBy: AttackGrant;
  /** The attack roll, its fill checked against the attack's roll mode. */
  readonly attackRoll: NonNullable<AttackFillSetAttackRoll>;
  readonly resolvedRequiredRollMode: ReturnType<
    typeof attackRollModeAfterBrutalStrike
  >;
  readonly activatedOngoingFeatureProfile: ReturnType<
    typeof attackRollOngoingFeatureActivationProfile
  >;
  readonly brutalStrikeSelected: boolean;
  readonly brutalStrikePending: BrutalStrikePending | null;
  readonly brutalStrikeSupportSelection: BrutalStrikeSelection | null;
  readonly spendAttackProcedure: SpendAttackProcedure<Attack>;
  readonly hostedSpellDamageAdditions: readonly AttackSpellDamageAddition[];
};

/**
 * The attack roll's stage as the rest of the attack reads it: the battle the
 * roll left, whether it hit, the roll as it settled (`settled`, which the
 * hit's order keeps once it begins), and the fixed damage of a hit (or of
 * Graze on a miss).
 */
type AttackRollStage = {
  readonly tag: "rolled";
  readonly attacker: BattleCreatureState;
  readonly attackRolledState: BattleState;
  readonly hit: boolean;
  readonly settled: BattleAttackRollRecord;
  readonly fixedDamageByTypeBeforeTargetAdjustments:
    | readonly DamageAmountByTypeEntry[]
    | null;
  readonly fixedDamageAmount: ReturnType<
    typeof damageAmountByTypeAfterTargetAdjustments
  > | null;
};

/**
 * The attack roll's stage when the hit's order resumes after a step that
 * opened a Reaction window: the hit as the roll settled it, read from the
 * order's record, on the battle the steps so far left. The roll is not
 * resolved again, since those steps have changed what the battle says about
 * it (a Stunned or Prone target, an effect spent on the next attack roll).
 */
function attackRollStageOfResumedHit({
  input,
  attack,
  attackerId,
  target,
  settled,
}: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: BoundSupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly settled: BattleAttackHitRecord;
}): AttackRollStage | BattleResolutionResult {
  const attacker = input.state.combatants.get(attackerId);
  /* v8 ignore start -- @preserve -- Stale subject: the order's steps cannot remove the attacker from the battle. */
  if (attacker === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack actor is no longer in the battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "rolled",
    attacker,
    attackRolledState: input.state,
    hit: settled.hit,
    settled,
    ...fixedDamageAfterTargetAdjustments(
      input.state,
      target,
      fixedHitDamageByType(input.state, attackerId, attack, settled),
    ),
  };
}

/** Why an attack can't move to the target its attacker chose instead of a warded one. */
function redirectedAttackTargetIssue(
  state: BattleState,
  attackerId: CombatantId,
  attack: BoundSupportedAttackActionOption,
  {
    targetId,
    spatialFacts,
  }: {
    readonly targetId: CombatantId;
    readonly spatialFacts: readonly BattleTargetSpatialFact[];
  },
): string | null {
  return attackTargetIsLegal(state, attackerId, targetId, attack, spatialFacts)
    ? null
    : (attackDeflectionIssue(
        state,
        attackerId,
        targetId,
        attack,
        spatialFacts,
      ) ??
        "attack-redirection ward replacement attack target must be legal for the selected attack.");
}

function resolveSelectedAttackBeforeDamage<
  Attack extends BoundSupportedAttackActionOption,
>(
  wholeInput: AttackProcedureResolutionInput,
  selectedAttack: Attack,
  spendSelectedAttackProcedure: SpendAttackProcedure<Attack>,
  settleDamage: SettleAttackDamage,
): BattleResolutionResult {
  // Up to the hit's Reaction window the attack reads the answers it had then.
  const { journalRun } = wholeInput;
  const input =
    journalRun === undefined
      ? wholeInput
      : {
          ...wholeInput,
          fills: journalRun.fillsAtNextWindow(wholeInput.fills),
        };
  let attack = selectedAttack;
  const hostedSpellDamageAdditions = input.hostedSpellDamageAdditions ?? [];

  const attackerId = battleAttackHostParticipantId(input.subject);
  const grantedBy = attackGrantForHostSubject(input.subject);
  const { allowsHeroicDamage, parsedFillSet } =
    selectedAttackFillsWithHeroicInspiration(input, attack, attackerId);
  const targetBranch = Match.value(parsedFillSet).pipe(
    Match.when({ tag: "invalid" }, (invalid) => ({
      tag: "result" as const,
      result: invalidResult(input.state, "invalidFill", invalid.message),
    })),
    Match.when({ tag: "objectTarget" }, (fillSet) => ({
      tag: "result" as const,
      result: resolveOrdinaryObjectAttack({
        input,
        attack,
        attackerId,
        fillSet,
        spendAttackProcedure: spendSelectedAttackProcedure,
      }),
    })),
    Match.when({ tag: "ok" }, (fillSet) => ({
      tag: "creature" as const,
      fillSet,
    })),
    Match.exhaustive,
  );
  if (targetBranch.tag === "result") {
    return targetBranch.result;
  }
  const { fillSet } = targetBranch;
  if (fillSet.targetId == null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      fillSet.tacticalMasterReplacementDecision !== undefined ||
      fillSet.attackRoll != null ||
      fillSet.damageRoll != null
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        ATTACK_TARGET_REQUIRED_BEFORE_ROLL_OR_DAMAGE_MESSAGE,
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.state, input.subject, [
      input.subject.tag === "action" && input.subject.action === "attack"
        ? ordinaryAttackTargetHole(input.state, attackerId, attack)
        : attackTargetHole(input.state, attackerId, attack),
    ]);
  }

  const target = input.state.combatants.get(fillSet.targetId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!selectedAttackTargetIsValid(target, attackerId)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack target must be another combatant in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetAdmission = qualifyAttackTargetFacts(
    input.state,
    attackerId,
    target.combatantId,
    attack,
    fillSet.targetSpatialFacts,
  );
  if ("tag" in targetAdmission) {
    return invalidResult(input.state, "invalidFill", targetAdmission.message);
  }
  const spendAttackProcedure: SpendAttackProcedure<Attack> = (
    state,
    actorId,
    spentAttack,
    timing,
  ) => {
    const spent = spendSelectedAttackProcedure(
      state,
      actorId,
      spentAttack,
      timing,
    );
    return timing.kind === "acceptedAttack"
      ? withThrownWeaponReleased({
          result: spent,
          attackerId: actorId,
          attack: spentAttack,
          facts: fillSet.targetSpatialFacts,
        })
      : spent;
  };
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fillSet.damageDisposition.kind === "knockOut" &&
    !attackCanCarryKnockOutChoice(attack)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Knock Out can only be chosen for melee attack damage.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const interdictionCheck = targetingSaveInterdictionCheck({
    state: input.state,
    attack: attackTargetHole(input.state, attackerId, attack).attack,
    triggeringProcedureRef: input.subject.procedureRef,
    triggeringCombatantId: attackerId,
    wardedCombatantId: target.combatantId,
    triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
    replacementTargetKind: "attackRoll",
    fills: input.fills,
  });
  if (interdictionCheck.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
      interdictionCheck.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (interdictionCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", interdictionCheck.message);
  }
  /* v8 ignore stop -- @preserve */
  if (interdictionCheck.tag === "lost") {
    return spendAttackProcedure(input.state, attackerId, attack, {
      kind: "attackPreventedBeforeRoll",
    });
  }
  if (interdictionCheck.tag === "newTarget") {
    const replacementIssue = redirectedAttackTargetIssue(
      input.state,
      attackerId,
      attack,
      interdictionCheck,
    );
    if (replacementIssue !== null) {
      return invalidResult(input.state, "invalidFill", replacementIssue);
    }
    const originalTargetFill = input.fills.find(
      (fill): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
        fill.kind === "targetChoice" && fill.value === target.combatantId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (originalTargetFill === undefined) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "attack-redirection ward replacement requires the original attack target fill.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const replacementTargetFill =
      targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
        fill: originalTargetFill,
        replacement: interdictionCheck,
      });

    return resolveSelectedAttackProcedure(
      {
        ...input,
        fills: fillsWithMovedTarget({
          fills: wholeInput.fills,
          outcomeFill: interdictionCheck.outcomeFill,
          originalFill: originalTargetFill,
          movedFill: replacementTargetFill,
        }),
      },
      attack,
      spendSelectedAttackProcedure,
    );
  }

  const tacticalMasterReplacementHole = tacticalMasterReplacementDecisionHole(
    input.state,
    attackerId,
    attack,
    grantedBy,
  );
  if (tacticalMasterReplacementHole === null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.tacticalMasterReplacementDecision !== undefined) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Tactical Master replacement is only valid for an eligible weapon mastery attack.",
      );
    }
    /* v8 ignore stop -- @preserve */
  } else if (fillSet.tacticalMasterReplacementDecision === undefined) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.attackRoll != null || fillSet.damageRoll != null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Tactical Master replacement must be filled before the attack roll.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.state, input.subject, [
      tacticalMasterReplacementHole,
    ]);
  }
  const tacticalMasterAttack = tacticalMasterAttackWithReplacement({
    state: input.state,
    attackerId,
    attack,
    decision: fillSet.tacticalMasterReplacementDecision,
    grantedBy,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (tacticalMasterAttack.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      tacticalMasterAttack.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const attackCircumstances = {
    state: input.state,
    attackerId,
    target,
    targetSpatialFacts: fillSet.targetSpatialFacts,
  };
  attack = attackWithSettledAlternativeDamage({
    ...attackCircumstances,
    attack: attackWithSettledStraightMovementRider({
      ...attackCircumstances,
      attack: tacticalMasterAttack.attack,
    }),
  });

  const initialRequiredRollMode = requiredAttackRollMode(
    input.state,
    attackerId,
    target,
    attack,
    fillSet.targetSpatialFacts,
    targetAdmission.enemyProximity,
    false,
    input.battleObserverSenses,
  );
  if (typeof initialRequiredRollMode === "object")
    return invalidResult(
      input.state,
      "invalidFill",
      initialRequiredRollMode.message,
    );
  const brutalStrike = brutalStrikeOnAttackRoll({
    state: input.state,
    subject: input.subject,
    attackerId,
    targetId: target.combatantId,
    attack,
    grantedBy,
    rollMode: initialRequiredRollMode,
    fillSet,
  });
  if (brutalStrike.tag === "needsDecision")
    return needsHolesResult(input.state, input.subject, [brutalStrike.hole]);
  if (brutalStrike.tag === "invalid")
    return invalidResult(
      input.state,
      brutalStrike.reason,
      brutalStrike.message,
    );
  const {
    pending: brutalStrikePending,
    selection: brutalStrikeSupportSelection,
    replayed: replayingChosenBrutalStrikeRoll,
  } = brutalStrike;
  const brutalStrikeSelected = brutalStrikePending !== null;

  const baselineRollMode = attackRollModeAfterBrutalStrike(
    initialRequiredRollMode,
    brutalStrikeSelected,
  );
  if (fillSet.attackRoll == null) {
    const issue = fillsBeforePrimaryAttackRollIssue(fillSet);
    if (issue !== null) return invalidResult(input.state, "invalidFill", issue);
    return needsHolesResult(input.state, input.subject, [
      attackRollHoleWithBrutalStrikeForfeiture(
        attackRollHole(
          input.state.combatants.get(attackerId),
          attack,
          baselineRollMode,
          attackRollOngoingFeatureActivations(input.state, attackerId, attack),
        ),
        brutalStrikeSelected,
      ),
    ]);
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollResultIsValid(fillSet.attackRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack roll result is outside the d20 attack-roll protocol.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(
    fillSet.attackRoll,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellAttackRerollIssue !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", spellAttackRerollIssue);
  }
  /* v8 ignore stop -- @preserve */
  const activatedOngoingFeatureProfile =
    attackRollOngoingFeatureActivationProfile(
      input.state,
      attackerId,
      attack,
      fillSet.attackRoll.activatedOngoingFeatureProcedureRef,
      input.replayingInterruptedProcedure === true ||
        replayingChosenBrutalStrikeRoll ||
        fillSet.damageRoll != null,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fillSet.attackRoll.activatedOngoingFeatureProcedureRef !== undefined &&
    activatedOngoingFeatureProfile === null
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack-roll ongoing feature activation is not available for this attack roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const requiredRollMode = attackRollModeWithOptionalOngoingFeature(
    initialRequiredRollMode,
    activatedOngoingFeatureProfile,
  );

  const resolvedRequiredRollMode = attackRollRerollMode({
    roll: fillSet.attackRoll,
    requiredMode: attackRollModeAfterBrutalStrike(
      requiredRollMode,
      brutalStrikeSelected,
    ),
    hitReactionsAreDone: input.handledInterruptTrigger === "attackHit",
  });
  const attackRollModeWasEstablishedBeforeReplay =
    input.replayingInterruptedProcedure === true ||
    replayingChosenBrutalStrikeRoll;
  if (journalRun !== undefined && input.replayingInterruptedProcedure === true)
    throw new Error("A journaled attack is never replayed after a window.");
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !attackRollModeWasEstablishedBeforeReplay &&
    !brutalStrikeSelected &&
    fillSet.attackRoll.activatedOngoingFeatureProcedureRef !== undefined &&
    !attackRollModeMatches(fillSet.attackRoll, requiredRollMode)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack roll mode does not match the activated ongoing feature rule.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const brutalStrikeRollIssue =
    attackRollModeWasEstablishedBeforeReplay || !brutalStrikeSelected
      ? null
      : brutalStrikeAttackRollIssue({
          state: input.state,
          attackerId,
          attackRoll: fillSet.attackRoll,
          activation: activatedOngoingFeatureProfile,
          requiredRollMode,
        });
  if (brutalStrikeRollIssue !== null)
    return invalidResult(input.state, "invalidFill", brutalStrikeRollIssue);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !attackRollModeWasEstablishedBeforeReplay &&
    !brutalStrikeSelected &&
    !attackRollModeMatches(fillSet.attackRoll, requiredRollMode)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack roll mode does not match the current attack-roll rule.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const rollStageInput = {
    input,
    attack,
    attackerId,
    target,
    targetAdmission,
    fillSet,
    grantedBy,
    attackRoll: fillSet.attackRoll,
    resolvedRequiredRollMode,
    activatedOngoingFeatureProfile,
    brutalStrikeSelected,
    brutalStrikePending,
    brutalStrikeSupportSelection,
    spendAttackProcedure,
    hostedSpellDamageAdditions,
  };
  const rollStage =
    input.attackHitOrderProgress === undefined
      ? resolveAttackRollStage(rollStageInput)
      : attackRollStageOfResumedHit({
          input,
          attack,
          attackerId,
          target,
          settled: input.attackHitOrderProgress.hit,
        });
  if (rollStage.tag !== "rolled") return rollStage;
  const { attackRolledState, settled } = rollStage;
  const whole = selectedAttackFillsWithHeroicInspiration(
    wholeInput,
    attack,
    attackerId,
  );
  if (whole.parsedFillSet.tag !== "ok")
    return invalidResult(
      input.state,
      "invalidFill",
      whole.parsedFillSet.tag === "invalid"
        ? whole.parsedFillSet.message
        : "An attack can't change its target.",
    );
  const afterHitWindow = {
    fillSet: whole.parsedFillSet,
    attack,
    attackerId,
    grantedBy,
    heroicDamageFills: whole.heroicDamageFills,
    allowsHeroicDamage,
    spendAttackProcedure,
    brutalStrikePending,
    brutalStrikeSupportSelection,
    settleDamage,
  };
  if (
    !rollStage.hit ||
    input.attackHitOrderProgress !== undefined ||
    input.handledInterruptTrigger === "attackHit"
  )
    return resolveSelectedAttackAfterHitWindow({
      ...afterHitWindow,
      input: wholeInput,
      target,
      rollStage,
      pendingAttackDamageReductions: input.pendingAttackDamageReductions ?? [],
    });
  const thrown = {
    state: attackRolledState,
    attackerId,
    attack,
    facts: fillSet.targetSpatialFacts,
  };
  const openHitWindow = (
    stateAfterRoll: BattleState,
    continuation: BattleAttackHitContinuation,
  ) =>
    maybeOpenAttackHitReactionWindow({
      stateBeforeRoll: input.state,
      stateAfterRoll,
      frame: {
        trigger: "attackHit",
        attackRollHoleId: ATTACK_ROLL_HOLE_ID,
        attackRollDependentFillHoleIds: [],
        attackerId: attackerId,
        targetId: target.combatantId,
        attackRoll: settled.attackRoll,
        attackKind: attackKindForDeflectRedirect(attack),
        attackOutcomeFacts: attackOutcomeFactsForAttack(
          attackRolledState,
          attackerId,
          attack,
          CREATURE_ATTACK_TARGET,
          grantedBy,
        ),
        damageTypes: prospectiveAttackDamageTypes(
          attackRolledState,
          attackRolledState.combatants.get(attackerId),
          attack,
          settled.criticalHit,
          settled.attackRoll,
          settled.damageRiders,
          settled.spellWeaponDamageRiders,
          settled.spellTargetDamageRiders,
        ),
        continuation,
      },
      handledInterruptTrigger: input.handledInterruptTrigger,
      battleObserverSenses: input.battleObserverSenses,
    });
  if (input.journalRun === undefined) {
    return (
      openHitWindow(
        stateWithThrownWeaponReleasedPendingContinuation({
          ...thrown,
          subject: input.subject,
        }),
        {
          kind: "replay",
          subject: input.subject,
          fills: attackFillsForAttackHitReplay(input.fills),
        },
      ) ??
      resolveSelectedAttackAfterHitWindow({
        ...afterHitWindow,
        input,
        target,
        rollStage,
        pendingAttackDamageReductions:
          input.pendingAttackDamageReductions ?? [],
      })
    );
  }
  const opened = openHitWindow(
    stateWithThrownWeaponReleased(thrown),
    input.journalRun.windowContinuation(),
  );
  const window = input.journalRun.passWindow(opened, attackRolledState);
  if (window.tag === "stopped") return window.result;
  const inputAfter = { ...wholeInput, state: window.state };
  const targetAfter = requireCurrentAttackParticipant(window.state, target);
  const rollStageAfter =
    opened === null
      ? rollStage
      : attackRollStageAfterHitReactions(
          {
            ...rollStageInput,
            input: inputAfter,
            target: targetAfter,
            fillSet: whole.parsedFillSet,
            attackRoll: whole.parsedFillSet.attackRoll ?? fillSet.attackRoll,
          },
          settled.hiddenBeforeAttack,
        );
  if (rollStageAfter.tag !== "rolled") return rollStageAfter;
  return resolveSelectedAttackAfterHitWindow({
    ...afterHitWindow,
    input: inputAfter,
    target: targetAfter,
    rollStage: rollStageAfter,
    pendingAttackDamageReductions: window.decided.attackDamageReductions ?? [],
  });
}

/**
 * A journaled primary attack from its damage on, when a Reaction to its damage
 * roll or a Concentration save comes before the damage is dealt: the same work
 * as data that a suspended attack resumes from, run at once as a call. Null
 * when neither comes, and the attack goes on as it is.
 */
function journaledAttackDamage(input: {
  readonly journalRun: ActionJournalRun;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: Parameters<
    typeof damageLifecycleConcentrationSavingThrowFillCheck
  >[0]["damageAmount"];
  readonly damageWork: ReturnType<typeof attackDamageInterruptionFrame>;
  /** Fixed damage has no roll to react to. */
  readonly opensDamageWindow: boolean;
  readonly spendAttack: (state: BattleState) => BattleTerminalResolutionResult;
  readonly settleDamage: SettleAttackDamage;
}): BattleResolutionResult | null {
  const { journalRun, damageWork, state } = input;
  const { subject, journal } = journalRun.windowContinuation();
  const opened = input.opensDamageWindow
    ? maybeOpenSightReactionWindow(
        state,
        {
          trigger: "attackDamage",
          continuation: { ...damageWork, actionJournal: { subject, journal } },
        },
        undefined,
        input.battleObserverSenses,
      )
    : null;
  const savesConcentration =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state,
      target: input.target,
      damageAmount: input.damageAmount,
      fills: [],
    }).tag === "needsHoles";
  if (opened === null && !savesConcentration) return null;
  // The attack is spent before the Reactions to its damage, so that they see
  // it spent; nothing after them spends it again.
  const spent = input.spendAttack(opened?.state ?? state);
  if (spent.tag === "invalid") return spent;
  const window = journalRun.passWindow(
    opened === null
      ? null
      : {
          ...opened,
          state: spent.state,
          snapshot: snapshotBattle(spent.state),
        },
    spent.state,
  );
  if (window.tag === "stopped") return window.result;
  return resumeInterruptedProcedure(
    window.state,
    {
      ...damageWork,
      damageInput: window.decided.damageInput ?? damageWork.damageInput,
    },
    "attackDamage",
    {
      resolvers: ATTACK_RESOLVERS,
      battleObserverSenses: input.battleObserverSenses,
      journalRun,
      settleDamage: input.settleDamage,
    },
  );
}

/**
 * The attack once its hit's Reaction window is past, or never opened: the
 * things that happen at the hit, the damage, and what follows it. It gets the
 * battle as the window left it and the roll as it stands there, and has no
 * way to the battle from before.
 */
function resolveSelectedAttackAfterHitWindow<
  Attack extends BoundSupportedAttackActionOption,
>({
  input,
  attack: settledAttack,
  attackerId,
  target,
  fillSet,
  grantedBy,
  heroicDamageFills,
  allowsHeroicDamage,
  spendAttackProcedure,
  brutalStrikePending,
  brutalStrikeSupportSelection,
  settleDamage,
  rollStage: hitRollStage,
  pendingAttackDamageReductions,
}: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: Attack;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly fillSet: ParsedAttackFillSet;
  readonly grantedBy: AttackGrant;
  readonly heroicDamageFills: Parameters<
    typeof resolveHeroicInspirationWeaponDamage
  >[0]["fills"];
  readonly allowsHeroicDamage: boolean;
  readonly spendAttackProcedure: SpendAttackProcedure<Attack>;
  readonly brutalStrikePending: BrutalStrikePending | null;
  readonly brutalStrikeSupportSelection: BrutalStrikeSelection | null;
  readonly settleDamage: SettleAttackDamage;
  readonly rollStage: AttackRollStage;
  /** What the Reactions to the hit took off its damage. */
  readonly pendingAttackDamageReductions: readonly BattlePendingAttackDamageReduction[];
}): BattleResolutionResult {
  let attack = settledAttack;
  const brutalStrikeSelected = brutalStrikePending !== null;
  let rollStage = hitRollStage;
  let { attacker, attackRolledState } = rollStage;
  const { hit, settled } = rollStage;
  const {
    attackRoll: effectiveAttackRoll,
    criticalHit: critical,
    hiddenBeforeAttack,
    damageRiders: eligibleDamageRiders,
    weaponDamageDiceRollChoices: eligibleDamageDiceChoiceUnitIds,
    damageDieFloorChoices: eligibleDamageDieFloorChoiceUnitIds,
    spellWeaponDamageRiders: settledSpellWeaponDamageRiders,
    spellTargetDamageRiders,
  } = settled;
  const hitUsesInput = {
    state: attackRolledState,
    attacker: requireCurrentAttackParticipant(attackRolledState, attacker),
    target: requireCurrentAttackParticipant(attackRolledState, target),
    attack,
    grantedBy,
    hit,
    criticalHit: critical,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    targetSpatialFacts: fillSet.targetSpatialFacts,
    fills: fillSet.triggeredUseFills,
    brutalStrike: brutalStrikeSelected ? brutalStrikeSupportSelection : null,
    attackAction:
      input.subject.tag === "action" && input.subject.action === "attack",
    subject: input.subject,
    fillSet,
    damageRiders: eligibleDamageRiders,
    weaponDamageDiceRollChoices: eligibleDamageDiceChoiceUnitIds,
    damageSpellUses: settled.damageSpellUses,
    hitEffectSpellUses: settled.hitEffectSpellUses,
    hitSpellCastReactionFacts: fillSet.hitSpellCastReactionFacts,
    spellCastResume: hitEffectSpellCastResume(
      input.attackHitOrderProgress,
      settled.hitEffectSpellUses,
    ),
    order: primaryAttackHitOrder({
      input,
      attack,
      attackerId,
      hit,
      settled,
      targetSpatialFacts: fillSet.targetSpatialFacts,
    }),
  };
  const orderedUses = resolveAttackHitUsesWithFollowUpAttacks(hitUsesInput);
  if (orderedUses.tag === "reactionWindow") return orderedUses.result;
  if (orderedUses.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", orderedUses.message);
  }
  if (orderedUses.tag === "needsHoles") {
    return needsHolesResult(
      orderedUses.stateAfterWindow ?? attackRolledState,
      input.subject,
      orderedUses.holes,
    );
  }
  const hitOrderShovePushes = hitOrderShovePushesSoFar(
    input.attackHitOrderProgress,
    orderedUses.shovePushes,
  );
  const damageSpellCast = primaryAttackHitDamageSpellCast({
    input,
    state: orderedUses.state,
    attack,
    attackerId,
    target: requireCurrentAttackParticipant(orderedUses.state, target),
    settled,
    damageSpellUse: orderedUses.damageSpellUse,
    shovePushes: hitOrderShovePushes,
    relocatedCreatureIds: [...orderedUses.afterDamage.earlier.relocatedCreatureIds],
    targetSpatialFacts: fillSet.targetSpatialFacts,
    reactionFacts: fillSet.hitSpellCastReactionFacts,
  });
  if (damageSpellCast.tag === "result") return damageSpellCast.result;
  const hitUses = damageSpellCast.passedWindow
    ? hitUsesAfterDamageSpellWindow(hitUsesInput, orderedUses, damageSpellCast)
    : orderedUses;
  if (hitUses.tag === "invalid")
    return invalidResult(input.state, "invalidFill", hitUses.message);
  const stateAfterWindow = damageSpellCast.passedWindow
    ? damageSpellCast.state
    : orderedUses.stateAfterWindow;
  if (stateAfterWindow !== undefined) {
    // The damage reads the attacker and the target as the last window in the
    // hit's order left them, not as the roll did.
    const now = attackRollStageOfResumedHit({
      input: { ...input, state: stateAfterWindow },
      attack,
      attackerId,
      target: requireCurrentAttackParticipant(stateAfterWindow, target),
      settled: { ...settled, hit: true },
    });
    if (now.tag !== "rolled") return now;
    rollStage = now;
    ({ attacker, attackRolledState } = now);
  }
  const spellWeaponDamageRiders = spellWeaponDamageRidersWithHitSpell(
    settledSpellWeaponDamageRiders,
    damageSpellCast.damage,
  );
  const hitWeaponDamageDiceRollChoices = hitUses.weaponDamageDiceRollChoices;
  const cunningStrikeOption = cunningStrikeOptionAtHit({
    fill: fillSet.cunningStrikeOption,
    attackerId,
    targetId: target.combatantId,
    hit,
    hitDamageRiders: hitUses.damageRiders,
    hiddenBeforeAttack,
    attackRolledState,
    invalidState: input.state,
    subject: input.subject,
  });
  if (cunningStrikeOption.tag === "result") return cunningStrikeOption.result;
  const selectedCunningStrike = cunningStrikeOption.cunningStrike;
  /** The hit's damage riders, the Sneak Attack less any Cunning Strike cost. */
  const hitDamageRiders = cunningStrikeOption.attackDamageRiders;
  const hitRiders = attackHitRiders({
    state: damageSpellCast.state,
    invalidState: input.state,
    attackRolledState,
    subject: input.subject,
    attackerId,
    targetId: target.combatantId,
    attack,
    smotheringDecision: fillSet.smotheringDecision,
    attackRoll: effectiveAttackRoll,
    hit,
    targetSpatialFacts: fillSet.targetSpatialFacts,
  });
  if (hitRiders.tag === "result") return hitRiders.result;
  attack = hitRiders.attack;
  const hitAppliedState = hitRiders.state;
  /**
   * Ends an attack that was rolled. The attack its hit grants comes only now:
   * a question before this can apply the hit again, but an attack ends once.
   */
  const spendRolledAttack = (state: BattleState) =>
    spendAttackProcedure(
      hit
        ? battleWithHitGrantedAttack({
            state,
            attackerId,
            targetId: target.combatantId,
            attack,
          })
        : state,
      attackerId,
      attack,
      { kind: "acceptedAttack" },
    );
  const shovePushes = [...hitOrderShovePushes, ...hitRiders.shovePushes];
  const damageTarget = requireCurrentAttackParticipant(hitAppliedState, target);
  const { fixedDamageByTypeBeforeTargetAdjustments, fixedDamageAmount } =
    fixedDamageOfHit(
      hitAppliedState,
      attacker,
      damageTarget,
      attack,
      rollStage,
    );
  if (
    fixedDamageAmount !== null &&
    fixedDamageByTypeBeforeTargetAdjustments !== null
  ) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      fillSet.damageRoll != null ||
      primaryAttackSourceDamageRollPenaltyRolls(input.fills).length > 0
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Fixed attack damage does not use a damage roll or a source damage roll penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const damageEvent = {
      kind: "aggregateDamage" as const,
      damageByTypeBeforeTargetAdjustments:
        fixedDamageByTypeBeforeTargetAdjustments,
    } satisfies BattleAttackDamageEvent;
    const reducedDamageEvent = attackDamageEventAfterPendingReductions(
      damageEvent,
      pendingAttackDamageReductions,
    );
    const spellReduction = applyAvailableSpellDamageReduction(
      damageTarget,
      damageAmountByTypeEntriesToMap(
        attackDamageEventEntries(reducedDamageEvent),
      ),
      fillSet.spellDamageReductionRoll,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spellReduction.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (spellReduction.tag === "needsHoles") {
      return needsHolesResult(hitAppliedState, input.subject, [
        ...spellReduction.holes,
      ]);
    }
    const reducedDamageEventAfterSpellReduction = attackDamageEventWithEntries(
      reducedDamageEvent,
      damageAmountByTypeMapEntries(spellReduction.damageByType),
    );
    const spellReducedState = {
      ...hitAppliedState,
      combatants: new Map(hitAppliedState.combatants).set(
        target.combatantId,
        spellReduction.target,
      ),
    };
    const {
      damageAmount: reducedFixedDamageAmount,
      damageTypes: reducedFixedDamageTypes,
    } = attackDamageEventTakenByTarget(
      spellReducedState,
      spellReduction.target,
      reducedDamageEventAfterSpellReduction,
    );
    const reducedFixedDamageBeforeTargetAdjustments =
      attackDamageEventAmountBeforeTargetAdjustments(
        reducedDamageEventAfterSpellReduction,
      );
    const redirectState =
      resolveAttackDamageReductionZeroDamageRedirectAfterReduction({
        state: spellReducedState,
        reductions: pendingAttackDamageReductions,
        originalDamageEvent: damageEvent,
        reducedDamageBeforeTargetAdjustments:
          reducedFixedDamageBeforeTargetAdjustments,
        redirectDamageType:
          attackDamageReductionRedirectDamageTypeValue(fillSet),
        redirectDecision: fillSet.attackDamageReductionRedirectDecision,
        redirectTarget: fillSet.attackDamageReductionRedirectTarget,
        redirectSave: fillSet.attackDamageReductionRedirectSave,
        redirectDamage: fillSet.attackDamageReductionRedirectDamage,
        saveGatedConditionWithRepeatDamageRepeatSaves:
          fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
        damageRelationshipDecisions: fillSet.damageRelationshipDecisions,
        battleObserverSenses: input.battleObserverSenses,
      });
    if ("message" in redirectState) {
      return invalidResult(
        input.state,
        redirectRejectionReasons[redirectState.tag],
        redirectState.message,
      );
    }
    if (redirectState.tag === "needsHoles") {
      return needsHolesResult(attackRolledState, input.subject, [
        ...redirectState.holes,
      ]);
    }
    const sapRedirectState = redirectState.state;
    const redirectDamageRepeatSaveHoleIds = new Set(
      redirectState.damageRepeatSaveHoleIds,
    );
    const primaryDamageRepeatSaveFills =
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.filter(
        (fill) => !redirectDamageRepeatSaveHoleIds.has(fill.holeId),
      );
    const damageDispositionHole = attackDamageDispositionHole({
      state: sapRedirectState,
      attack,
      attackerId: attackerId,
      target: spellReduction.target,
      damageAmount: reducedFixedDamageAmount,
    });
    const damageDispositionValidation = damageDispositionFillValidation({
      hole: damageDispositionHole,
      filled: primaryDamageDispositionFilled(fillSet),
      value: fillSet.damageDisposition,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (damageDispositionValidation !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        damageDispositionValidation,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (damageDispositionHole !== null) {
      if (!primaryDamageDispositionFilled(fillSet)) {
        return needsHolesResult(hitAppliedState, input.subject, [
          damageDispositionHole,
        ]);
      }
    }
    const primaryConcentrationSavingThrows =
      primaryAttackConcentrationSavingThrows(input.fills);
    const concentrationSave = concentrationSavingThrowHole(
      sapRedirectState,
      spellReduction.target,
      reducedFixedDamageAmount,
    );
    const primaryConcentrationSavingThrow =
      concentrationSave === null
        ? undefined
        : concentrationSavingThrowFillFor(
            primaryConcentrationSavingThrows,
            concentrationSave,
          );
    /** The attack's work from its damage on, as data. */
    const damageWork = attackDamageInterruptionFrame({
            participant: input.subject,
            targetId: target.combatantId,
            targetSpatialFacts: fillSet.targetSpatialFacts,
            attackResult: effectiveAttackRoll,
            damageInput: reducedDamageEventAfterSpellReduction,
            critical,
            continuation: {
              kind: "primaryAttackDamage",
              concentrationSavingThrows: primaryConcentrationSavingThrows,
              saveGatedConditionWithRepeatDamageRepeatSaves:
                primaryDamageRepeatSaveFills,
              damageDisposition: primaryAttackDamageDisposition(fillSet),
              attackDamageRiders: [],
              attack,
              fills: attackFollowUpFillsAfterPrimaryDamage(input.fills),
              ...nonEmptyArrayProperty("shovePushesBeforeDamage", shovePushes),
              hitAfterDamage: attackHitAfterDamage({
                afterDamage: hitUses.afterDamage,
                hitEffectSpellUses: hitUses.hitEffectSpellUses,
                criticalHit: critical,
                brutalStrikeChosen: brutalStrikeSelected,
                targetSpatialFacts: fillSet.targetSpatialFacts,
              }),
              damageRelationships: {
                damageEventHoleId: ATTACK_ROLL_HOLE_ID,
                fills: input.fills,
              },
            },
          });
    if (input.journalRun !== undefined) {
      const done = journaledAttackDamage({
        journalRun: input.journalRun,
        battleObserverSenses: input.battleObserverSenses,
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedFixedDamageAmount,
        damageWork,
        settleDamage,
        opensDamageWindow: false,
        spendAttack: (state) =>
          spendRolledAttack(
            battleStateAfterBrutalStrikeAttackCompletion(
              state,
              brutalStrikePending,
            ),
          ),
      });
      if (done !== null) return done;
    }
    const concentrationSaveCheck =
      damageLifecycleConcentrationSavingThrowFillCheck({
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedFixedDamageAmount,
        fills: primaryConcentrationSavingThrows,
      });
    if (concentrationSaveCheck.tag === "needsHoles") {
      const pendingConcentrationSave = concentrationSaveCheck.holes[0];
      if (pendingConcentrationSave !== undefined) {
        return needsAttackDamageConcentrationResult({
          state: sapRedirectState,
          subject: input.subject,
          spendAcceptedAttack: spendRolledAttack,
          continuation: damageWork,
          concentrationSave: pendingConcentrationSave,
        });
      }
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (concentrationSaveCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        concentrationSaveCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    const saveGatedConditionWithRepeatSaveCheck =
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedFixedDamageAmount,
        fills: primaryDamageRepeatSaveFills,
        damageOccurrenceKey:
          saveGatedConditionDamageOccurrenceKeyForHole(ATTACK_ROLL_HOLE_ID),
      });
    if (saveGatedConditionWithRepeatSaveCheck.tag === "needsHoles") {
      return needsHolesResult(sapRedirectState, input.subject, [
        ...saveGatedConditionWithRepeatSaveCheck.holes,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (saveGatedConditionWithRepeatSaveCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        saveGatedConditionWithRepeatSaveCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    const fixedDamage = settleDamage(
      {
        state: sapRedirectState,
        attackerId,
        targetId: target.combatantId,
        damageAmount: toDamageAmount(reducedFixedDamageAmount),
        damageTypes: reducedFixedDamageTypes,
        deathFailuresAtZeroHp: critical ? 2 : 1,
        hitPointMaximumDecrease: attackDamageEventHitPointMaximumDecrease(
          spellReducedState,
          spellReduction.target,
          attack,
          reducedDamageEventAfterSpellReduction,
        ),
        timedConditions: attackTimedConditions(attack),
        limit: attackLimit(attack),
        damageDisposition: fillSet.damageDisposition,
        attackDamageRiders: [],
        concentrationSavingThrow: primaryConcentrationSavingThrow,
        saveGatedConditionDamageRepeatSave: {
          kind: "repeatSave",
          fills: primaryDamageRepeatSaveFills,
          occurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHole(ATTACK_ROLL_HOLE_ID),
        },
        linkedDefenseResistanceDamageShareConcentrationSavingThrows:
          primaryConcentrationSavingThrows,
        spatialFacts: fillSet.targetSpatialFacts,
      },
      ATTACK_ROLL_HOLE_ID,
    );
    if (fixedDamage.tag === "invalid")
      return invalidResult(input.state, "invalidFill", fixedDamage.message);
    if (fixedDamage.tag === "needsHoles")
      return needsHolesResult(input.state, input.subject, fixedDamage.holes);
    const fixedDamageAppliedState = fixedDamage.state;
    const spent = spendRolledAttack(
      battleStateAfterBrutalStrikeAttackCompletion(
        fixedDamageAppliedState,
        brutalStrikePending,
      ),
    );
    if (spent.tag === "invalid") {
      return spent;
    }
    // A weapon has one mastery property per attack, so Slow never applies to
    // Graze miss damage.
    return resolvePrimaryAttackAfterDamage({
      state: spent.state,
      subject: input.subject,
      fills: input.fills,
      fillSet,
      handledInterruptTrigger: input.handledInterruptTrigger,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
      firstTargetId: target.combatantId,
      attack,
      event: {
        damageSourceId: attackerId,
        damagedId: target.combatantId,
        damageAmount: toDamageAmount(reducedFixedDamageAmount),
        reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
          facts: fillSet.targetSpatialFacts,
          damagedId: target.combatantId,
          damageSourceId: attackerId,
        }),
        ...distanceAfterPushField({
          attackerId,
          targetId: target.combatantId,
          facts: fillSet.targetSpatialFacts,
          pushes: shovePushes,
          relocatedCreatureIds:
            hitUses.afterDamage.earlier.relocatedCreatureIds,
        }),
      },
      deferredMarkedSecondary: fixedDamage.deferredMarkedSecondary,
      saveFailedAtDamage: null,
      shovePushes,
      usesAfterDamage: {
        invalidFillState: input.state,
        subject: input.subject,
        preDamageState: sapRedirectState,
        afterDamage: hitUses.afterDamage,
        attacker,
        target,
        attack,
        grantedBy,
        damageAmount: Number(reducedFixedDamageAmount),
        fills: fillSet.triggeredUseFills,
      },
      criticalHit: critical,
      brutalStrikeChosen: brutalStrikeSelected,
      hitEffectSpellUses: hitUses.hitEffectSpellUses,
    });
  }
  if (hit && fillSet.damageRoll == null) {
    const damageDealtUseIssue = triggeredUseFillsAtPointIssue(
      fillSet.triggeredUseFills,
      { attackRollHoleId: ATTACK_ROLL_HOLE_ID, outcome: "attackDamageDealt" },
      [],
    );
    if (damageDealtUseIssue !== null) {
      return invalidResult(input.state, "invalidFill", damageDealtUseIssue);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Attack damage can only be filled after a hit.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(
      stateWithThrownWeaponReleasedPendingContinuation({
        state: spendAmmunitionForAcceptedAttackPendingContinuation({
          state: hitAppliedState,
          actorId: attackerId,
          attack,
          subject: input.subject,
        }),
        attackerId,
        attack,
        facts: fillSet.targetSpatialFacts,
        subject: input.subject,
      }),
      input.subject,
      [
        attackDamageHole(
          attack,
          critical,
          effectiveAttackRoll,
          hitDamageRiders,
          spellWeaponDamageRiders,
          spellTargetDamageRiders,
          ongoingFeatureDamageModifier(
            attackRolledState,
            attackRolledState.combatants.get(attackerId),
            attack,
          ),
          hitWeaponDamageDiceRollChoices,
          eligibleDamageDieFloorChoiceUnitIds,
          { tag: "offered", state: attackRolledState },
        ),
      ],
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !hit &&
    (fillSet.damageRoll != null ||
      fillSet.damageDispositionFilled ||
      fillSet.sourceDamageRollPenaltyRolls.length > 0)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack damage can only be filled after a hit.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (!hit) {
    const damageDealtUseIssue = weaponMasteryDamageDealtUsesWithoutDamageIssue(
      fillSet.triggeredUseFills,
      ATTACK_ROLL_HOLE_ID,
    );
    if (damageDealtUseIssue !== null) {
      return invalidResult(input.state, "invalidFill", damageDealtUseIssue);
    }
    const relationshipIssue =
      fillSet.damageRelationshipDecisions.unexpectedFillForAbsentEvent(
        ATTACK_ROLL_HOLE_ID,
      );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (relationshipIssue !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", relationshipIssue);
    }
    /* v8 ignore stop -- @preserve */
  }
  if (hit && fillSet.damageRoll != null) {
    const damageValidation = validateAttackDamageFill(
      fillSet.damageRoll,
      attack,
      critical,
      effectiveAttackRoll,
      hitDamageRiders,
      spellWeaponDamageRiders,
      spellTargetDamageRiders,
      ongoingFeatureDamageModifier(
        attackRolledState,
        attackRolledState.combatants.get(attackerId),
        attack,
      ),
      hitWeaponDamageDiceRollChoices,
      eligibleDamageDieFloorChoiceUnitIds,
      { tag: "offered", state: attackRolledState },
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (Result.isFailure(damageValidation)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        damageValidation.failure,
      );
    }
    /* v8 ignore stop -- @preserve */
    const {
      abilityModifierChoice,
      weaponDamageDiceRollChoice: selectedDamageDiceChoice,
    } = damageValidation.success;
    const selectedCunningStrikeContinuation = cunningStrikeDamageContinuation(
      selectedCunningStrike,
    );
    const heroicDamage = primaryAttackDamageReroll({
      originalState: input.state,
      hitAppliedState,
      attackRolledState,
      subject: input.subject,
      attackerId,
      allowsHeroicDamage,
      heroicDamageFills,
      components: [
        attack,
        critical,
        effectiveAttackRoll,
        hitDamageRiders,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
      ],
      roll: fillSet.damageRoll,
    });
    if (heroicDamage.tag === "result") return heroicDamage.result;
    // The casting of each spell roll the damage took a modifier on uses it.
    const damageState = stateWithAttackSpellDamageRollAbilityModifierUses(
      heroicDamage.state,
      damageValidation.success.components,
      fillSet.damageRoll,
    );
    const damageSource = attackRolledState.combatants.get(attackerId);
    const damageRollByType = attackDamageByTypeEntries(
      attackRolledState,
      damageSource,
      attack,
      attack.procedureRef,
      heroicDamage.roll,
      abilityModifierChoice,
      critical,
      effectiveAttackRoll,
      hitDamageRiders,
      spellWeaponDamageRiders,
      spellTargetDamageRiders,
    );
    const expectedSourcePenaltyHole =
      sourceDamageRollPenaltyRollHoleForDamageRoll(
        damageSource,
        damageAmountByTypeEntriesToMap(damageRollByType),
        fillSet.damageRoll.holeId,
      );
    const primarySourceDamageRollPenaltyRolls =
      primaryAttackSourceDamageRollPenaltyRolls(input.fills);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      unexpectedPrimaryAttackSourceDamageRollPenalty(
        primarySourceDamageRollPenaltyRolls,
        expectedSourcePenaltyHole,
      ) !== undefined
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const sourcePenalty = applyAvailableSourceDamageRollPenalty(
      damageSource,
      damageAmountByTypeEntriesToMap(damageRollByType),
      fillSet.damageRoll.holeId,
      sourceDamageRollPenaltyRollForDamageRoll(
        primarySourceDamageRollPenaltyRolls,
        damageSource,
        damageAmountByTypeEntriesToMap(damageRollByType),
        fillSet.damageRoll.holeId,
      ),
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (sourcePenalty.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (sourcePenalty.tag === "needsHoles") {
      return needsHolesResult(damageState, input.subject, [
        ...sourcePenalty.holes,
      ]);
    }
    const damageEvent = {
      kind: "rolledDamage" as const,
      damageRollByType: damageAmountByTypeMapEntries(
        sourcePenalty.damageByType,
      ),
    } satisfies BattleAttackDamageEvent;
    const reducedDamageEvent = attackDamageEventAfterPendingReductions(
      damageEvent,
      pendingAttackDamageReductions,
    );
    const spellReduction = applyAvailableSpellDamageReduction(
      damageTarget,
      damageAmountByTypeEntriesToMap(
        attackDamageEventEntries(reducedDamageEvent),
      ),
      fillSet.spellDamageReductionRoll,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spellReduction.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (spellReduction.tag === "needsHoles") {
      return needsHolesResult(damageState, input.subject, [
        ...spellReduction.holes,
      ]);
    }
    const reducedDamageEventAfterSpellReduction = attackDamageEventWithEntries(
      reducedDamageEvent,
      damageAmountByTypeMapEntries(spellReduction.damageByType),
    );
    const spellReducedState = {
      ...damageState,
      combatants: new Map(damageState.combatants).set(
        target.combatantId,
        spellReduction.target,
      ),
    };
    const {
      damageAmount: reducedDamageAmount,
      damageTypes: reducedDamageTypes,
    } = attackDamageEventTakenByTarget(
      spellReducedState,
      spellReduction.target,
      reducedDamageEventAfterSpellReduction,
    );
    const reducedDamageBeforeTargetAdjustments =
      attackDamageEventAmountBeforeTargetAdjustments(
        reducedDamageEventAfterSpellReduction,
      );
    const redirectState =
      resolveAttackDamageReductionZeroDamageRedirectAfterReduction({
        state: spellReducedState,
        reductions: pendingAttackDamageReductions,
        originalDamageEvent: damageEvent,
        reducedDamageBeforeTargetAdjustments,
        redirectDamageType:
          attackDamageReductionRedirectDamageTypeValue(fillSet),
        redirectDecision: fillSet.attackDamageReductionRedirectDecision,
        redirectTarget: fillSet.attackDamageReductionRedirectTarget,
        redirectSave: fillSet.attackDamageReductionRedirectSave,
        redirectDamage: fillSet.attackDamageReductionRedirectDamage,
        saveGatedConditionWithRepeatDamageRepeatSaves:
          fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
        damageRelationshipDecisions: fillSet.damageRelationshipDecisions,
        battleObserverSenses: input.battleObserverSenses,
      });
    if ("message" in redirectState) {
      return invalidResult(
        input.state,
        redirectRejectionReasons[redirectState.tag],
        redirectState.message,
      );
    }
    if (redirectState.tag === "needsHoles") {
      return needsHolesResult(heroicDamage.redirectReplayState, input.subject, [
        ...redirectState.holes,
      ]);
    }
    const sapRedirectState = redirectState.state;
    const redirectDamageRepeatSaveHoleIds = new Set(
      redirectState.damageRepeatSaveHoleIds,
    );
    const primaryDamageRepeatSaveFills =
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.filter(
        (fill) => !redirectDamageRepeatSaveHoleIds.has(fill.holeId),
      );
    const damageDispositionHole = attackDamageDispositionHole({
      state: sapRedirectState,
      attack,
      attackerId: attackerId,
      target: spellReduction.target,
      damageAmount: reducedDamageAmount,
    });
    const damageDispositionValidation = damageDispositionFillValidation({
      hole: damageDispositionHole,
      filled: primaryDamageDispositionFilled(fillSet),
      value: fillSet.damageDisposition,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (damageDispositionValidation !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        damageDispositionValidation,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (damageDispositionHole !== null) {
      if (!primaryDamageDispositionFilled(fillSet)) {
        return needsHolesResult(damageState, input.subject, [
          damageDispositionHole,
        ]);
      }
    }
    const primaryConcentrationSavingThrows =
      primaryAttackConcentrationSavingThrows(input.fills);
    const cunningStrikeAnswers = [
      fillSet.cunningStrikeSavingThrow,
      fillSet.cunningStrikeMovement,
      fillSet.cunningStrikeToolPossession,
      fillSet.cunningStrikeEndTurnCover,
    ].filter((fill) => fill !== undefined);
    /** The attack's work from its damage on, as data. */
    const damageWork = attackDamageInterruptionFrame({
          participant: input.subject,
          targetId: target.combatantId,
          targetSpatialFacts: fillSet.targetSpatialFacts,
          attackResult: effectiveAttackRoll,
          damageInput: reducedDamageEventAfterSpellReduction,
          critical,
          continuation: {
            kind: "primaryAttackDamage",
            concentrationSavingThrows: primaryConcentrationSavingThrows,
            saveGatedConditionWithRepeatDamageRepeatSaves:
              primaryDamageRepeatSaveFills,
            damageDisposition: primaryAttackDamageDisposition(fillSet),
            attackDamageRiders: hitDamageRiders,
            attack,
            fills: attackFollowUpFillsAfterPrimaryDamage(input.fills),
            ...nonEmptyArrayProperty("shovePushesBeforeDamage", shovePushes),
            hitAfterDamage: attackHitAfterDamage({
              afterDamage: hitUses.afterDamage,
              hitEffectSpellUses: hitUses.hitEffectSpellUses,
              criticalHit: critical,
              brutalStrikeChosen: brutalStrikeSelected,
              targetSpatialFacts: fillSet.targetSpatialFacts,
            }),
            damageRelationships: {
              damageEventHoleId: fillSet.damageRoll.holeId,
              fills: input.fills,
            },
            ...(selectedDamageDiceChoice === null
              ? {}
              : { weaponDamageDiceRollChoice: selectedDamageDiceChoice }),
            ...optionalProperty(
              "cunningStrike",
              input.journalRun === undefined ||
                selectedCunningStrikeContinuation === undefined
                ? selectedCunningStrikeContinuation
                : {
                    ...selectedCunningStrikeContinuation,
                    fills: cunningStrikeAnswers,
                  },
            ),
          },
        });
    if (input.journalRun !== undefined) {
      const done = journaledAttackDamage({
        journalRun: input.journalRun,
        battleObserverSenses: input.battleObserverSenses,
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedDamageAmount,
        damageWork,
        settleDamage,
        opensDamageWindow: true,
        spendAttack: (state) =>
          spendRolledAttack(
            battleStateAfterBrutalStrikeAttackCompletion(
              state,
              brutalStrikePending,
            ),
          ),
      });
      if (done !== null) return done;
    }
    const attackDamageReactionWindow =
      input.journalRun !== undefined
        ? null
        : maybeOpenSightReactionWindow(
            sapRedirectState,
            { trigger: "attackDamage", continuation: damageWork },
            input.handledInterruptTrigger,
            input.battleObserverSenses,
          );
    if (attackDamageReactionWindow !== null) {
      const spent = spendRolledAttack(
        battleStateAfterBrutalStrikeAttackCompletion(
          attackDamageReactionWindow.state,
          brutalStrikePending,
        ),
      );
      return spent.tag === "invalid"
        ? spent
        : {
            ...attackDamageReactionWindow,
            state: spent.state,
            snapshot: snapshotBattle(spent.state),
          };
    }
    const concentrationSave = concentrationSavingThrowHole(
      sapRedirectState,
      spellReduction.target,
      reducedDamageAmount,
    );
    const primaryConcentrationSavingThrow =
      concentrationSave === null
        ? undefined
        : concentrationSavingThrowFillFor(
            primaryConcentrationSavingThrows,
            concentrationSave,
          );
    const concentrationSaveCheck =
      damageLifecycleConcentrationSavingThrowFillCheck({
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedDamageAmount,
        fills: primaryConcentrationSavingThrows,
      });
    if (concentrationSaveCheck.tag === "needsHoles") {
      const pendingConcentrationSave = concentrationSaveCheck.holes[0];
      if (pendingConcentrationSave !== undefined) {
        return needsAttackDamageConcentrationResult({
          state: sapRedirectState,
          subject: input.subject,
          spendAcceptedAttack: spendRolledAttack,
          continuation: damageWork,
          concentrationSave: pendingConcentrationSave,
        });
      }
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (concentrationSaveCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        concentrationSaveCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    const saveGatedConditionWithRepeatSaveCheck =
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
        state: sapRedirectState,
        target: spellReduction.target,
        damageAmount: reducedDamageAmount,
        fills: primaryDamageRepeatSaveFills,
        damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          fillSet.damageRoll.holeId,
        ),
      });
    if (saveGatedConditionWithRepeatSaveCheck.tag === "needsHoles") {
      return needsHolesResult(sapRedirectState, input.subject, [
        ...saveGatedConditionWithRepeatSaveCheck.holes,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (saveGatedConditionWithRepeatSaveCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        saveGatedConditionWithRepeatSaveCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    const rolledDamage = settleDamage(
      {
        state: sapRedirectState,
        attackerId,
        targetId: target.combatantId,
        damageAmount: toDamageAmount(reducedDamageAmount),
        damageTypes: reducedDamageTypes,
        deathFailuresAtZeroHp: critical ? 2 : 1,
        hitPointMaximumDecrease: attackDamageEventHitPointMaximumDecrease(
          spellReducedState,
          spellReduction.target,
          attack,
          reducedDamageEventAfterSpellReduction,
        ),
        timedConditions: attackTimedConditions(attack),
        limit: attackLimit(attack),
        damageDisposition: fillSet.damageDisposition,
        attackDamageRiders: hitDamageRiders,
        weaponDamageDiceRollChoice: selectedDamageDiceChoice ?? undefined,
        concentrationSavingThrow: primaryConcentrationSavingThrow,
        saveGatedConditionDamageRepeatSave: {
          kind: "repeatSave",
          fills: primaryDamageRepeatSaveFills,
          occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
            fillSet.damageRoll.holeId,
          ),
        },
        linkedDefenseResistanceDamageShareConcentrationSavingThrows:
          primaryConcentrationSavingThrows,
        spatialFacts: fillSet.targetSpatialFacts,
      },
      fillSet.damageRoll.holeId,
    );
    if (rolledDamage.tag === "invalid")
      return invalidResult(input.state, "invalidFill", rolledDamage.message);
    if (rolledDamage.tag === "needsHoles")
      return needsHolesResult(
        retainAcceptedHeroicInspirationDamageReroll(
          input.state,
          damageState,
          input.subject,
        ),
        input.subject,
        rolledDamage.holes,
      );
    const damageAppliedState = rolledDamage.state;
    const cunningStrike = resolveCunningStrikeAfterAttackDamage({
      state: damageAppliedState,
      selected: selectedCunningStrike,
      savingThrow: fillSet.cunningStrikeSavingThrow,
      movement: fillSet.cunningStrikeMovement,
      toolPossession: fillSet.cunningStrikeToolPossession,
      endTurnCover: fillSet.cunningStrikeEndTurnCover,
    });
    if (cunningStrike.tag === "needsHoles") {
      return needsHolesResult(sapRedirectState, input.subject, [
        ...cunningStrike.holes,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (cunningStrike.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", cunningStrike.message);
    }
    /* v8 ignore stop -- @preserve */
    const spent = spendRolledAttack(
      battleStateAfterBrutalStrikeAttackCompletion(
        cunningStrike.state,
        brutalStrikePending,
      ),
    );
    if (spent.tag === "invalid") {
      return spent;
    }
    return resolvePrimaryAttackAfterDamage({
      state: spent.state,
      subject: input.subject,
      fills: input.fills,
      fillSet,
      handledInterruptTrigger: input.handledInterruptTrigger,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
      firstTargetId: target.combatantId,
      attack,
      event: {
        damageSourceId: attackerId,
        damagedId: target.combatantId,
        damageAmount: toDamageAmount(reducedDamageAmount),
        reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
          facts: fillSet.targetSpatialFacts,
          damagedId: target.combatantId,
          damageSourceId: attackerId,
        }),
        ...distanceAfterPushField({
          attackerId,
          targetId: target.combatantId,
          facts: fillSet.targetSpatialFacts,
          pushes: shovePushes,
          relocatedCreatureIds:
            hitUses.afterDamage.earlier.relocatedCreatureIds,
        }),
      },
      deferredMarkedSecondary: rolledDamage.deferredMarkedSecondary,
      saveFailedAtDamage: cunningStrikeFailedSave(cunningStrike),
      shovePushes,
      usesAfterDamage: {
        invalidFillState: input.state,
        subject: input.subject,
        preDamageState: sapRedirectState,
        afterDamage: hitUses.afterDamage,
        attacker,
        target,
        attack,
        grantedBy,
        damageAmount: Number(reducedDamageAmount),
        fills: fillSet.triggeredUseFills,
      },
      criticalHit: critical,
      brutalStrikeChosen: brutalStrikeSelected,
      hitEffectSpellUses: hitUses.hitEffectSpellUses,
    });
  }

  const spent = spendRolledAttack(
    battleStateAfterBrutalStrikeAttackCompletion(
      attackRolledState,
      brutalStrikePending,
    ),
  );
  if (spent.tag === "invalid") {
    return spent;
  }
  const missWork: BattlePrimaryAttackFollowUp = {
    subject: input.subject,
    firstTargetId: target.combatantId,
    attack,
    fills: attackFollowUpFillsAfterPrimaryDamage(input.fills),
  };
  return withOpenHandTechniqueShovePushes(
    withPrimaryAttackFollowUpFrameAfterHandledWindow(
      resolveAttackFollowUpContinuations(ATTACK_RESOLVERS, {
        ...missWork,
        battleObserverSenses: input.battleObserverSenses,
        state: spent.state,
        handledInterruptTrigger: input.handledInterruptTrigger,
      }),
      {
        state: spent.state,
        work: missWork,
        handledInterruptTrigger: input.handledInterruptTrigger,
      },
    ),
    shovePushes,
  );
}

function eligibleFixedHitDamage(input: {
  readonly baseDamage: readonly DamageAmountByTypeEntry[] | null;
  readonly attackDamageRiders: ReturnType<typeof eligibleAttackDamageRiders>;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  readonly spellWeaponDamageRiders: ReturnType<
    typeof activeSpellWeaponDamageRiders
  >;
}): readonly DamageAmountByTypeEntry[] | null {
  return input.attackDamageRiders.length > 0 ||
    input.spellTargetDamageRiders.length > 0 ||
    input.spellWeaponDamageRiders.length > 0
    ? null
    : input.baseDamage;
}

/**
 * The damage a missed attack roll deals through Weapon Mastery Graze, or the
 * result that stops the attack first: the Graze decision hole, or a Graze fill
 * the attack can't take.
 */
function weaponMasteryGrazeMissDamage(input: {
  readonly invalidFillState: BattleState;
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly attacker: BattleCreatureState;
  readonly targetId: CombatantId;
  readonly attackRollHoleId: BattleHoleId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly hit: boolean;
  readonly fills: TriggeredUseFills;
}):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly damageByType: readonly DamageAmountByTypeEntry[] | null;
    } {
  return Match.value(resolveWeaponMasteryGraze(input)).pipe(
    byTag("needsDecision", ({ hole }) => ({
      tag: "result" as const,
      result: needsHolesResult(input.state, input.subject, [hole]),
    })),
    byTag("invalid", ({ message }) => ({
      tag: "result" as const,
      result: invalidResult(input.invalidFillState, "invalidFill", message),
    })),
    byTag("damage", ({ damageByType }) => ({
      tag: "ok" as const,
      damageByType,
    })),
    byTag("declined", () => ({ tag: "ok" as const, damageByType: null })),
    byTag("notApplicable", () => ({ tag: "ok" as const, damageByType: null })),
    Match.exhaustive,
  );
}

/**
 * The primary attack once its damage is dealt: a Reaction to the damage comes
 * right after it (ASSUMPTIONS.md A90), then the uses the hit's order put after
 * the damage, then its damage-dealt point (Slow), then Cleave and Horde
 * Breaker.
 */
function resolvePrimaryAttackAfterDamage(input: {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly fills: readonly BattleFill[];
  readonly fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>;
  readonly handledInterruptTrigger: AttackProcedureResolutionInput["handledInterruptTrigger"];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly journalRun?: ActionJournalRun;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly event: BattleAfterDamageEvent;
  readonly deferredMarkedSecondary: Parameters<
    typeof openPrimaryAttackAfterDamageSequenceInterruptWindow
  >[0]["deferredMarkedSecondary"];
  /**
   * The save failed at the damage, by the effect that occurs immediately
   * after the damage is dealt (Cunning Strike's), if one was.
   */
  readonly saveFailedAtDamage: SaveFailedAtDamage | null;
  /** The pushes of the uses before the damage. */
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly usesAfterDamage: Omit<
    Parameters<typeof weaponMasteryUsesAfterDamage>[0],
    "state"
  >;
  readonly criticalHit: boolean;
  readonly brutalStrikeChosen: boolean;
  readonly hitEffectSpellUses: readonly BattleProcedureExecutionRef[];
}): BattleResolutionResult {
  const state = stateAfterVexWeaponDamage({
    ...input.usesAfterDamage,
    state: input.state,
    attackerId: input.event.damageSourceId,
    targetId: input.event.damagedId,
  });
  const hitUsesAfterDamage = attackHitUsesAfterDamageWork({
    afterDamage: input.usesAfterDamage.afterDamage,
    damageDealt: {
      ...input.usesAfterDamage,
      state,
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    },
    criticalHit: input.criticalHit,
    brutalStrikeChosen: input.brutalStrikeChosen,
    targetSpatialFacts: input.fillSet.targetSpatialFacts,
    hitEffectSpellUses: input.hitEffectSpellUses,
  });
  const followUpFills = attackFollowUpFillsAfterPrimaryDamage(input.fills);
  const afterDamageSequence = {
    state,
    subject: input.subject,
    firstTargetId: input.firstTargetId,
    attack: input.attack,
    fills: followUpFills,
    events: [input.event],
    ...optionalProperty(
      "deferredMarkedSecondary",
      input.deferredMarkedSecondary,
    ),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: input.handledInterruptTrigger,
    attackExecution: {
      resolvers: ATTACK_RESOLVERS,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
    },
    ...nonEmptyArrayProperty("shovePushesBeforeDamage", input.shovePushes),
    ...optionalProperty("hitUsesAfterDamage", hitUsesAfterDamage),
  };
  if (input.journalRun !== undefined) {
    const { journalRun } = input;
    const windowsBefore = journalRun.windowsPassed;
    const reactions =
      input.deferredMarkedSecondary !== undefined
        ? null
        : passPrimaryAttackDamageWindows(
            afterDamageSequence,
            input.saveFailedAtDamage,
            journalRun,
          );
    if (reactions === null)
      return journaledPrimaryAttackDamageSequence(
        afterDamageSequence,
        input.saveFailedAtDamage,
        journalRun,
      );
    if (reactions.tag === "stopped") return reactions.result;
    // With nobody to react, the hit's work goes on below as it was offered.
    if (journalRun.windowsPassed !== windowsBefore)
      return openPrimaryAttackAfterDamageSequenceInterruptWindow({
        ...afterDamageSequence,
        state: reactions.state,
        events: [],
      });
  }
  const saveFailedWindow =
    input.saveFailedAtDamage === null || input.journalRun !== undefined
      ? null
      : maybeOpenSaveFailedAtPrimaryAttackDamageWindow({
          ...afterDamageSequence,
          failedSave: input.saveFailedAtDamage,
        });
  if (saveFailedWindow !== null) return saveFailedWindow;
  if (input.deferredMarkedSecondary !== undefined)
    return openPrimaryAttackAfterDamageSequenceInterruptWindow(
      afterDamageSequence,
    );
  const reactionWindow =
    input.journalRun !== undefined
      ? null
      : maybeOpenInterruptWindow(
          state,
          {
            trigger: "afterDamage",
            ...input.event,
            continuation: primaryAttackAfterDamageContinuation({
              ...input,
              hitUsesAfterDamage,
            }),
          },
          input.handledInterruptTrigger,
        );
  if (reactionWindow !== null) return reactionWindow;
  const followUp = {
    subject: input.subject,
    firstTargetId: input.firstTargetId,
    attack: input.attack,
    fills: followUpFills,
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
    ...optionalProperty("journalRun", input.journalRun),
  };
  const work = resolveAttackHitWorkAfterDamage({
    uses: { ...input.usesAfterDamage, state },
    hit: {
      criticalHit: input.criticalHit,
      brutalStrikeChosen: input.brutalStrikeChosen,
      targetSpatialFacts: input.fillSet.targetSpatialFacts,
      damageUses: input.usesAfterDamage.afterDamage.damageUses.map(
        ({ useRef, choices }) => ({ useRef, choices }),
      ),
      hitEffectSpellUses: input.hitEffectSpellUses,
      ...nonEmptyArrayProperty(
        "auraSaves",
        auraSavesOf(input.usesAfterDamage.afterDamage.entries),
      ),
      damageAmount: toDamageAmount(input.usesAfterDamage.damageAmount),
    },
    followUp,
    shovePushesBeforeDamage: input.shovePushes,
  });
  const result =
    work.tag === "result"
      ? withEarlierShovePushes(work.result, input.shovePushes)
      : withOpenHandTechniqueShovePushes(
          hitUsesAfterDamage === undefined
            ? // Nothing was left at the hit after its damage: Horde Breaker
              // can still follow a miss.
              resolveAttackFollowUpContinuations(ATTACK_RESOLVERS, {
                ...followUp,
                state: work.state,
              })
            : resolvedResult(work.state),
          [...input.shovePushes, ...work.shovePushes],
        );
  return withPrimaryAttackFollowUpFrameAfterHandledWindow(result, {
    state,
    work: {
      subject: input.subject,
      firstTargetId: input.firstTargetId,
      attack: input.attack,
      fills: followUpFills,
      ...nonEmptyArrayProperty("shovePushesBeforeDamage", input.shovePushes),
      ...optionalProperty("hitUsesAfterDamage", hitUsesAfterDamage),
    },
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
}

/**
 * The uses at a weapon attack's hit (or miss), with the follow-up attacks a
 * hit offers among them. A follow-up attack's fills when the hit did not offer
 * it are refused first.
 */
function resolveAttackHitUsesWithFollowUpAttacks(
  input: Omit<
    Parameters<typeof resolveAttackHitUses>[0],
    "followUpAttacks" | "attack"
  > & {
    readonly subject: BattleAttackHostSubject;
    readonly attack: BoundSupportedAttackActionOption;
    readonly fillSet: ParsedAttackFillSet;
    readonly order: AttackHitOrder<TriggeredUseReactionWindow>;
  },
):
  | (Extract<
      ReturnType<typeof resolveAttackHitUses<TriggeredUseReactionWindow>>,
      { readonly tag: "ok" }
    > & {
      /** The battle as the last window in the order left it. */
      readonly stateAfterWindow?: BattleState;
    })
  | Exclude<
      ReturnType<typeof resolveAttackHitUses<TriggeredUseReactionWindow>>,
      { readonly tag: "useDoneAfterWindow" | "ok" }
    > {
  const { subject, fillSet, ...uses } = input;
  const result = resolveAttackHitUsesOnce(input, uses);
  if (result.tag !== "useDoneAfterWindow") return result;
  // The use before this had a Reaction window. The rest of the order is what
  // the hit offers on the battle that window left.
  const { state, earlier, useRef, shovePushes } = result;
  const rest = resolveAttackHitUsesWithFollowUpAttacks({
    ...input,
    state,
    attacker: requireCurrentAttackParticipant(state, input.attacker),
    target: requireCurrentAttackParticipant(state, input.target),
    order: {
      ...input.order,
      resumedAfter: { kind: "triggeredUse", useRef, earlier },
    },
  });
  return rest.tag === "ok"
    ? {
        ...rest,
        shovePushes: [...shovePushes, ...rest.shovePushes],
        stateAfterWindow: rest.stateAfterWindow ?? state,
      }
    : questionAfterWindow(rest, state);
}

/**
 * The hit's uses once the spell its damage took has been cast through a
 * Reaction window: what is still to come after the damage is what the hit
 * offers on the battle that window left. The uses before the damage are done.
 */
function hitUsesAfterDamageSpellWindow(
  input: Parameters<typeof resolveAttackHitUsesWithFollowUpAttacks>[0],
  ordered: Extract<
    ReturnType<typeof resolveAttackHitUsesWithFollowUpAttacks>,
    { readonly tag: "ok" }
  >,
  { state }: Extract<AttackHitDamageSpellCast, { readonly tag: "cast" }>,
): typeof ordered | { readonly tag: "invalid"; readonly message: string } {
  const now = resolveAttackHitUsesWithFollowUpAttacks({
    ...input,
    state,
    attacker: requireCurrentAttackParticipant(state, input.attacker),
    target: requireCurrentAttackParticipant(state, input.target),
    order: {
      ...input.order,
      resumedAfter: {
        kind: "attackDamageUses",
        earlier: ordered.afterDamage.earlier,
      },
    },
  });
  if (now.tag === "ok") return { ...ordered, afterDamage: now.afterDamage };
  return now.tag === "invalid"
    ? now
    : {
        tag: "invalid",
        message: "The hit's uses at its damage were already decided.",
      };
}

function resolveAttackHitUsesOnce(
  input: Parameters<typeof resolveAttackHitUsesWithFollowUpAttacks>[0],
  uses: Omit<
    Parameters<typeof resolveAttackHitUsesWithFollowUpAttacks>[0],
    "subject" | "fillSet"
  >,
): ReturnType<
  typeof resolveAttackHitUses<TriggeredUseReactionWindow>
> {
  const { subject } = input;
  const followUpAttacks = input.hit
    ? followUpAttackSelections({
        // The hit's own ammunition is spent only once its order has run, so a
        // follow-up attack must not count on that piece.
        state: spendAmmunitionForAcceptedAttack({
          state: input.state,
          actorId: subject.actorId,
          attack: input.attack,
        }),
        subject,
        firstTargetId: input.target.combatantId,
        attack: input.attack,
      })
    : NO_FOLLOW_UP_ATTACKS;
  const issue = unofferedFollowUpAttackFillsIssue(input, followUpAttacks);
  return issue === null
    ? resolveAttackHitUses({
        ...uses,
        followUpAttacks: followUpAttackOffers(followUpAttacks, subject.actorId),
      })
    : { tag: "invalid", message: issue };
}

/**
 * The order of a weapon attack's hit made as the subject's own attack: from
 * the start, or, on the replay after a window a step of it opened, from the
 * step after that one. A step whose result can be reacted to (a creature
 * failing a save from it) opens its Reaction window there ("Playing the
 * Game", Reactions; ASSUMPTIONS.md A90). The window keeps the battle as the
 * step left it, and its replay carries the hit as the roll settled it and
 * what the steps so far did.
 */
function primaryAttackHitOrder(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly attack: BoundSupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly hit: boolean;
  readonly settled: BattleAttackRollRecord;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AttackHitOrder<TriggeredUseReactionWindow> {
  // A miss has no hit's order to stop, only the uses at the miss.
  if (!input.hit) return HIT_ORDER_WITHOUT_REACTION_WINDOWS;
  const { journalRun } = input.input;
  if (journalRun !== undefined)
    return journaledAttackHitOrder({ ...input, journalRun });
  const progress = input.input.attackHitOrderProgress;
  return {
    resumedAfter: attackHitOrderResumedAfter(progress),
    reactionWindows: (step) => {
      const continuationAfter = (
        resumeAfter: BattleAttackHitOrderProgress["resumeAfter"],
      ) =>
        attackHitOrderReplay({
          input: input.input,
          settled: input.settled,
          resumeAfter,
          shovePushes: [...(progress?.shovePushes ?? []), ...step.shovePushes],
          relocatedCreatureIds: [...step.earlier.relocatedCreatureIds],
        });
      const result = hitOrderStepReactionWindow({
        step,
        state: stateWithThrownWeaponReleasedPendingContinuation({
          state: step.state,
          attackerId: input.attackerId,
          attack: input.attack,
          facts: input.targetSpatialFacts,
          subject: input.input.subject,
        }),
        subject: input.input.subject,
        continuationAfter,
      });
      return result === null ? null : { tag: "reactionWindow", result };
    },
  };
}

/**
 * The hit's order of a journaled attack: a step's Reaction window is a call
 * inside the order, which goes on with the next step on the battle it left.
 */
function journaledAttackHitOrder(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly journalRun: ActionJournalRun;
  readonly attack: BoundSupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AttackHitOrder<TriggeredUseReactionWindow> {
  return {
    resumedAfter: null,
    reactionWindows: (step) =>
      journaledHitOrderWindow({
        step,
        state: stateWithThrownWeaponReleased({
          state: step.state,
          attackerId: input.attackerId,
          attack: input.attack,
          facts: input.targetSpatialFacts,
        }),
        subject: input.input.subject,
        journalRun: input.journalRun,
      }),
  };
}

/** A step's Reaction window as a call inside a journaled attack's hit order. */
function journaledHitOrderWindow(input: {
  readonly step: TriggeredUseReactionStep;
  /** The battle the window opens on, as the attack leaves it there. */
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly journalRun: ActionJournalRun;
}): ReturnType<TriggeredUseReactionWindows<TriggeredUseReactionWindow>> {
  const { step, journalRun } = input;
  const opened = hitOrderStepReactionWindow({
    ...input,
    continuationAfter: () => journalRun.windowContinuation(),
  });
  if (opened === null) return null;
  const window = journalRun.passWindow(opened, step.state);
  return window.tag === "stopped"
    ? { tag: "reactionWindow", result: window.result }
    : {
        tag: "windowPassed",
        state: window.state,
        spellCastCountered: window.decided.spellCastCountered === true,
        useDone: (done) => done,
      };
}

/**
 * The Reaction window a step of a hit's order opens on `state`, or null when
 * no creature can react to it: a failed save's, whose continuation resumes
 * the order after the step's use, or a spell's casting's, whose continuation
 * resumes the use at the step the window closes at.
 */
function hitOrderStepReactionWindow(input: {
  readonly step: TriggeredUseReactionStep;
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly continuationAfter: (
    resumeAfter: BattleAttackHitOrderProgress["resumeAfter"],
  ) => BattleInterruptedProcedure;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const { step } = input;
  const trigger = step.reactionTrigger;
  return trigger.trigger === "spellCastStep"
    ? trigger.openWindow({
        state: input.state,
        subject: input.subject,
        continuation: input.continuationAfter({
          kind: "spellCastUse",
          useRef: step.useRef,
          step: trigger.windowClosesAt,
        }),
      })
    : maybeOpenInterruptWindow(
        input.state,
        {
          trigger: trigger.trigger,
          targetId: trigger.targetId,
          sourceProcedureRef: step.useRef,
          continuation: input.continuationAfter({
            kind: "triggeredUse",
            useRef: step.useRef,
          }),
        },
        // Each step's Reaction trigger is its own, even on the replay after
        // an earlier step's window.
        undefined,
      );
}

/**
 * Where the hit's order resumes in the casting of a spell a use at the hit
 * casts on the creature hit, if the replay resumes there.
 */
function hitEffectSpellCastResume(
  progress: BattleAttackHitOrderProgress | undefined,
  hitEffectSpellUses: readonly BattleProcedureExecutionRef[],
): BattleHitSpellCastResumePoint | null {
  const resumeAfter = progress?.resumeAfter;
  return resumeAfter?.kind === "spellCastUse" &&
    hitEffectSpellUses.includes(resumeAfter.useRef)
    ? resumeAfter
    : null;
}

/** The pushes of the hit's order so far, before a window it opened too. */
function hitOrderShovePushesSoFar(
  progress: BattleAttackHitOrderProgress | undefined,
  pushes: readonly BattleShovePushOutcome[],
): readonly BattleShovePushOutcome[] {
  return progress === undefined ? pushes : [...progress.shovePushes, ...pushes];
}

/** The spells' damage riders, with the spell the hit's damage took, if any. */
function spellWeaponDamageRidersWithHitSpell(
  riders: readonly SpellAttackDamageComponent[],
  hitSpellDamage: AttackSpellDamageAddition | null,
): readonly SpellAttackDamageComponent[] {
  return hitSpellDamage === null ? riders : [...riders, hitSpellDamage];
}

/** Where the hit's order resumes, from the replay's progress through it. */
function attackHitOrderResumedAfter(
  progress: BattleAttackHitOrderProgress | undefined,
): AttackHitOrder<TriggeredUseReactionWindow>["resumedAfter"] {
  if (progress === undefined) return null;
  const earlier = {
    relocatedCreatureIds: new Set(progress.relocatedCreatureIds),
  };
  return Match.value(progress.resumeAfter).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: ({ useRef }) => ({
        kind: "triggeredUse" as const,
        useRef,
        earlier,
      }),
      // A smite's casting resumes at the damage, and a spell cast on the
      // creature hit resumes within its use.
      spellCastUse: ({ useRef }) =>
        progress.hit.hitEffectSpellUses.includes(useRef)
          ? { kind: "withinUse" as const, useRef, earlier }
          : { kind: "attackDamageUses" as const, earlier },
    }),
  );
}

/**
 * The replay of the subject's attack from a step of its hit's order: it takes
 * the hit from the roll as it settled, keeps what the steps so far did, and
 * goes on after `resumeAfter`.
 */
function attackHitOrderReplay(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly settled: BattleAttackRollRecord;
  readonly resumeAfter: BattleAttackHitOrderProgress["resumeAfter"];
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly relocatedCreatureIds: readonly CombatantId[];
}): BattleInterruptedProcedure {
  const reductions = input.input.pendingAttackDamageReductions;
  return {
    kind: "replay",
    subject: input.input.subject,
    fills: input.input.fills,
    attackHitOrderProgress: {
      hit: { ...input.settled, hit: true },
      resumeAfter: input.resumeAfter,
      shovePushes: input.shovePushes,
      relocatedCreatureIds: input.relocatedCreatureIds,
    },
    ...(reductions === undefined ? {} : { attackDamageReductions: reductions }),
  };
}

/**
 * The spell a use that joins the hit's damage took (a smite), cast when the
 * damage's turn comes, after the uses ordered before it: on the replay after
 * a window on its casting, from the step that window closed at. Its damage
 * then joins the attack's, unless it was countered.
 */
function primaryAttackHitDamageSpellCast(input: {
  readonly input: AttackProcedureResolutionInput;
  readonly state: BattleState;
  readonly attack: BoundSupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly settled: BattleAttackRollRecord;
  readonly damageSpellUse: BattleProcedureExecutionRef | null;
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly relocatedCreatureIds: readonly CombatantId[];
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly reactionFacts: readonly BattleSpellCastReactionFact[] | undefined;
}): AttackHitDamageSpellCast {
  const useRef = input.damageSpellUse;
  if (useRef === null) return { tag: "cast", state: input.state, damage: null };
  const invocation = attackHitDamageSpellInvocation(
    input.state,
    input.attackerId,
    useRef,
  );
  /* v8 ignore start -- @preserve -- The hit offered the use from the attacker's own spell invocations, which the hit's steps never take away. */
  if (invocation === null) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "staleSubject",
        "The spell taken with the hit's damage is no longer the attacker's to cast.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const { journalRun } = input.input;
  if (journalRun !== undefined) {
    return journaledAttackHitDamageSpellCast({
      state: input.state,
      subject: input.input.subject,
      casterId: input.attackerId,
      target: input.target,
      invocation,
      reactionFacts: input.reactionFacts,
      journalRun,
      stateForWindow: (state) =>
        stateWithThrownWeaponReleased({
          state,
          attackerId: input.attackerId,
          attack: input.attack,
          facts: input.targetSpatialFacts,
        }),
    });
  }
  const resumeAfter = input.input.attackHitOrderProgress?.resumeAfter;
  return attackHitDamageSpellCastAt({
    state: input.state,
    subject: input.input.subject,
    casterId: input.attackerId,
    target: input.target,
    invocation,
    step:
      resumeAfter?.kind === "spellCastUse" && resumeAfter.useRef === useRef
        ? resumeAfter.step
        : null,
    reactionFacts: input.reactionFacts,
    continuationAt: (step) =>
      attackHitOrderReplay({
        input: input.input,
        settled: input.settled,
        resumeAfter: { kind: "spellCastUse", useRef, step },
        shovePushes: input.shovePushes,
        relocatedCreatureIds: input.relocatedCreatureIds,
      }),
    stateForWindow: (state) =>
      stateWithThrownWeaponReleasedPendingContinuation({
        state,
        attackerId: input.attackerId,
        attack: input.attack,
        facts: input.targetSpatialFacts,
        subject: input.input.subject,
      }),
  });
}

/** The follow-up attacks a weapon attack's hit offers, by the use's kind. */
type FollowUpAttackSelections = {
  readonly cleave: FollowUpAttackSelection | null;
  readonly hordeBreaker: FollowUpAttackSelection | null;
};

const NO_FOLLOW_UP_ATTACKS: FollowUpAttackSelections = {
  cleave: null,
  hordeBreaker: null,
};

/**
 * The follow-up attacks a weapon attack's hit offers, which join the things
 * that happen at the hit: Cleave's and Horde Breaker's. A Reaction attack has
 * none after it. `state` has the hit's own ammunition already spent.
 */
function followUpAttackSelections(input: {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): FollowUpAttackSelections {
  if (input.subject.tag === "runtimeCommand") return NO_FOLLOW_UP_ATTACKS;
  const grantedBy = attackGrantForHostSubject(input.subject);
  return {
    cleave: weaponMasteryCleaveSelection(
      input.state,
      input.subject.actorId,
      input.firstTargetId,
      input.attack,
      grantedBy,
    ),
    hordeBreaker: huntersPreyHordeBreakerSelection(
      input.state,
      input.subject.actorId,
      input.firstTargetId,
      input.attack,
      grantedBy,
    ),
  };
}

function followUpAttackOffers(
  selections: FollowUpAttackSelections,
  actorId: CombatantId,
): readonly OfferedFollowUpAttack[] {
  return [
    {
      selection: selections.cleave,
      procedure: "weaponMasteryCleave" as const,
      label: WEAPON_MASTERY_CLEAVE_DECISION_HOLE.label,
    },
    {
      selection: selections.hordeBreaker,
      procedure: "huntersPreyHordeBreaker" as const,
      label: HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE.label,
    },
  ].flatMap(({ selection, procedure, label }) =>
    selection === null
      ? []
      : [{ useRef: selection.procedureRef, procedure, actorId, label }],
  );
}

/**
 * The issue with a follow-up attack's fills when the hit did not offer it:
 * Cleave follows only a hit, and Horde Breaker, which can also follow a miss,
 * is checked after a miss when its turn comes.
 */
function unofferedFollowUpAttackFillsIssue(
  input: Parameters<typeof resolveAttackHitUsesWithFollowUpAttacks>[0],
  offered: FollowUpAttackSelections,
): string | null {
  const { fillSet } = input;
  const cleaveIssue =
    offered.cleave === null
      ? unofferedAdditionalWeaponAttackFillsIssue(
          weaponMasteryCleaveAdditionalWeaponAttackFills(fillSet),
          "weaponMasteryTurn",
        )
      : null;
  if (cleaveIssue !== null && !cleaveMayFollowHordeBreaker(input))
    return cleaveIssue;
  return input.hit && offered.hordeBreaker === null
    ? unofferedAdditionalWeaponAttackFillsIssue(
        huntersPreyHordeBreakerAdditionalWeaponAttackFills(fillSet),
        "procedureExecution",
      )
    : null;
}

function cleaveMayFollowHordeBreaker(
  input: Parameters<typeof resolveAttackHitUsesWithFollowUpAttacks>[0],
): boolean {
  const { fillSet, state, subject, attack } = input;
  const target = fillSet.huntersPreyHordeBreakerTarget;
  if (
    attack.kind !== "weapon" ||
    target === undefined ||
    fillSet.huntersPreyHordeBreakerDecision?.value !== "use" ||
    fillSet.huntersPreyHordeBreakerAttackRoll === undefined
  ) {
    return false;
  }
  // The additional attack may keep the weapon's mastery after a replacement
  // on the primary attack. Its own hit still has to qualify before it spends Cleave.
  const mastery = hordeBreakerAttackMastery(input, attack);
  return (
    mastery.tag === "ok" &&
    weaponMasteryCleaveSelection(
      state,
      subject.actorId,
      target.value,
      mastery.attack,
      ADDITIONAL_WEAPON_ATTACK_GRANT,
    ) !== null
  );
}

function unofferedAdditionalWeaponAttackFillsIssue(
  fills: AdditionalWeaponAttackFills,
  kind: AdditionalWeaponAttackFamily["kind"],
): string | null {
  if (additionalWeaponAttackFillsAreAbsent(fills)) return null;
  const messages = additionalWeaponAttackMessages(kind);
  return fills.triggeredUseFillsPresent
    ? messages.triggeredUsesRequireAttack
    : messages.invalidEligibility;
}

/**
 * The things the hit's order put after its damage, from where it stands, then
 * its damage-dealt point (Slow). A follow-up attack is made when its turn
 * comes, and the things after it wait for it: when it stops for a question or
 * a Reaction, its own continuation carries them (`then`).
 */
function resolveAttackHitWorkAfterDamage(input: {
  readonly uses: Parameters<typeof weaponMasteryUsesAfterDamage>[0];
  /** The hit's facts the things after a follow-up attack read. */
  readonly hit: Omit<
    BattleAttackHitUsesAfterDamage,
    "resumeAfter" | "relocatedCreatureIds"
  >;
  readonly followUp: Omit<
    BattleAttackContinuationResolutionInput,
    "state" | "hitUsesAfterDamage" | "shovePushesBeforeDamage"
  >;
  /** The pushes of the hit's order before its damage. */
  readonly shovePushesBeforeDamage: readonly BattleShovePushOutcome[];
}):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "done";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    } {
  let shovePushes: readonly BattleShovePushOutcome[] = [];
  let uses = input.uses;
  // A step after the damage whose result can be reacted to opens its window
  // there (ASSUMPTIONS.md A90). Its continuation is the hit's work from the
  // step after it, as a Reaction to the damage resumes it.
  const reactionWindows: TriggeredUseReactionWindows<
    TriggeredUseReactionWindow
  > = (step) => {
    if (input.followUp.journalRun !== undefined)
      return journaledHitOrderWindow({
        step,
        state: step.state,
        subject: input.followUp.subject,
        journalRun: input.followUp.journalRun,
      });
    const result = hitOrderStepReactionWindow({
      step,
      state: step.state,
      subject: input.followUp.subject,
      continuationAfter: (resumeAfter) =>
        primaryAttackAfterDamageWork({
          subject: input.followUp.subject,
          firstTargetId: input.followUp.firstTargetId,
          attack: input.followUp.attack,
          fills: input.followUp.fills,
          ...nonEmptyArrayProperty("shovePushesBeforeDamage", [
            ...input.shovePushesBeforeDamage,
            ...shovePushes,
            ...step.shovePushes,
          ]),
          hitUsesAfterDamage: {
            ...input.hit,
            relocatedCreatureIds: [...step.earlier.relocatedCreatureIds],
            resumeAfter,
          },
        }),
    });
    return result === null ? null : { tag: "reactionWindow", result };
  };
  for (;;) {
    const ran = weaponMasteryUsesAfterDamage(uses, reactionWindows);
    if (ran.tag === "result") {
      return {
        tag: "result",
        result: withEarlierShovePushes(ran.result, shovePushes),
      };
    }
    shovePushes = [...shovePushes, ...ran.shovePushes];
    if (ran.tag === "ok") {
      return { tag: "done", state: ran.state, shovePushes };
    }
    /** What the hit still offers after a thing, on the battle as it is now. */
    const goOnAfter = (
      state: BattleState,
      earlier: EarlierTriggeredUses,
      resumeAfter: BattleAttackHitUsesAfterDamage["resumeAfter"],
    ) =>
      resumedAttackHitUsesAfterDamage(
        { ...input.followUp, state },
        {
          ...input.hit,
          relocatedCreatureIds: [...earlier.relocatedCreatureIds],
          resumeAfter,
        },
      );
    if (ran.tag === "useDoneAfterWindow") {
      const rest = goOnAfter(ran.state, ran.earlier, {
        kind: "triggeredUse",
        useRef: ran.useRef,
      });
      if (rest.tag === "result") return rest;
      if (rest.tag === "done")
        return { tag: "done", state: rest.state, shovePushes };
      uses = rest.uses;
      continue;
    }
    const { turn } = ran;
    const windowsBefore = input.followUp.journalRun?.windowsPassed;
    const made = resolveFollowUpAttackTurn({
      ...input.followUp,
      state: turn.state,
      procedure: turn.procedure,
      then: {
        ...input.hit,
        relocatedCreatureIds: [...turn.earlier.relocatedCreatureIds],
        resumeAfter: { kind: "followUpAttack", useRef: turn.useRef },
      },
    });
    if (made.tag === "result") {
      return {
        tag: "result",
        result: withEarlierShovePushes(made.result, shovePushes),
      };
    }
    if (input.followUp.journalRun?.windowsPassed !== windowsBefore) {
      const rest = goOnAfter(made.state, turn.earlier, {
        kind: "followUpAttack",
        useRef: turn.useRef,
      });
      if (rest.tag === "result") return rest;
      if (rest.tag === "done")
        return { tag: "done", state: rest.state, shovePushes };
      uses = rest.uses;
      continue;
    }
    uses = {
      ...uses,
      state: made.state,
      afterDamage: {
        ...uses.afterDamage,
        entries: turn.remaining,
        earlier: turn.earlier,
      },
    };
  }
}

/**
 * A follow-up attack whose turn has come at the hit: Cleave's or Horde
 * Breaker's, as its use is. `then` is the hit's work after it, which its
 * continuations carry when it stops for a question or a Reaction, and which a
 * follow-up attack that deals damage resumes itself once a Reaction to that
 * damage has had its turn. One that deals no damage comes back `ok`. The
 * attack starts with no Reaction window handled: a window that had its turn
 * belonged to the hit or to an earlier follow-up attack, not to this one.
 */
function resolveFollowUpAttackTurn(
  input: Omit<BattleAttackContinuationResolutionInput, "hitUsesAfterDamage"> & {
    readonly procedure: FollowUpAttackProcedure;
    readonly then: BattleAttackHitUsesAfterDamage;
  },
): FollowUpAttackOutcome {
  const { procedure, then, ...attack } = input;
  const made = {
    ...attack,
    handledInterruptTrigger: undefined,
    hitUsesAfterDamage: then,
  };
  return makeFollowUpAttack(
    {
      ...made,
      fills: fillsWithoutOtherFollowUpAttackPenaltyRolls(
        input.fills,
        procedure,
      ),
    },
    procedure,
  );
}

/**
 * The fills without the source damage roll penalty rolls of every other
 * follow-up attack's damage roll: each follow-up attack takes only its own.
 */
function fillsWithoutOtherFollowUpAttackPenaltyRolls(
  fills: readonly BattleFill[],
  procedure: FollowUpAttackProcedure,
): readonly BattleFill[] {
  return FOLLOW_UP_ATTACK_PROCEDURES.filter(
    (other) => other !== procedure,
  ).reduce(
    (kept, other) =>
      fillsWithoutDamageRollPenaltyRollsOf(
        kept,
        followUpAttackDamageHoleIdentity(other).holeId,
      ),
    fills,
  );
}

/** The fills without the source damage roll penalty rolls of one damage roll. */
function fillsWithoutDamageRollPenaltyRollsOf(
  fills: readonly BattleFill[],
  damageRollHoleId:
    | typeof WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID
    | typeof HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
): readonly BattleFill[] {
  return fills.filter(
    (fill) =>
      fill.kind !== "rolledDice" ||
      !sourceDamageRollPenaltyRollFillMatchesDamageRoll(fill, damageRollHoleId),
  );
}

/**
 * The continuation of a Reaction window that opens right after the primary
 * attack's damage (ASSUMPTIONS.md A90): the hit's work for after the damage
 * when it has any, then Cleave and Horde Breaker.
 */
function primaryAttackAfterDamageContinuation(input: {
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fills: readonly BattleFill[];
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage | undefined;
}): BattleInterruptedProcedure {
  return primaryAttackAfterDamageWork({
    subject: input.subject,
    firstTargetId: input.firstTargetId,
    attack: input.attack,
    fills: attackFollowUpFillsAfterPrimaryDamage(input.fills),
    ...nonEmptyArrayProperty("shovePushesBeforeDamage", input.shovePushes),
    ...optionalProperty("hitUsesAfterDamage", input.hitUsesAfterDamage),
  });
}

/**
 * The primary attack's hit work for after its damage, from where it stands,
 * once the damage is dealt and a Reaction to it, or a follow-up attack ordered
 * after it, has had its turn. The things are offered again on the battle as it
 * now stands: one whose creature, or a creature it acts on, is dead is not
 * asked (ASSUMPTIONS.md A88).
 */
function resolveAttackHitUsesAfterDamageContinuation(
  input: BattleAttackContinuationResolutionInput & {
    readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage;
  },
): BattleResolutionResult {
  const {
    hitUsesAfterDamage: { resumeAfter: _resumeAfter, ...hit },
    shovePushesBeforeDamage = [],
    ...followUp
  } = input;
  const uses = resumedAttackHitUsesAfterDamage(input, input.hitUsesAfterDamage);
  if (uses.tag === "result") return uses.result;
  if (uses.tag === "done") return resolvedResult(uses.state);
  const work = resolveAttackHitWorkAfterDamage({
    uses: uses.uses,
    hit,
    followUp,
    shovePushesBeforeDamage,
  });
  return work.tag === "result"
    ? work.result
    : withOpenHandTechniqueShovePushes(
        resolvedResult(work.state),
        work.shovePushes,
      );
}

/**
 * The primary attack's work after its damage, once a Reaction to that damage
 * has had its turn. A question it asks keeps the work on the interrupt stack
 * at the battle as it stood when the work began, so the answers resume the
 * work there rather than replaying the spent attack.
 */
function resolvePrimaryAttackFollowUp(input: {
  readonly state: BattleState;
  readonly work: BattlePrimaryAttackFollowUp;
  readonly handledInterruptTrigger: AttackProcedureResolutionInput["handledInterruptTrigger"];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly journalRun?: ActionJournalRun;
}): BattleResolutionResult {
  if (input.work.hordeBreakerDamage !== undefined) {
    return resolveHordeBreakerAfterDamage({
      state: input.state,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
      work: {
        ...input.work,
        hordeBreakerDamage: input.work.hordeBreakerDamage,
      },
    });
  }
  const result = withEarlierShovePushes(
    resolveAttackFollowUpContinuations(ATTACK_RESOLVERS, {
      state: input.state,
      ...input.work,
      handledInterruptTrigger: input.handledInterruptTrigger,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
    }),
    input.work.shovePushesBeforeDamage ?? [],
  );
  return input.journalRun === undefined
    ? withPrimaryAttackFollowUpFrame(result, input)
    : result;
}

type HordeBreakerAfterDamageWork = BattlePrimaryAttackFollowUp & {
  readonly hordeBreakerDamage: NonNullable<
    BattlePrimaryAttackFollowUp["hordeBreakerDamage"]
  >;
};

/** The paid Horde Breaker hit still owes its damage-dealt decision. */
function resolveHordeBreakerAfterDamage(input: {
  readonly state: BattleState;
  readonly work: HordeBreakerAfterDamageWork;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly journalRun?: ActionJournalRun;
}): BattleResolutionResult {
  const { state, work, battleObserverSenses, journalRun } = input;
  const keepQuestion = (question: BattleResolutionResult) =>
    journalRun === undefined
      ? keepHordeBreakerAfterDamageQuestion(question, state, work)
      : question;
  const { hordeBreakerDamage: _damage, ...parent } = work;
  const damage = resolveHordeBreakerDamageDealt(state, work);
  if (damage.tag === "invalid")
    return invalidResult(state, "invalidFill", damage.message);
  if (damage.tag === "needsHoles")
    return keepQuestion(needsHolesResult(state, work.subject, damage.holes));

  const shovePushes = [
    ...(parent.shovePushesBeforeDamage ?? []),
    ...damage.shovePushes,
  ];
  const parentWork = {
    ...parent,
    ...nonEmptyArrayProperty("shovePushesBeforeDamage", shovePushes),
  };
  const cleave = startHordeBreakerCleave(
    damage.state,
    work,
    parentWork,
    battleObserverSenses,
    journalRun,
  );
  if (cleave.tag === "result") {
    return keepQuestion(
      parentWork.hitUsesAfterDamage === undefined
        ? withEarlierShovePushes(cleave.result, shovePushes)
        : cleave.result,
    );
  }
  const settledState = cleave.state;
  return parentWork.hitUsesAfterDamage === undefined
    ? withEarlierShovePushes(resolvedResult(settledState), shovePushes)
    : resolvePrimaryAttackFollowUp({
        state: settledState,
        work: parentWork,
        handledInterruptTrigger: undefined,
        battleObserverSenses,
        ...optionalProperty("journalRun", journalRun),
      });
}

function resolveHordeBreakerDamageDealt(
  state: BattleState,
  work: HordeBreakerAfterDamageWork,
) {
  const damage = work.hordeBreakerDamage;
  const attacker = state.combatants.get(work.subject.actorId);
  const target = state.combatants.get(damage.targetId);
  const fills = attackTriggeredUseFills(work.fills);
  if (fills.tag === "invalid") return fills;
  if (attacker === undefined || target === undefined)
    return { tag: "ok" as const, state, shovePushes: [] };

  const hit = {
    state,
    attacker,
    target,
    attack: damage.attack,
    grantedBy: ADDITIONAL_WEAPON_ATTACK_GRANT,
    attackRollHoleId: damage.attackRollHoleId,
    fills: fills.fills,
  };
  const hitUses = attackHitUsesAfterDamage(
    {
      ...hit,
      hit: true,
      criticalHit: damage.hitAfterDamage.criticalHit,
      targetSpatialFacts: damage.hitAfterDamage.targetSpatialFacts,
      damageUses: damage.hitAfterDamage.damageUses,
      brutalStrike: null,
      attackAction: false,
      followUpAttacks: [],
      ...NO_HIT_SPELL_CASTING,
    },
    {
      relocatedCreatureIds: new Set(damage.hitAfterDamage.relocatedCreatureIds),
    },
    { kind: "attackDamage" },
  );
  if (hitUses.tag === "invalid") return hitUses;
  const applied = resolveTriggeredUseBodiesAfterAttackDamage({
    state,
    fills: fills.fills,
    afterDamage: hitUses.afterDamage,
  });
  if (applied.tag !== "ok") return applied;
  const resolved = resolveWeaponMasteryDamageDealtUses({
    ...hit,
    state: applied.state,
    damageAmount: Number(damage.damageAmount),
  });
  return resolved.tag === "ok"
    ? { ...resolved, shovePushes: applied.shovePushes ?? [] }
    : resolved;
}

function startHordeBreakerCleave(
  state: BattleState,
  work: HordeBreakerAfterDamageWork,
  parent: Omit<BattlePrimaryAttackFollowUp, "hordeBreakerDamage">,
  battleObserverSenses: BattleObserverSenses | undefined,
  journalRun: ActionJournalRun | undefined,
): FollowUpAttackOutcome {
  const damage = work.hordeBreakerDamage;
  const cleave = weaponMasteryCleaveSelection(
    state,
    work.subject.actorId,
    damage.targetId,
    damage.attack,
    ADDITIONAL_WEAPON_ATTACK_GRANT,
  );
  if (cleave === null) return { tag: "ok", state };
  return makeFollowUpAttack(
    {
      state,
      subject: work.subject,
      firstTargetId: damage.targetId,
      attack: damage.attack,
      fills: fillsWithoutOtherFollowUpAttackPenaltyRolls(
        work.fills.filter(
          (fill) =>
            fill.holeId !== HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID,
        ),
        "weaponMasteryCleave",
      ),
      handledInterruptTrigger: undefined,
      battleObserverSenses,
      ...optionalProperty("journalRun", journalRun),
      ...(parent.hitUsesAfterDamage === undefined
        ? {}
        : {
            primaryHitAfterHordeBreaker: {
              ...parent,
              hitUsesAfterDamage: parent.hitUsesAfterDamage,
            },
          }),
    },
    "weaponMasteryCleave",
  );
}

function keepHordeBreakerAfterDamageQuestion(
  result: BattleResolutionResult,
  state: BattleState,
  work: BattlePrimaryAttackFollowUp,
): BattleResolutionResult {
  return withQuestionKeptOnFrame(result, state, work.subject, {
    kind: "followUpAttack",
    continuation: { kind: "huntersPreyHordeBreaker", ...work },
    handledInterruptTrigger: "afterDamage",
  });
}

/**
 * The primary attack's work after its damage (or its miss), when it asks a
 * question: the work waits on the interrupt stack at the battle as it stood
 * when the work began, so the answers resume the work there rather than
 * replaying the spent attack. Any other result passes through.
 */
function withPrimaryAttackFollowUpFrame(
  result: BattleResolutionResult,
  input: {
    readonly state: BattleState;
    readonly work: BattlePrimaryAttackFollowUp;
    readonly handledInterruptTrigger: AttackProcedureResolutionInput["handledInterruptTrigger"];
  },
): BattleResolutionResult {
  return withQuestionKeptOnFrame(result, input.state, input.work.subject, {
    kind: "primaryAttackFollowUp",
    continuation: input.work,
    ...optionalProperty(
      "handledInterruptTrigger",
      input.handledInterruptTrigger,
    ),
  });
}

/**
 * The primary attack's work after its damage (or its miss), once a Reaction
 * window in the attack has had its turn. The table then goes on from the
 * battle this run leaves, the attack spent, so a question keeps the work on
 * the interrupt stack there. With no window handled, a question leaves the
 * battle as it was and the attack runs again from its start.
 */
function withPrimaryAttackFollowUpFrameAfterHandledWindow(
  result: BattleResolutionResult,
  input: Parameters<typeof withPrimaryAttackFollowUpFrame>[1],
): BattleResolutionResult {
  return input.handledInterruptTrigger === undefined
    ? result
    : withPrimaryAttackFollowUpFrame(result, input);
}

/**
 * An attack's question kept on `frame`, pushed onto the battle at `state`, as
 * a durable checkpoint. Any result other than a question passes through.
 */
function withQuestionKeptOnFrame(
  result: BattleResolutionResult,
  state: BattleState,
  subject: BattleAttackHostSubject,
  frame: BattlePrimaryAttackFollowUpFrame | BattleFollowUpAttackFrame,
): BattleResolutionResult {
  if (
    result.tag !== "needsHoles" ||
    result.frontier.kind !== "holes" ||
    result.checkpointBoundary !== undefined
  )
    return result;
  return {
    ...needsHolesResultWithProcedure(
      { ...state, interruptStack: [...state.interruptStack, frame] },
      subject,
      result.frontier.holes,
      result.frontier.pendingProcedure,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    ),
    ...optionalProperty("routeEvents", result.routeEvents),
  };
}

/**
 * The answers to a question kept on the frame on top of `state`: `resume`
 * runs the kept work again, the frame popped, with the answers it had
 * accepted and the new ones ({@link battleKeptAnswersWithSubmitted}). A
 * refusal leaves the battle as it was, frame and all.
 */
function resumeFromKeptFrame(
  input: {
    readonly state: BattleState;
    readonly accepted: readonly BattleFill[];
    readonly fills: readonly BattleFill[];
  },
  resume: (
    state: BattleState,
    fills: readonly BattleFill[],
  ) => BattleResolutionResult,
): BattleResolutionResult {
  const result = resume(
    { ...input.state, interruptStack: input.state.interruptStack.slice(0, -1) },
    battleKeptAnswersWithSubmitted(
      input.accepted,
      attackFollowUpFillsAfterPrimaryDamage(input.fills),
    ),
  );
  return result.tag === "invalid"
    ? invalidResult(input.state, result.reason, result.message)
    : result;
}

/**
 * The answers to a question the primary attack's work after its damage asked.
 */
function resumePrimaryAttackFollowUp(input: {
  readonly state: BattleState;
  readonly frame: BattlePrimaryAttackFollowUpFrame;
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  return resumeFromKeptFrame(
    {
      state: input.state,
      accepted: input.frame.continuation.fills,
      fills: input.fills,
    },
    (state, fills) =>
      resolvePrimaryAttackFollowUp({
        state,
        work: { ...input.frame.continuation, fills },
        handledInterruptTrigger: input.frame.handledInterruptTrigger,
        battleObserverSenses: input.battleObserverSenses,
      }),
  );
}

/**
 * The fills of the uses at a hit after its damage, the table's facts for the
 * Reaction window on a spell's casting there once given, and the casting the
 * work resumes within, which must be of a spell the hit offered to cast on
 * the creature hit (the only spells cast after the damage).
 */
function attackHitUseFillsAfterDamage(
  fills: readonly BattleFill[],
  work: BattleAttackHitUsesAfterDamage,
):
  | {
      readonly tag: "ok";
      readonly fills: TriggeredUseFills;
      readonly reactionFacts:
        | readonly BattleSpellCastReactionFact[]
        | undefined;
      readonly spellCastResume: BattleHitSpellCastResumePoint | null;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const { resumeAfter } = work;
  if (
    resumeAfter.kind === "spellCastUse" &&
    !work.hitEffectSpellUses.includes(resumeAfter.useRef)
  ) {
    return {
      tag: "invalid",
      message:
        "The hit's work after its damage resumes within a spell's casting the hit did not offer.",
    };
  }
  const useFills = attackTriggeredUseFills(fills);
  if (useFills.tag === "invalid") return useFills;
  const reactionFacts = attackHitSpellCastReactionFactsFromFills(fills);
  if (reactionFacts.tag === "invalid") return reactionFacts;
  return {
    tag: "ok",
    fills: useFills.fills,
    reactionFacts: reactionFacts.facts,
    spellCastResume: resumeAfter.kind === "spellCastUse" ? resumeAfter : null,
  };
}

/**
 * The input of the hit's things after `work.resumeAfter`, rebuilt on the
 * battle as it now stands; nothing is left when the attacker or the creature
 * it hit has left the battle.
 */
function resumedAttackHitUsesAfterDamage(
  input: BattleAttackContinuationResolutionInput,
  work: BattleAttackHitUsesAfterDamage,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "done"; readonly state: BattleState }
  | {
      readonly tag: "uses";
      readonly uses: Parameters<typeof weaponMasteryUsesAfterDamage>[0];
    } {
  const attackerId = battleAttackHostParticipantId(input.subject);
  const attacker = input.state.combatants.get(attackerId);
  const target = input.state.combatants.get(input.firstTargetId);
  if (attacker === undefined || target === undefined)
    return { tag: "done", state: input.state };
  const fills = attackHitUseFillsAfterDamage(input.fills, work);
  if (fills.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", fills.message),
    };
  const grantedBy = attackGrantForHostSubject(input.subject);
  const hitInput = {
    state: input.state,
    attacker,
    target,
    attack: input.attack,
    grantedBy,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    fills: fills.fills,
  };
  const afterDamage = attackHitUsesAfterDamage(
    {
      ...hitInput,
      hit: true,
      criticalHit: work.criticalHit,
      targetSpatialFacts: work.targetSpatialFacts,
      damageUses: work.damageUses,
      brutalStrike: work.brutalStrikeChosen
        ? brutalStrikeSelection(
            input.state,
            attackerId,
            input.attack,
            grantedBy,
          )
        : null,
      attackAction:
        input.subject.tag === "action" && input.subject.action === "attack",
      followUpAttacks: followUpAttackOffers(
        followUpAttackSelections({
          state: input.state,
          subject: input.subject,
          firstTargetId: input.firstTargetId,
          attack: input.attack,
        }),
        input.subject.actorId,
      ),
      hitEffectSpellUses: work.hitEffectSpellUses,
      auraSaves: work.auraSaves ?? [],
      hitSpellCastReactionFacts: fills.reactionFacts,
      spellCastResume: fills.spellCastResume,
    },
    { relocatedCreatureIds: new Set(work.relocatedCreatureIds) },
    work.resumeAfter,
  );
  if (afterDamage.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", afterDamage.message),
    };
  return {
    tag: "uses",
    uses: {
      ...hitInput,
      invalidFillState: input.state,
      subject: input.subject,
      preDamageState: input.state,
      damageAmount: Number(work.damageAmount),
      afterDamage: afterDamage.afterDamage,
    },
  };
}

/**
 * The uses at the primary attack's hit that its order put after the damage,
 * then the uses at its damage-dealt point (Slow), or the result that stops the
 * attack first: a decision hole or step, or a fill they can't take. A
 * follow-up attack's turn stops the uses there, before Slow.
 */
function weaponMasteryUsesAfterDamage(
  input: {
    readonly invalidFillState: BattleState;
    readonly subject: BattleAttackHostSubject;
    readonly state: BattleState;
    /**
     * The state before the attack's damage. A decision hole returns it, so the
     * replay after the decision applies the damage once.
     */
    readonly preDamageState: BattleState;
    readonly attacker: BattleCreatureState;
    readonly target: BattleCreatureState;
    readonly attack: SupportedAttackActionOption;
    readonly grantedBy: AttackGrant;
    readonly damageAmount: number;
    readonly fills: TriggeredUseFills;
    readonly afterDamage: TriggeredUsesAfterAttackDamage;
  },
  reactionWindows: TriggeredUseReactionWindows<TriggeredUseReactionWindow>,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | {
      readonly tag: "followUpAttack";
      readonly turn: FollowUpAttackTurn;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | TriggeredUseDoneAfterWindow {
  const hitUses = resolveTriggeredUsesAfterAttackDamage({
    state: input.state,
    fills: input.fills,
    afterDamage: input.afterDamage,
    reactionWindows,
  });
  if (hitUses.tag === "useDoneAfterWindow") return hitUses;
  if (hitUses.tag === "reactionWindow") {
    return { tag: "result", result: hitUses.result };
  }
  if (hitUses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        hitUses.stateAfterWindow ?? input.preDamageState,
        input.subject,
        hitUses.holes,
      ),
    };
  }
  if (hitUses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.invalidFillState,
        "invalidFill",
        hitUses.message,
      ),
    };
  }
  if (hitUses.tag === "followUpAttack") {
    return {
      tag: "followUpAttack",
      turn: hitUses,
      shovePushes: hitUses.shovePushes,
    };
  }
  const uses = resolveWeaponMasteryDamageDealtUses({
    state: hitUses.state,
    attacker: input.attacker,
    target: input.target,
    attack: input.attack,
    grantedBy: input.grantedBy,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    fills: input.fills,
    damageAmount: input.damageAmount,
  });
  return Match.value(uses).pipe(
    byTag("ok", ({ state }) => ({
      tag: "ok" as const,
      state,
      shovePushes: hitUses.shovePushes,
    })),
    byTag("needsHoles", ({ holes }) => ({
      tag: "result" as const,
      result: needsHolesResult(input.preDamageState, input.subject, holes),
    })),
    byTag("invalid", ({ message }) => ({
      tag: "result" as const,
      result: invalidResult(input.invalidFillState, "invalidFill", message),
    })),
    Match.exhaustive,
  );
}

function requireCurrentAttackParticipant(
  state: BattleState,
  resolvedParticipant: BattleCreatureState,
): BattleCreatureState {
  const currentParticipant = state.combatants.get(
    resolvedParticipant.combatantId,
  );
  /* v8 ignore start -- @preserve -- Internal invariant: attack-roll effect/resource transitions preserve the already-resolved attacker and target combatants while possibly replacing their state values. */
  if (currentParticipant === undefined) {
    throw new Error(
      "Attack-roll transitions must preserve the resolved attacker and target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return currentParticipant;
}

/**
 * A result with the pushes that came before it in the same resolution, which
 * its own pushes follow.
 */
function withEarlierShovePushes(
  result: BattleResolutionResult,
  earlier: readonly BattleShovePushOutcome[],
): BattleResolutionResult {
  return result.tag === "resolved" && earlier.length > 0
    ? { ...result, shovePushes: [...earlier, ...(result.shovePushes ?? [])] }
    : result;
}

function withOpenHandTechniqueShovePushes(
  result: BattleResolutionResult,
  shovePushes: readonly BattleShovePushOutcome[],
): BattleResolutionResult {
  return result.tag === "resolved" && shovePushes.length > 0
    ? {
        ...result,
        shovePushes: [...(result.shovePushes ?? []), ...shovePushes],
      }
    : result;
}

/**
 * Cleave's attack, resumed once a Reaction to its roll has had its turn, then
 * the hit's work after it.
 */
export function resolveWeaponMasteryCleaveContinuation(
  input: BattleAttackContinuationResolutionInput,
): BattleResolutionResult {
  return resolveFollowUpAttackContinuation(input, "weaponMasteryCleave");
}

/**
 * A follow-up attack, then the hit's work after it. Once a Reaction window in
 * the follow-up attack has had its turn (it resumes from that window), a
 * question either asks keeps the attack on the interrupt stack at the battle
 * as it stood when it resumed, so the answers resume it there rather than
 * replaying the spent attack that set it off. A follow-up attack that starts
 * fresh has no window handled, and its questions leave the battle as it was.
 */
function resolveFollowUpAttackContinuation(
  input: BattleAttackContinuationResolutionInput,
  procedure: FollowUpAttackProcedure,
): BattleResolutionResult {
  const result = afterFollowUpAttack(
    input,
    makeFollowUpAttack(input, procedure),
  );
  return input.handledInterruptTrigger === undefined
    ? result
    : withQuestionKeptOnFrame(result, input.state, input.subject, {
        kind: "followUpAttack",
        continuation: {
          kind: procedure,
          subject: input.subject,
          firstTargetId: input.firstTargetId,
          attack: input.attack,
          fills: input.fills,
          ...optionalProperty("hitUsesAfterDamage", input.hitUsesAfterDamage),
          ...optionalProperty(
            "primaryHitAfterHordeBreaker",
            input.primaryHitAfterHordeBreaker,
          ),
        },
        handledInterruptTrigger: input.handledInterruptTrigger,
      });
}

/**
 * The answers to a question a resumed follow-up attack asked.
 */
function resumeFollowUpAttack(input: {
  readonly state: BattleState;
  readonly frame: BattleFollowUpAttackFrame;
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const saved = input.frame.continuation;
  if (
    saved.kind === "huntersPreyHordeBreaker" &&
    saved.hordeBreakerDamage !== undefined
  ) {
    const { kind: _kind, ...work } = saved;
    const hordeBreakerDamage = saved.hordeBreakerDamage;
    return resumeFromKeptFrame(
      { state: input.state, accepted: saved.fills, fills: input.fills },
      (state, fills) =>
        resolveHordeBreakerAfterDamage({
          state,
          work: { ...work, fills, hordeBreakerDamage },
          battleObserverSenses: input.battleObserverSenses,
        }),
    );
  }
  const { kind: procedure, ...continuation } = input.frame.continuation;
  return resumeFromKeptFrame(
    { state: input.state, accepted: continuation.fills, fills: input.fills },
    (state, fills) =>
      resolveFollowUpAttackContinuation(
        {
          ...continuation,
          state,
          fills,
          handledInterruptTrigger: input.frame.handledInterruptTrigger,
          battleObserverSenses: input.battleObserverSenses,
        },
        procedure,
      ),
  );
}

/**
 * The hit's work after a follow-up attack that dealt no damage, when the
 * attack was made in the hit's order. One that dealt damage has resumed it
 * itself, once a Reaction to that damage had its turn.
 */
function afterFollowUpAttack(
  input: BattleAttackContinuationResolutionInput,
  made: FollowUpAttackOutcome,
): BattleResolutionResult {
  if (made.tag === "result") return made.result;
  if (input.primaryHitAfterHordeBreaker !== undefined) {
    return resolvePrimaryAttackFollowUp({
      state: made.state,
      work: input.primaryHitAfterHordeBreaker,
      handledInterruptTrigger: undefined,
      battleObserverSenses: input.battleObserverSenses,
      ...optionalProperty("journalRun", input.journalRun),
    });
  }
  return input.hitUsesAfterDamage === undefined
    ? resolvedResult(made.state)
    : resolveAttackHitUsesAfterDamageContinuation({
        ...input,
        state: made.state,
        hitUsesAfterDamage: input.hitUsesAfterDamage,
      });
}

type ParsedAttackFillSet = Extract<AttackFillSet, { readonly tag: "ok" }>;

type WeaponMasteryTurnAdditionalWeaponAttackFills = {
  readonly decision: ParsedAttackFillSet["weaponMasteryCleaveDecision"];
  readonly target: ParsedAttackFillSet["weaponMasteryCleaveTarget"];
  readonly attackRoll: ParsedAttackFillSet["weaponMasteryCleaveAttackRoll"];
  readonly duplicateHitInterceptionRoll: ParsedAttackFillSet["weaponMasteryCleaveDuplicateHitInterceptionRoll"];
  readonly damageRoll: ParsedAttackFillSet["weaponMasteryCleaveDamageRoll"];
  readonly damageDispositionFilled: boolean;
  readonly sourceDamageRollPenaltyRolls: ParsedAttackFillSet["sourceDamageRollPenaltyRolls"];
  /** Whether a triggered use fill names this attack's Outcome Points. */
  readonly triggeredUseFillsPresent: boolean;
};

type ProcedureExecutionAdditionalWeaponAttackFills = {
  readonly tacticalMasterReplacement: ParsedAttackFillSet["hordeBreakerTacticalMasterReplacementDecision"];
  readonly decision: ParsedAttackFillSet["huntersPreyHordeBreakerDecision"];
  readonly target: ParsedAttackFillSet["huntersPreyHordeBreakerTarget"];
  readonly attackRoll: ParsedAttackFillSet["huntersPreyHordeBreakerAttackRoll"];
  readonly duplicateHitInterceptionRoll: ParsedAttackFillSet["huntersPreyHordeBreakerDuplicateHitInterceptionRoll"];
  readonly damageRoll: ParsedAttackFillSet["huntersPreyHordeBreakerDamageRoll"];
  readonly damageDispositionFilled: boolean;
  readonly sourceDamageRollPenaltyRolls: ParsedAttackFillSet["sourceDamageRollPenaltyRolls"];
  /** Whether a triggered use fill names this attack's Outcome Points. */
  readonly triggeredUseFillsPresent: boolean;
};

type AdditionalWeaponAttackFills =
  | WeaponMasteryTurnAdditionalWeaponAttackFills
  | ProcedureExecutionAdditionalWeaponAttackFills;

type AdditionalWeaponAttackActiveFills<
  Fills extends AdditionalWeaponAttackFills,
> = Pick<
  Fills,
  | "target"
  | "attackRoll"
  | "duplicateHitInterceptionRoll"
  | "damageRoll"
  | "damageDispositionFilled"
  | "sourceDamageRollPenaltyRolls"
  | "triggeredUseFillsPresent"
>;

type WeaponMasteryTurnAdditionalWeaponAttackFamily = {
  readonly kind: "weaponMasteryTurn";
  readonly followUpAttack: BattleFollowUpAttack;
  readonly fills: AdditionalWeaponAttackActiveFills<WeaponMasteryTurnAdditionalWeaponAttackFills>;
};

type ProcedureExecutionAdditionalWeaponAttackFamily = {
  readonly kind: "procedureExecution";
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly followUpAttack: BattleFollowUpAttack;
  readonly fills: AdditionalWeaponAttackActiveFills<ProcedureExecutionAdditionalWeaponAttackFills>;
};

type AdditionalWeaponAttackFamily =
  | WeaponMasteryTurnAdditionalWeaponAttackFamily
  | ProcedureExecutionAdditionalWeaponAttackFamily;

type AdditionalWeaponAttackDecisionCommon = {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  /** The decision asked when the follow-up attack is selected. */
  readonly decisionHole: BattleUnitFeatureDecisionHole;
  readonly attack: BoundSupportedAttackActionOption;
  /** The use that grants the follow-up attack, or null when none does. */
  readonly selection: FollowUpAttackSelection | null;
};

type WeaponMasteryTurnAdditionalWeaponAttackDecisionInput =
  AdditionalWeaponAttackDecisionCommon & {
    readonly kind: "weaponMasteryTurn";
    readonly fills: WeaponMasteryTurnAdditionalWeaponAttackFills;
  };

type ProcedureExecutionAdditionalWeaponAttackDecisionInput =
  AdditionalWeaponAttackDecisionCommon & {
    readonly kind: "procedureExecution";
    readonly fills: ProcedureExecutionAdditionalWeaponAttackFills;
  };

type AdditionalWeaponAttackDecisionFamily =
  | {
      readonly kind: "weaponMasteryTurn";
      readonly followUpAttack: BattleFollowUpAttack;
      readonly fills: WeaponMasteryTurnAdditionalWeaponAttackFills;
    }
  | {
      readonly kind: "procedureExecution";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly followUpAttack: BattleFollowUpAttack;
      readonly fills: ProcedureExecutionAdditionalWeaponAttackFills;
    };

type AdditionalWeaponAttackDecisionResolution<
  Family extends AdditionalWeaponAttackFamily,
> =
  | { readonly tag: "ok"; readonly state: BattleState }
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "use";
      readonly attack: Extract<
        BoundSupportedAttackActionOption,
        { readonly kind: "weapon" }
      >;
      readonly family: Family;
    };

type AdditionalWeaponAttackMessages = {
  readonly name: string;
  readonly invalidEligibility: string;
  readonly wrongDecisionHole: string;
  readonly fillsRequireUse: string;
  readonly triggeredUsesRequireAttack: string;
  readonly requiresWeapon: string;
  readonly damageAfterMiss: string;
};

function additionalWeaponAttackMessages(
  kind: AdditionalWeaponAttackFamily["kind"],
): AdditionalWeaponAttackMessages {
  return Match.value(kind).pipe(
    Match.when("weaponMasteryTurn", () => ({
      name: "Weapon Mastery additional weapon attack",
      invalidEligibility:
        "Weapon Mastery additional weapon attack is only valid after an eligible weapon hit.",
      wrongDecisionHole:
        "Weapon Mastery additional weapon attack decision uses the wrong hole.",
      fillsRequireUse:
        "Weapon Mastery additional weapon attack fills require using the attack.",
      triggeredUsesRequireAttack:
        "A triggered use fill names the Cleave attack, which was not made.",
      requiresWeapon:
        "Weapon Mastery additional weapon attack requires a weapon attack.",
      damageAfterMiss:
        "Weapon Mastery additional weapon attack damage can only be filled after a hit.",
    })),
    Match.when("procedureExecution", () => ({
      name: "Procedure-bound additional weapon attack",
      invalidEligibility:
        "Procedure-bound additional weapon attack is only valid after an eligible selected weapon attack.",
      wrongDecisionHole:
        "Procedure-bound additional weapon attack decision uses the wrong hole.",
      fillsRequireUse:
        "Procedure-bound additional weapon attack fills require using the attack.",
      triggeredUsesRequireAttack:
        "A triggered use fill names the Horde Breaker attack, which was not made.",
      requiresWeapon:
        "Procedure-bound additional weapon attack requires a weapon attack.",
      damageAfterMiss:
        "Procedure-bound additional weapon attack damage can only be filled after a hit.",
    })),
    Match.exhaustive,
  );
}

function weaponMasteryCleaveAdditionalWeaponAttackFills(
  fillSet: ParsedAttackFillSet,
): WeaponMasteryTurnAdditionalWeaponAttackFills {
  return {
    decision: fillSet.weaponMasteryCleaveDecision,
    target: fillSet.weaponMasteryCleaveTarget,
    attackRoll: fillSet.weaponMasteryCleaveAttackRoll,
    duplicateHitInterceptionRoll:
      fillSet.weaponMasteryCleaveDuplicateHitInterceptionRoll,
    damageRoll: fillSet.weaponMasteryCleaveDamageRoll,
    damageDispositionFilled: fillSet.weaponMasteryCleaveDamageDispositionFilled,
    sourceDamageRollPenaltyRolls: sourceDamageRollPenaltyRollsForDamageRollHole(
      fillSet.sourceDamageRollPenaltyRolls,
      WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
    ),
    triggeredUseFillsPresent: triggeredUseFillsNameAttack(
      fillSet.triggeredUseFills,
      WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
    ),
  };
}

function huntersPreyHordeBreakerAdditionalWeaponAttackFills(
  fillSet: ParsedAttackFillSet,
): ProcedureExecutionAdditionalWeaponAttackFills {
  return {
    decision: fillSet.huntersPreyHordeBreakerDecision,
    tacticalMasterReplacement:
      fillSet.hordeBreakerTacticalMasterReplacementDecision,
    target: fillSet.huntersPreyHordeBreakerTarget,
    attackRoll: fillSet.huntersPreyHordeBreakerAttackRoll,
    duplicateHitInterceptionRoll:
      fillSet.huntersPreyHordeBreakerDuplicateHitInterceptionRoll,
    damageRoll: fillSet.huntersPreyHordeBreakerDamageRoll,
    damageDispositionFilled:
      fillSet.huntersPreyHordeBreakerDamageDispositionFilled,
    sourceDamageRollPenaltyRolls: sourceDamageRollPenaltyRollsForDamageRollHole(
      fillSet.sourceDamageRollPenaltyRolls,
      HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
    ),
    triggeredUseFillsPresent: triggeredUseFillsNameAttack(
      fillSet.triggeredUseFills,
      HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
    ),
  };
}

function additionalWeaponAttackFillsAreAbsent(
  fills: AdditionalWeaponAttackFills,
): boolean {
  return (
    fills.decision === undefined &&
    !fills.triggeredUseFillsPresent &&
    additionalWeaponAttackFillsAfterDecisionAreAbsent(fills)
  );
}

function sourceDamageRollPenaltyRollsForDamageRollHole(
  rolls: ParsedAttackFillSet["sourceDamageRollPenaltyRolls"],
  damageRollHoleId:
    | typeof WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID
    | typeof HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
): ParsedAttackFillSet["sourceDamageRollPenaltyRolls"] {
  return rolls.filter((roll) =>
    sourceDamageRollPenaltyRollFillMatchesDamageRoll(roll, damageRollHoleId),
  );
}

function additionalWeaponAttackFillsAfterDecisionAreAbsent(
  fills: AdditionalWeaponAttackFills,
): boolean {
  return (
    fills.target === undefined &&
    (!("tacticalMasterReplacement" in fills) ||
      fills.tacticalMasterReplacement === undefined) &&
    fills.attackRoll === undefined &&
    fills.duplicateHitInterceptionRoll === undefined &&
    fills.damageRoll === undefined &&
    !fills.damageDispositionFilled &&
    fills.sourceDamageRollPenaltyRolls.length === 0
  );
}

function resolveAdditionalWeaponAttackDecision(
  input: WeaponMasteryTurnAdditionalWeaponAttackDecisionInput,
): AdditionalWeaponAttackDecisionResolution<WeaponMasteryTurnAdditionalWeaponAttackFamily>;
function resolveAdditionalWeaponAttackDecision(
  input: ProcedureExecutionAdditionalWeaponAttackDecisionInput,
): AdditionalWeaponAttackDecisionResolution<ProcedureExecutionAdditionalWeaponAttackFamily>;
function resolveAdditionalWeaponAttackDecision(
  input:
    | WeaponMasteryTurnAdditionalWeaponAttackDecisionInput
    | ProcedureExecutionAdditionalWeaponAttackDecisionInput,
): AdditionalWeaponAttackDecisionResolution<AdditionalWeaponAttackFamily> {
  const messages = additionalWeaponAttackMessages(input.kind);
  if (input.selection === null) {
    if (input.fills.triggeredUseFillsPresent)
      return additionalWeaponAttackNotMadeResult(input.state, messages);
    /* v8 ignore start -- @preserve -- Malformed fill set: additional-weapon-attack fills cannot exist when the completed primary attack is ineligible. */
    if (!additionalWeaponAttackFillsAreAbsent(input.fills)) {
      return {
        tag: "result",
        result: invalidResult(
          input.state,
          "invalidFill",
          messages.invalidEligibility,
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    return { tag: "ok", state: input.state };
  }
  const decisionHole = input.decisionHole;
  const { followUpAttack, procedureRef } = input.selection;
  return Match.value(input).pipe(
    byKind("weaponMasteryTurn", (weaponMasteryInput) =>
      resolveAdditionalWeaponAttackDecisionForFamily({
        state: weaponMasteryInput.state,
        subject: weaponMasteryInput.subject,
        attack: weaponMasteryInput.attack,
        decisionHole,
        family: {
          kind: "weaponMasteryTurn",
          followUpAttack,
          fills: weaponMasteryInput.fills,
        },
      }),
    ),
    byKind("procedureExecution", (procedureInput) =>
      resolveAdditionalWeaponAttackDecisionForFamily({
        state: procedureInput.state,
        subject: procedureInput.subject,
        attack: procedureInput.attack,
        decisionHole,
        family: {
          kind: "procedureExecution",
          procedureRef,
          followUpAttack,
          fills: procedureInput.fills,
        },
      }),
    ),
    Match.exhaustive,
  );
}

/**
 * The refusal of a triggered use fill naming an additional weapon attack that
 * was not made (declined, or not offered): its Outcome Points never came.
 */
function additionalWeaponAttackNotMadeResult(
  state: BattleState,
  messages: AdditionalWeaponAttackMessages,
): { readonly tag: "result"; readonly result: BattleResolutionResult } {
  return {
    tag: "result",
    result: invalidResult(
      state,
      "invalidFill",
      messages.triggeredUsesRequireAttack,
    ),
  };
}

function resolveAdditionalWeaponAttackDecisionForFamily(
  input: Omit<
    AdditionalWeaponAttackDecisionCommon,
    "decisionHole" | "selection"
  > & {
    readonly decisionHole: BattleUnitFeatureDecisionHole;
    readonly family: AdditionalWeaponAttackDecisionFamily;
  },
): AdditionalWeaponAttackDecisionResolution<AdditionalWeaponAttackFamily> {
  const { fills } = input.family;
  const messages = additionalWeaponAttackMessages(input.family.kind);
  if (fills.decision === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [
        input.decisionHole,
      ]),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed fill: an additional-weapon-attack decision must answer the exact emitted decision hole. */
  if (fills.decision.holeId !== input.decisionHole.holeId) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        messages.wrongDecisionHole,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fills.decision.value === "decline") {
    if (fills.triggeredUseFillsPresent)
      return additionalWeaponAttackNotMadeResult(input.state, messages);
    /* v8 ignore start -- @preserve -- Malformed fill set: declining an additional weapon attack exposes none of its target, attack-roll, or damage holes. */
    if (!additionalWeaponAttackFillsAfterDecisionAreAbsent(fills)) {
      return {
        tag: "result",
        result: invalidResult(
          input.state,
          "invalidFill",
          messages.fillsRequireUse,
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    return { tag: "ok", state: input.state };
  }
  /* v8 ignore start -- @preserve -- Internal eligibility invariant: only a weapon attack can emit either additional-weapon-attack decision. */
  if (input.attack.kind !== "weapon") {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        messages.requiresWeapon,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const family = Match.value(input.family).pipe(
    byKind("weaponMasteryTurn", (weaponMasteryFamily) => ({
      kind: "weaponMasteryTurn" as const,
      followUpAttack: weaponMasteryFamily.followUpAttack,
      fills: additionalWeaponAttackActiveFills(weaponMasteryFamily.fills),
    })),
    byKind("procedureExecution", (procedureFamily) => ({
      kind: "procedureExecution" as const,
      procedureRef: procedureFamily.procedureRef,
      followUpAttack: procedureFamily.followUpAttack,
      fills: additionalWeaponAttackActiveFills(procedureFamily.fills),
    })),
    Match.exhaustive,
  );
  const attack = additionalAttackWithSameWeapon(
    input.state,
    input.subject,
    input.attack,
  );
  /* v8 ignore start -- @preserve -- Stale subject: the admitted Light property attack's off-hand weapon option is the one the follow-up replaces. */
  if (attack === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "staleSubject",
        messages.requiresWeapon,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "use", attack, family };
}

/**
 * The weapon option of another attack with the same weapon. After a Light
 * property extra attack it is the off-hand weapon's ordinary option, since
 * the Light property's rule on the ability modifier is its own attack's.
 */
function additionalAttackWithSameWeapon(
  state: BattleState,
  subject: BattleAttackHostSubject,
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
):
  | Extract<BoundSupportedAttackActionOption, { readonly kind: "weapon" }>
  | undefined {
  return isOffHandExtraAttackSubject(subject)
    ? offHandWeaponOrdinaryAttackOption(state, subject.actorId, attack)
    : attack;
}

function additionalWeaponAttackActiveFills<
  Fills extends AdditionalWeaponAttackFills,
>(fills: Fills): AdditionalWeaponAttackActiveFills<Fills> {
  return {
    target: fills.target,
    attackRoll: fills.attackRoll,
    duplicateHitInterceptionRoll: fills.duplicateHitInterceptionRoll,
    damageRoll: fills.damageRoll,
    damageDispositionFilled: fills.damageDispositionFilled,
    sourceDamageRollPenaltyRolls: fills.sourceDamageRollPenaltyRolls,
    triggeredUseFillsPresent: fills.triggeredUseFillsPresent,
  };
}

type AdditionalWeaponAttackRollFill = NonNullable<
  AdditionalWeaponAttackFills["attackRoll"]
>;

type AdditionalWeaponAttackRollResolution =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly fill: AdditionalWeaponAttackRollFill;
      readonly attackRoll: BattleAttackRollResult;
      /** Whether the roll as it stands after its after-roll decisions hits: the judgement its added-die offer was made against. */
      readonly hits: boolean;
      /** The critical threshold the roll was judged by. */
      readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
      readonly afterRollUses: AttackRollAfterRollUses;
    };

function resolveAdditionalWeaponAttackRoll(input: {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly attack: Extract<
    SupportedAttackActionOption,
    { readonly kind: "weapon" }
  >;
  readonly family: AdditionalWeaponAttackFamily;
  readonly target: BattleCreatureState;
  readonly requiredRollMode:
    | import("@dnd/shared-algebras/runtime-hole-algebra").AttackRollMode
    | undefined;
  readonly handledInterruptTrigger: FollowUpAttackInput["handledInterruptTrigger"];
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly targetAdmission: Pick<
    NonNullable<ReturnType<typeof huntersPreyHordeBreakerTargetAdmission>>,
    "cover" | "projectileDeflected"
  >;
  readonly attackRollHole: BattleAttackRollHole;
}): AdditionalWeaponAttackRollResolution {
  const { attackRoll } = input.family.fills;
  if (attackRoll === undefined) {
    return {
      tag: "result",
      result: input.family.fills.triggeredUseFillsPresent
        ? invalidResult(
            input.state,
            "invalidFill",
            ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE,
          )
        : needsHolesResult(input.state, input.subject, [input.attackRollHole]),
    };
  }
  const { requiredRollMode } = input;
  const hitReactionsAreDone = input.handledInterruptTrigger === "attackHit";
  const { name } = additionalWeaponAttackMessages(input.family.kind);
  /* v8 ignore start -- @preserve -- Malformed fill: an additional-weapon-attack roll must satisfy the admitted d20 result schema. */
  if (!attackRollResultIsValid(attackRoll.value)) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        `${name} attack roll must be a valid attack roll.`,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(
    attackRoll.value,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: an additional weapon attack cannot carry a spell-attack reroll selection. */
  if (spellAttackRerollIssue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", spellAttackRerollIssue),
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill: roll mode must match the Advantage and Disadvantage facts used to emit this additional-attack hole. */
  if (
    !attackRollModeStands({
      roll: attackRoll.value,
      requiredMode: requiredRollMode,
      hitReactionsAreDone,
    })
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        `${name} attack roll mode does not match current Advantage and Disadvantage sources.`,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const targetArmorClass = armorClassAgainstAttack(
    input.state,
    input.target,
    input.targetAdmission.cover,
  );
  const criticalThreshold = criticalThresholdForAttack(
    input.state.combatants.get(input.subject.actorId),
    input.attack,
  );
  const hits = (roll: BattleAttackRollResult) =>
    !input.targetAdmission.projectileDeflected &&
    attackRollHitsWithCriticalThreshold(
      roll,
      targetArmorClass,
      criticalThreshold,
    );
  const afterRoll = attackRollAfterRollDecisions({
    state: input.state,
    subject: input.subject,
    attackerId: input.subject.actorId,
    attackRollHoleId: input.attackRollHole.holeId,
    attackRoll: attackRoll.value,
    requiredRollMode: attackRollRerollMode({
      roll: attackRoll.value,
      requiredMode: requiredRollMode,
      hitReactionsAreDone,
    }),
    misses: (roll) => !hits(roll),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [
        attackRollHoleAskedAfterRoll(input.attackRollHole, afterRoll.ask),
      ]),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed fill: a reroll or added-die decision must match the options attached to this exact additional-attack roll. */
  if (afterRoll.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", afterRoll.issue),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    fill: attackRoll,
    attackRoll: afterRoll.roll,
    hits: hits(afterRoll.roll),
    criticalThreshold,
    afterRollUses: afterRoll.uses,
  };
}

function additionalWeaponAttackTargetSpatialFacts(
  target: NonNullable<AdditionalWeaponAttackFills["target"]>,
): readonly BattleTargetSpatialFact[] {
  return target.spatialFacts ?? [];
}

/** An accepted follow-up attack: its use for the turn and its ammunition. */
function spendAdditionalWeaponAttack(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: FollowUpAttackUse["attack"];
  readonly family: AdditionalWeaponAttackFamily;
}): BattleState {
  const { attackerId, attack } = input;
  const state = spendAmmunitionForAcceptedAttack({
    state: input.state,
    actorId: attackerId,
    attack,
  });
  return Match.value(input.family).pipe(
    byKind("weaponMasteryTurn", () =>
      recordWeaponMasteryCleaveUsed(state, attackerId),
    ),
    byKind("procedureExecution", ({ procedureRef }) =>
      recordHuntersPreyHordeBreakerUsed(state, attackerId, procedureRef),
    ),
    Match.exhaustive,
  );
}

function resolveMissedAdditionalWeaponAttack(input: {
  readonly state: BattleState;
  readonly invalidFillState: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: FollowUpAttackUse["attack"];
  readonly hit: boolean;
  readonly family: AdditionalWeaponAttackFamily;
}):
  | { readonly tag: "hit" }
  | { readonly tag: "ok"; readonly state: BattleState }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  if (!input.hit) {
    /* v8 ignore start -- @preserve -- Malformed fill set: a missed additional weapon attack exposes no damage-roll hole. */
    if (
      input.family.fills.damageRoll !== undefined ||
      input.family.fills.sourceDamageRollPenaltyRolls.length > 0
    ) {
      return {
        tag: "result",
        result: invalidResult(
          input.invalidFillState,
          "invalidFill",
          additionalWeaponAttackMessages(input.family.kind).damageAfterMiss,
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "ok",
      state: spendAdditionalWeaponAttack(input),
    };
  }
  return { tag: "hit" };
}

type AdditionalWeaponAttackDamageSource =
  | {
      readonly kind: "rolled";
      readonly damageRoll: NonNullable<
        AdditionalWeaponAttackFamily["fills"]["damageRoll"]
      >;
      readonly event: Extract<
        BattleAttackDamageEvent,
        { readonly kind: "rolledDamage" }
      >;
    }
  | {
      readonly kind: "fixed";
      readonly holeId: BattleUnitFeatureDecisionHole["holeId"];
      readonly event: Extract<
        BattleAttackDamageEvent,
        { readonly kind: "aggregateDamage" }
      >;
    };

function additionalWeaponAttackDamageSourceHoleId(
  source: AdditionalWeaponAttackDamageSource,
): BattleHoleId {
  return Match.value(source).pipe(
    byKind("rolled", ({ damageRoll }) => damageRoll.holeId),
    byKind("fixed", ({ holeId }) => holeId),
    Match.exhaustive,
  );
}

type AdditionalWeaponAttackDamageInput = {
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly journalRun?: ActionJournalRun;
  readonly family: AdditionalWeaponAttackFamily;
  readonly state: BattleState;
  readonly invalidFillState: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly target: BattleCreatureState;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly attackRoll: BattleAttackRollResult;
  readonly attack: FollowUpAttackUse["attack"];
  readonly damageSource: AdditionalWeaponAttackDamageSource;
  readonly damageDispositionHole: BattleAttackDamageDispositionHole | null;
  readonly damageDispositionFilled: boolean;
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly concentrationSavingThrows: ParsedAttackFillSet["concentrationSavingThrows"];
  readonly saveGatedConditionWithRepeatDamageRepeatSaves: ParsedAttackFillSet["saveGatedConditionWithRepeatDamageRepeatSaves"];
  readonly damageRelationships: NonNullable<
    BattleAttackDamageInterruptionContinuationFacts["damageRelationships"]
  >;
  readonly attackDamageRiders: readonly AttackDamageRider[];
  readonly critical: boolean;
  readonly hordeBreakerHit?: BattleHordeBreakerHit;
  readonly shovePushesBeforeDamage?: readonly BattleShovePushOutcome[];
  readonly handledInterruptTrigger: AttackProcedureResolutionInput["handledInterruptTrigger"];
  /** The hit's work still to come once this damage is dealt. */
  readonly primaryAttackFollowUp: BattlePrimaryAttackFollowUp | undefined;
};

/**
 * The hit's work after a follow-up attack made in the hit's order, for the
 * follow-up attack's damage to resume once a Reaction to it has had its turn.
 */
function primaryAttackFollowUpAfter(
  input: BattleAttackContinuationResolutionInput,
): BattlePrimaryAttackFollowUp | undefined {
  if (input.primaryHitAfterHordeBreaker !== undefined)
    return input.primaryHitAfterHordeBreaker;
  return input.hitUsesAfterDamage === undefined
    ? undefined
    : {
        subject: input.subject,
        firstTargetId: input.firstTargetId,
        attack: input.attack,
        fills: input.fills,
        hitUsesAfterDamage: input.hitUsesAfterDamage,
      };
}

function additionalWeaponAttackDamageFollowUp(
  input: Pick<
    AdditionalWeaponAttackDamageInput,
    "hordeBreakerHit" | "primaryAttackFollowUp" | "shovePushesBeforeDamage"
  >,
) {
  return {
    ...(input.hordeBreakerHit === undefined
      ? optionalProperty("primaryAttackFollowUp", input.primaryAttackFollowUp)
      : { hordeBreakerHit: input.hordeBreakerHit }),
    ...nonEmptyArrayProperty(
      "shovePushesBeforeDamage",
      input.shovePushesBeforeDamage ?? [],
    ),
  };
}

function resolveAdditionalWeaponAttackDamage(
  input: AdditionalWeaponAttackDamageInput,
): BattleResolutionResult {
  const damageDispositionValidation = damageDispositionFillValidation({
    hole: input.damageDispositionHole,
    filled: input.damageDispositionFilled,
    value: input.damageDisposition,
  });
  /* v8 ignore start -- @preserve -- Malformed fill: damage disposition must answer the exact additional-attack damage-disposition hole when one exists. */
  if (damageDispositionValidation !== null) {
    return invalidResult(
      input.invalidFillState,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.damageDispositionHole !== null && !input.damageDispositionFilled) {
    return needsHolesResult(input.state, input.subject, [
      input.damageDispositionHole,
    ]);
  }
  const usedState = spendAdditionalWeaponAttack({
    state: input.state,
    attackerId: input.subject.actorId,
    attack: input.attack,
    family: input.family,
  });
  const continuation = attackDamageInterruptionFrame({
    participant: input.subject,
    targetId: input.target.combatantId,
    targetSpatialFacts: input.targetSpatialFacts,
    attackResult: input.attackRoll,
    damageInput: input.damageSource.event,
    critical: input.critical,
    continuation: {
      kind: "damageOnly",
      ...additionalWeaponAttackDamageFollowUp(input),
      ...optionalProperty(
        "vexProcedureRef",
        vexProcedureForWeaponAttack({
          state: usedState,
          attackerId: input.subject.actorId,
          attack: input.attack,
          grantedBy: "additionalWeaponAttack",
        }),
      ),
      concentrationSavingThrows: input.concentrationSavingThrows,
      saveGatedConditionWithRepeatDamageRepeatSaves:
        input.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageDisposition: input.damageDisposition,
      attackDamageRiders: input.attackDamageRiders,
      damageRelationships: input.damageRelationships,
    },
  });
  const attackExecution = {
    resolvers: ATTACK_RESOLVERS,
    battleObserverSenses: input.battleObserverSenses,
    ...optionalProperty("journalRun", input.journalRun),
  };
  if (input.journalRun !== undefined) {
    const { subject, journal } = input.journalRun.windowContinuation();
    const window = input.journalRun.passWindow(
      maybeOpenSightReactionWindow(
        usedState,
        {
          trigger: "attackDamage",
          continuation: { ...continuation, actionJournal: { subject, journal } },
        },
        undefined,
        input.battleObserverSenses,
      ),
      usedState,
    );
    return window.tag === "stopped"
      ? window.result
      : resumeInterruptedProcedure(
          window.state,
          {
            ...continuation,
            damageInput: window.decided.damageInput ?? continuation.damageInput,
          },
          "attackDamage",
          attackExecution,
        );
  }
  const attackDamageReactionWindow = maybeOpenSightReactionWindow(
    usedState,
    { trigger: "attackDamage", continuation },
    input.handledInterruptTrigger,
    input.battleObserverSenses,
  );
  return (
    attackDamageReactionWindow ??
    resumeInterruptedProcedure(
      usedState,
      continuation,
      input.handledInterruptTrigger ?? "attackDamage",
      attackExecution,
    )
  );
}

/** A follow-up attack's end: `ok` when it dealt no damage. */
type FollowUpAttackOutcome =
  | { readonly tag: "ok"; readonly state: BattleState }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

type FollowUpAttackInput = BattleAttackContinuationResolutionInput & {
  readonly fillSet: ParsedAttackFillSet;
};

type FollowUpAttackUse = Extract<
  AdditionalWeaponAttackDecisionResolution<AdditionalWeaponAttackFamily>,
  { readonly tag: "use" }
>;

/** A follow-up attack whose target is chosen and whose attack roll is in. */
type FollowUpAttackPrepared = {
  readonly tag: "prepared";
  readonly family: AdditionalWeaponAttackFamily;
  readonly attack: FollowUpAttackUse["attack"];
  readonly secondTargetId: CombatantId;
  readonly targetFacts: readonly BattleTargetSpatialFact[];
  readonly targetRelationshipFacts: readonly BattleAttackRollRelationshipFact[];
  readonly attackRoll: Extract<
    AdditionalWeaponAttackRollResolution,
    { readonly tag: "ok" }
  >;
  readonly secondTarget: BattleCreatureState;
};

type FollowUpAttackPreparation = FollowUpAttackOutcome | FollowUpAttackPrepared;

/**
 * Cleave's or Horde Breaker's attack, as its use is. Both are attacks with the
 * same weapon against a second creature, so both resolve the same way: the
 * use decides only the questions asked and how the damage takes the ability
 * modifier (`BattleFollowUpAttack`).
 */
function makeFollowUpAttack(
  input: BattleAttackContinuationResolutionInput,
  procedure: FollowUpAttackProcedure,
): FollowUpAttackOutcome {
  const followUp = followUpAttackInput(input, procedure);
  if (followUp.tag === "result") return followUp;
  const atHitWindow =
    input.journalRun === undefined
      ? followUp
      : followUpAttackInput(
          { ...input, fills: input.journalRun.fillsAtNextWindow(input.fills) },
          procedure,
        );
  if (atHitWindow.tag === "result") return atHitWindow;
  const prepared = prepareFollowUpAttack(atHitWindow.input, procedure);
  return prepared.tag === "prepared"
    ? resolveFollowUpAttackAfterRoll(
        { ...atHitWindow.input, fills: input.fills },
        procedure,
        prepared,
      )
    : prepared;
}

/** A follow-up attack's input with its answers parsed. */
function followUpAttackInput(
  input: BattleAttackContinuationResolutionInput,
  procedure: FollowUpAttackProcedure,
):
  | { readonly tag: "input"; readonly input: FollowUpAttackInput }
  | Extract<FollowUpAttackOutcome, { readonly tag: "result" }> {
  const fillSet = attackFillSet(
    input.fills,
    battleAttackHostParticipantId(input.subject),
    // The answers were asked for in the battle before the action.
    input.journalRun?.battleBefore ?? input.state,
    false,
    procedure === "huntersPreyHordeBreaker"
      ? { hordeBreakerTacticalMasterAllowed: true }
      : undefined,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", fillSet.message),
    };
  }
  /* v8 ignore stop -- @preserve */
  const damageHoleId = followUpAttackDamageHoleIdentity(procedure).holeId;
  const unexpectedSourcePenaltyRoll = fillSet.sourceDamageRollPenaltyRolls.find(
    (roll) =>
      !sourceDamageRollPenaltyRollFillMatchesDamageRoll(roll, damageHoleId),
  );
  /* v8 ignore start -- @preserve -- Malformed fill: a follow-up attack's continuation may carry only source-side penalty rolls owned by its own damage. */
  if (unexpectedSourcePenaltyRoll !== undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        `Source damage roll penalty does not match the ${followUpAttackName(procedure)} damage event.`,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "input", input: { ...input, fillSet } };
}

function prepareFollowUpAttack(
  input: FollowUpAttackInput,
  procedure: FollowUpAttackProcedure,
): FollowUpAttackPreparation {
  return Match.value(procedure).pipe(
    Match.when("weaponMasteryCleave", () =>
      prepareWeaponMasteryCleaveAttack(input),
    ),
    Match.when("huntersPreyHordeBreaker", () =>
      prepareHuntersPreyHordeBreakerAttack(input),
    ),
    Match.exhaustive,
  );
}

/** A follow-up attack's roll as it stands once its after-roll uses are in. */
type FollowUpAttackRolled = {
  readonly tag: "rolled";
  readonly state: BattleState;
  readonly hit: boolean;
  readonly critical: boolean;
  /** The roll, for a hit on something without the target's conditions. */
  readonly roll: BattleAttackRollResult;
  readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
};

/** The damage riders a follow-up attack's hit can carry. */
type FollowUpAttackRiders = {
  readonly tag: "riders";
  readonly eligible: readonly OfferedAttackDamageRider[];
  readonly spellWeapon: readonly SpellAttackDamageComponent[];
  readonly spellTarget: readonly SpellTargetDamageRider[];
  /** The ongoing features' bonus to the damage, such as Rage Damage. */
  readonly ongoingDamageModifier: number;
};

/**
 * A follow-up attack once its roll is in: a duplicate that takes its hit, its
 * Reaction window on a hit, its hit uses or Graze on a miss, then its damage,
 * with the riders any weapon attack's hit carries.
 */
function resolveFollowUpAttackAfterRoll(
  input: FollowUpAttackInput,
  procedure: FollowUpAttackProcedure,
  prepared: FollowUpAttackPrepared,
): FollowUpAttackOutcome {
  const rolled = followUpAttackRolled(input, prepared);
  if (rolled.tag === "result") return rolled;
  const duplicateHit = followUpAttackDuplicateHit({
    input,
    procedure,
    prepared,
    rolled,
  });
  if (duplicateHit !== null) return duplicateHit;
  const riders = followUpAttackDamageRiders(input, prepared, rolled);
  if (riders.tag === "result") return riders;
  const reactionWindow = followUpAttackHitReactionWindow({
    input,
    procedure,
    prepared,
    rolled,
    riders,
  });
  if (input.journalRun !== undefined && reactionWindow !== null) {
    const window = input.journalRun.passWindow(reactionWindow, rolled.state);
    return window.tag === "stopped"
      ? { tag: "result", result: window.result }
      : resolveFollowUpAttackAfterHitReactions(
          { ...input, state: window.state },
          procedure,
          window.decided.attackDamageReductions ?? [],
        );
  }
  if (reactionWindow !== null) {
    return { tag: "result", result: reactionWindow };
  }
  return resolveFollowUpAttackAfterHitWindow({
    input,
    procedure,
    prepared,
    rolled,
    riders,
  });
}

function followUpAttackDamageAfterReductions<
  Damage extends FollowUpAttackDamageRolled | FollowUpAttackFixedDamage,
>(
  damage: Damage,
  reductions: readonly BattlePendingAttackDamageReduction[],
): Damage {
  return {
    ...damage,
    event: attackDamageEventAfterPendingReductions(damage.event, reductions),
  };
}

/**
 * A journaled follow-up attack once the Reactions to its hit are done, on the
 * battle they left: its roll is judged against the target as it now is, with
 * the decisions a miss brought it. What the roll itself did is done already.
 */
function resolveFollowUpAttackAfterHitReactions(
  input: BattleAttackContinuationResolutionInput,
  procedure: FollowUpAttackProcedure,
  /** What the Reactions to the hit took off its damage. */
  attackDamageReductions: readonly BattlePendingAttackDamageReduction[],
): FollowUpAttackOutcome {
  const followUp = followUpAttackInput(input, procedure);
  if (followUp.tag === "result") return followUp;
  const prepared = prepareFollowUpAttack(
    // The roll was made in its mode before the window, which stands.
    { ...followUp.input, handledInterruptTrigger: "attackHit" },
    procedure,
  );
  if (prepared.tag !== "prepared") return prepared;
  const rolled = followUpAttackRolled(followUp.input, prepared, "done");
  if (rolled.tag === "result") return rolled;
  const riders = followUpAttackDamageRiders(followUp.input, prepared, rolled);
  if (riders.tag === "result") return riders;
  return resolveFollowUpAttackAfterHitWindow({
    input: followUp.input,
    procedure,
    prepared,
    rolled,
    riders,
    attackDamageReductions,
  });
}

/** A follow-up attack once its hit's Reaction window is past, or never opened. */
function resolveFollowUpAttackAfterHitWindow({
  input,
  procedure,
  prepared,
  rolled,
  riders,
  attackDamageReductions = [],
}: FollowUpAttackHitStage & {
  readonly attackDamageReductions?: readonly BattlePendingAttackDamageReduction[];
}): FollowUpAttackOutcome {
  const afterHit = resolveFollowUpAttackHitUsesAndMiss({
    input,
    procedure,
    prepared,
    rolled,
    riders,
  });
  if (afterHit.tag !== "hit") return afterHit;
  const damageRoll = followUpAttackDamageRoll({
    input,
    procedure,
    prepared,
    rolled: { ...rolled, state: afterHit.state },
    riders,
    hitDamageRiders: afterHit.damageRiders,
  });
  if (damageRoll.tag === "result") return damageRoll;
  return dealFollowUpAttackDamage({
    input,
    procedure,
    prepared,
    rolled: { ...rolled, state: damageRoll.state },
    damage:
      attackDamageReductions.length === 0
        ? damageRoll
        : followUpAttackDamageAfterReductions(
            damageRoll,
            attackDamageReductions,
          ),
    shovePushesBeforeDamage: afterHit.shovePushes,
    ...optionalProperty(
      "hordeBreakerHitAfterDamage",
      afterHit.hordeBreakerHitAfterDamage,
    ),
  });
}

function followUpAttackRolled(
  input: FollowUpAttackInput,
  prepared: FollowUpAttackPrepared,
  /** Whether what the roll does to the battle is still to do. */
  rollEffects: "due" | "done" = "due",
): FollowUpAttackRolled | Extract<FollowUpAttackOutcome, { tag: "result" }> {
  const { attackRoll, secondTargetId } = prepared;
  const attackerId = input.subject.actorId;
  const missToHitReplacement = selectedAttackRollMissToHitReplacement({
    state: input.state,
    subject: input.subject,
    attackerId,
    targetId: secondTargetId,
    attackRoll: attackRoll.attackRoll,
    ordinaryHit: attackRoll.hits,
  });
  /* v8 ignore start -- @preserve -- Malformed fill: a miss-to-hit replacement ref is accepted only when the current missed roll exposes that exact replacement. */
  if (
    attackRoll.fill.value.missToHitReplacementProcedureRef !== undefined &&
    missToHitReplacement === null
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        attackRoll.hits
          ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
          : "Attack-roll miss-to-hit replacement is not available for this attack roll.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const hit = attackRoll.hits || missToHitReplacement !== null;
  const decided = battleStateAfterAttackRollAfterRollUses(
    input.state,
    attackRoll.afterRollUses,
  );
  const state = recordAttackRollMissToHitReplacementUsed(
    rollEffects === "done"
      ? recordAttackRollDefenseHit(decided, attackerId, secondTargetId, hit)
      : consumeHelpAttackForAttackRoll(
          recordAttackRollOngoingFeatures(
            revealHidden(decided, attackerId),
            attackerId,
            secondTargetId,
            null,
            prepared.targetRelationshipFacts,
            hit,
          ),
          attackerId,
          secondTargetId,
        ),
    attackerId,
    missToHitReplacement,
    {
      subject: input.subject,
      targetId: secondTargetId,
      attackRoll: attackRoll.attackRoll,
    },
  );
  const critical = attackRollHitIsCritical({
    battle: state,
    roll: attackRoll.attackRoll,
    criticalThreshold: attackRoll.criticalThreshold,
    hit,
    attackerId,
    target: prepared.secondTarget,
    attack: prepared.attack,
    targetSpatialFacts: prepared.targetFacts,
  });
  return {
    tag: "rolled",
    state,
    hit,
    critical,
    roll: attackRoll.attackRoll,
    criticalThreshold: attackRoll.criticalThreshold,
  };
}

function followUpAttackDamageRiders(
  input: FollowUpAttackInput,
  prepared: FollowUpAttackPrepared,
  rolled: FollowUpAttackRolled,
): FollowUpAttackRiders | Extract<FollowUpAttackOutcome, { tag: "result" }> {
  const attackerId = input.subject.actorId;
  const attacker = rolled.state.combatants.get(attackerId);
  const decisions = hitDamageDecisions({
    resolution: input,
    attack: prepared.attack,
    attackerId,
    targetId: prepared.secondTargetId,
    selectedFrenzyDamageType: input.fillSet.frenzyDamageTypeChoice?.value,
    grantedBy: ADDITIONAL_WEAPON_ATTACK_GRANT,
    hit: rolled.hit,
    attackRolledState: rolled.state,
    attackKey: FOLLOW_UP_ATTACK_KEY,
  });
  if (decisions.tag === "result") return decisions;
  const { frenzyDamageType, spellTargetDamageRiders } = decisions;
  return {
    tag: "riders",
    eligible: rolled.hit
      ? eligibleAttackDamageRiders(
          rolled.state,
          attackerId,
          prepared.secondTargetId,
          prepared.attack,
          ADDITIONAL_WEAPON_ATTACK_GRANT,
          prepared.attackRoll.attackRoll,
          prepared.targetFacts,
          frenzyDamageType,
        )
      : [],
    spellWeapon: rolled.hit
      ? activeSpellWeaponDamageRiders(
          rolled.state,
          input.subject.actorId,
          prepared.attack,
          CREATURE_ATTACK_TARGET,
          ADDITIONAL_WEAPON_ATTACK_GRANT,
        )
      : [],
    spellTarget: spellTargetDamageRiders,
    ongoingDamageModifier: ongoingFeatureDamageModifier(
      rolled.state,
      attacker,
      prepared.attack,
    ),
  };
}

type FollowUpAttackStage = {
  readonly input: FollowUpAttackInput;
  readonly procedure: FollowUpAttackProcedure;
  readonly prepared: FollowUpAttackPrepared;
  readonly rolled: FollowUpAttackRolled;
};

/**
 * A follow-up attack's end when a duplicate takes its hit, which deals no
 * damage, or a question or refusal on the way; `null` when the attack goes on
 * against its target.
 */
function followUpAttackDuplicateHit(
  stage: FollowUpAttackStage,
): FollowUpAttackOutcome | null {
  const { input, procedure, prepared, rolled } = stage;
  const { family } = prepared;
  const attackerId = input.subject.actorId;
  const attackRollHoleId = prepared.attackRoll.fill.holeId;
  const duplicate = weaponAttackDuplicateHit({
    resolution: input,
    attackRolledState: rolled.state,
    attackerId,
    targetId: prepared.secondTargetId,
    attackRollHoleId,
    hit: rolled.hit,
    roll: rolled.roll,
    criticalThreshold: rolled.criticalThreshold,
    duplicateRoll: family.fills.duplicateHitInterceptionRoll,
    triggeredUseFills: input.fillSet.triggeredUseFills,
    targetHitFillsArePresent:
      family.fills.damageRoll !== undefined ||
      family.fills.damageDispositionFilled ||
      family.fills.sourceDamageRollPenaltyRolls.length > 0 ||
      weaponMasteryDamageDealtUsesWithoutDamageIssue(
        input.fillSet.triggeredUseFills,
        attackRollHoleId,
      ) !== null ||
      (procedure === "huntersPreyHordeBreaker" &&
        hordeBreakerWithoutHitCleaveIssue(input) !== null),
  });
  return Match.value(duplicate).pipe(
    Match.when({ tag: "attackContinues" }, () => null),
    Match.when({ tag: "result" }, (stopped) => stopped),
    Match.when({ tag: "hitDuplicate" }, ({ state }) => ({
      tag: "ok" as const,
      state: spendAdditionalWeaponAttack({
        state,
        attackerId,
        attack: prepared.attack,
        family,
      }),
    })),
    Match.exhaustive,
  );
}

/** The Reaction window to a follow-up attack's hit, when one opens. */
function followUpAttackHitReactionWindow(
  stage: FollowUpAttackStage & { readonly riders: FollowUpAttackRiders },
): ReturnType<typeof maybeOpenAttackHitReactionWindow> {
  const { input, prepared, rolled, riders } = stage;
  if (!rolled.hit || input.handledInterruptTrigger === "attackHit") {
    return null;
  }
  return maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: input.state,
    stateAfterRoll: rolled.state,
    frame: {
      trigger: "attackHit",
      attackRollHoleId: prepared.attackRoll.fill.holeId,
      attackRollDependentFillHoleIds: [],
      attackerId: input.subject.actorId,
      targetId: prepared.secondTargetId,
      attackRoll: prepared.attackRoll.attackRoll,
      attackKind: attackKindForDeflectRedirect(prepared.attack),
      attackOutcomeFacts: attackOutcomeFactsForAttack(
        rolled.state,
        input.subject.actorId,
        prepared.attack,
        CREATURE_ATTACK_TARGET,
        ADDITIONAL_WEAPON_ATTACK_GRANT,
      ),
      damageTypes: prospectiveAttackDamageTypes(
        rolled.state,
        rolled.state.combatants.get(input.subject.actorId),
        prepared.attack,
        rolled.critical,
        prepared.attackRoll.attackRoll,
        riders.eligible,
        riders.spellWeapon,
        riders.spellTarget,
      ),
      continuation: input.journalRun?.windowContinuation() ?? {
        kind: stage.procedure,
        subject: input.subject,
        firstTargetId: input.firstTargetId,
        attack: input.attack,
        fills: followUpAttackFillsThroughAttackRoll(
          input.fills,
          prepared.family,
        ),
        ...optionalProperty("hitUsesAfterDamage", input.hitUsesAfterDamage),
        ...optionalProperty(
          "primaryHitAfterHordeBreaker",
          input.primaryHitAfterHordeBreaker,
        ),
      },
    },
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
  });
}

/**
 * A follow-up attack's hit uses (Remarkable Athlete and Sap), then its miss (Graze): a
 * hit goes on to damage on the state its uses left, with the damage riders
 * the hit's damage gets.
 */
type FollowUpAttackHitUses =
  | {
      readonly tag: "hit";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
      readonly damageRiders: readonly AttackDamageRider[];
      readonly hordeBreakerHitAfterDamage?: BattleAttackHitAfterDamage;
    }
  | FollowUpAttackOutcome;

type FollowUpAttackHitStage = FollowUpAttackStage & {
  readonly riders: FollowUpAttackRiders;
};

function resolveFollowUpAttackHitUsesAndMiss(
  stage: FollowUpAttackHitStage,
): FollowUpAttackHitUses {
  return stage.procedure === "weaponMasteryCleave"
    ? resolveCleaveHitUsesAndMiss(stage)
    : resolveHordeBreakerHitUsesAndMiss(stage);
}

function resolveCleaveHitUsesAndMiss(
  stage: FollowUpAttackHitStage,
): FollowUpAttackHitUses {
  const { input, prepared, rolled } = stage;
  const hitUses = resolveFollowUpAttackHitUsesForSubject({
    state: rolled.state,
    subject: input.subject,
    invalidFillState: input.state,
    actorId: input.subject.actorId,
    targetId: prepared.secondTargetId,
    attackRollHoleId: prepared.attackRoll.fill.holeId,
    hit: rolled.hit,
    criticalHit: rolled.critical,
    fills: input.fillSet.triggeredUseFills,
    damageRiders: stage.riders.eligible,
    meleeHit: weaponAttackMeleeHit({
      attack: prepared.attack,
      attackerId: input.subject.actorId,
      targetId: prepared.secondTargetId,
      targetSpatialFacts: prepared.targetFacts,
    }),
  });
  if (hitUses.tag === "result") return hitUses;
  const miss = resolveFollowUpAttackMiss(stage);
  return miss.tag === "hit"
    ? {
        ...miss,
        state: hitUses.state,
        shovePushes: [],
        damageRiders: hitUses.damageRiders,
      }
    : miss;
}

/** Horde Breaker's attack hit no creature, so it can't set off Cleave itself. */
function hordeBreakerWithoutHitCleaveIssue(
  input: FollowUpAttackInput,
): string | null {
  return input.hitUsesAfterDamage !== undefined
    ? null
    : unofferedAdditionalWeaponAttackFillsIssue(
        weaponMasteryCleaveAdditionalWeaponAttackFills(input.fillSet),
        "weaponMasteryTurn",
      );
}

function resolveHordeBreakerHitUsesAndMiss(
  stage: FollowUpAttackHitStage,
): FollowUpAttackHitUses {
  const { input, prepared, rolled } = stage;
  const cleaveIssue = rolled.hit
    ? null
    : hordeBreakerWithoutHitCleaveIssue(input);
  if (cleaveIssue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", cleaveIssue),
    };
  }
  const attacker = rolled.state.combatants.get(input.subject.actorId);
  const target = rolled.state.combatants.get(prepared.secondTargetId);
  if (attacker === undefined || target === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Follow-up attack participants are no longer in the battle.",
      ),
    };
  }
  const hitUses = resolveAttackHitUses({
    state: rolled.state,
    attacker,
    target,
    attack: prepared.attack,
    grantedBy: ADDITIONAL_WEAPON_ATTACK_GRANT,
    attackRollHoleId: prepared.attackRoll.fill.holeId,
    hit: rolled.hit,
    criticalHit: rolled.critical,
    targetSpatialFacts: prepared.targetFacts,
    brutalStrike: null,
    attackAction: false,
    fills: input.fillSet.triggeredUseFills,
    followUpAttacks: [],
    damageRiders: stage.riders.eligible,
    // A follow-up attack's damage takes no weapon damage dice roll choice,
    // and no spell: its hit is not the one the attacker's Bonus Action spell
    // follows.
    weaponDamageDiceRollChoices: [],
    damageSpellUses: [],
    ...NO_HIT_SPELL_CASTING,
    // A follow-up attack's procedure opens no Reaction window at a step of
    // its hit's order yet.
    order: HIT_ORDER_WITHOUT_REACTION_WINDOWS,
  });
  if (hitUses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", hitUses.message),
    };
  }
  if (hitUses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, hitUses.holes),
    };
  }
  const miss = resolveFollowUpAttackMiss({
    ...stage,
    rolled: { ...rolled, state: hitUses.state },
  });
  return miss.tag === "hit"
    ? {
        ...miss,
        state: hitUses.state,
        shovePushes: hitUses.shovePushes,
        damageRiders: hitUses.damageRiders,
        hordeBreakerHitAfterDamage: attackHitAfterDamage({
          afterDamage: hitUses.afterDamage,
          hitEffectSpellUses: hitUses.hitEffectSpellUses,
          criticalHit: rolled.critical,
          brutalStrikeChosen: false,
          targetSpatialFacts: prepared.targetFacts,
        }),
      }
    : miss;
}

function resolveFollowUpAttackMiss(
  stage: FollowUpAttackStage,
): ReturnType<typeof resolveMissedAdditionalWeaponAttack> {
  const { input, prepared, rolled } = stage;
  const attacker = rolled.state.combatants.get(input.subject.actorId);
  if (attacker === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "staleSubject",
        "Attack actor is no longer in the battle.",
      ),
    };
  }
  const attackRollHoleId = prepared.attackRoll.fill.holeId;
  const grazeMissDamage = weaponMasteryGrazeMissDamage({
    invalidFillState: input.state,
    state: rolled.state,
    subject: input.subject,
    attacker,
    targetId: prepared.secondTargetId,
    attack: prepared.attack,
    hit: rolled.hit,
    grantedBy: ADDITIONAL_WEAPON_ATTACK_GRANT,
    attackRollHoleId,
    fills: input.fillSet.triggeredUseFills,
  });
  if (grazeMissDamage.tag === "result") return grazeMissDamage;
  if (grazeMissDamage.damageByType === null) {
    return resolveMissedAdditionalWeaponAttack({
      state: rolled.state,
      invalidFillState: input.state,
      attackerId: input.subject.actorId,
      attack: prepared.attack,
      hit: rolled.hit,
      family: prepared.family,
    });
  }
  if (
    prepared.family.fills.damageRoll !== undefined ||
    prepared.family.fills.sourceDamageRollPenaltyRolls.length > 0
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Fixed Graze damage does not use a damage roll or a source damage roll penalty.",
      ),
    };
  }
  return {
    tag: "result",
    result: resolveFollowUpAttackDamageDealt({
      ...stage,
      damageSource: {
        kind: "fixed",
        holeId: attackRollHoleId,
        event: {
          kind: "aggregateDamage",
          damageByTypeBeforeTargetAdjustments: grazeMissDamage.damageByType,
        },
      },
      attackDamageRiders: [],
      critical: false,
    }),
  };
}

type FollowUpAttackDamageRolled = {
  readonly tag: "damage";
  /** The state with the spell rolls' modifier uses recorded. */
  readonly state: BattleState;
  readonly damageRoll: NonNullable<
    AdditionalWeaponAttackFamily["fills"]["damageRoll"]
  >;
  readonly selectedRiders: readonly AttackDamageRider[];
  readonly event: Extract<
    BattleAttackDamageEvent,
    { readonly kind: "rolledDamage" }
  >;
};

/**
 * A follow-up attack's fixed damage on a hit, with no damage roll: a flat
 * weapon's (the Blowgun's "1 Piercing") when no rider adds dice to it.
 */
type FollowUpAttackFixedDamage = {
  readonly tag: "fixedDamage";
  /** The state after the hit; fixed damage records no spell roll uses. */
  readonly state: BattleState;
  readonly event: Extract<
    BattleAttackDamageEvent,
    { readonly kind: "aggregateDamage" }
  >;
};

/** A follow-up attack's damage roll on a hit, with the riders it carries. */
function followUpAttackDamageRoll(
  stage: FollowUpAttackHitStage & {
    readonly hitDamageRiders: readonly AttackDamageRider[];
  },
):
  | FollowUpAttackDamageRolled
  | FollowUpAttackFixedDamage
  | Extract<FollowUpAttackOutcome, { tag: "result" }> {
  const { input, prepared, rolled, riders, hitDamageRiders } = stage;
  const fixedDamage = eligibleFixedHitDamage({
    baseDamage: fixedAttackDamageByTypeEntries(
      rolled.state,
      rolled.state.combatants.get(input.subject.actorId),
      prepared.attack,
      prepared.attackRoll.attackRoll,
    ),
    attackDamageRiders: hitDamageRiders,
    spellTargetDamageRiders: riders.spellTarget,
    spellWeaponDamageRiders: riders.spellWeapon,
  });
  if (fixedDamage !== null) {
    if (
      prepared.family.fills.damageRoll !== undefined ||
      prepared.family.fills.sourceDamageRollPenaltyRolls.length > 0
    ) {
      return {
        tag: "result",
        result: invalidResult(
          input.state,
          "invalidFill",
          "Fixed attack damage does not use a damage roll or a source damage roll penalty.",
        ),
      };
    }
    return {
      tag: "fixedDamage",
      state: rolled.state,
      event: {
        kind: "aggregateDamage",
        damageByTypeBeforeTargetAdjustments: fixedDamage,
      },
    };
  }
  const damageDieFloorChoiceProcedureRefs =
    eligibleAttackDamageDieFloorProcedureRefs(
      rolled.state,
      input.subject.actorId,
      prepared.attack,
      input.subject.procedureRef,
    );
  const damageRoll = prepared.family.fills.damageRoll;
  if (damageRoll === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(rolled.state, input.subject, [
        followUpAttackDamageHole(stage.procedure, {
          attack: prepared.attack,
          critical: rolled.critical,
          attackRoll: prepared.attackRoll.attackRoll,
          attackDamageRiders: hitDamageRiders,
          spellWeaponDamageRiders: riders.spellWeapon,
          spellTargetDamageRiders: riders.spellTarget,
          ongoingDamageModifier: riders.ongoingDamageModifier,
          damageDieFloorChoiceProcedureRefs,
          spellDamageRollAbilityModifierOffer: {
            tag: "offered",
            state: rolled.state,
          },
        }),
      ]),
    };
  }
  const components = attackDamageComponents(
    prepared.attack,
    rolled.critical,
    prepared.attackRoll.attackRoll,
    hitDamageRiders,
    riders.spellWeapon,
    riders.spellTarget,
  );
  const issue = followUpAttackDamageRollIssue({
    state: rolled.state,
    damageRoll,
    damageDieFloorChoiceProcedureRefs,
    components,
  });
  /* v8 ignore start -- @preserve -- Malformed fill: the damage roll must answer the damage hole this follow-up attack exposes. */
  if (issue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", issue),
    };
  }
  /* v8 ignore stop -- @preserve */
  return followUpAttackDamageEvent({
    ...stage,
    damageRoll,
    selectedRiders: hitDamageRiders,
    components,
  });
}

/**
 * Whether a follow-up attack's damage roll answers its hole: its damage-die
 * floor choice is one the hole offered, it carries no spell-damage reroll,
 * and its modifiers on spell rolls are ones the rolls' castings can take.
 */
function followUpAttackDamageRollIssue(input: {
  readonly state: BattleState;
  readonly damageRoll: FollowUpAttackDamageRolled["damageRoll"];
  readonly damageDieFloorChoiceProcedureRefs: readonly BattleProcedureExecutionRef[];
  readonly components: ReturnType<typeof attackDamageComponents>;
}): string | null {
  const floorIssue = validateAttackDamageDieFloorChoice(
    input.damageRoll,
    input.damageDieFloorChoiceProcedureRefs,
    input.components,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: any damage-die floor selection must reference an eligible procedure attached to this follow-up attack's damage hole and select for each rolled die. */
  if (floorIssue !== null) return floorIssue;
  /* v8 ignore stop -- @preserve */
  return (
    spellDamageRerollUnsupportedIssue(input.damageRoll) ??
    attackSpellDamageRollAbilityModifiersIssue(
      { tag: "offered", state: input.state },
      input.components,
      input.damageRoll,
    )
  );
}

/** A follow-up attack's damage roll as damage, after a source-side penalty. */
function followUpAttackDamageEvent(
  stage: FollowUpAttackStage & {
    readonly riders: FollowUpAttackRiders;
    readonly damageRoll: FollowUpAttackDamageRolled["damageRoll"];
    readonly selectedRiders: readonly AttackDamageRider[];
    /** The roll groups the damage roll was checked against. */
    readonly components: ReturnType<typeof attackDamageComponents>;
  },
):
  | FollowUpAttackDamageRolled
  | Extract<FollowUpAttackOutcome, { tag: "result" }> {
  const { input, prepared, rolled, riders, damageRoll, selectedRiders } = stage;
  const abilityModifierChoice = resolveFollowUpAttackDamageChoice({
    fill: damageRoll,
    attack: prepared.attack,
    critical: rolled.critical,
    attackRoll: prepared.attackRoll.attackRoll,
    attackDamageRiders: selectedRiders,
    spellWeaponDamageRiders: riders.spellWeapon,
    spellTargetDamageRiders: riders.spellTarget,
  });
  if (Result.isFailure(abilityModifierChoice)) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        abilityModifierChoice.failure,
      ),
    };
  }
  const damageSource = rolled.state.combatants.get(input.subject.actorId);
  const damageByType = damageAmountByTypeEntriesToMap(
    attackDamageByTypeEntries(
      rolled.state,
      damageSource,
      prepared.attack,
      input.subject.procedureRef,
      damageRoll,
      abilityModifierChoice.success,
      rolled.critical,
      prepared.attackRoll.attackRoll,
      selectedRiders,
      riders.spellWeapon,
      riders.spellTarget,
    ),
  );
  const sourcePenalty = followUpAttackSourceDamageRollPenalty({
    damageSource,
    damageByType,
    damageRoll,
    sourceDamageRollPenaltyRolls:
      prepared.family.fills.sourceDamageRollPenaltyRolls,
  });
  /* v8 ignore start -- @preserve -- Malformed fill: a source-side damage penalty roll must match an active penalty and this exact damage event. */
  if (sourcePenalty.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(rolled.state, input.subject, [
        ...sourcePenalty.holes,
      ]),
    };
  }
  return {
    tag: "damage",
    // The casting of each spell roll the damage took a modifier on uses it.
    state: stateWithAttackSpellDamageRollAbilityModifierUses(
      rolled.state,
      stage.components,
      damageRoll,
    ),
    damageRoll,
    selectedRiders,
    event: {
      kind: "rolledDamage",
      damageRollByType: damageAmountByTypeMapEntries(
        sourcePenalty.damageByType,
      ),
    },
  };
}

/**
 * A source-side damage roll penalty on a follow-up attack's damage: only the
 * penalty bound to this damage event may be filled.
 */
function followUpAttackSourceDamageRollPenalty(input: {
  readonly damageSource: BattleCreatureState | undefined;
  readonly damageByType: ReadonlyMap<DamageType, number>;
  readonly damageRoll: FollowUpAttackDamageRolled["damageRoll"];
  readonly sourceDamageRollPenaltyRolls: ParsedAttackFillSet["sourceDamageRollPenaltyRolls"];
}):
  | ReturnType<typeof applyAvailableSourceDamageRollPenalty>
  | { readonly tag: "invalid" } {
  const holeId = input.damageRoll.holeId;
  const expectedHole = sourceDamageRollPenaltyRollHoleForDamageRoll(
    input.damageSource,
    input.damageByType,
    holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: only the source-side penalty bound to this follow-up attack's damage event may appear in the follow-up phase. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.sourceDamageRollPenaltyRolls,
      expectedHole === null ? [] : [expectedHole],
    ) !== undefined
  ) {
    return { tag: "invalid" };
  }
  /* v8 ignore stop -- @preserve */
  return applyAvailableSourceDamageRollPenalty(
    input.damageSource,
    input.damageByType,
    holeId,
    sourceDamageRollPenaltyRollForDamageRoll(
      input.sourceDamageRollPenaltyRolls,
      input.damageSource,
      input.damageByType,
      holeId,
    ),
  );
}

function dealFollowUpAttackDamage(
  stage: FollowUpAttackStage & {
    readonly damage: FollowUpAttackDamageRolled | FollowUpAttackFixedDamage;
    readonly shovePushesBeforeDamage: readonly BattleShovePushOutcome[];
    readonly hordeBreakerHitAfterDamage?: BattleAttackHitAfterDamage;
  },
): FollowUpAttackOutcome {
  const { input, prepared, rolled, damage } = stage;
  const concentrationSaveCheck =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state: rolled.state,
      target: prepared.secondTarget,
      damageAmount: attackDamageEventAmountForTarget(
        rolled.state,
        prepared.secondTarget,
        damage.event,
      ),
      fills: input.fillSet.concentrationSavingThrows,
    });
  /* v8 ignore start -- @preserve -- Malformed fill: concentration-save outcomes must answer only the save holes derived from this follow-up attack's damage event. */
  if (concentrationSaveCheck.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        concentrationSaveCheck.message,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "result",
    result: resolveFollowUpAttackDamageDealt({
      ...stage,
      damageSource:
        damage.tag === "fixedDamage"
          ? {
              kind: "fixed",
              holeId: prepared.attackRoll.fill.holeId,
              event: damage.event,
            }
          : {
              kind: "rolled",
              damageRoll: damage.damageRoll,
              event: damage.event,
            },
      attackDamageRiders:
        damage.tag === "fixedDamage" ? [] : damage.selectedRiders,
      critical: rolled.critical,
    }),
  };
}

/** A follow-up attack's damage, rolled or Graze's, dealt to its target. */
function resolveFollowUpAttackDamageDealt(
  stage: FollowUpAttackStage & {
    readonly damageSource: AdditionalWeaponAttackDamageSource;
    readonly attackDamageRiders: readonly AttackDamageRider[];
    readonly critical: boolean;
    readonly shovePushesBeforeDamage?: readonly BattleShovePushOutcome[];
    readonly hordeBreakerHitAfterDamage?: BattleAttackHitAfterDamage;
  },
): BattleResolutionResult {
  const { input, procedure, prepared, rolled } = stage;
  const disposition = followUpAttackDamageDisposition(procedure, input.fillSet);
  return resolveAdditionalWeaponAttackDamage({
    state: rolled.state,
    invalidFillState: input.state,
    subject: input.subject,
    target: prepared.secondTarget,
    targetSpatialFacts: prepared.targetFacts,
    attackRoll: prepared.attackRoll.attackRoll,
    attack: prepared.attack,
    damageSource: stage.damageSource,
    family: prepared.family,
    damageDispositionHole: followUpAttackDamageDispositionHole(procedure, {
      state: rolled.state,
      attack: prepared.attack,
      attackerId: input.subject.actorId,
      target: prepared.secondTarget,
      damageAmount: attackDamageEventAmountForTarget(
        rolled.state,
        prepared.secondTarget,
        stage.damageSource.event,
      ),
    }),
    damageDispositionFilled: disposition.filled,
    damageDisposition: disposition.disposition,
    concentrationSavingThrows: input.fillSet.concentrationSavingThrows,
    saveGatedConditionWithRepeatDamageRepeatSaves:
      input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    damageRelationships: {
      damageEventHoleId: additionalWeaponAttackDamageSourceHoleId(
        stage.damageSource,
      ),
      fills: input.fills,
    },
    attackDamageRiders: stage.attackDamageRiders,
    critical: stage.critical,
    ...optionalProperty(
      "shovePushesBeforeDamage",
      stage.shovePushesBeforeDamage,
    ),
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
    ...optionalProperty("journalRun", input.journalRun),
    primaryAttackFollowUp: primaryAttackFollowUpAfter(input),
    ...(stage.hordeBreakerHitAfterDamage !== undefined
      ? {
          hordeBreakerHit: {
            attack: prepared.attack,
            targetId: prepared.secondTargetId,
            attackRollHoleId: prepared.attackRoll.fill.holeId,
            hitAfterDamage: stage.hordeBreakerHitAfterDamage,
            parent: {
              subject: input.subject,
              firstTargetId: input.firstTargetId,
              attack: input.attack,
              fills: input.fills,
              ...optionalProperty(
                "hitUsesAfterDamage",
                input.hitUsesAfterDamage,
              ),
            },
          },
        }
      : {}),
  });
}

/** The damage disposition filled for a follow-up attack's damage. */
function followUpAttackDamageDisposition(
  procedure: FollowUpAttackProcedure,
  fillSet: ParsedAttackFillSet,
): {
  readonly filled: boolean;
  readonly disposition: BattleAttackDamageDisposition;
} {
  return Match.value(procedure).pipe(
    Match.when("weaponMasteryCleave", () => ({
      filled: fillSet.weaponMasteryCleaveDamageDispositionFilled,
      disposition: fillSet.weaponMasteryCleaveDamageDisposition,
    })),
    Match.when("huntersPreyHordeBreaker", () => ({
      filled: fillSet.huntersPreyHordeBreakerDamageDispositionFilled,
      disposition: fillSet.huntersPreyHordeBreakerDamageDisposition,
    })),
    Match.exhaustive,
  );
}

function followUpAttackDamageDispositionHole(
  procedure: FollowUpAttackProcedure,
  input: Parameters<typeof attackDamageDispositionHole>[0],
): ReturnType<typeof attackDamageDispositionHole> {
  const hole = attackDamageDispositionHole(input);
  return hole === null
    ? null
    : { ...hole, ...followUpAttackDamageDispositionHoleIdentity(procedure) };
}

function followUpAttackDamageDispositionHoleIdentity(
  procedure: FollowUpAttackProcedure,
): Pick<
  NonNullable<ReturnType<typeof attackDamageDispositionHole>>,
  "holeId" | "holeInstanceKey"
> {
  return Match.value(procedure).pipe(
    Match.when("weaponMasteryCleave", () => ({
      holeId: WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_ID,
      holeInstanceKey: WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_INSTANCE,
    })),
    Match.when("huntersPreyHordeBreaker", () => ({
      holeId: HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_ID,
      holeInstanceKey:
        HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_INSTANCE,
    })),
    Match.exhaustive,
  );
}

/**
 * The fills of a follow-up attack's continuation at its hit: everything
 * through its attack roll, without the duplicates' roll that let the hit
 * through, its damage roll and damage dispositions.
 */
function followUpAttackFillsThroughAttackRoll(
  fills: readonly BattleFill[],
  family: AdditionalWeaponAttackFamily,
): readonly BattleFill[] {
  return fills.filter(
    (fill) =>
      fill !== family.fills.duplicateHitInterceptionRoll &&
      fill !== family.fills.damageRoll &&
      fill.kind !== "attackDamageDisposition",
  );
}

function prepareWeaponMasteryCleaveAttack(
  input: FollowUpAttackInput,
): FollowUpAttackPreparation {
  const decision = resolveAdditionalWeaponAttackDecision({
    kind: "weaponMasteryTurn",
    state: input.state,
    subject: input.subject,
    decisionHole: WEAPON_MASTERY_CLEAVE_DECISION_HOLE,
    attack: input.attack,
    fills: weaponMasteryCleaveAdditionalWeaponAttackFills(input.fillSet),
    selection: weaponMasteryCleaveSelection(
      input.state,
      input.subject.actorId,
      input.firstTargetId,
      input.attack,
      attackGrantForHostSubject(input.subject),
    ),
  });
  if (decision.tag !== "use") return decision;
  const primaryAttack = decision.attack;
  const cleaveAttack = followUpAttackWithSameWeapon(
    primaryAttack,
    decision.family.followUpAttack,
  );
  const targetFill = input.fillSet.weaponMasteryCleaveTarget;
  if (targetFill === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [
        weaponMasteryCleaveTargetHole(
          input.state,
          input.subject.actorId,
          input.firstTargetId,
        ),
      ]),
    };
  }
  const secondTargetId = targetFill.value;
  const cleaveTargetFacts =
    additionalWeaponAttackTargetSpatialFacts(targetFill);
  const targetAdmission = weaponMasteryCleaveTargetAdmission({
    state: input.state,
    attackerId: input.subject.actorId,
    firstTargetId: input.firstTargetId,
    secondTarget: input.state.combatants.get(secondTargetId),
    attack: cleaveAttack,
    targetSpatialFacts: cleaveTargetFacts,
  });
  /* v8 ignore start -- @preserve -- Malformed fill: the selected second target must satisfy the spatial constraints encoded by the emitted Cleave target hole. */
  if (targetAdmission === null) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Weapon Mastery Cleave second target must be within 5 feet of the first target and within the attacker's reach.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const secondTarget = targetAdmission.target;
  const cleaveRollMode = qualifiedAttackRollMode(
    input.state,
    input.subject.actorId,
    secondTarget,
    cleaveAttack,
    cleaveTargetFacts,
    input.battleObserverSenses,
    WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
  );
  if (typeof cleaveRollMode === "object")
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", cleaveRollMode.message),
    };
  const cleaveAttackRoll = resolveAdditionalWeaponAttackRoll({
    state: input.state,
    subject: input.subject,
    attack: cleaveAttack,
    family: decision.family,
    target: secondTarget,
    requiredRollMode: cleaveRollMode,
    handledInterruptTrigger: input.handledInterruptTrigger,
    targetSpatialFacts: cleaveTargetFacts,
    targetAdmission,
    attackRollHole: weaponMasteryCleaveAttackRollHole(
      input.state,
      input.subject.actorId,
      cleaveAttack,
      cleaveRollMode,
    ),
  });
  if (cleaveAttackRoll.tag === "result") return cleaveAttackRoll;
  return {
    tag: "prepared",
    family: decision.family,
    attack: cleaveAttack,
    secondTargetId,
    targetFacts: cleaveTargetFacts,
    targetRelationshipFacts: targetFill.relationshipFacts ?? [],
    attackRoll: cleaveAttackRoll,
    secondTarget,
  };
}

function cleaveFillIsAbsent(
  fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>,
): boolean {
  return additionalWeaponAttackFillsAreAbsent(
    weaponMasteryCleaveAdditionalWeaponAttackFills(fillSet),
  );
}

function primaryDamageDispositionFilled(
  fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>,
): boolean {
  return fillSet.damageDispositionFilled;
}

function primaryAttackDamageDisposition(
  fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>,
) {
  return primaryDamageDispositionFilled(fillSet)
    ? fillSet.damageDisposition
    : ({ kind: "ordinaryDamage" } as const);
}

function attackFollowUpFillsAfterPrimaryDamage(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const primaryConcentrationSavingThrows =
    primaryAttackConcentrationSavingThrows(fills);
  const primarySourceDamageRollPenaltyRolls =
    primaryAttackSourceDamageRollPenaltyRolls(fills);
  return fills.filter(
    (fill) =>
      !isHeroicInspirationDamageFill(fill) &&
      (fill.kind !== "concentrationSavingThrow" ||
        !primaryConcentrationSavingThrows.includes(fill)) &&
      (fill.kind !== "rolledDice" ||
        !primarySourceDamageRollPenaltyRolls.includes(fill)),
  );
}

function primaryAttackSourceDamageRollPenaltyRolls(
  fills: readonly BattleFill[],
): readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[] {
  return primaryAttackFills(fills).filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && isSourceDamageRollPenaltyRollFill(fill),
  );
}

function primaryAttackConcentrationSavingThrows(
  fills: readonly BattleFill[],
): readonly Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>[] {
  return primaryAttackFills(fills).filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    > => fill.kind === "concentrationSavingThrow",
  );
}

function primaryAttackFills(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const cleaveStartIndex = fills.findIndex(
    (fill) =>
      fill.kind === "unitFeatureDecision" &&
      (fill.holeId === WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID ||
        fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID),
  );
  return cleaveStartIndex === -1 ? fills : fills.slice(0, cleaveStartIndex);
}

/**
 * Horde Breaker's attack after a miss, or resumed once a Reaction to its roll
 * has had its turn, then the hit's work after it.
 */
export function resolveHuntersPreyHordeBreakerContinuation(
  input: BattleAttackContinuationResolutionInput,
): BattleResolutionResult {
  return resolveFollowUpAttackContinuation(input, "huntersPreyHordeBreaker");
}

function resolveHuntersPreyHordeBreakerDecision(
  input: Parameters<typeof prepareHuntersPreyHordeBreakerAttack>[0],
): AdditionalWeaponAttackDecisionResolution<ProcedureExecutionAdditionalWeaponAttackFamily> {
  return resolveAdditionalWeaponAttackDecision({
    kind: "procedureExecution",
    state: input.state,
    subject: input.subject,
    decisionHole: HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE,
    attack: input.attack,
    fills: huntersPreyHordeBreakerAdditionalWeaponAttackFills(input.fillSet),
    selection: huntersPreyHordeBreakerSelection(
      input.state,
      input.subject.actorId,
      input.firstTargetId,
      input.attack,
      attackGrantForHostSubject(input.subject),
    ),
  });
}

function hordeBreakerWeaponBeforeMastery(
  input: Pick<
    Parameters<typeof prepareHuntersPreyHordeBreakerAttack>[0],
    "state" | "subject" | "fillSet"
  >,
  primaryAttack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
): typeof primaryAttack | undefined {
  const replacement = input.fillSet.tacticalMasterReplacementDecision;
  if (replacement === undefined || replacement.value === "decline")
    return primaryAttack;
  const selection = attackExecutionSelectionForOption(primaryAttack);
  return attackActionOptionsForActor(input.state, input.subject.actorId).find(
    (candidate): candidate is typeof primaryAttack =>
      candidate.kind === "weapon" &&
      candidate.weaponObjectId === primaryAttack.weaponObjectId &&
      boundAttackExecutionSelectionMatchesOption(selection, candidate),
  );
}

function hordeBreakerAttackMastery(
  input: Pick<
    Parameters<typeof prepareHuntersPreyHordeBreakerAttack>[0],
    "state" | "subject" | "fillSet"
  >,
  primaryAttack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
):
  | { readonly tag: "ok"; readonly attack: typeof primaryAttack }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const attack = hordeBreakerWeaponBeforeMastery(input, primaryAttack);
  if (attack === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "staleSubject",
        "Horde Breaker's original weapon attack is unavailable.",
      ),
    };
  }
  const decision = input.fillSet.hordeBreakerTacticalMasterReplacementDecision;
  const hole = tacticalMasterReplacementDecisionHole(
    input.state,
    input.subject.actorId,
    attack,
    ADDITIONAL_WEAPON_ATTACK_GRANT,
    {
      holeId: HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID,
      holeInstanceKey: HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_INSTANCE,
    },
  );
  if (hole !== null && decision === undefined) {
    return {
      tag: "result",
      result:
        input.fillSet.huntersPreyHordeBreakerAttackRoll !== undefined ||
        huntersPreyHordeBreakerAdditionalWeaponAttackFills(input.fillSet)
          .triggeredUseFillsPresent
          ? invalidResult(
              input.state,
              "invalidFill",
              "Horde Breaker Tactical Master must be filled before its attack roll.",
            )
          : needsHolesResult(input.state, input.subject, [hole]),
    };
  }
  const selection = tacticalMasterAttackWithReplacement({
    state: input.state,
    attackerId: input.subject.actorId,
    attack,
    grantedBy: ADDITIONAL_WEAPON_ATTACK_GRANT,
    decision,
  });
  return selection.tag === "ok"
    ? selection
    : {
        tag: "result",
        result: invalidResult(input.state, "invalidFill", selection.message),
      };
}

function hordeBreakerTargetQuestion(
  input: Parameters<typeof prepareHuntersPreyHordeBreakerAttack>[0],
  procedureRef: BattleProcedureExecutionRef,
  attack: Parameters<typeof huntersPreyHordeBreakerTargetHole>[4],
): FollowUpAttackOutcome {
  return {
    tag: "result",
    result:
      input.fillSet.hordeBreakerTacticalMasterReplacementDecision !== undefined
        ? invalidResult(
            input.state,
            "invalidFill",
            "Horde Breaker Tactical Master requires its chosen target.",
          )
        : needsHolesResult(input.state, input.subject, [
            huntersPreyHordeBreakerTargetHole(
              input.state,
              input.subject.actorId,
              input.firstTargetId,
              procedureRef,
              attack,
            ),
          ]),
  };
}

/** Why the table's facts don't give Horde Breaker its second target. */
function hordeBreakerTargetRefusal(
  ...facts: Parameters<typeof attackDeflectionIssue>
): string {
  const [, ...attackAndFacts] = facts;
  return (
    attackDeflectionIssue(...facts) ??
    attackMovementFactIssue(...attackAndFacts) ??
    "Hunter's Prey Horde Breaker second target must be different, within 5 feet of the original target, within weapon range, and not already attacked this turn, with at most the attack's one enemy proximity qualification."
  );
}

function prepareHuntersPreyHordeBreakerAttack(
  input: FollowUpAttackInput,
): FollowUpAttackPreparation {
  const decision = resolveHuntersPreyHordeBreakerDecision(input);
  if (decision.tag !== "use") return decision;
  const originalFollowUpAttack = followUpAttackWithSameWeapon(
    decision.attack,
    decision.family.followUpAttack,
  );
  const { procedureRef } = decision.family;
  const targetFill = input.fillSet.huntersPreyHordeBreakerTarget;
  if (targetFill === undefined) {
    return hordeBreakerTargetQuestion(
      input,
      procedureRef,
      originalFollowUpAttack,
    );
  }
  const secondTargetId = targetFill.value;
  const targetFacts = additionalWeaponAttackTargetSpatialFacts(targetFill);
  const targetAdmission = huntersPreyHordeBreakerTargetAdmission({
    state: input.state,
    attackerId: input.subject.actorId,
    sourceProcedureRef: procedureRef,
    firstTargetId: input.firstTargetId,
    secondTarget: input.state.combatants.get(secondTargetId),
    attack: originalFollowUpAttack,
    targetSpatialFacts: targetFacts,
  });
  if (targetAdmission === null) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        hordeBreakerTargetRefusal(
          input.state,
          input.subject.actorId,
          secondTargetId,
          originalFollowUpAttack,
          targetFacts,
        ),
      ),
    };
  }
  const mastery = hordeBreakerAttackMastery(input, decision.attack);
  if (mastery.tag === "result") return mastery;
  const hordeBreakerAttack = followUpAttackWithSameWeapon(
    mastery.attack,
    decision.family.followUpAttack,
  );
  const secondTarget = targetAdmission.target;
  const hordeBreakerRollMode = qualifiedAttackRollMode(
    input.state,
    input.subject.actorId,
    secondTarget,
    hordeBreakerAttack,
    targetFacts,
    input.battleObserverSenses,
    HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  );
  if (typeof hordeBreakerRollMode === "object")
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "invalidFill",
        hordeBreakerRollMode.message,
      ),
    };
  const hordeBreakerAttackRoll = resolveAdditionalWeaponAttackRoll({
    state: input.state,
    subject: input.subject,
    attack: hordeBreakerAttack,
    family: decision.family,
    target: secondTarget,
    requiredRollMode: hordeBreakerRollMode,
    handledInterruptTrigger: input.handledInterruptTrigger,
    targetSpatialFacts: targetFacts,
    targetAdmission,
    attackRollHole: huntersPreyHordeBreakerAttackRollHole(
      input.state,
      input.subject.actorId,
      hordeBreakerAttack,
      hordeBreakerRollMode,
    ),
  });
  if (hordeBreakerAttackRoll.tag === "result") {
    return hordeBreakerAttackRoll;
  }
  return {
    tag: "prepared",
    family: decision.family,
    attack: hordeBreakerAttack,
    secondTargetId,
    targetFacts,
    targetRelationshipFacts: targetFill.relationshipFacts ?? [],
    attackRoll: hordeBreakerAttackRoll,
    secondTarget,
  };
}

export const ATTACK_RESOLVERS = {
  resolveAttack,
  resolveJournaledAttack,
  resolveWeaponMasteryCleaveContinuation,
  resolveHuntersPreyHordeBreakerContinuation,
  resolveAttackHitUsesAfterDamageContinuation,
  resolvePrimaryAttackFollowUp,
  resumePrimaryAttackFollowUp,
  resumeFollowUpAttack,
} satisfies BattleAttackResolvers;

function hordeBreakerFillIsAbsent(
  fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>,
): boolean {
  return additionalWeaponAttackFillsAreAbsent(
    huntersPreyHordeBreakerAdditionalWeaponAttackFills(fillSet),
  );
}
