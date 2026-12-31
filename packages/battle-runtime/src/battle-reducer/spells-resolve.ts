import {
  collectAttackDamageRedirectFills,
  type CollectedAttackDamageRedirectFills,
} from "./attack-damage-redirect-fills.ts";
import {
  redirectRejectionReasons,
  redirectSourceDamageRollPenaltyRolls,
  resolveAttackDamageReductionZeroDamageRedirectAfterReduction,
} from "./attack-damage-redirect.ts";
import { attackDamageEventAmountBeforeTargetAdjustments } from "./attack-damage-events.ts";
import { spellAttackDamageAfterLoweringDice } from "./spell-attack-damage.ts";
import { spellAttackRollHits } from "./spell-attack-roll-hits.ts";
import {
  paidAttackBurstCast,
  type AttackBurstProgress,
} from "./attack-burst-progress.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SIPHONING_ATTACK_REPEAT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-siphoning-attack-repeat
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-metamagic-options-per-spell
import {
  SINGLE_ATTACK_KEY,
  spellHitTargetDamageRiders,
} from "./spell-emanation-target-damage.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import {
  spellAttackRiderDamageRollAbilityModifierOptions,
  spellOwnDamageGroupCount,
  spellTargetDamageRidersWithAbilityModifiers,
  stateWithSpellAttackRiderDamageRollAbilityModifierUses,
  withSpellAttackRiderDamageRollAbilityModifierOptions,
} from "./spell-attack-rider-damage-roll-ability-modifier.ts";
import { spellAttackHasSiphoningRepeat } from "../creature-spell-procedure.ts";
import { enclosedCasterCannotPlaceArea } from "./enclosing-barrier-acts.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { spendSpellCastAction } from "./spellcasting-action-cost.ts";
import { longCastingCompletionResource } from "./long-casting-lifecycle.ts";
import { Option } from "effect";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-governor-quickened
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-effective-level-extra-target
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-missed-spell-attack-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-dice-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.potent-cantrip
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy spell.invocation-glyph-stored-summon-object-placement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_TWINNED_EFFECTIVE_LEVEL_EXTRA_TARGET
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DAMAGE_SAVE_OR_ATTACK_PROCEDURE
// Spell resolution dispatch owns the spell-act
// resolvers (`resolveSpellAct`, `resolveAttackBurstSaveDamageSpellAct`,
// `resolveSpellRelease`, `resolvePreparedSlotSpellAct`, …),
// per-procedure resolver bodies (chained spells, healing, scalar buff,
// roll-modifier, creature-type protection, condition immunity, save-gate
// damage/condition/attack-roll-advantage), target-selection helpers, fill-set
// builders, and resource-spending helpers (`spendSpellCastResources`,
// `spellRequiresConcentration`, `startSpellEffectConcentration`).
//
// L sits at the top of the spell subsystem DAG. It consumes K (discovery),
// O (profiles), P (holes/fills), Q (spell-effects), M (damage-apply),
// N (damage-helpers), R (hole-helpers), S (movement-speed), T (attack-roll),
// U (attack-damage-apply), V (statblock), W (statblock-attacks), and G
// (creature-state).
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.SPELL_SAVE_ATTACK_BRANCHES BATTLE.DAMAGE.TYPE_CHOICE_AND_REDUCTION BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE

import {
  canSpendBonusAction,
  spendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { damageAmount as toDamageAmount } from "@dnd/shared/types";
import { Result, Match } from "effect";
import {
  belongsToMarkedSecondaryDamage,
  settleAttributedCreatureDamage,
} from "./marked-secondary-damage.ts";
import {
  applyLinkedSpellSelfHealing,
  resolvedSpellDamageApplication,
} from "./spells-damage-fills.ts";
import {
  cantripDamageTemporaryHitPointsFillsReceived,
  creaturesDealtDamage,
  settleCantripDamageTemporaryHitPoints,
} from "./cantrip-damage-temporary-hit-points.ts";
import { battleSubjectForReplay } from "../battle-subjects.ts";
import {
  type AdmittedActionSpellBattleResolutionInput,
  type AdmittedBonusActionDashSpellBattleResolutionInput,
  type AdmittedBonusActionSpellBattleResolutionInput,
  type ActionSpellBattleResolutionInput,
  type BattleAttackRollResult,
  type BattleSpellAttackRerollDecision,
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleSpatialMeleeSpellAttackProxyCommitCheckpoint,
  type BattleSiphoningSpellCastCommitCheckpoint,
  type BattleShovePushOutcome,
  type BattleState,
  type BattleExecutableSpellInvocation,
  type BonusActionSpellBattleResolutionInput,
  type SpellTargetDamageRider,
  type SupportedSpellInvocation,
  spellAttackDamagePayloadIsResolved,
} from "../battle-state-execution.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import { preventedCastReason } from "./soundless-area-spellcasting.ts";
import { spellOutcomeHalfDamageApplies } from "./spell-outcome-half-damage.ts";
import {
  attackRollIsCriticalHit,
  spellAttackRollHitIsCritical,
} from "./attack-resolution.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  cantripHitPushOfferFor,
  distanceAfterCantripPushes,
  NO_PUSH,
  type NoPush,
} from "./cantrip-hit-push.ts";
import {
  spellAttackMeleeHit,
  type MeleeHitOnCreature,
} from "./melee-hit-on-creature.ts";
import { triggeredUseFillsOutsidePoint } from "./triggered-use-stage.ts";
import {
  maybeOpenSpellCastInterruptWindow,
  maybeOpenAttackHitReactionWindow,
} from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { openSpellAttackAfterDamageWindow } from "./spell-attack-after-damage-window.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";

import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  attackRollModeMatches,
  attackRollModeStands,
  attackRollRerollMode,
  consumeHelpAttackForAttackRoll,
  recordAttackRollOngoingFeatures,
  requiredSpellAttackRollMode,
} from "./attack-roll.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import type { SpellTargetLegalityOptions } from "./spells-targeting.ts";
import {
  breakBattleConcentration,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import {
  resolveDamageRelationshipApplication,
  isDamageRelationshipAnswer,
} from "./damage-relationship-decisions.ts";
import {
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  damageAmountByTypeMapEntries,
  damageTakenWithLinkedAmount,
  damageTakenByTarget,
} from "./damage-helpers.ts";
import type { MissedSpellAttackRerollSource } from "./attack-roll-d20-test-rerolls.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
  type AttackRollAfterRollAsk,
  type AttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import { d20TestRollReplacementKeepsModifier } from "./d20-test-roll-reroll.ts";
import { revealHidden } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
import { invalidResult } from "./result-helpers.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  duplicateHitInterceptionCheck,
  duplicateHitInterceptionRollIsUnasked,
  isDuplicateHitInterceptionDuplicateRollFill,
} from "./duplicate-hit-interception.ts";
import {
  type RegisteredSpellProcedure,
  type RegisteredSpellProcedureExecution,
  type SpellProcedureExecutionRegistry,
} from "./spell-procedure-profiles/execution-registry.ts";
import type { SpellProcedureResolutionInput } from "./spell-procedure-profiles/resolution-contract.ts";
import {
  spellExecutionFacts,
  spellProcedureAcceptsActionCostOverride,
  spellProcedureAcceptsMetamagicApplications,
  spellProcedureHasQuickenedActionCostRewrite,
  spellProcedureUsesDirectSpellAttackDamageBody,
  spellProcedureUsesProfileDelegatedSpellAttackDamageBody,
  type SpellProcedureAcceptingActionCostOverride,
  type SpellProcedureWithDirectSpellAttackDamageBody,
  type SpellProcedureWithProfileDelegatedSpellAttackDamageBody,
} from "./spell-execution-facts.ts";
import { isTriggeredReactionSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import {
  applySpatialMeleeSpellAttackProxyEffect,
  repositionSpatialMeleeSpellAttackProxyEffect,
} from "./spells-active-effects.ts";
import {
  isReadiedSpellInvocation,
  spellInvocationCasterPrerequisiteIsMet,
} from "./spells-discovery.ts";
import {
  applyCreatureSpellAttackHitEffects,
  spellObjectTargetHole,
  spellAttackRollHole,
  spellDamageByTypeForTarget,
  spellDamageHole,
  selectedSpellAttackDamageProcedure,
  type RuntimeDamageSpellProcedure,
  type RuntimeExecutableDamageSpellProcedure,
  spellDamageTypes,
  spellTargetHole,
  spellTargetIsLegal,
  spellTargetAdmission,
  validateSpellDamageFill,
} from "./spells-holes-fills.ts";
import {
  spellActTurnResourceAvailable,
  spellHasAvailableSpend,
  spellInvocationIsSpellcasting,
} from "./spell-turn-resources.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";
import {
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
} from "./statblock-attacks.ts";
import {
  spellTargetRefusal,
  isTargetNotTaken,
  spatialMeleeSpellAttackProxyPositionHole,
  spatialMeleeSpellAttackProxyPositionInvalidReason,
  spellTargetInterdictionRequests,
} from "./spells-targeting.ts";
import {
  magicSuppressionOngoingSpellEffectRefForActiveEffect,
  ongoingSpellEffectSuppressedByMagicSuppressionEmanation,
} from "./magic-suppression-ongoing-effect.ts";

import {
  admitSpellMetamagicApplications,
  effectiveEmpoweredSpellDamageRoll,
  empoweredSpellDamageRerollOption,
  empoweredSpellDamageRerollValidationIssue,
  empoweredSpellRerollApplicationForDamageRoll,
  metamagicActionCostOverride,
  seekingSpellAttackRerollOption,
  seekingSpellCombinedUseIssue,
  seekingSpellMetamagicApplication,
  seekingSpellRerollApplication,
  spellInvocationHasMagicActionCastingTime,
  transmutedSpellDamageInvocation,
  twinnedSpellTargetCountInvocation,
} from "./metamagic.ts";
import { metamagicOptionsPerSpell } from "./ongoing-feature-augment.ts";
import {
  castOrRepeatedSpellAttackDamageRollAbilityModifierOptions,
  spellAttackDamageRollOptionsResolution,
} from "./spell-attack-damage-roll-options.ts";
import {
  spellDamageWithRollAbilityModifiers,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import { type SpellMetamagicApplicationFact } from "./metamagic-support.ts";
import { SEEKING_METAMAGIC_EFFECT_KIND } from "./metamagic-seeking-facts.ts";
import {
  spellCastingTimeResourceForSpellCast,
  spendSpellCastMetamagicResources,
  spendSpellCastResources,
  spellRequiresConcentration,
} from "./spells-resolve-resources.ts";

import { chainedSpellFillSet as parseChainedSpellFillSet } from "./spells-resolve-chained.ts";
export {
  resolveAreaMovementDistanceDamageSpellAct,
  resolveDirectionalPersistentAreaSpellAct,
  resolveMagicalDarknessPointOriginSpellAct,
  resolveMovablePersistentAreaSpellAct,
  resolvePersistentAreaSaveConditionEscapeSpellAct,
  resolvePersistentAreaTraitSpellAct,
  resolveRamMovablePersistentAreaSpellAct,
} from "./spells-resolve-area-effects.ts";
export {
  resolveObjectContactDamageRepeatSpellAct,
  resolveObjectContactDamageSpellAct,
} from "./spells-resolve-object-contact-damage.ts";
export { resolveAttackBurstSaveDamageSpellAct } from "./spells-resolve-attack-burst.ts";
export {
  applyChainedSpellDamage,
  chainedSpellFillSet,
  chainedSpellLaterStepsAreEmpty,
  chainedSpellStepIndexForFill,
  damageRollHasDuplicateD8Face,
  emptyChainedSpellStepFills,
  resolveChainedSpellAttackDamageAct,
  resolveCompletedChainedSpell,
  validateChainedSpellDamageFill,
  validateChainedSpellFollowUpFills,
  type ChainedSpellFillSet,
  type ChainedSpellStepFills,
} from "./spells-resolve-chained.ts";
export { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
export {
  spellFillSet,
  spellFillSetSavingThrowTargeting,
  type SpellFillSet,
} from "./spells-resolve-fill-set.ts";
export { resolvePreparedSlotSpellAct } from "./spells-resolve-prepared-slot.ts";
export {
  spellRequiresConcentration,
  spendSpellCastResources,
  startSpellEffectConcentration,
} from "./spells-resolve-resources.ts";
export {
  resolveCompelledNextTurnBehaviorSpellAct,
  resolveAbilityD20TestRollModeSaveGateSpellAct,
  resolvePersistentAreaSaveConditionSpellAct,
  resolveSaveGatedConditionWithRepeatSpellAct,
  resolveSaveGateAttackRollAdvantageSpellAct,
  resolveSaveGateConditionSpellAct,
  resolveSaveGateConditionImmunitySpellAct,
  resolveSaveGateDamageSpellAct,
  resolveStagedSaveConditionSpellAct,
  resolveSavingThrowOutcomes,
} from "./spells-resolve-save-gates.ts";
export {
  healingSpellTargetSelection,
  rollModifierSpellAffectedTargets,
  rollModifierSpellEffectSelection,
  rollModifierSpellTargetSelection,
  scalarBuffSpellTargetSelection,
  type HealingSpellTargetSelection,
  type RollModifierSpellAffectedTargets,
  type RollModifierSpellEffectSelection,
  type RollModifierSpellTargetSelection,
  type ScalarBuffSpellTargetSelection,
} from "./spells-resolve-target-selection.ts";

import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import {
  battleStateAfterTargetActionEarlyEndForActor,
  targetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
} from "./targeting-save-interdiction.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import {
  fillsAfterTurnConstraintSomaticSpellFailureOutcome,
  resolveSaveGatedTurnConstraintSomaticSpellFailure,
} from "./save-gated-turn-constraint-runtime.ts";
import { parseWeaponAttackOverrideFillInput } from "./weapon-attack-override-fill-input.ts";

import { spellFillSet, type SpellFillSet } from "./spells-resolve-fill-set.ts";

import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import { resolveReadySpellAct } from "./spells-resolve-release.ts";
import { resolveDirectCastObjectTarget } from "./spells-resolve-object-target.ts";
import type { SpellProcedureProfileResolveInput } from "./spell-procedure-profiles/execution-profile.ts";
import { clearPendingAttackRollMissToHitReplacementSelection } from "./statblock-attacks.ts";

// These procedures carry their own Bonus Action cost. Magic-action procedures
// stay outside this set and enter this lane only through the Quickened rewrite.
const NATIVE_BONUS_ACTION_SPELL_PROCEDURES = [
  "heldLight",
  "movableLightManifestation",
  "objectContactDamageRepeat",
  "spatialMeleeSpellAttackProxy",
  "spellCreatedHeldObject",
  "spellCreatedHeldObjectReEvoke",
  "scalarBuff",
  "directCondition",
  "rollModifier",
  "saveGatedCondition",
  "saveGatedConditionImmunity",
  "weaponDamageRider",
  "weaponAttackOverride",
  "weaponAttackDamageEnhancement",
  "markedDamageRider",
  "fixedCostMovementReplacement",
  "grantedAreaSaveDamageAction",
  "selfTeleport",
  "targetingSaveInterdiction",
  "directConditionRemoval",
  "directHitPointRestoration",
] as const satisfies ReadonlyArray<SupportedSpellInvocation["procedure"]>;
type NativeBonusActionSpellProcedure =
  (typeof NATIVE_BONUS_ACTION_SPELL_PROCEDURES)[number];
const NATIVE_BONUS_ACTION_SPELL_PROCEDURE_SET: ReadonlySet<
  SupportedSpellInvocation["procedure"]
> = new Set(NATIVE_BONUS_ACTION_SPELL_PROCEDURES);

type ProfileDelegatedSpellAttackDamageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: SpellProcedureWithProfileDelegatedSpellAttackDamageBody;
  }
>;

type DirectSpellAttackDamageInvocation = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: SpellProcedureWithDirectSpellAttackDamageBody;
  }
>;
type ProfileDelegatedSpellAttackDamageExecution = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: SpellProcedureWithProfileDelegatedSpellAttackDamageBody;
  }
>;
type SharedSpellAttackDamageInvocation =
  | DirectSpellAttackDamageInvocation
  | ProfileDelegatedSpellAttackDamageExecution;

type SettleMarkedSpellDamage = (
  application: Parameters<typeof settleAttributedCreatureDamage>[0],
  damageRollId: Extract<BattleFill, { kind: "rolledDice" }>["holeId"],
) => ReturnType<typeof settleAttributedCreatureDamage>;

type ResolveSpellActInternalOptions =
  | {
      readonly kind: "registeredProcedure";
      readonly actionCostOverride?: never;
      readonly metamagicApplications?: never;
    }
  | {
      readonly kind: "sharedSpellAttackDamage";
      readonly settleMarkedDamage?: SettleMarkedSpellDamage;
      readonly actionCostOverride?: SpellProcedureActionCostOverride;
      readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
    }
  | {
      readonly kind: "spatialMeleeSpellAttackProxy";
      readonly actionCostOverride?: never;
      readonly metamagicApplications?: never;
    };

type SpellDamageAttackOutcome =
  | {
      readonly tag: "spellAttackMissWithDamage";
      /** The extra damage a miss gets: the caster's curses on the target. */
      readonly targetDamageRiders: readonly SpellTargetDamageRider[];
    }
  | {
      readonly tag: "spellAttackHit";
      readonly critical: boolean;
      readonly targetDamageRiders: readonly SpellTargetDamageRider[];
    };

type SpellDamageResolutionContext = {
  readonly tag: "damageContext";
  readonly spellResolutionState: BattleState;
  readonly metamagicApplicationsForDamageAndSpend:
    | readonly SpellMetamagicApplicationFact[]
    | undefined;
  readonly damageRoll: NonNullable<
    Extract<SpellFillSet, { readonly tag: "ok" }>["damageRoll"]
  >;
  readonly attackOutcome: SpellDamageAttackOutcome;
  /** The creatures the hit pushed (Repelling Blast). */
  readonly shovePushes: readonly BattleShovePushOutcome[];
};

type SpellActInternalInput =
  | ActionSpellBattleResolutionInput
  | BonusActionSpellBattleResolutionInput;

type InitialSpellAttackRollResolution =
  | {
      readonly tag: "admitted";
      readonly actor: BattleCreatureState | undefined;
      /** How many Metamagic options the caster could use on this spell when it rolled. */
      readonly metamagicOptionsPerSpell: number;
      readonly attackRoll: BattleAttackRollResult;
      /** The roll after its reroll and added-die decisions, the one that hits or misses. */
      readonly effectiveAttackRoll: BattleAttackRollResult;
      readonly afterRollUses: AttackRollAfterRollUses;
      readonly activation: Extract<
        ReturnType<typeof spellAttackRollAfterRollDecisions>,
        { readonly activation: unknown }
      >["activation"];
      readonly requiredRollMode: Exclude<
        ReturnType<typeof requiredSpellAttackRollMode>,
        { readonly tag: "invalid" }
      >;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/**
 * The spell attack roll hole asked again with its after-roll decisions. A
 * missed Spell Attack's reroll is asked with the Seeking Spell option.
 */
function spellAttackRollHoleAskedAfterRoll(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: Parameters<
    typeof spellAttackRollHoleWithSeekingOption
  >[2];
  readonly requiredRollMode: Parameters<
    typeof spellAttackRollHoleWithSeekingOption
  >[3];
  readonly ask: AttackRollAfterRollAsk;
}): ReturnType<typeof spellAttackRollHole> {
  const hole =
    input.ask.stage === "rerolls" && input.ask.options.missedSpellAttack
      ? spellAttackRollHoleWithSeekingOption(
          input.state,
          input.actorId,
          input.invocation,
          input.requiredRollMode,
        )
      : spellAttackRollHole(
          input.state,
          input.actorId,
          input.invocation,
          input.requiredRollMode,
        );
  return attackRollHoleAskedAfterRoll(hole, input.ask);
}

function resolveInitialSpellAttackRoll(input: {
  readonly battleObserverSenses?: BattleObserverSenses;
  readonly replayingAcceptedOpeningRoll: boolean;
  readonly castingState: BattleState;
  readonly errorState: BattleState;
  readonly subject: SpellActInternalInput["subject"];
  readonly actorId: CombatantId;
  readonly target: BattleCreatureState;
  readonly invocation: Parameters<typeof spellAttackRollHole>[2];
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  /** The target's Armor Class against this roll, which judges a miss. */
  readonly targetArmorClass: number;
  /** What Seeking Spell needs to decide on this roll, when it applies. */
  readonly seekingSpell?: {
    readonly castMetamagicApplications: readonly SpellMetamagicApplicationFact[];
    readonly paidSeekingReroll?: true;
  };
}): InitialSpellAttackRollResolution {
  const rollInput = prepareAttackRollInput({
    errorState: input.errorState,
    requiredRollMode: requiredSpellAttackRollMode(
      input.castingState,
      input.actorId,
      input.target,
      input.invocation,
      input.fillSet.targetSpatialFacts,
      input.fillSet.targetEnemyProximity,
      input.battleObserverSenses,
    ),
    attackRoll: input.fillSet.attackRoll,
    requestRoll: (requiredRollMode) =>
      needsHolesResult(input.castingState, input.subject, [
        spellAttackRollHole(
          input.castingState,
          input.actorId,
          input.invocation,
          requiredRollMode,
        ),
      ]),
  });
  if (rollInput.tag === "result") return rollInput;
  const { attackRoll } = rollInput;
  const judgedRoll = {
    roll: attackRoll,
    requiredMode: rollInput.requiredRollMode,
    hitReactionsAreDone: input.replayingAcceptedOpeningRoll,
  };
  const requiredRollMode = attackRollRerollMode(judgedRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollResultIsValid(attackRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.errorState,
        "invalidFill",
        "Spell attack roll result is outside the d20 attack-roll protocol.",
      ),
    };
  }
  if (!attackRollModeStands(judgedRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.errorState,
        "invalidFill",
        "Spell attack roll mode does not match the current attack-roll rule.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.castingState.combatants.get(input.actorId);
  const optionsPerSpell = metamagicOptionsPerSpell(input.castingState, actor);
  const missedSpellAttackReroll =
    input.seekingSpell === undefined
      ? undefined
      : missedSpellAttackRerollSource({
          actor,
          optionsPerSpell,
          invocation: input.invocation,
          requiredRollMode,
          target: input.target,
          targetArmorClass: input.targetArmorClass,
          ...input.seekingSpell,
        });
  const afterRoll = spellAttackRollAfterRollDecisions({
    replayingAcceptedOpeningRoll: input.replayingAcceptedOpeningRoll,
    state: input.castingState,
    subject: input.subject,
    attackerId: input.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll: attackRoll,
    requiredRollMode,
    ...optionalProperty("missedSpellAttackReroll", missedSpellAttackReroll),
    misses: (roll) =>
      !spellAttackRollHits(input.target, roll, input.targetArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: needsHolesResult(input.castingState, input.subject, [
        spellAttackRollHoleAskedAfterRoll({
          state: input.castingState,
          actorId: input.actorId,
          invocation: input.invocation,
          requiredRollMode,
          ask: afterRoll.ask,
        }),
      ]),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(input.errorState, "invalidFill", afterRoll.issue),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "admitted",
    actor,
    metamagicOptionsPerSpell: optionsPerSpell,
    attackRoll: attackRoll,
    effectiveAttackRoll: afterRoll.roll,
    afterRollUses: afterRoll.uses,
    activation: afterRoll.activation,
    requiredRollMode,
  };
}

type SpellInvocationResolutionAdmission =
  | {
      readonly tag: "ok";
      readonly invocation: BattleSpellProcedureExecution;
      readonly applications: readonly SpellMetamagicApplicationFact[];
    }
  | {
      readonly tag: "unavailable";
    }
  | {
      readonly tag: "spellMetamagicAdmissionIssue";
      readonly message: string;
    };

function isSiphoningInitialCast(
  invocation: BattleSpellProcedureExecution,
): boolean {
  return (
    spellAttackHasSiphoningRepeat(invocation) &&
    spellInvocationIsSpellcasting(invocation)
  );
}

function paidSiphoningSpellCastForReplay(
  input: SpellActInternalInput,
  invocation: BattleSpellProcedureExecution | undefined,
): BattleSiphoningSpellCastCommitCheckpoint | undefined {
  const checkpoint = input.siphoningSpellCastCommitCheckpoint;
  if (checkpoint?.kind !== "siphoningSpellCastCommitApplied") return undefined;
  return invocation !== undefined &&
    isSiphoningInitialCast(invocation) &&
    input.handledInterruptTrigger === "attackHit" &&
    checkpoint.actorId === input.subject.actorId &&
    checkpoint.sourceProcedureRef === invocation.sourceProcedureRef
    ? checkpoint
    : undefined;
}

function admitSpellInvocationForResolution(input: {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly subject:
    | ActionSpellBattleResolutionInput["subject"]
    | BonusActionSpellBattleResolutionInput["subject"];
  readonly invocation: BattleSpellProcedureExecution | undefined;
  readonly paidSiphoningCast?: BattleSiphoningSpellCastCommitCheckpoint;
  readonly paidAttackBurst?: AttackBurstProgress;
}): SpellInvocationResolutionAdmission {
  if (input.invocation === undefined) {
    return { tag: "unavailable" };
  }
  if (input.paidAttackBurst !== undefined)
    return {
      tag: "ok",
      invocation: input.invocation,
      applications: input.paidAttackBurst.paidMetamagicApplications,
    };
  if (input.paidSiphoningCast !== undefined) {
    const applications =
      input.paidSiphoningCast.paidMetamagicApplications.filter(
        (application) =>
          application.effectKind !== SEEKING_METAMAGIC_EFFECT_KIND,
      );
    return {
      tag: "ok",
      invocation: twinnedSpellTargetCountInvocation(
        input.invocation,
        applications,
      ),
      applications,
    };
  }
  const metamagicAdmission = admitSpellMetamagicApplications({
    state: input.state,
    actor: input.actor,
    actorId: input.subject.actorId,
    invocation: input.invocation,
    subject: input.subject,
  });
  return metamagicAdmission.tag === "ok"
    ? {
        tag: "ok",
        invocation: twinnedSpellTargetCountInvocation(
          input.invocation,
          metamagicAdmission.applications,
        ),
        applications: metamagicAdmission.applications,
      }
    : metamagicAdmission;
}

type SpellActLane =
  | {
      readonly tag: "action";
      readonly input: ActionSpellBattleResolutionInput;
    }
  | {
      readonly tag: "bonusAction";
      readonly input: BonusActionSpellBattleResolutionInput;
    };

function actionSpellLane(
  input: ActionSpellBattleResolutionInput,
): SpellActLane {
  return { tag: "action", input };
}

function bonusActionSpellLane(
  input: BonusActionSpellBattleResolutionInput,
): SpellActLane {
  return { tag: "bonusAction", input };
}

function spellActLane(input: SpellActInternalInput): SpellActLane {
  return Match.value(input.subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      actionSpell: (subject) => actionSpellLane({ ...input, subject }),
      bonusActionSpell: (subject) =>
        bonusActionSpellLane({ ...input, subject }),
    }),
  );
}

type SpellProcedureActionCostOverride = "magicAction" | "bonusAction";

type SpellProcedureResolveInputFor<Procedure extends RegisteredSpellProcedure> =
  Parameters<RegisteredSpellProcedureExecution<Procedure>["resolve"]>[0];

type SpellProcedureResolveDispatchInput = {
  readonly [Procedure in RegisteredSpellProcedure]: {
    readonly procedure: Procedure;
    readonly resolution: SpellProcedureResolveInputFor<Procedure>;
  };
}[RegisteredSpellProcedure];

function spellProcedureResolveDispatchInput<
  Procedure extends RegisteredSpellProcedure,
>(
  procedure: Procedure,
  resolution: SpellProcedureResolveInputFor<Procedure>,
): {
  readonly procedure: Procedure;
  readonly resolution: SpellProcedureResolveInputFor<Procedure>;
} {
  return { procedure, resolution };
}

function resolveRegisteredSpellProcedureExecution(
  executionRegistry: SpellProcedureExecutionRegistry,
  input: SpellProcedureResolveDispatchInput | BattleResolutionResult,
): BattleResolutionResult {
  if ("tag" in input) return input;
  return executionRegistry
    .executionFor(input.procedure)
    .resolve(input.resolution);
}

function commonSpellProfileResolutionInput(
  input: SpellActInternalInput,
  castingState: BattleState,
  _invocation: Exclude<
    ActionSpellProfileInvocation,
    { readonly procedure: "persistentArmorEffect" }
  >,
): SpellActInternalInput & { readonly castingState?: BattleState } {
  void _invocation;
  return { ...input, state: castingState };
}

type OrdinaryProfileInvocation = Exclude<
  BattleSpellProcedureExecution,
  { readonly procedure: "chainedSpellAttackDamage" }
>;

type OrdinaryProfileProcedure = OrdinaryProfileInvocation["procedure"];

type ProcedureAcceptingResolutionInput<Input> = {
  [Procedure in OrdinaryProfileProcedure]: Extract<
    SpellProcedureResolutionInput<Procedure>,
    Input
  > extends never
    ? never
    : Procedure;
}[OrdinaryProfileProcedure];

type BonusActionSpellProfileInvocation = Extract<
  OrdinaryProfileInvocation,
  {
    readonly procedure: ProcedureAcceptingResolutionInput<BonusActionSpellBattleResolutionInput>;
  }
>;

type ActionSpellProfileInvocation = Extract<
  OrdinaryProfileInvocation,
  {
    readonly procedure: ProcedureAcceptingResolutionInput<ActionSpellBattleResolutionInput>;
  }
>;

type OrdinaryBonusActionSpellProfileInvocation = Exclude<
  BonusActionSpellProfileInvocation,
  { readonly procedure: "weaponAttackOverride" }
>;

function invocationUsesCommonSpellProfileResolution(
  invocation: BattleSpellProcedureExecution,
): invocation is ActionSpellProfileInvocation {
  return (
    spellExecutionFacts(invocation).kind === "actionSpell" ||
    (invocation.spellRuleFacts.castingSource.tag === "statBlock" &&
      invocation.access.tag !== "spellEffect")
  );
}

function invocationUsesBonusActionSpellProfileResolution(
  invocation: BattleSpellProcedureExecution,
): invocation is BonusActionSpellProfileInvocation {
  return (
    spellExecutionFacts(invocation).kind === "bonusActionSpell" ||
    spellProcedureHasQuickenedActionCostRewrite(invocation.procedure)
  );
}

type SpellProcedureResolutionOptions = {
  readonly actionCostOverride?: SpellProcedureActionCostOverride;
  readonly metamagicApplications: readonly SpellMetamagicApplicationFact[];
};

function spellProcedureActionCostResolutionOption(
  procedure: SpellProcedureAcceptingActionCostOverride,
  actionCostOverride: SpellProcedureActionCostOverride | undefined,
): { readonly actionCostOverride?: SpellProcedureActionCostOverride };
function spellProcedureActionCostResolutionOption(
  procedure: Exclude<
    RegisteredSpellProcedure,
    SpellProcedureAcceptingActionCostOverride
  >,
  actionCostOverride: SpellProcedureActionCostOverride | undefined,
): { readonly actionCostOverride?: never };
function spellProcedureActionCostResolutionOption(
  procedure: RegisteredSpellProcedure,
  actionCostOverride: SpellProcedureActionCostOverride | undefined,
): { readonly actionCostOverride?: SpellProcedureActionCostOverride } {
  return actionCostOverride === undefined ||
    !spellProcedureAcceptsActionCostOverride(procedure)
    ? {}
    : { actionCostOverride };
}

function commonSpellProcedureResolveDispatchInput(
  input: SpellActInternalInput,
  castingState: BattleState,
  actorId: CombatantId,
  invocation: ActionSpellProfileInvocation,
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
  resolutionOptions: SpellProcedureResolutionOptions,
): SpellProcedureResolveDispatchInput | BattleResolutionResult {
  return Match.value(invocation).pipe(
    Match.discriminatorsExhaustive("procedure")({
      heldLight: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      weaponAttackDamageEnhancement: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      weaponAttackOverride: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      directConditionRemoval: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      fixedCostMovementReplacement: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      creatureSummoning: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      creatureReanimation: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      selfTeleport: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      grantedAreaSaveDamageAction: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      targetingSaveInterdiction: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      markedDamageRider: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      weaponDamageRider: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      spellCreatedHeldObject: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      spatialMeleeSpellAttackProxy: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, state: castingState },
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      damageReduction: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      rollModifier: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      makeStable: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      reviveDeadCreature: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      curseRemoval: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      accompaniedTeleportation: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      heldLightHurl: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      objectLight: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      temporaryAbilityCheckRollMode: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      perceptionGatedAttackRollDefense: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      seeInvisibleObserverSight: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      duplicateHitInterception: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      persistentArmorEffect: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: { ...input, castingState },
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      linkedDefenseResistanceDamageShare: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      creatureTypeProtection: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      conditionRemovalProtection: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      mistCloudForm: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      unhinderedMovement: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedCurse: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedPhantasm: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      saveGatedShapeShift: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      spellDamageZeroHitPointProtection: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      savingThrowAdvantageAndMaximizedHealing: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      meleeHitRetaliatoryDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      turnEndEtherealPhase: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      chosenDamageResistance: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      spellEmanationAura: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      compositeTargetBuffWithAftermath: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      directCondition: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      conditionImmunityAndTurnStartTemporaryHitPoints: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      creatureSizeIncrease: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      creatureSizeDecrease: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      controlledVerticalSuspension: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      enclosingBarrier: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      scalarBuff: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      directHitPointRestoration: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      selfTransformationMode: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      spellHostedWeaponAttack: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      saveGatedCondition: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      saveGatedConditionImmunity: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      saveGatedAttackRollAdvantage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      abilityD20TestRollModeSaveGate: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedRolledTurnBehavior: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedTurnConstraintBundle: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      saveGatedConditionWithRepeat: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      saveGatedAreaControl: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      stagedSaveCondition: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      persistentAreaSaveCondition: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      directionalPersistentArea: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      repeatableAreaSaveDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      persistentAreaSaveDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      persistentAreaTrait: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      areaMovementDistanceDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      persistentAreaSaveConditionEscape: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      persistentAreaSaveComposite: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      soundlessArea: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      movementCostArea: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      illusoryImage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      creatureTypeWardedArea: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      magicalDarknessPointOrigin: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      sunlightEmission: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      magicSuppressionEmanation: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      compelledNextTurnBehavior: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      spellAttackDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      spellAttackSequence: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      spellCreatedHeldObjectAttack: (value) =>
        Match.value(spellActLane(input)).pipe(
          Match.discriminatorsExhaustive("tag")({
            action: (lane) =>
              spellProcedureResolveDispatchInput(value.procedure, {
                input: { ...lane.input, state: castingState },
                actorId,
                invocation: value,
                fillSet,
                ...spellProcedureActionCostResolutionOption(
                  value.procedure,
                  resolutionOptions.actionCostOverride,
                ),
                metamagicApplications: resolutionOptions.metamagicApplications,
              }),
            bonusAction: () =>
              invalidResult(
                input.state,
                "unsupportedSubject",
                "This spell continuation requires the Magic action.",
              ),
          }),
        ),
      objectContactDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      ongoingSpellEnd: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      attackBurstSaveDamage: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
          metamagicApplications: resolutionOptions.metamagicApplications,
        }),
      repeatedDamageAllocation: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
      movableLightManifestation: (value) =>
        spellProcedureResolveDispatchInput(value.procedure, {
          input: commonSpellProfileResolutionInput(input, castingState, value),
          actorId,
          invocation: value,
          fillSet,
          metamagicApplications: resolutionOptions.metamagicApplications,
          ...spellProcedureActionCostResolutionOption(
            value.procedure,
            resolutionOptions.actionCostOverride,
          ),
        }),
    }),
  );
}

function bonusActionSpellProcedureResolveDispatchInput(
  input: BonusActionSpellBattleResolutionInput,
  castingState: BattleState,
  actorId: CombatantId,
  invocation: OrdinaryBonusActionSpellProfileInvocation,
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
  resolutionOptions: SpellProcedureResolutionOptions,
): SpellProcedureResolveDispatchInput | BattleResolutionResult {
  return Match.value(invocation).pipe(
    Match.when({ procedure: "spellCreatedHeldObjectReEvoke" }, (value) =>
      spellProcedureResolveDispatchInput(value.procedure, {
        input: { ...input, state: castingState },
        actorId,
        invocation: value,
        fillSet,
        ...spellProcedureActionCostResolutionOption(
          value.procedure,
          resolutionOptions.actionCostOverride,
        ),
      }),
    ),
    Match.when({ procedure: "objectContactDamageRepeat" }, (value) =>
      spellProcedureResolveDispatchInput(value.procedure, {
        input: { ...input, state: castingState },
        actorId,
        invocation: value,
        fillSet,
        ...spellProcedureActionCostResolutionOption(
          value.procedure,
          resolutionOptions.actionCostOverride,
        ),
      }),
    ),
    Match.orElse((value) =>
      commonSpellProcedureResolveDispatchInput(
        input,
        castingState,
        actorId,
        value,
        fillSet,
        resolutionOptions,
      ),
    ),
  );
}

function isDirectSpellAttackDamageInvocation(
  invocation: BattleExecutableSpellInvocation,
): invocation is DirectSpellAttackDamageInvocation {
  return spellProcedureUsesDirectSpellAttackDamageBody(invocation.procedure);
}

function isProfileDelegatedSpellAttackDamageExecution(
  invocation: BattleExecutableSpellInvocation,
): invocation is ProfileDelegatedSpellAttackDamageExecution {
  return spellProcedureUsesProfileDelegatedSpellAttackDamageBody(
    invocation.procedure,
  );
}

function sharedSpellAttackDamageInvocationFor(
  invocation: BattleExecutableSpellInvocation,
  options: ResolveSpellActInternalOptions,
): SharedSpellAttackDamageInvocation | undefined {
  if (isDirectSpellAttackDamageInvocation(invocation)) {
    return invocation;
  }
  return options.kind === "sharedSpellAttackDamage" &&
    isProfileDelegatedSpellAttackDamageExecution(invocation)
    ? invocation
    : undefined;
}

function isSupportedDamageSpellInvocation<
  I extends SharedSpellAttackDamageInvocation,
>(invocation: I): invocation is I & RuntimeDamageSpellProcedure {
  return (
    invocation.procedure !== "spellAttackDamage" ||
    spellAttackDamagePayloadIsResolved(invocation.damage)
  );
}

function potentCantripAppliesToMissedSpellAttack(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly target: BattleCreatureState;
}): boolean {
  return (
    input.invocation.procedure === "spellAttackDamage" &&
    isSupportedDamageSpellInvocation(input.invocation) &&
    spellOutcomeHalfDamageApplies({
      caster: input.actor,
      event: "attackMissed",
      spell: input.invocation,
    })
  );
}

function spellAttackPostDuplicateHitInterceptionFillsArePresent(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): boolean {
  return (
    triggeredUseFillsOutsidePoint(fillSet.triggeredUseFills, {
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
      outcome: "attackHit",
    }) ||
    fillSet.damageRoll !== undefined ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.spellDamageReductionRolls.length > 0 ||
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0 ||
    fillSet.attackBurstDamageRoll !== undefined
  );
}

type BattleSpellAttackRerollReplacement = Extract<
  BattleSpellAttackRerollDecision,
  { readonly kind: "reroll" }
>["replacement"];

export const SEEKING_SPELL_REPLACEMENT_MODIFIER_MESSAGE =
  "Seeking Spell replacement roll must keep the original roll's modifiers; only the d20 changes.";

/**
 * Seeking Spell as a reroll source on a single spell attack roll: it may
 * reroll the roll as it stands when that roll misses the target and the caster
 * can use Seeking Spell with the spell's other Metamagic.
 */
function missedSpellAttackRerollSource(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly requiredRollMode: Exclude<
    ReturnType<typeof requiredSpellAttackRollMode>,
    { readonly tag: "invalid" }
  >;
  readonly target: BattleCreatureState;
  readonly targetArmorClass: number;
  readonly castMetamagicApplications: readonly SpellMetamagicApplicationFact[];
  readonly paidSeekingReroll?: true;
}): MissedSpellAttackRerollSource {
  return {
    offered: (roll) =>
      spellAttackSeekingRerollAvailable({
        ...input,
        hit: spellAttackRollHits(input.target, roll, input.targetArmorClass),
      }),
    decisionIssue: (roll, decision) =>
      spellAttackRerollDecisionIssue({
        ...input,
        roll,
        decision,
        hit: spellAttackRollHits(input.target, roll, input.targetArmorClass),
      }),
  };
}

/* v8 ignore start -- @preserve -- Malformed Seeking Spell decision: discovery offers reroll or decline only for an eligible missed single spell attack with compatible Metamagic and roll-mode facts. */
function spellAttackRerollDecisionIssue(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly roll: BattleAttackRollResult;
  readonly decision: BattleSpellAttackRerollDecision;
  readonly hit: boolean;
  readonly requiredRollMode: Exclude<
    ReturnType<typeof requiredSpellAttackRollMode>,
    { readonly tag: "invalid" }
  >;
  readonly castMetamagicApplications: readonly SpellMetamagicApplicationFact[];
  readonly paidSeekingReroll?: true;
}): string | null {
  if (input.invocation.procedure !== "spellAttackDamage") {
    return "Seeking Spell is supported only for the promoted single spell attack damage procedure.";
  }
  if (input.roll.missToHitReplacementProcedureRef !== undefined) {
    return "A spell attack reroll cannot be combined with an attack-roll miss-to-hit replacement.";
  }
  if (input.hit) {
    return "Seeking Spell can reroll only a missed spell attack roll.";
  }
  if (input.paidSeekingReroll !== true) {
    const application = seekingSpellRerollApplication({
      actor: input.actor,
      optionsPerSpell: input.optionsPerSpell,
      castApplications: input.castMetamagicApplications,
    });
    if (typeof application === "string") return application;
  }
  if (input.decision.kind === "decline") {
    return null;
  }
  return spellAttackRerollReplacementIssue(
    input.roll,
    input.decision.replacement,
    input.requiredRollMode,
  );
}
/* v8 ignore stop -- @preserve */

function spellAttackRerollReplacementIssue(
  roll: BattleAttackRollResult,
  replacement: BattleSpellAttackRerollReplacement,
  requiredRollMode: Exclude<
    ReturnType<typeof requiredSpellAttackRollMode>,
    { readonly tag: "invalid" }
  >,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed Seeking Spell replacement: the parsed replacement is a d20 attack roll of the current mode. */
  if (!attackRollResultIsValid(replacement)) {
    return "Seeking Spell replacement roll is outside the d20 attack-roll protocol.";
  }
  if (!attackRollModeMatches(replacement, requiredRollMode)) {
    return "Seeking Spell replacement roll mode does not match the current attack-roll rule.";
  }
  /* v8 ignore stop -- @preserve */
  return d20TestRollReplacementKeepsModifier(roll, replacement)
    ? null
    : SEEKING_SPELL_REPLACEMENT_MODIFIER_MESSAGE;
}

function spellAttackSeekingRerollAvailable(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly hit: boolean;
  readonly castMetamagicApplications: readonly SpellMetamagicApplicationFact[];
}): boolean {
  const seekingApplication = seekingSpellMetamagicApplication(input.actor);
  return (
    input.invocation.procedure === "spellAttackDamage" &&
    !input.hit &&
    seekingApplication !== null &&
    seekingSpellCombinedUseIssue({
      actor: input.actor,
      optionsPerSpell: input.optionsPerSpell,
      castApplications: input.castMetamagicApplications,
      seekingApplication: seekingApplication,
    }) === null
  );
}

function spellAttackRollHoleWithSeekingOption(
  state: BattleState,
  attackerId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure:
        | "attackBurstSaveDamage"
        | "heldLightHurl"
        | "spellCreatedHeldObjectAttack"
        | "spatialMeleeSpellAttackProxy"
        | "spellAttackDamage";
    }
  >,
  rollMode: Exclude<
    ReturnType<typeof requiredSpellAttackRollMode>,
    { readonly tag: "invalid" }
  >,
): ReturnType<typeof spellAttackRollHole> {
  const actor = state.combatants.get(attackerId);
  const seeking = seekingSpellAttackRerollOption({ actor });
  const hole = spellAttackRollHole(state, attackerId, invocation, rollMode);
  return seeking === null ? hole : { ...hole, spellAttackRerolls: [seeking] };
}

function spellDamageHoleWithEmpoweredOption(
  state: BattleState,
  attackerId: CombatantId,
  invocation: RuntimeExecutableDamageSpellProcedure,
  critical: boolean,
  castApplications: readonly SpellMetamagicApplicationFact[],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
  castApplicationsAlreadyPaid = false,
): ReturnType<typeof spellDamageHole> {
  const actor = state.combatants.get(attackerId);
  const modifiers = withSpellAttackRiderDamageRollAbilityModifierOptions(
    castOrRepeatedSpellAttackDamageRollAbilityModifierOptions(
      state,
      attackerId,
      invocation,
    ),
    spellAttackRiderDamageRollAbilityModifierOptions(
      state,
      spellOwnDamageGroupCount(invocation),
      spellTargetDamageRiders,
    ),
  );
  const hole = withSpellDamageRollAbilityModifierOptions(
    spellDamageHole(invocation, critical, spellTargetDamageRiders),
    modifiers,
  );
  if (
    invocation.procedure !== "spellAttackDamage" ||
    invocation.access.tag === "spellEffect" ||
    spellTargetDamageRiders.length > 0
  ) {
    return hole;
  }
  const empowered = empoweredSpellDamageRerollOption({
    actor,
    optionsPerSpell: metamagicOptionsPerSpell(state, actor),
    castApplications,
    castApplicationsAlreadyPaid,
  });
  return empowered === null
    ? hole
    : { ...hole, spellDamageRerolls: [empowered] };
}

export function resolveSpellAct(
  input: AdmittedActionSpellBattleResolutionInput,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  return resolveSpellActInternal(input, executionRegistry, {
    kind: "registeredProcedure",
  });
}

export function resolveSpellAttackDamageAct(
  input: SpellProcedureProfileResolveInput<ProfileDelegatedSpellAttackDamageInvocation>,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const cast = input.input;
  const options = {
    kind: "sharedSpellAttackDamage" as const,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  };
  if (!isOrdinaryMarkedSpellDamageHost(cast.subject, input.invocation)) {
    return resolveSpellActInternal(cast, executionRegistry, options);
  }
  const answers = cast.fills.filter(belongsToMarkedSecondaryDamage);
  const relationships = cast.fills.filter(isDamageRelationshipAnswer);
  const consumedRelationships = new Set<BattleFill["holeId"]>();
  let reachedDamage = false;
  const result = resolveSpellActInternal(cast, executionRegistry, {
    ...options,
    settleMarkedDamage: (application, damageRollId) => {
      reachedDamage = true;
      const resolved = settleAttributedCreatureDamage(
        application,
        { kind: "attackDamage", damageRollId },
        [...answers, ...relationships],
        cast.battleObserverSenses,
        "afterPrimaryReaction",
      );
      if (resolved.tag === "settled") {
        for (const fill of resolved.consumedRelationships ?? [])
          consumedRelationships.add(fill.holeId);
      }
      return resolved.tag === "settled" && resolved.consumed !== answers.length
        ? {
            tag: "invalid",
            message: "The spell did not offer these marked damage choices.",
          }
        : resolved;
    },
  });
  if (
    result.tag === "resolved" &&
    relationships.some((fill) => !consumedRelationships.has(fill.holeId))
  ) {
    return invalidResult(
      cast.state,
      "invalidFill",
      "Damage relationship or Blessing receipt fill requires its emitted spell damage occurrence.",
    );
  }
  return answers.length > 0 && !reachedDamage
    ? invalidResult(
        cast.state,
        "invalidFill",
        "Marked damage answers require the spell to deal damage to a marked creature.",
      )
    : result;
}

function isOrdinaryMarkedSpellDamageHost(
  subject: SpellActInternalInput["subject"],
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    subject.tag === "actionSpell" &&
    subject.mode.tag === "cast" &&
    invocation.procedure === "spellAttackDamage" &&
    !spellRequiresConcentration(invocation)
  );
}

const UNREADYABLE_SPELL_PROCEDURES: ReadonlySet<
  BattleSpellProcedureExecution["procedure"]
> = new Set([
  "directHitPointRestoration",
  "heldLightHurl",
  "objectLight",
  "ongoingSpellEnd",
  "curseRemoval",
  "spellHostedWeaponAttack",
  "weaponAttackOverride",
  "damageReduction",
  "scalarBuff",
  "rollModifier",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
  "enclosingBarrier",
  "linkedDefenseResistanceDamageShare",
  "temporaryAbilityCheckRollMode",
  "creatureTypeProtection",
  "perceptionGatedAttackRollDefense",
  "seeInvisibleObserverSight",
  "duplicateHitInterception",
  "conditionImmunityAndTurnStartTemporaryHitPoints",
  "unhinderedMovement",
  "mistCloudForm",
  "afterHitDamage",
  "afterHitSaveGatedCondition",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
  "saveGatedCondition",
  "saveGatedConditionImmunity",
  "saveGatedAttackRollAdvantage",
  "saveGatedConditionWithRepeat",
  "saveGatedRolledTurnBehavior",
  "compelledNextTurnBehavior",
  "saveGatedCurse",
  "saveGatedPhantasm",
  "saveGatedShapeShift",
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "creatureTypeWardedArea",
  "sunlightEmission",
  "soundlessArea",
  "movementCostArea",
  "illusoryImage",
  "magicSuppressionEmanation",
  "persistentAreaSaveConditionEscape",
  "persistentAreaSaveComposite",
  "directionalPersistentArea",
  "persistentAreaSaveDamage",
  "objectContactDamage",
  "objectContactDamageRepeat",
  "spellCreatedHeldObject",
  "spellCreatedHeldObjectAttack",
  "spellCreatedHeldObjectReEvoke",
  "targetingSaveInterdiction",
  "grantedAreaSaveDamageAction",
  "repeatableAreaSaveDamage",
  "compositeTargetBuffWithAftermath",
  "directConditionRemoval",
  "directCondition",
  "spellAttackSequence",
]);

/** Why the effects on the caster keep it from this spell act, or null. */
function spellCasterStateIssue(
  actor: BattleCreatureState,
  invocation: BattleSpellProcedureExecution,
): string | null {
  if (enclosedCasterCannotPlaceArea(actor, invocation))
    return "The spell's area can't pass the barrier around its caster.";
  return spellInvocationCasterPrerequisiteIsMet(actor, invocation)
    ? null
    : "Action-time spell act requires its active caster spell effect.";
}

function spellAttackReadyingIsSupported(
  invocation: BattleSpellProcedureExecution,
): boolean {
  return (
    !spellAttackHasSiphoningRepeat(invocation) &&
    !UNREADYABLE_SPELL_PROCEDURES.has(invocation.procedure)
  );
}

function siphoningLinkedDamageType(invocation: RuntimeDamageSpellProcedure) {
  return invocation.procedure === "spellAttackDamage" &&
    "repeatSiphonDurationTicks" in invocation &&
    invocation.repeatSiphonDurationTicks !== undefined &&
    invocation.damage.kind === "fixedSpellAttackDamage"
    ? invocation.damage.damageType
    : undefined;
}

function siphoningRepeatSubjectMode(subject: SpellActInternalInput["subject"]) {
  return subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon"
    ? subject.mode
    : undefined;
}

function classifySiphoningSpellAttack(
  input: SpellActInternalInput,
  invocation: BattleSpellProcedureExecution,
): "initialOrOrdinary" | "repeat" | "stale" {
  const subject = input.subject;
  const repeatSiphoningAttack =
    spellAttackHasSiphoningRepeat(invocation) &&
    invocation.access.tag === "spellEffect";
  const repeatSubject = siphoningRepeatSubjectMode(subject);
  if (repeatSubject === undefined) {
    return repeatSiphoningAttack ? "stale" : "initialOrOrdinary";
  }
  return repeatSiphoningAttack &&
    repeatSubject.turn.actorId === subject.actorId &&
    repeatSubject.turn.round === input.state.initiative.round &&
    !combatantInsideActiveMagicSuppressionEmanation(
      input.state,
      subject.actorId,
    )
    ? "repeat"
    : "stale";
}

function spellAttackSeekingAdmission(
  repeatSiphoningAttack: boolean,
  castMetamagicApplications:
    | readonly SpellMetamagicApplicationFact[]
    | undefined,
  paidSeekingApplication: SpellMetamagicApplicationFact | undefined,
): Parameters<typeof resolveInitialSpellAttackRoll>[0]["seekingSpell"] {
  return repeatSiphoningAttack
    ? undefined
    : {
        castMetamagicApplications: castMetamagicApplications ?? [],
        ...optionalProperty(
          "paidSeekingReroll",
          paidSeekingApplication && true,
        ),
      };
}

function spellAttackMetamagicAfterSeeking(
  initialAttackRoll: Extract<
    InitialSpellAttackRollResolution,
    { readonly tag: "admitted" }
  >,
  metamagicApplicationsForResolution:
    | readonly SpellMetamagicApplicationFact[]
    | undefined,
  paidSeekingApplication: SpellMetamagicApplicationFact | undefined,
): readonly SpellMetamagicApplicationFact[] | undefined {
  const seekingApplication = initialAttackRoll.afterRollUses.rerolls
    .missedSpellAttackRerollTaken
    ? (paidSeekingApplication ??
      seekingSpellRerollApplication({
        actor: initialAttackRoll.actor,
        optionsPerSpell: initialAttackRoll.metamagicOptionsPerSpell,
        castApplications: metamagicApplicationsForResolution ?? [],
      }))
    : null;
  return seekingApplication !== null && typeof seekingApplication !== "string"
    ? [...(metamagicApplicationsForResolution ?? []), seekingApplication]
    : metamagicApplicationsForResolution;
}

function spellAttackHitReplayContinuation(
  input: SpellActInternalInput,
  invocation: Parameters<
    typeof spatialMeleeSpellAttackProxyCommitCheckpointFor
  >[1],
  siphoningInitialCast: boolean,
  metamagicApplications: readonly SpellMetamagicApplicationFact[] | undefined,
): ReturnType<typeof spellReplayContinuation> {
  if (
    "glyphStoredSpellReleaseReplay" in input &&
    input.glyphStoredSpellReleaseReplay !== undefined
  ) {
    return spellReplayContinuation(input);
  }
  return spellReplayContinuation({
    ...input,
    ...optionalProperty(
      "siphoningSpellCastCommitCheckpoint",
      siphoningInitialCast
        ? {
            kind: "siphoningSpellCastCommitApplied" as const,
            actorId: input.subject.actorId,
            sourceProcedureRef: invocation.sourceProcedureRef,
            paidMetamagicApplications: metamagicApplications ?? [],
          }
        : undefined,
    ),
    ...optionalProperty(
      "spatialMeleeSpellAttackProxyCommitCheckpoint",
      spatialMeleeSpellAttackProxyCommitCheckpointFor(
        input.subject.actorId,
        invocation,
      ),
    ),
  });
}

/**
 * Whether the cast received fills that only a damaging hit answers: damage
 * dispositions, source damage roll penalties, and the Temporary Hit Points a
 * cantrip's damage grants.
 */
function spellDamageOnlyFillsReceived(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): boolean {
  return (
    fillSet.damageDispositions.length > 0 ||
    fillSet.sourceDamageRollPenaltyRolls.length > 0 ||
    cantripDamageTemporaryHitPointsFillsReceived(
      fillSet.cantripDamageTemporaryHitPoints,
    )
  );
}

/**
 * A spell attack whose target isn't named: the question for it, or the end of an
 * act whose optional attack isn't made.
 */
function resolveSpellAttackWithoutTarget(cast: {
  readonly act: SpellActInternalInput;
  readonly castingState: BattleState;
  readonly invocation: SharedSpellAttackDamageInvocation;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride: "magicAction" | "bonusAction" | undefined;
  readonly metamagicApplications:
    | readonly SpellMetamagicApplicationFact[]
    | undefined;
}): BattleResolutionResult {
  const { act, castingState, invocation } = cast;
  if (
    invocation.procedure === "spatialMeleeSpellAttackProxy" &&
    act.fills.some(isTargetNotTaken)
  ) {
    return resolveSpectralForceWithoutAttack({ ...cast, invocation });
  }
  return needsHolesResult(castingState, act.subject, [
    spellTargetHole(castingState, act.subject.actorId, invocation),
    ...((invocation.procedure === "heldLightHurl" ||
      invocation.procedure === "spellAttackDamage") &&
    invocation.targeting.kind === "singleCreatureOrObject"
      ? [spellObjectTargetHole(act.subject.actorId, invocation)]
      : []),
  ]);
}

/**
 * The force appears or moves and attacks nobody. Its caster "can" attack (SRD
 * 5.2.1 "Spiritual Weapon"), so the spell is cast and paid for all the same.
 */
function resolveSpectralForceWithoutAttack({
  act,
  castingState,
  invocation,
  fillSet,
  actionCostOverride,
  metamagicApplications,
}: Parameters<typeof resolveSpellAttackWithoutTarget>[0] & {
  readonly invocation: Extract<
    SharedSpellAttackDamageInvocation,
    { readonly procedure: "spatialMeleeSpellAttackProxy" }
  >;
}): BattleResolutionResult {
  const { actorId } = act.subject;
  const spellCastReactionWindow = spellInvocationIsSpellcasting(invocation)
    ? maybeOpenSpellCastInterruptWindow(
        castingState,
        spellCastInterruptFrame({
          casterId: actorId,
          invocation,
          targetIds: [],
          reactionSpellTargetFacts: fillSet.reactionSpellTargetFacts,
          castingResource: spellCastingTimeResourceForSpellCast({
            invocation,
            ...optionalProperty("actionCostOverride", actionCostOverride),
          }),
          ...spellCastMetamagicApplicationsInput(metamagicApplications ?? []),
          continuation: spellReplayContinuation(act),
        }),
        act,
      )
    : null;
  return (
    spellCastReactionWindow ??
    spendSpellActResolutionResources({
      state: castingState,
      actorId,
      invocation,
      errorState: act.state,
      ...optionalProperty("actionCostOverride", actionCostOverride),
      ...optionalProperty("metamagicApplications", metamagicApplications),
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyPosition",
        fillSet.spatialMeleeSpellAttackProxyPosition,
      ),
    })
  );
}

type SpellAttackRedirectReplies = CollectedAttackDamageRedirectFills & {
  readonly resolve: typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction;
};

function resolveSpellActInternal(
  unresolvedInput: SpellActInternalInput,
  executionRegistry: SpellProcedureExecutionRegistry,
  options: ResolveSpellActInternalOptions,
): BattleResolutionResult {
  const collected = collectAttackDamageRedirectFills(unresolvedInput.fills);
  if (collected.tag === "invalid")
    return invalidResult(
      unresolvedInput.state,
      "invalidFill",
      collected.message,
    );
  let reachedRedirect = false;
  const result = resolveSpellActBody(
    unresolvedInput,
    executionRegistry,
    options,
    {
      ...collected,
      resolve: (input) => {
        reachedRedirect = true;
        return resolveAttackDamageReductionZeroDamageRedirectAfterReduction(
          input,
        );
      },
    },
  );
  return result.tag === "invalid" ||
    collected.accepted.size === 0 ||
    reachedRedirect
    ? result
    : invalidResult(
        unresolvedInput.state,
        "invalidFill",
        "Redirect replies require the attack's zero-damage redirect continuation.",
      );
}

function resolveSpellActBody(
  unresolvedInput: SpellActInternalInput,
  executionRegistry: SpellProcedureExecutionRegistry,
  options: ResolveSpellActInternalOptions,
  redirectReplies: SpellAttackRedirectReplies,
): BattleResolutionResult {
  const lane = spellActLane(unresolvedInput);
  const input = lane.input;
  const subject = input.subject;
  const actor = input.state.combatants.get(subject.actorId);
  if (actor === undefined) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Action-time spell act requires a supported prepared spell or cantrip.",
    );
  }
  const selectedProcedureInvocation = Match.value(subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      actionSpell: (actionSubject) =>
        supportedActionSpellInvocationForSubject(actor, actionSubject),
      bonusActionSpell: (bonusActionSubject) =>
        supportedBonusActionSpellInvocationForSubject(
          actor,
          bonusActionSubject,
        ),
    }),
  );
  const boundInvocation = creatureSpellProcedure(actor, subject.procedureRef);
  const paidAttackBurst = paidAttackBurstCast(input.state, input.subject);
  const invocationCandidate =
    selectedProcedureInvocation ??
    paidAttackBurstInvocation(paidAttackBurst, boundInvocation) ??
    (options.kind === "spatialMeleeSpellAttackProxy" &&
    boundInvocation !== undefined &&
    invocationRefHasAntimagicSuppressedRepeatResolverGuard(
      boundInvocation.procedure,
    )
      ? boundInvocation
      : undefined);
  const paidSiphoningCast = paidSiphoningSpellCastForReplay(
    input,
    invocationCandidate,
  );
  const invocationAdmission = admitSpellInvocationForResolution({
    state: input.state,
    actor,
    subject,
    invocation: invocationCandidate,
    ...optionalProperty("paidSiphoningCast", paidSiphoningCast),
    ...optionalProperty("paidAttackBurst", paidAttackBurst),
  });
  if (invocationAdmission.tag === "unavailable") {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Action-time spell act requires a supported prepared spell or cantrip.",
    );
  }
  if (invocationAdmission.tag === "spellMetamagicAdmissionIssue") {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      invocationAdmission.message,
    );
  }
  const invocation = invocationAdmission.invocation;
  const siphoningAttack = classifySiphoningSpellAttack(input, invocation);
  const repeatSiphoningAttack = siphoningAttack === "repeat";
  if (siphoningAttack === "stale") {
    return invalidResult(
      input.state,
      "staleSubject",
      "Siphoning spell attack requires a live effect on the issued turn.",
    );
  }
  const spatialProxyCommitAlreadyApplied =
    spatialMeleeSpellAttackProxyResolutionCommitAlreadyApplied({
      actorId: subject.actorId,
      invocation,
      handledInterruptTrigger: input.handledInterruptTrigger,
      checkpoint: input.spatialMeleeSpellAttackProxyCommitCheckpoint,
    });
  const siphoningInitialCast = isSiphoningInitialCast(invocation);
  const siphoningCastCommitAlreadyApplied = paidSiphoningCast !== undefined;
  const spellAttackCommitAlreadyApplied =
    spatialProxyCommitAlreadyApplied ||
    siphoningCastCommitAlreadyApplied ||
    paidAttackBurst !== undefined;
  if (
    !spellAttackCommitAlreadyApplied &&
    !spellHasAvailableSpend(input.state, actor, invocation)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Action-time spell act no longer has its required runtime spell resource.",
    );
  }
  const casterIssue = spellCasterStateIssue(actor, invocation);
  if (!spellAttackCommitAlreadyApplied && casterIssue !== null) {
    return invalidResult(input.state, "staleSubject", casterIssue);
  }
  const preventedReason = spellAttackCommitAlreadyApplied
    ? undefined
    : preventedCastReason("Action-time spell act", {
        state: input.state,
        actor,
        invocation,
        metamagicApplications: invocationAdmission.applications,
      });
  if (preventedReason !== undefined) {
    return invalidResult(input.state, "staleSubject", preventedReason);
  }
  if (
    !spellAttackCommitAlreadyApplied &&
    invocation.procedure === "spatialMeleeSpellAttackProxy" &&
    invocation.operation === "repositionAndAttack" &&
    ongoingSpellEffectSuppressedByMagicSuppressionEmanation(
      input.state,
      magicSuppressionOngoingSpellEffectRefForActiveEffect(
        invocation.activeEffect,
      ),
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "spatial melee spell-attack proxy repeat attack is suppressed by magic-suppression emanation.",
    );
  }
  if (
    subject.mode.tag === "ready" &&
    !spellAttackReadyingIsSupported(invocation)
  ) {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      "This spell procedure cannot be readied by this runtime lane.",
    );
  }
  if (
    "actionCost" in invocation &&
    invocation.actionCost === "bonusAction" &&
    lane.tag === "action" &&
    options.kind !== "spatialMeleeSpellAttackProxy" &&
    !(
      lane.tag === "action" &&
      lane.input.replayingInterruptedProcedure === true &&
      spatialProxyCommitAlreadyApplied
    )
  ) {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      "Prepared Bonus Action spells must use the Bonus Action spell subject.",
    );
  }
  if (isTriggeredReactionSpellInvocation(invocation)) {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      "Triggered Reaction spells must use the pending interrupt decision.",
    );
  }
  if (
    !spellAttackCommitAlreadyApplied &&
    Option.isNone(
      longCastingCompletionResource(
        input.state,
        input.subject.actorId,
        invocation,
      ),
    ) &&
    !spellActTurnResourceAvailable(
      input.state.currentTurnResources,
      input.subject.actorId,
      invocation,
      options.actionCostOverride === undefined
        ? undefined
        : { actionCostOverride: options.actionCostOverride },
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "This turn has already expended a Spell Slot.",
    );
  }

  const castingState = spellCastingState(
    input.state,
    subject.actorId,
    invocation,
    paidAttackBurst,
  );
  const turnConstraintSomaticSpellFailure = admittedSomaticSpellFailure(
    paidAttackBurst,
    {
      state: input.state,
      castingState,
      subject,
      actorId: subject.actorId,
      invocation,
      fills: input.fills,
      ...optionalProperty("actionCostOverride", options.actionCostOverride),
      metamagicApplications: invocationAdmission.applications,
    },
  );
  if (turnConstraintSomaticSpellFailure.tag !== "continue") {
    return turnConstraintSomaticSpellFailure;
  }
  if (lane.tag === "action") {
    const actionSubject = lane.input.subject;
    if (actionSubject.mode.tag === "ready") {
      if (!isReadiedSpellInvocation(invocation)) {
        return invalidResult(
          input.state,
          "unsupportedSubject",
          "This spell procedure cannot be readied by this runtime lane.",
        );
      }
      return resolveReadySpellAct(
        {
          ...lane.input,
          state: castingState,
          subject: {
            ...actionSubject,
            mode: actionSubject.mode,
          },
        },
        invocation,
      );
    }
  }

  if (invocation.procedure === "chainedSpellAttackDamage") {
    /* v8 ignore start -- @preserve -- Chained spell invocation admission exposes this profile only through the Action subject lane. */

    /* v8 ignore stop -- @preserve */
    const fillSet = parseChainedSpellFillSet(
      input.fills,
      invocation,
      subject.actorId,
      input.state,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", fillSet.message);
    }
    /* v8 ignore stop -- @preserve */
    return resolveRegisteredSpellProcedureExecution(
      executionRegistry,
      spellProcedureResolveDispatchInput(invocation.procedure, {
        input: { ...lane.input, state: castingState },
        actorId: subject.actorId,
        invocation,
        fillSet,
        metamagicApplications: invocationAdmission.applications,
      }),
    );
  }

  const fillSet = spellFillSet(
    isOrdinaryMarkedSpellDamageHost(subject, invocation)
      ? input.fills.filter((fill) => !belongsToMarkedSecondaryDamage(fill))
      : input.fills,
    invocation,
    invocation.sourceProcedureRef,
    subject.actorId,
    input.state,
    redirectReplies,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  const sharedInvocation = sharedSpellAttackDamageInvocationFor(
    invocation,
    options,
  );
  if (sharedInvocation === undefined) {
    /* v8 ignore start -- @preserve -- Registered non-shared spell profiles are admitted only from an Action subject; the Bonus Action proxy is narrowed to shared attack damage above. */

    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- The registered profile resolution input is selected from the Action subject's procedure facts, which carry this action-profile support fact. */
    if (!invocationUsesCommonSpellProfileResolution(invocation)) {
      return invalidResult(
        input.state,
        "unsupportedSubject",
        "This spell procedure does not use the Action spell resolution lane.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return resolveRegisteredSpellProcedureExecution(
      executionRegistry,
      commonSpellProcedureResolveDispatchInput(
        lane.input,
        castingState,
        subject.actorId,
        invocation,
        fillSet,
        spellProcedureAcceptsMetamagicApplications(invocation.procedure)
          ? { metamagicApplications: invocationAdmission.applications }
          : { metamagicApplications: [] },
      ),
    );
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.targetId !== undefined && fillSet.objectTarget !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Spell target must choose either one combatant or one object, not both.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fillSet.targetList !== undefined ||
    fillSet.savingThrowOutcomes !== undefined ||
    fillSet.skillChoice !== undefined ||
    fillSet.targetAbilityChoices !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Spell attack damage spells use target, attack-roll, and damage fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const selectedInvocation = selectedSpellAttackDamageProcedure(
    sharedInvocation,
    fillSet.damageTypeChoice,
  );
  if (selectedInvocation.tag === "needsHoles") {
    return needsHolesResult(castingState, input.subject, [
      selectedInvocation.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selectedInvocation.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      selectedInvocation.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const invocationForResolution = selectedInvocation.invocation;
  const metamagicApplicationsForResolution =
    spellProcedureAcceptsMetamagicApplications(invocation.procedure)
      ? invocationAdmission.applications
      : options.metamagicApplications;
  if (
    invocationForResolution.procedure === "spatialMeleeSpellAttackProxy" &&
    fillSet.spatialMeleeSpellAttackProxyPosition === undefined
  ) {
    return needsHolesResult(castingState, input.subject, [
      spatialMeleeSpellAttackProxyPositionHole(invocationForResolution),
    ]);
  }
  const spatialMeleeSpellAttackProxyPosition =
    invocationForResolution.procedure === "spatialMeleeSpellAttackProxy"
      ? fillSet.spatialMeleeSpellAttackProxyPosition
      : undefined;
  const spatialMeleeSpellAttackProxyPositionError =
    spatialMeleeSpellAttackProxyPosition === undefined ||
    invocationForResolution.procedure !== "spatialMeleeSpellAttackProxy"
      ? null
      : spatialMeleeSpellAttackProxyPositionInvalidReason(
          spatialMeleeSpellAttackProxyPosition,
          invocationForResolution,
        );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spatialMeleeSpellAttackProxyPositionError !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      spatialMeleeSpellAttackProxyPositionError,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (fillSet.targetId == null && fillSet.objectTarget === undefined) {
    return resolveSpellAttackWithoutTarget({
      act: input,
      castingState,
      invocation: invocationForResolution,
      fillSet,
      actionCostOverride: options.actionCostOverride,
      metamagicApplications: metamagicApplicationsForResolution,
    });
  }
  const objectTarget = fillSet.objectTarget;
  if (objectTarget !== undefined) {
    /* v8 ignore start -- @preserve -- Object-target spell attack profiles are admitted only through the Action subject lane. */

    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      (invocationForResolution.procedure !== "heldLightHurl" &&
        invocationForResolution.procedure !== "spellAttackDamage") ||
      invocationForResolution.targeting.kind !== "singleCreatureOrObject"
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Object target fill does not match this spell act.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return resolveDirectCastObjectTarget({
      input: { ...lane.input, state: castingState },
      actorId: subject.actorId,
      invocation: invocationForResolution,
      fillSet: { ...fillSet, objectTarget },
      ...optionalProperty("actionCostOverride", options.actionCostOverride),
      ...optionalProperty(
        "metamagicApplications",
        metamagicApplicationsForResolution,
      ),
    });
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.targetId == null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Spell target fill did not select a target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const target = castingState.combatants.get(fillSet.targetId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (target == null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Spell target must be a combatant within the selected spell's supported range.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spatialProxyRepeatTargetingError =
    spatialMeleeSpellAttackProxyRepeatTargetingInvalidReason(
      invocationForResolution,
      target.combatantId,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spatialProxyRepeatTargetingError !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      spatialProxyRepeatTargetingError,
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellTargetLegalityOptions: SpellTargetLegalityOptions =
    spatialMeleeSpellAttackProxyPosition === undefined
      ? {}
      : {
          spatialMeleeSpellAttackProxyPositionId:
            spatialMeleeSpellAttackProxyPosition.positionId,
        };
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  const targetAdmission = spellTargetAdmission(
    input.state,
    subject.actorId,
    target.combatantId,
    invocationForResolution,
    fillSet.targetSpatialFacts,
    spellTargetLegalityOptions,
  );
  if (targetAdmission === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      spellTargetRefusal(
        "Spell target must be a combatant within the selected spell's supported range.",
        input.state,
        subject.actorId,
        target.combatantId,
        invocationForResolution,
        fillSet.targetSpatialFacts,
        spellTargetLegalityOptions,
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    spatialMeleeSpellAttackProxyPosition !== undefined &&
    !fillSet.targetSpatialFacts.some(
      (fact) =>
        fact.kind === "spatialMeleeSpellAttackProxyTargetWithinReach" &&
        fact.casterId === subject.actorId &&
        fact.targetId === target.combatantId &&
        fact.sourceProcedureRef ===
          invocationForResolution.sourceProcedureRef &&
        fact.forcePositionId ===
          spatialMeleeSpellAttackProxyPosition.positionId,
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "spatial melee spell-attack proxy target adjacency must match the selected force position.",
    );
  }
  /* v8 ignore stop -- @preserve */

  if (isSupportedDamageSpellInvocation(invocationForResolution)) {
    const originalTargetHole = spellTargetHole(
      castingState,
      subject.actorId,
      invocationForResolution,
    );
    const interdictionCheck = targetingSaveInterdictionCheck({
      state: castingState,
      triggeringProcedureRef: invocationForResolution.sourceProcedureRef,
      triggeringCombatantId: subject.actorId,
      wardedCombatantId: target.combatantId,
      triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
      ...spellTargetInterdictionRequests(originalTargetHole),
      replacementTargetKind: "attackRoll",
      fills: input.fills,
    });
    if (interdictionCheck.tag === "needsHoles") {
      return needsHolesResult(castingState, input.subject, [
        interdictionCheck.hole,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (interdictionCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        interdictionCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (interdictionCheck.tag === "lost") {
      return spendSpellActResolutionResources({
        state: castingState,
        actorId: subject.actorId,
        invocation: invocationForResolution,
        errorState: input.state,
        ...optionalProperty("actionCostOverride", options.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          metamagicApplicationsForResolution,
        ),
        ...optionalProperty(
          "spatialMeleeSpellAttackProxyPosition",
          spatialMeleeSpellAttackProxyPosition,
        ),
      });
    }
    if (interdictionCheck.tag === "newTarget") {
      const replacementTarget = input.state.combatants.get(
        interdictionCheck.targetId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        replacementTarget === undefined ||
        !spellTargetIsLegal(
          input.state,
          subject.actorId,
          replacementTarget.combatantId,
          invocationForResolution,
          interdictionCheck.spatialFacts,
          spatialMeleeSpellAttackProxyPosition === undefined
            ? {}
            : {
                spatialMeleeSpellAttackProxyPositionId:
                  spatialMeleeSpellAttackProxyPosition.positionId,
              },
        )
      ) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.state,
          "invalidFill",
          spellTargetRefusal(
            "attack-redirection ward replacement spell target must be legal for the selected spell.",
            input.state,
            subject.actorId,
            interdictionCheck.targetId,
            invocationForResolution,
            interdictionCheck.spatialFacts,
            spellTargetLegalityOptions,
          ),
        );
      }
      /* v8 ignore stop -- @preserve */
      const originalTargetFill = input.fills.find(
        (
          fill,
        ): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
          fill.kind === "targetChoice" && fill.value === target.combatantId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (originalTargetFill === undefined) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.state,
          "invalidFill",
          "attack-redirection ward replacement requires the original spell target fill.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const replacementTargetFill =
        targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
          fill: originalTargetFill,
          replacement: interdictionCheck,
        });

      return resolveSpellActBody(
        {
          ...input,
          fills: fillsWithMovedTarget({
            fills: input.fills,
            originalFill: originalTargetFill,
            movedFill: replacementTargetFill,
          }),
        },
        executionRegistry,
        options,
        redirectReplies,
      );
    }
  }

  const spellAttackCastingState =
    siphoningInitialCast &&
    !siphoningCastCommitAlreadyApplied &&
    castingState.combatants.get(subject.actorId)?.concentration != null
      ? breakBattleConcentration(castingState, subject.actorId)
      : castingState;
  const spellCastReactionWindow =
    !siphoningCastCommitAlreadyApplied &&
    spellInvocationIsSpellcasting(invocationForResolution)
      ? maybeOpenSpellCastInterruptWindow(
          spellAttackCastingState,
          spellCastInterruptFrame({
            casterId: subject.actorId,
            invocation: invocationForResolution,
            targetIds: [target.combatantId],
            reactionSpellTargetFacts: fillSet.reactionSpellTargetFacts,
            castingResource: Option.getOrElse(
              longCastingCompletionResource(
                castingState,
                subject.actorId,
                invocationForResolution,
              ),
              () =>
                spellCastingTimeResourceForSpellCast({
                  invocation: invocationForResolution,
                  ...optionalProperty(
                    "actionCostOverride",
                    options.actionCostOverride,
                  ),
                }),
            ),
            ...spellCastMetamagicApplicationsInput(
              metamagicApplicationsForResolution ?? [],
            ),
            continuation: spellReplayContinuation(input),
          }),
          input,
        )
      : null;
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  const paidSeekingApplication =
    paidSiphoningCast?.paidMetamagicApplications.find(
      (application) => application.effectKind === SEEKING_METAMAGIC_EFFECT_KIND,
    );
  const spellDamageContext = (():
    | BattleResolutionResult
    | SpellDamageResolutionContext => {
    const targetArmorClass = armorClassAgainstAttack(
      input.state,
      target,
      targetAdmission.cover,
    );
    const initialAttackRoll = resolveInitialSpellAttackRoll({
      ...optionalProperty("battleObserverSenses", input.battleObserverSenses),
      replayingAcceptedOpeningRoll:
        input.handledInterruptTrigger === "attackHit",
      castingState: spellAttackCastingState,
      errorState: input.state,
      subject: input.subject,
      actorId: subject.actorId,
      target,
      invocation: invocationForResolution,
      fillSet,
      targetArmorClass,
      ...optionalProperty(
        "seekingSpell",
        spellAttackSeekingAdmission(
          repeatSiphoningAttack,
          metamagicApplicationsForResolution,
          paidSeekingApplication,
        ),
      ),
    });
    if (initialAttackRoll.tag === "result") {
      return initialAttackRoll.result;
    }
    const attackRoll = initialAttackRoll.attackRoll;
    const metamagicApplicationsForDamageAndSpend =
      spellAttackMetamagicAfterSeeking(
        initialAttackRoll,
        metamagicApplicationsForResolution,
        paidSeekingApplication,
      );
    const effectiveAttackRoll = initialAttackRoll.effectiveAttackRoll;
    const ordinaryHit = spellAttackRollHits(
      target,
      effectiveAttackRoll,
      targetArmorClass,
    );
    const missToHitReplacement = selectedAttackRollMissToHitReplacement({
      state: spellAttackCastingState,
      subject: input.subject,
      attackerId: subject.actorId,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
      ordinaryHit,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    const missToHitReplacementIssue = spellMissToHitReplacementIssue(
      attackRoll.missToHitReplacementProcedureRef,
      missToHitReplacement,
      ordinaryHit,
    );
    if (missToHitReplacementIssue !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        missToHitReplacementIssue,
      );
    }
    /* v8 ignore stop -- @preserve */
    const hit = ordinaryHit || missToHitReplacement !== null;
    const potentCantripMiss =
      !hit &&
      potentCantripAppliesToMissedSpellAttack({
        actor: spellAttackCastingState.combatants.get(subject.actorId),
        invocation: invocationForResolution,
        target,
      });
    const critical = spellAttackRollHitIsCritical({
      battle: spellAttackCastingState,
      roll: effectiveAttackRoll,
      hit,
      attackerId: subject.actorId,
      target,
      invocation: invocationForResolution,
      targetSpatialFacts: fillSet.targetSpatialFacts,
    });
    const attackRollState = stateAfterSpellAttackRollMadeForInvocation(
      spellAttackCastingState,
      subject.actorId,
      invocationForResolution,
    );
    const attackRolledState = recordAttackRollMissToHitReplacementUsed(
      consumeHelpAttackForAttackRoll(
        recordAttackRollOngoingFeatures(
          battleStateAfterAttackRollAfterRollUses(
            attackRollState,
            initialAttackRoll.afterRollUses,
          ),
          subject.actorId,
          target.combatantId,
          initialAttackRoll.activation,
          fillSet.targetRelationshipFacts,
          hit,
        ),
        subject.actorId,
        target.combatantId,
      ),
      subject.actorId,
      missToHitReplacement,
      {
        subject: input.subject,
        targetId: target.combatantId,
        attackRoll: effectiveAttackRoll,
      },
    );
    const attackRolledStateWithSpatialMeleeSpellAttackProxyCast = hit
      ? stateAfterSpatialMeleeSpellAttackProxyCastProxyCreatedBeforeImmediateAttack(
          {
            state: attackRolledState,
            actorId: subject.actorId,
            invocation: invocationForResolution,
            errorState: input.state,
            ...optionalProperty(
              "actionCostOverride",
              options.actionCostOverride,
            ),
            ...optionalProperty(
              "metamagicApplications",
              metamagicApplicationsForDamageAndSpend,
            ),
            ...optionalProperty(
              "spatialMeleeSpellAttackProxyPosition",
              spatialMeleeSpellAttackProxyPosition,
            ),
            commitAlreadyApplied: spatialProxyCommitAlreadyApplied,
          },
        )
      : {
          tag: "resolved" as const,
          state: attackRolledState,
          snapshot: snapshotBattle(attackRolledState),
        };
    /* v8 ignore start -- @preserve -- Availability is checked before attack resolution; intervening attack-roll reducers do not spend or remove the slot or Bonus Action, so this defensive resource result is unreachable for an admitted replay. */
    if (
      attackRolledStateWithSpatialMeleeSpellAttackProxyCast.tag !== "resolved"
    ) {
      return attackRolledStateWithSpatialMeleeSpellAttackProxyCast;
    }
    /* v8 ignore stop -- @preserve */
    const siphoningCastCommit = commitSiphoningCastBeforeAttackHit(
      siphoningInitialCast && !siphoningCastCommitAlreadyApplied,
      {
        state: attackRolledStateWithSpatialMeleeSpellAttackProxyCast.state,
        actorId: subject.actorId,
        invocation: invocationForResolution,
        errorState: input.state,
        ...optionalProperty("actionCostOverride", options.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          metamagicApplicationsForDamageAndSpend,
        ),
      },
    );
    if (siphoningCastCommit.tag === "invalid") return siphoningCastCommit;
    const attackRolledStateBeforeHitContinuations = siphoningCastCommit.state;
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      duplicateHitInterceptionRollIsUnasked({
        hit,
        hitReactionsAreDone: input.handledInterruptTrigger === "attackHit",
        roll: fillSet.duplicateHitInterceptionRoll,
      })
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "duplicate-hit interception duplicate roll is only valid after an attack-roll hit.",
      );
    }
    /* v8 ignore stop -- @preserve */
    // A hit on the target can push it; one on a duplicate can't.
    const targetPush = cantripHitPushOfferFor({
      invocation: invocationForResolution,
      casterId: subject.actorId,
      targetId: target.combatantId,
      targetSpatialFacts: fillSet.targetSpatialFacts,
    });
    const resolveHitUses = (
      state: typeof attackRolledStateBeforeHitContinuations,
      meleeHit: MeleeHitOnCreature | null,
      criticalHit: boolean,
      push: typeof targetPush | NoPush,
    ) =>
      resolveAnyAttackHitUsesForSubject({
        state,
        meleeHit,
        beforeDuplicateDestroyed: attackRolledStateBeforeHitContinuations,
        subject: input.subject,
        invalidFillState: attackRolledStateBeforeHitContinuations,
        actorId: subject.actorId,
        attackRollHoleId: ATTACK_ROLL_HOLE_ID,
        hit,
        criticalHit,
        fills: fillSet.triggeredUseFills,
        ...push,
      });
    if (hit) {
      const duplicateInterceptionAttacker =
        attackRolledStateBeforeHitContinuations.combatants.get(subject.actorId);
      /* v8 ignore start -- @preserve -- Attack-roll state reducers preserve the admitted caster combatant; removal would require a reducer contract change. */
      if (duplicateInterceptionAttacker === undefined) {
        return invalidResult(
          input.state,
          "missingCombatant",
          "Spell attack actor is no longer in this battle.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const duplicateInterceptionCheck = duplicateHitInterceptionCheck({
        state: attackRolledStateBeforeHitContinuations,
        attacker: duplicateInterceptionAttacker,
        target:
          attackRolledStateBeforeHitContinuations.combatants.get(
            target.combatantId,
          ) ?? target,
        attackerSenses: combatantSenses(
          attackRolledStateBeforeHitContinuations,
          subject.actorId,
          input.battleObserverSenses,
        ),
        triggeringAttackRollHoleId: ATTACK_ROLL_HOLE_ID,
        fill: fillSet.duplicateHitInterceptionRoll,
      });
      if (duplicateInterceptionCheck.tag === "needsHoles") {
        return needsHolesResult(
          attackRolledStateBeforeHitContinuations,
          input.subject,
          [duplicateInterceptionCheck.hole],
        );
      }
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (duplicateInterceptionCheck.tag === "invalid") {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.state,
          "invalidFill",
          duplicateInterceptionCheck.message,
        );
      }
      /* v8 ignore stop -- @preserve */
      if (duplicateInterceptionCheck.tag === "hitDuplicate") {
        /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
        if (spellAttackPostDuplicateHitInterceptionFillsArePresent(fillSet)) {
          /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
          return invalidResult(
            input.state,
            "invalidFill",
            "Spell attack damage and after-hit fills are not valid when duplicate-hit interception redirects the hit to a duplicate.",
          );
        }
        /* v8 ignore stop -- @preserve */
        return Match.value(
          resolveHitUses(
            duplicateInterceptionCheck.state,
            null,
            // The duplicate has none of the target's conditions.
            attackRollIsCriticalHit(effectiveAttackRoll),
            NO_PUSH,
          ),
        ).pipe(
          Match.when({ tag: "result" }, ({ result }) => result),
          Match.when({ tag: "ok" }, ({ state }) => {
            if (
              siphoningInitialCast ||
              invocationForResolution.procedure ===
                "spatialMeleeSpellAttackProxy"
            ) {
              return {
                tag: "resolved" as const,
                state,
                snapshot: snapshotBattle(state),
              };
            }
            return spendSpellActResolutionResources({
              state,
              actorId: subject.actorId,
              invocation: invocationForResolution,
              errorState: input.state,
              ...optionalProperty(
                "actionCostOverride",
                options.actionCostOverride,
              ),
              ...optionalProperty(
                "metamagicApplications",
                metamagicApplicationsForDamageAndSpend,
              ),
              ...optionalProperty(
                "spatialMeleeSpellAttackProxyPosition",
                spatialMeleeSpellAttackProxyPosition,
              ),
            });
          }),
          Match.exhaustive,
        );
      }
    }
    const targetDamage = spellHitTargetDamageRiders({
      resolution: input,
      state: attackRolledStateBeforeHitContinuations,
      attackerId: subject.actorId,
      targetId: target.combatantId,
      hit,
      attackKey: SINGLE_ATTACK_KEY,
    });
    if (targetDamage.tag === "result") return targetDamage.result;
    const spellTargetDamageRiders = targetDamage.riders;
    if (hit && input.handledInterruptTrigger !== "attackHit") {
      const attackHitDamageTypes = isSupportedDamageSpellInvocation(
        invocationForResolution,
      )
        ? spellDamageTypes(
            transmutedSpellDamageInvocation(
              invocationForResolution,
              metamagicApplicationsForDamageAndSpend,
            ),
          )
        : spellDamageTypes(invocationForResolution);
      const reactionWindow = maybeOpenAttackHitReactionWindow({
        stateBeforeRoll: input.state,
        stateAfterRoll: attackRolledStateBeforeHitContinuations,
        frame: {
          trigger: "attackHit",
          attackRollHoleId: ATTACK_ROLL_HOLE_ID,
          attackRollDependentFillHoleIds: input.fills
            .filter(
              (fill) =>
                (fill.kind === "rolledDice" &&
                  !isDuplicateHitInterceptionDuplicateRollFill(fill)) ||
                fill.kind === "concentrationSavingThrow",
            )
            .map((fill) => fill.holeId),
          attackerId: subject.actorId,
          targetId: target.combatantId,
          attackRoll: effectiveAttackRoll,
          attackKind: spellAttackKindForRedirect(
            invocationForResolution.attackKind,
          ),
          attackOutcomeFacts: spellAttackOutcomeFacts(
            attackRolledStateBeforeHitContinuations,
            subject.actorId,
            invocationForResolution.attackKind,
          ),
          damageTypes: [
            ...new Set([
              ...attackHitDamageTypes,
              ...spellTargetDamageRiders.map(
                (rider) => rider.damage.damageType,
              ),
            ]),
          ],
          continuation: spellAttackHitReplayContinuation(
            input,
            invocationForResolution,
            siphoningInitialCast,
            metamagicApplicationsForDamageAndSpend,
          ),
        },
        handledInterruptTrigger: input.handledInterruptTrigger,
        battleObserverSenses: input.battleObserverSenses,
      });
      if (reactionWindow !== null) {
        return reactionWindow;
      }
    }
    const hitUses = resolveHitUses(
      attackRolledStateBeforeHitContinuations,
      spellAttackMeleeHit({
        attackKind: invocationForResolution.attackKind,
        casterId: subject.actorId,
        targetId: target.combatantId,
        targetSpatialFacts: fillSet.targetSpatialFacts,
      }),
      critical,
      targetPush,
    );
    if (hitUses.tag === "result") return hitUses.result;
    const spellResolutionState = hitUses.state;
    const spellAttackHalfInitialMiss =
      !hit &&
      invocationForResolution.procedure === "spellAttackDamage" &&
      invocationForResolution.missDamage === "halfInitialOnly";
    if (fillSet.damageRoll == null) {
      if (hit || potentCantripMiss || spellAttackHalfInitialMiss) {
        const requestedDamageInvocation = transmutedSpellDamageInvocation(
          invocationForResolution,
          metamagicApplicationsForDamageAndSpend,
        );
        return needsHolesResult(spellResolutionState, input.subject, [
          spellDamageHoleWithEmpoweredOption(
            spellResolutionState,
            subject.actorId,
            {
              ...requestedDamageInvocation,
              sourceProcedureRef: invocationForResolution.sourceProcedureRef,
            },
            hit && critical,
            metamagicApplicationsForDamageAndSpend ?? [],
            spellTargetDamageRiders,
            siphoningInitialCast,
          ),
        ]);
      }
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (spellDamageOnlyFillsReceived(fillSet)) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.state,
          "invalidFill",
          "Spell damage can only be filled after a hit.",
        );
      }
      /* v8 ignore stop -- @preserve */
      if (siphoningInitialCast) {
        return {
          tag: "resolved",
          state: spellResolutionState,
          snapshot: snapshotBattle(spellResolutionState),
        };
      }
      return invocationForResolution.procedure ===
        "spatialMeleeSpellAttackProxy"
        ? stateAfterSpatialMeleeSpellAttackProxyCastProxyCreatedBeforeImmediateAttack(
            {
              state: attackRolledState,
              actorId: subject.actorId,
              invocation: invocationForResolution,
              errorState: input.state,
              ...optionalProperty(
                "actionCostOverride",
                options.actionCostOverride,
              ),
              ...optionalProperty(
                "metamagicApplications",
                metamagicApplicationsForDamageAndSpend,
              ),
              ...optionalProperty(
                "spatialMeleeSpellAttackProxyPosition",
                spatialMeleeSpellAttackProxyPosition,
              ),
              commitAlreadyApplied: spatialProxyCommitAlreadyApplied,
            },
          )
        : spendSpellActResolutionResources({
            state: attackRolledState,
            actorId: subject.actorId,
            invocation: invocationForResolution,
            errorState: input.state,
            ...optionalProperty(
              "actionCostOverride",
              options.actionCostOverride,
            ),
            ...optionalProperty(
              "metamagicApplications",
              metamagicApplicationsForDamageAndSpend,
            ),
            ...optionalProperty(
              "spatialMeleeSpellAttackProxyPosition",
              spatialMeleeSpellAttackProxyPosition,
            ),
          });
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!hit && !potentCantripMiss && !spellAttackHalfInitialMiss) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Spell damage can only be filled after a hit.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "damageContext" as const,
      spellResolutionState,
      shovePushes: hitUses.shovePushes,
      metamagicApplicationsForDamageAndSpend,
      damageRoll: fillSet.damageRoll,
      attackOutcome: hit
        ? {
            tag: "spellAttackHit" as const,
            critical,
            targetDamageRiders: spellTargetDamageRiders,
          }
        : {
            tag: "spellAttackMissWithDamage" as const,
            targetDamageRiders: spellTargetDamageRiders,
          },
    };
  })();
  if (spellDamageContext.tag !== "damageContext") {
    return spellDamageContext;
  }
  const {
    spellResolutionState,
    metamagicApplicationsForDamageAndSpend,
    damageRoll,
    attackOutcome,
  } = spellDamageContext;
  const spellAttackHitOutcome =
    attackOutcome.tag === "spellAttackHit" ? attackOutcome : null;
  const spellAttackHit = spellAttackHitOutcome !== null;
  const critical = spellAttackHitOutcome?.critical ?? false;
  const hitTargetDamageRiders = attackOutcome.targetDamageRiders;

  const damageInvocation = transmutedSpellDamageInvocation(
    invocationForResolution,
    metamagicApplicationsForDamageAndSpend,
  );
  const spellDamageBaseStateResult = spellAttackHit
    ? {
        tag: "resolved" as const,
        state: spellResolutionState,
        snapshot: snapshotBattle(spellResolutionState),
      }
    : stateAfterSpatialMeleeSpellAttackProxyCastProxyCreatedBeforeImmediateAttack(
        {
          state: spellResolutionState,
          actorId: subject.actorId,
          invocation: invocationForResolution,
          errorState: input.state,
          ...optionalProperty(
            "spatialMeleeSpellAttackProxyPosition",
            spatialMeleeSpellAttackProxyPosition,
          ),
        },
      );
  /* v8 ignore start -- @preserve -- A hit path has already committed this exact force position and the reducer is idempotent; a miss path reaches this reducer exactly once after the admission resource proof. */
  if (spellDamageBaseStateResult.tag !== "resolved") {
    return spellDamageBaseStateResult;
  }
  /* v8 ignore stop -- @preserve */
  const spellDamageBaseState = spellDamageBaseStateResult.state;
  const targetBeforeDamage =
    spellDamageBaseState.combatants.get(target.combatantId) ?? target;
  const spellDamageResult =
    !spellAttackHit &&
    invocationForResolution.procedure === "spellAttackDamage" &&
    invocationForResolution.missDamage === "halfInitialOnly"
      ? "half"
      : !spellAttackHit &&
          potentCantripAppliesToMissedSpellAttack({
            actor: castingState.combatants.get(subject.actorId),
            invocation: invocationForResolution,
            target,
          })
        ? "half"
        : "full";
  const originalDamageValidation = validateSpellDamageFill(
    damageRoll,
    damageInvocation,
    spellAttackHit && critical,
    hitTargetDamageRiders,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (originalDamageValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", originalDamageValidation);
  }
  /* v8 ignore stop -- @preserve */
  if (repeatSiphoningAttack && damageRoll.spellDamageReroll !== undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "A repeat spell effect attack does not admit a Metamagic damage reroll.",
    );
  }
  const spellDamageCaster = spellDamageBaseState.combatants.get(
    subject.actorId,
  );
  const spellDamageMetamagicOptionsPerSpell = metamagicOptionsPerSpell(
    spellDamageBaseState,
    spellDamageCaster,
  );
  const abilityModifierAdditions = spellAttackDamageRollOptionsResolution({
    empoweredRerollIssue: empoweredSpellDamageRerollValidationIssue({
      actor: spellDamageCaster,
      optionsPerSpell: spellDamageMetamagicOptionsPerSpell,
      invocation: damageInvocation,
      damageRoll,
      castApplications: metamagicApplicationsForDamageAndSpend ?? [],
      castApplicationsAlreadyPaid: siphoningInitialCast,
    }),
    offered: castOrRepeatedSpellAttackDamageRollAbilityModifierOptions(
      spellDamageBaseState,
      subject.actorId,
      damageInvocation,
    ),
    damageRoll,
    riderOptions: spellAttackRiderDamageRollAbilityModifierOptions(
      spellDamageBaseState,
      spellOwnDamageGroupCount(damageInvocation),
      hitTargetDamageRiders,
    ),
  });
  if (abilityModifierAdditions.tag === "invalid") {
    return invalidResult(
      input.state,
      "invalidFill",
      abilityModifierAdditions.message,
    );
  }
  const empoweredApplication =
    damageRoll.spellDamageReroll?.kind === "reroll"
      ? empoweredSpellRerollApplicationForDamageRoll({
          actor: spellDamageCaster,
          optionsPerSpell: spellDamageMetamagicOptionsPerSpell,
          damageRoll,
          castApplications: metamagicApplicationsForDamageAndSpend ?? [],
          castApplicationsAlreadyPaid: siphoningInitialCast,
        })
      : null;
  const metamagicApplicationsAfterEmpowered =
    empoweredApplication !== null && typeof empoweredApplication !== "string"
      ? [
          ...(metamagicApplicationsForDamageAndSpend ?? []),
          empoweredApplication,
        ]
      : metamagicApplicationsForDamageAndSpend;
  const effectiveDamageRoll = effectiveEmpoweredSpellDamageRoll(damageRoll);
  const effectiveDamageValidation =
    effectiveDamageRoll === damageRoll
      ? null
      : validateSpellDamageFill(
          effectiveDamageRoll,
          damageInvocation,
          spellAttackHit && critical,
          hitTargetDamageRiders,
        );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (effectiveDamageValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", effectiveDamageValidation);
  }
  /* v8 ignore stop -- @preserve */
  const modifiedDamageInvocation = spellDamageWithRollAbilityModifiers(
    damageInvocation,
    abilityModifierAdditions.additions,
  );
  // The riders with their castings' modifiers added: their damage, where the
  // hole's riders stay as discovered.
  const spellTargetDamageRiders = spellTargetDamageRidersWithAbilityModifiers(
    spellOwnDamageGroupCount(damageInvocation),
    hitTargetDamageRiders,
    abilityModifierAdditions.additions,
  );
  const spellDamageByType = spellDamageByTypeForTarget(
    spellDamageBaseState,
    modifiedDamageInvocation,
    effectiveDamageRoll,
    spellDamageResult,
    spellTargetDamageRiders,
    spellAttackHit && critical,
  );
  const damageSource = spellDamageBaseState.combatants.get(subject.actorId);
  const redirectPenaltyRolls =
    invocation.procedure === "spellAttackDamage"
      ? redirectSourceDamageRollPenaltyRolls(
          fillSet.sourceDamageRollPenaltyRolls,
        )
      : [];
  const primaryPenaltyRolls = fillSet.sourceDamageRollPenaltyRolls.filter(
    (roll) => !redirectPenaltyRolls.includes(roll),
  );
  const expectedSourcePenaltyHole =
    sourceDamageRollPenaltyRollHoleForDamageRoll(
      damageSource,
      spellDamageByType,
      effectiveDamageRoll.holeId,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      primaryPenaltyRolls,
      expectedSourcePenaltyHole === null ? [] : [expectedSourcePenaltyHole],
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
  const sourceDamageRollPenaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    primaryPenaltyRolls,
    damageSource,
    spellDamageByType,
    effectiveDamageRoll.holeId,
  );
  const spellReduction = spellAttackDamageAfterLoweringDice({
    damageSource,
    target: targetBeforeDamage,
    spellDamageByType,
    damageRollHoleId: effectiveDamageRoll.holeId,
    sourceDamageRollPenaltyRoll,
    spellDamageReductionRolls: fillSet.spellDamageReductionRolls,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit: spellAttackHit,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions,
    laterDamageChecksTheRest: true,
  });
  if (spellReduction.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", spellReduction.message);
  }
  if (spellReduction.tag === "needsHoles") {
    return needsHolesResult(spellDamageBaseState, input.subject, [
      ...spellReduction.holes,
    ]);
  }
  const redirect = (() => {
    if (invocation.procedure !== "spellAttackDamage")
      return {
        tag: "ok" as const,
        state: spellDamageBaseState,
        damageRepeatSaveHoleIds: [],
      };
    const pendingReductions = spellAttackHit
      ? (input.pendingAttackDamageReductions ?? []).filter(
          (reduction) =>
            reduction.attackRollHoleId === ATTACK_ROLL_HOLE_ID &&
            reduction.targetId === target.combatantId,
        )
      : [];
    const redirectReductionRolls = fillSet.spellDamageReductionRolls.filter(
      (roll) => roll !== spellReduction.roll,
    );
    if (redirectReductionRolls.length > 1)
      return {
        tag: "invalid" as const,
        message:
          "Spell damage reduction roll does not match a damage question.",
      };
    return redirectReplies.resolve({
      state: spellDamageBaseState,
      reductions: pendingReductions,
      originalDamageEvent: {
        kind: "rolledDamage",
        damageRollByType: damageAmountByTypeMapEntries(
          spellReduction.sourcePenaltyDamageByType,
        ),
      },
      reducedDamageBeforeTargetAdjustments:
        attackDamageEventAmountBeforeTargetAdjustments({
          kind: "rolledDamage",
          damageRollByType: damageAmountByTypeMapEntries(
            spellReduction.damageByType,
          ),
        }),
      redirectDamageType:
        fillSet.attackDamageReductionRedirectDamageType?.value,
      redirectDecision: fillSet.attackDamageReductionRedirectDecision,
      redirectTarget: fillSet.attackDamageReductionRedirectTarget,
      redirectSave: fillSet.attackDamageReductionRedirectSave,
      redirectDamage: fillSet.attackDamageReductionRedirectDamage,
      redirectLoweringDice: {
        penalty: redirectPenaltyRolls,
        reduction: redirectReductionRolls[0],
      },
      saveGatedConditionWithRepeatDamageRepeatSaves:
        fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageRelationshipDecisions: fillSet.damageRelationshipDecisions,
      battleObserverSenses: input.battleObserverSenses,
    });
  })();
  if ("message" in redirect)
    return invalidResult(
      input.state,
      redirectRejectionReasons[redirect.tag],
      redirect.message,
    );
  if (redirect.tag === "needsHoles")
    return needsHolesResult(
      spellDamageBaseState,
      input.subject,
      redirect.holes,
    );
  const redirectedDamageState = redirect.state;
  const redirectRepeatSaveHoleIds = new Set(redirect.damageRepeatSaveHoleIds);
  const primaryRepeatSaves =
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.filter(
      (fill) => !redirectRepeatSaveHoleIds.has(fill.holeId),
    );
  const linkedDamageType = siphoningLinkedDamageType(damageInvocation);
  const linkedDamage =
    linkedDamageType === undefined
      ? undefined
      : damageTakenWithLinkedAmount(
          redirectedDamageState,
          spellReduction.target,
          spellReduction.damageByType,
          linkedDamageType,
        );
  const preparedDamage =
    linkedDamage?.taken ??
    damageTakenByTarget(
      redirectedDamageState,
      spellReduction.target,
      spellReduction.damageByType,
    );
  const spellDamageAmount = preparedDamage.damageAmount;
  const concentrationSave = concentrationSavingThrowHole(
    redirectedDamageState,
    spellReduction.target,
    spellDamageAmount,
  );
  const concentrationFill =
    concentrationSave === null
      ? undefined
      : concentrationSavingThrowFillFor(
          fillSet.concentrationSavingThrows,
          concentrationSave,
        );
  const concentrationSaveCheck =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state: redirectedDamageState,
      target: spellReduction.target,
      damageAmount: spellDamageAmount,
      fills: fillSet.concentrationSavingThrows,
    });
  if (concentrationSaveCheck.tag === "needsHoles") {
    return needsHolesResult(spellDamageBaseState, input.subject, [
      ...concentrationSaveCheck.holes,
    ]);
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
  const damageDispositionHole = zeroHitPointReplacementDispositionHole({
    state: redirectedDamageState,
    damageSourceId: subject.actorId,
    target: spellReduction.target,
    damageAmount: spellDamageAmount,
  });
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHole === null ? [] : [damageDispositionHole],
    fills: fillSet.damageDispositions,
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
  if (
    damageDispositionHole !== null &&
    damageDispositionFillFor(
      fillSet.damageDispositions,
      damageDispositionHole,
    ) === undefined
  ) {
    return needsHolesResult(spellDamageBaseState, input.subject, [
      damageDispositionHole,
    ]);
  }
  const stagedConditionSaveCheck =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: redirectedDamageState,
      target: spellReduction.target,
      damageAmount: spellDamageAmount,
      fills: primaryRepeatSaves,
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
        damageRoll.holeId,
      ),
    });
  if (stagedConditionSaveCheck.tag === "needsHoles") {
    return needsHolesResult(spellDamageBaseState, input.subject, [
      ...stagedConditionSaveCheck.holes,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (stagedConditionSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      stagedConditionSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDisposition = damageDispositionForTarget(
    damageDispositionHole === null ? [] : [damageDispositionHole],
    fillSet.damageDispositions,
    target.combatantId,
  );
  const damageContext = {
    concentrationSavingThrow: concentrationFill,
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      fillSet.concentrationSavingThrows,
    damageDisposition,
    saveGatedConditionDamageRepeatSave: {
      kind: "repeatSave",
      fills: primaryRepeatSaves,
      occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
        damageRoll.holeId,
      ),
    },
    damageSourceId: subject.actorId,
    spatialFacts: fillSet.targetSpatialFacts,
  } satisfies Parameters<typeof resolvedSpellDamageApplication>[3];
  const settleMarkedDamage =
    options.kind === "sharedSpellAttackDamage"
      ? options.settleMarkedDamage
      : undefined;
  const application = redirectedDamageState.combatants.has(target.combatantId)
    ? resolvedSpellDamageApplication(
        redirectedDamageState,
        {
          targetId: target.combatantId,
          ...preparedDamage,
          spellDamageReductionConsumption: spellReduction.consumption,
        },
        spellAttackHit && critical,
        damageContext,
      )
    : undefined;
  const applied = ((): ReturnType<typeof settleAttributedCreatureDamage> => {
    if (application === undefined) {
      return { tag: "settled", state: redirectedDamageState, consumed: 0 };
    }
    if (settleMarkedDamage !== undefined) {
      return settleMarkedDamage(
        { ...application, damageSourceId: subject.actorId },
        damageRoll.holeId,
      );
    } else {
      const damage = resolveDamageRelationshipApplication({
        application,
        damageEventHoleId: damageRoll.holeId,
        fills: input.fills,
      });
      return damage.tag === "ok"
        ? {
            tag: "settled",
            state: damage.state,
            consumed: 0,
            consumedRelationships: damage.consumedFills,
          }
        : damage;
    }
  })();
  if (applied.tag === "invalid")
    return invalidResult(input.state, "invalidFill", applied.message);
  if (applied.tag === "needsHoles")
    return needsHolesResult(input.state, subject, applied.holes);
  const damaged =
    linkedDamage === undefined
      ? applied.state
      : applyLinkedSpellSelfHealing(applied.state, {
          casterId: subject.actorId,
          dealtDamage: linkedDamage.linked,
        });
  const damagedWithRiderUses =
    stateWithSpellAttackRiderDamageRollAbilityModifierUses(
      damaged,
      spellOwnDamageGroupCount(damageInvocation),
      hitTargetDamageRiders,
      damageRoll,
    );
  const effected = spellAttackHit
    ? applyCreatureSpellAttackHitEffects(
        damagedWithRiderUses,
        subject.actorId,
        target.combatantId,
        invocationForResolution,
      )
    : damagedWithRiderUses;
  const spentResources = siphoningInitialCast
    ? finalizePaidSiphoningSpellHit({
        state: effected,
        errorState: input.state,
        actorId: subject.actorId,
        empoweredApplication,
      })
    : invocationForResolution.procedure === "spatialMeleeSpellAttackProxy"
      ? {
          tag: "resolved" as const,
          state: effected,
          snapshot: snapshotBattle(effected),
        }
      : spendSpellActResolutionResources({
          state: effected,
          actorId: subject.actorId,
          invocation: invocationForResolution,
          errorState: input.state,
          ...optionalProperty("actionCostOverride", options.actionCostOverride),
          ...optionalProperty(
            "metamagicApplications",
            metamagicApplicationsAfterEmpowered,
          ),
          ...optionalProperty(
            "spatialMeleeSpellAttackProxyPosition",
            spatialMeleeSpellAttackProxyPosition,
          ),
        });
  if (spentResources.tag !== "resolved") {
    return spentResources;
  }
  const granted = settleCantripDamageTemporaryHitPoints({
    state: spentResources.state,
    checkpointState: input.state,
    subject: input.subject,
    casterId: subject.actorId,
    procedure: invocationForResolution.procedure,
    spellRuleFacts: invocationForResolution.spellRuleFacts,
    damagedCreatureIds: creaturesDealtDamage([
      { targetId: target.combatantId, damageAmount: spellDamageAmount },
    ]),
    fills: fillSet.cantripDamageTemporaryHitPoints,
  });
  if (granted.tag === "result") return granted.result;
  return openSpellAttackAfterDamageWindow({
    input,
    state: granted.state,
    shovePushes: spellDamageContext.shovePushes,
    primaryEvent: {
      damageSourceId: subject.actorId,
      damagedId: target.combatantId,
      damageAmount: toDamageAmount(spellDamageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: fillSet.targetSpatialFacts,
        damagedId: target.combatantId,
        damageSourceId: subject.actorId,
      }),
      ...distanceAfterCantripPushes({
        casterId: subject.actorId,
        damagedId: target.combatantId,
        facts: fillSet.targetSpatialFacts,
        pushes: spellDamageContext.shovePushes,
      }),
    },
    deferredMarkedSecondary: applied.deferredMarkedSecondary,
  });
}

function spellMissToHitReplacementIssue(
  selectedProcedureRef: BattleProcedureExecutionRef | undefined,
  replacement: ReturnType<typeof selectedAttackRollMissToHitReplacement>,
  ordinaryHit: boolean,
): string | null {
  if (selectedProcedureRef === undefined || replacement !== null) return null;
  return ordinaryHit
    ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
    : "Attack-roll miss-to-hit replacement is not available for this spell attack roll.";
}

function stateAfterSpellAttackRollMadeForInvocation(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleState {
  return invocation.procedure === "spellCreatedHeldObjectAttack"
    ? revealHidden(state, actorId)
    : state;
}

function stateAfterSpatialMeleeSpellAttackProxyCastProxyCreatedBeforeImmediateAttack(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly errorState: BattleState;
  readonly spatialMeleeSpellAttackProxyPosition?: Extract<
    BattleFill,
    { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
  >["value"];
  readonly commitAlreadyApplied?: boolean;
}): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  if (input.invocation.procedure !== "spatialMeleeSpellAttackProxy") {
    return {
      tag: "resolved",
      state: input.state,
      snapshot: snapshotBattle(input.state),
    };
  }
  if (input.commitAlreadyApplied === true) {
    return {
      tag: "resolved",
      state: input.state,
      snapshot: snapshotBattle(input.state),
    };
  }
  return spendSpellActResolutionResources(input);
}

function spatialMeleeSpellAttackProxyCommitCheckpointFor(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleSpatialMeleeSpellAttackProxyCommitCheckpoint | undefined {
  return invocation.procedure === "spatialMeleeSpellAttackProxy"
    ? {
        kind: "spatialMeleeSpellAttackProxyCommitApplied",
        actorId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        operation: invocation.operation,
      }
    : undefined;
}

function spatialMeleeSpellAttackProxyResolutionCommitAlreadyApplied(input: {
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly handledInterruptTrigger: string | undefined;
  readonly checkpoint:
    | BattleSpatialMeleeSpellAttackProxyCommitCheckpoint
    | undefined;
}): boolean {
  return (
    input.handledInterruptTrigger === "attackHit" &&
    input.invocation.procedure === "spatialMeleeSpellAttackProxy" &&
    input.checkpoint?.kind === "spatialMeleeSpellAttackProxyCommitApplied" &&
    input.checkpoint.actorId === input.actorId &&
    input.checkpoint.sourceProcedureRef ===
      input.invocation.sourceProcedureRef &&
    input.checkpoint.operation === input.invocation.operation
  );
}

function spatialMeleeSpellAttackProxyRepeatIsLaterTurn(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "repositionAndAttack";
    }
  >;
}): boolean {
  return (
    input.actorId !== input.invocation.activeEffect.startedOn.actorId ||
    input.state.initiative.round !==
      input.invocation.activeEffect.startedOn.round
  );
}

function spatialMeleeSpellAttackProxyRepeatTargetingInvalidReason(
  invocation: BattleExecutableSpellInvocation,
  targetId: CombatantId,
): string | null {
  if (
    invocation.procedure !== "spatialMeleeSpellAttackProxy" ||
    invocation.operation !== "repositionAndAttack"
  ) {
    return null;
  }
  const repeatTargeting = invocation.repeatTargeting;
  if (repeatTargeting.kind === "unrestricted") {
    return null;
  }
  return repeatTargeting.combatantId === targetId
    ? null
    : "Glyph-stored spatial melee spell-attack proxy repeat attacks must target the triggering creature.";
}

type SpellActResolutionResourceInput = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly errorState: BattleState;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  readonly spatialMeleeSpellAttackProxyPosition?: Extract<
    BattleFill,
    { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
  >["value"];
};

function spendSpellCreatedHeldObjectAttackResolutionResources(
  input: SpellActResolutionResourceInput,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const spellAttackState = battleStateAfterTargetActionEarlyEndForActor(
    input.state,
    input.actorId,
  );
  const spent = spendAction(spellAttackState.currentTurnResources, "magic");
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.errorState,
      "staleSubject",
      "Magic action is no longer available for the current actor.",
    );
  }
  const nextState = {
    ...spellAttackState,
    currentTurnResources: clearPendingAttackRollMissToHitReplacementSelection(
      spent.success,
      input.actorId,
    ),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function spendSpellActResolutionResources(
  input: SpellActResolutionResourceInput,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const spendSpellCast = (invocation: BattleExecutableSpellInvocation) =>
    spendSpellCastResources({ ...input, invocation });
  return Match.value(input.invocation).pipe(
    Match.when(
      {
        procedure: "spatialMeleeSpellAttackProxy",
        operation: "createAndAttack",
      },
      (invocation) =>
        spendSpatialMeleeSpellAttackProxyCreateAndAttackResources({
          ...input,
          invocation,
        }),
    ),
    Match.when(
      {
        procedure: "spatialMeleeSpellAttackProxy",
        operation: "repositionAndAttack",
      },
      (invocation) =>
        spendSpatialMeleeSpellAttackProxyRepositionResources({
          ...input,
          invocation,
        }),
    ),
    Match.discriminatorsExhaustive("procedure")({
      damageReduction: spendSpellCast,
      rollModifier: spendSpellCast,
      makeStable: spendSpellCast,
      reviveDeadCreature: spendSpellCast,
      curseRemoval: spendSpellCast,
      heldLight: spendSpellCast,
      heldLightHurl: spendSpellCast,
      objectLight: spendSpellCast,
      temporaryAbilityCheckRollMode: spendSpellCast,
      perceptionGatedAttackRollDefense: spendSpellCast,
      seeInvisibleObserverSight: spendSpellCast,
      duplicateHitInterception: spendSpellCast,
      persistentArmorEffect: spendSpellCast,
      weaponAttackDamageEnhancement: spendSpellCast,
      linkedDefenseResistanceDamageShare: spendSpellCast,
      creatureTypeProtection: spendSpellCast,
      conditionRemovalProtection: spendSpellCast,
      spellDamageZeroHitPointProtection: spendSpellCast,
      unhinderedMovement: spendSpellCast,
      mistCloudForm: spendSpellCast,
      savingThrowAdvantageAndMaximizedHealing: spendSpellCast,
      chosenDamageResistance: spendSpellCast,
      meleeHitRetaliatoryDamage: spendSpellCast,
      turnEndEtherealPhase: spendSpellCast,
      spellEmanationAura: spendSpellCast,
      compositeTargetBuffWithAftermath: spendSpellCast,
      directCondition: spendSpellCast,
      directConditionRemoval: spendSpellCast,
      conditionImmunityAndTurnStartTemporaryHitPoints: spendSpellCast,
      creatureSizeIncrease: spendSpellCast,
      creatureSizeDecrease: spendSpellCast,
      controlledVerticalSuspension: spendSpellCast,
      enclosingBarrier: spendSpellCast,
      scalarBuff: spendSpellCast,
      directHitPointRestoration: spendSpellCast,
      grantedAlternateActionCost: spendSpellCast,
      fixedCostMovementReplacement: spendSpellCast,
      fallingCreatureMitigationReaction: spendSpellCast,
      selfTeleport: spendSpellCast,
      creatureSummoning: spendSpellCast,
      creatureReanimation: spendSpellCast,
      accompaniedTeleportation: spendSpellCast,
      selfTransformationMode: spendSpellCast,
      grantedAreaSaveDamageAction: spendSpellCast,
      repeatableAreaSaveDamage: spendSpellCast,
      targetingSaveInterdiction: spendSpellCast,
      markedDamageRider: spendSpellCast,
      weaponDamageRider: spendSpellCast,
      afterHitDamage: spendSpellCast,
      afterHitSaveGatedCondition: spendSpellCast,
      afterHitTimedDamageAndSave: spendSpellCast,
      afterHitDamageAndIllumination: spendSpellCast,
      weaponAttackOverride: spendSpellCast,
      spellHostedWeaponAttack: spendSpellCast,
      saveGatedDamage: spendSpellCast,
      saveGatedCondition: spendSpellCast,
      saveGatedConditionImmunity: spendSpellCast,
      saveGatedAttackRollAdvantage: spendSpellCast,
      abilityD20TestRollModeSaveGate: spendSpellCast,
      stagedSaveCondition: spendSpellCast,
      saveGatedConditionWithRepeat: spendSpellCast,
      saveGatedAreaControl: spendSpellCast,
      saveGatedTurnConstraintBundle: spendSpellCast,
      saveGatedRolledTurnBehavior: spendSpellCast,
      persistentAreaSaveCondition: spendSpellCast,
      directionalPersistentArea: spendSpellCast,
      persistentAreaSaveDamage: spendSpellCast,
      persistentAreaTrait: spendSpellCast,
      areaMovementDistanceDamage: spendSpellCast,
      persistentAreaSaveConditionEscape: spendSpellCast,
      persistentAreaSaveComposite: spendSpellCast,
      magicalDarknessPointOrigin: spendSpellCast,
      creatureTypeWardedArea: spendSpellCast,
      sunlightEmission: spendSpellCast,
      soundlessArea: spendSpellCast,
      movementCostArea: spendSpellCast,
      illusoryImage: spendSpellCast,
      magicSuppressionEmanation: spendSpellCast,
      compelledNextTurnBehavior: spendSpellCast,
      saveGatedCurse: spendSpellCast,
      saveGatedPhantasm: spendSpellCast,
      saveGatedShapeShift: spendSpellCast,
      spellCastInterruptionReaction: spendSpellCast,
      triggeredArmorDefense: spendSpellCast,
      spellAttackDamage: (invocation) =>
        spellAttackHasSiphoningRepeat(invocation)
          ? spendSiphoningSpellAttack(
              { ...input, invocation },
              invocation.repeatSiphonDurationTicks,
            )
          : spendSpellCast(invocation),
      spellAttackSequence: spendSpellCast,
      spellCreatedHeldObject: spendSpellCast,
      spellCreatedHeldObjectAttack: () =>
        spendSpellCreatedHeldObjectAttackResolutionResources(input),
      spellCreatedHeldObjectReEvoke: spendSpellCast,
      objectContactDamage: spendSpellCast,
      objectContactDamageRepeat: spendSpellCast,
      ongoingSpellEnd: spendSpellCast,
      chainedSpellAttackDamage: spendSpellCast,
      attackBurstSaveDamage: spendSpellCast,
      repeatedDamageAllocation: spendSpellCast,
      movableLightManifestation: spendSpellCast,
    }),
  );
}

function commitSiphoningCastBeforeAttackHit(
  shouldCommit: boolean,
  input: SpellActResolutionResourceInput,
):
  | ReturnType<typeof spendSpellActResolutionResources>
  | {
      readonly tag: "unchanged";
      readonly state: BattleState;
    } {
  return shouldCommit
    ? spendSpellActResolutionResources(input)
    : { tag: "unchanged", state: input.state };
}

function finalizePaidSiphoningSpellHit(input: {
  readonly state: BattleState;
  readonly errorState: BattleState;
  readonly actorId: CombatantId;
  readonly empoweredApplication: ReturnType<
    typeof empoweredSpellRerollApplicationForDamageRoll
  >;
}): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const application = input.empoweredApplication;
  if (typeof application === "string") {
    return invalidResult(input.errorState, "invalidFill", application);
  }
  const spent = spendSpellCastMetamagicResources({
    state: input.state,
    actorId: input.actorId,
    applications: application === null ? [] : [application],
  });
  if (Result.isFailure(spent)) {
    return invalidResult(input.errorState, "staleSubject", spent.failure);
  }
  return {
    tag: "resolved",
    state: spent.success,
    snapshot: snapshotBattle(spent.success),
  };
}

function spendSiphoningSpellAttack(
  input: SpellActResolutionResourceInput,
  durationTicks: import("@dnd/shared/elapsed-time").ElapsedTimeTicks,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  if (input.invocation.access.tag === "spellEffect") {
    const spent = spendSpellCastAction(
      input.state.currentTurnResources,
      "magicAction",
    );
    if (Result.isFailure(spent)) {
      return invalidResult(input.errorState, "staleSubject", spent.failure);
    }
    const state = { ...input.state, currentTurnResources: spent.success };
    return { tag: "resolved", state, snapshot: snapshotBattle(state) };
  }

  const paid = spendSpellCastResources(input);
  if (paid.tag !== "resolved") return paid;
  const caster = paid.state.combatants.get(input.actorId);
  if (caster === undefined) {
    return invalidResult(
      input.errorState,
      "missingCombatant",
      "Spell caster is no longer in this battle.",
    );
  }
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: caster,
    effect: {
      kind: "spellSiphoningAttack",
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      expiresAt: {
        kind: "concentration",
        combatantId: input.actorId,
        durationTicks,
      },
    },
  });
  const state = {
    ...paid.state,
    combatants: new Map(paid.state.combatants).set(input.actorId, {
      ...owner,
      activeEffects: [...owner.activeEffects, effect],
    }),
  };
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}

function spendSpatialMeleeSpellAttackProxyCreateAndAttackResources(
  input: SpellActResolutionResourceInput & {
    readonly invocation: Extract<
      BattleExecutableSpellInvocation,
      {
        readonly procedure: "spatialMeleeSpellAttackProxy";
        readonly operation: "createAndAttack";
      }
    >;
  },
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.spatialMeleeSpellAttackProxyPosition === undefined ||
    input.spatialMeleeSpellAttackProxyPosition.mode !== "cast"
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "spatial melee spell-attack proxy cast requires a table-supplied force position.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spent = spendSpellCastResources({
    state: input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.errorState,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (spent.tag !== "resolved") {
    return spent;
  }
  const nextState = applySpatialMeleeSpellAttackProxyEffect({
    state: spent.state,
    actorId: input.actorId,
    forcePositionId: input.spatialMeleeSpellAttackProxyPosition.positionId,
    repeatTargeting: { kind: "unrestricted" },
    invocation: input.invocation,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function spendSpatialMeleeSpellAttackProxyRepositionResources(
  input: SpellActResolutionResourceInput & {
    readonly invocation: Extract<
      BattleExecutableSpellInvocation,
      {
        readonly procedure: "spatialMeleeSpellAttackProxy";
        readonly operation: "repositionAndAttack";
      }
    >;
  },
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  if (
    !spatialMeleeSpellAttackProxyRepeatIsLaterTurn({
      state: input.state,
      actorId: input.actorId,
      invocation: input.invocation,
    })
  ) {
    return invalidResult(
      input.errorState,
      "staleSubject",
      "spatial melee spell-attack proxy repeat attack is only available on later turns.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.spatialMeleeSpellAttackProxyPosition === undefined ||
    input.spatialMeleeSpellAttackProxyPosition.mode !== "reposition"
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "spatial melee spell-attack proxy repeat attack requires a table-supplied reposition.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackState = battleStateAfterTargetActionEarlyEndForActor(
    input.state,
    input.actorId,
  );
  const spent = spendActivationResource(spellAttackState.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.errorState,
      "staleSubject",
      "spatial melee spell-attack proxy repeat attack requires an available Bonus Action.",
    );
  }
  const repositioned = repositionSpatialMeleeSpellAttackProxyEffect({
    state: {
      ...spellAttackState,
      currentTurnResources: clearPendingAttackRollMissToHitReplacementSelection(
        spent.success,
        input.actorId,
      ),
    },
    invocation: input.invocation,
    forcePositionId: input.spatialMeleeSpellAttackProxyPosition.positionId,
  });
  return {
    tag: "resolved",
    state: repositioned,
    snapshot: snapshotBattle(repositioned),
  };
}

function isStatBlockInitialSpellInvocation(
  invocation: BattleExecutableSpellInvocation | undefined,
): boolean {
  return (
    invocation?.spellRuleFacts.castingSource.tag === "statBlock" &&
    invocation.access.tag !== "spellEffect"
  );
}
function isQuickenedMagicActionRewrite(
  invocation: BattleExecutableSpellInvocation,
  override: "magicAction" | "bonusAction" | undefined,
): boolean {
  return (
    override === "bonusAction" &&
    spellInvocationHasMagicActionCastingTime(invocation)
  );
}

function unavailableBonusActionSpellResource(
  state: BattleState,
  actionCostOverride: SpellProcedureActionCostOverride | undefined,
): string {
  return actionCostOverride === "bonusAction" &&
    !canSpendBonusAction(state.currentTurnResources)
    ? "Bonus Action spell is no longer available for the current actor."
    : "This turn has already expended a Spell Slot.";
}

export function resolveBonusActionSpellAct(
  input: AdmittedBonusActionSpellBattleResolutionInput,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const subject = input.subject;
  const actor = input.state.combatants.get(subject.actorId);
  if (actor === undefined) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Bonus Action spell act requires a supported Bonus Action spell.",
    );
  }
  const selectedInvocation = supportedBonusActionSpellInvocationForSubject(
    actor,
    subject,
  );
  if (isStatBlockInitialSpellInvocation(selectedInvocation))
    return resolveSpellActInternal(input, executionRegistry, {
      kind: "registeredProcedure",
    });
  const invocationCandidate =
    selectedInvocation ??
    antimagicSuppressedInvocationForStaleSubject(actor, subject);
  const paidSiphoningCast = paidSiphoningSpellCastForReplay(
    input,
    invocationCandidate,
  );
  const invocationAdmission = admitSpellInvocationForResolution({
    state: input.state,
    actor,
    subject,
    invocation: invocationCandidate,
    ...optionalProperty("paidSiphoningCast", paidSiphoningCast),
  });
  if (invocationAdmission.tag === "unavailable") {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Bonus Action spell act requires a supported Bonus Action spell.",
    );
  }
  if (invocationAdmission.tag === "spellMetamagicAdmissionIssue") {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      invocationAdmission.message,
    );
  }
  const invocation = invocationAdmission.invocation;
  const actionCostOverride = metamagicActionCostOverride(
    invocationAdmission.applications,
  );
  const isQuickenedActionSpellRewrite = isQuickenedMagicActionRewrite(
    invocation,
    actionCostOverride,
  );
  if (
    !isQuickenedActionSpellRewrite &&
    !isNativeBonusActionSpellInvocation(invocation)
  ) {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      "Bonus Action spell subject requires a supported Bonus Action spell act.",
    );
  }
  const spatialProxyCommitAlreadyApplied =
    spatialMeleeSpellAttackProxyResolutionCommitAlreadyApplied({
      actorId: subject.actorId,
      invocation,
      handledInterruptTrigger: input.handledInterruptTrigger,
      checkpoint: input.spatialMeleeSpellAttackProxyCommitCheckpoint,
    });
  const commitAlreadyApplied =
    paidSiphoningCast !== undefined || spatialProxyCommitAlreadyApplied;
  if (
    !commitAlreadyApplied &&
    !spellHasAvailableSpend(input.state, actor, invocation)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Bonus Action spell act no longer has its required runtime spell resource.",
    );
  }
  if (
    !commitAlreadyApplied &&
    !spellActTurnResourceAvailable(
      input.state.currentTurnResources,
      input.subject.actorId,
      invocation,
      actionCostOverride === undefined ? undefined : { actionCostOverride },
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      unavailableBonusActionSpellResource(input.state, actionCostOverride),
    );
  }
  const preventedReason = commitAlreadyApplied
    ? undefined
    : preventedCastReason("Bonus Action spell act", {
        state: input.state,
        actor,
        invocation,
        metamagicApplications: invocationAdmission.applications,
      });
  if (preventedReason !== undefined) {
    return invalidResult(input.state, "staleSubject", preventedReason);
  }

  const castingState =
    spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
      ? revealHidden(input.state, subject.actorId)
      : input.state;
  const resolveTurnConstraintSomaticFailurePhase = () =>
    resolveSaveGatedTurnConstraintSomaticSpellFailure({
      state: input.state,
      castingState,
      subject,
      actorId: subject.actorId,
      invocation,
      fills: input.fills,
      ...optionalProperty("actionCostOverride", actionCostOverride),
      metamagicApplications: invocationAdmission.applications,
    });
  if (invocation.procedure === "weaponAttackOverride") {
    const parsedFillInput = parseWeaponAttackOverrideFillInput(
      fillsAfterTurnConstraintSomaticSpellFailureOutcome(input.fills),
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (parsedFillInput.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", parsedFillInput.message);
    }
    /* v8 ignore stop -- @preserve */
    const turnConstraintSomaticSpellFailure =
      resolveTurnConstraintSomaticFailurePhase();
    if (turnConstraintSomaticSpellFailure.tag !== "continue") {
      return turnConstraintSomaticSpellFailure;
    }
    return resolveRegisteredSpellProcedureExecution(
      executionRegistry,
      spellProcedureResolveDispatchInput(invocation.procedure, {
        input: { ...input, state: castingState },
        actorId: subject.actorId,
        invocation,
        fillSet: parsedFillInput.input,
      }),
    );
  }
  const turnConstraintSomaticSpellFailure =
    resolveTurnConstraintSomaticFailurePhase();
  if (turnConstraintSomaticSpellFailure.tag !== "continue") {
    return turnConstraintSomaticSpellFailure;
  }
  const fillSet = spellFillSet(
    input.fills,
    invocation,
    invocation.sourceProcedureRef,
    subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  if (!invocationUsesBonusActionSpellProfileResolution(invocation)) {
    return invalidResult(
      input.state,
      "unsupportedSubject",
      "This spell procedure does not use the Bonus Action spell resolution lane.",
    );
  }
  return resolveRegisteredSpellProcedureExecution(
    executionRegistry,
    bonusActionSpellProcedureResolveDispatchInput(
      input,
      castingState,
      subject.actorId,
      invocation,
      fillSet,
      {
        metamagicApplications: spellProcedureHasQuickenedActionCostRewrite(
          invocation.procedure,
        )
          ? invocationAdmission.applications
          : [],
        ...optionalProperty("actionCostOverride", actionCostOverride),
      },
    ),
  );
}

export function resolveSpatialMeleeSpellAttackProxyAct(
  input: SpellActInternalInput,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const result = resolveSpellActInternal(input, executionRegistry, {
    kind: "spatialMeleeSpellAttackProxy",
  });
  return result.tag === "needsHoles"
    ? {
        ...result,
        frontier:
          result.frontier.kind === "holes"
            ? {
                ...result.frontier,
                replaySubject: battleSubjectForReplay(input.subject),
              }
            : result.frontier,
      }
    : result;
}

function isNativeBonusActionSpellInvocation(
  invocation: BattleSpellProcedureExecution,
): invocation is BattleSpellProcedureExecution & {
  readonly procedure: NativeBonusActionSpellProcedure;
  readonly actionCost: "bonusAction";
} {
  return (
    NATIVE_BONUS_ACTION_SPELL_PROCEDURE_SET.has(invocation.procedure) &&
    "actionCost" in invocation &&
    invocation.actionCost === "bonusAction"
  );
}

function supportedActionSpellInvocationForSubject(
  actor: BattleCreatureState,
  subject: ActionSpellBattleResolutionInput["subject"],
): BattleSpellProcedureExecution | undefined {
  if (subject.procedureRef === undefined) {
    return undefined;
  }
  const invocation = creatureSpellProcedure(actor, subject.procedureRef);
  return invocation;
}

function supportedBonusActionSpellInvocationForSubject(
  actor: BattleCreatureState,
  subject: BonusActionSpellBattleResolutionInput["subject"],
): BattleSpellProcedureExecution | undefined {
  if (subject.procedureRef === undefined) {
    return undefined;
  }
  const invocation = creatureSpellProcedure(actor, subject.procedureRef);
  return invocation;
}

/* v8 ignore start -- @preserve -- Defensive stale-subject recovery: legal rediscovery removes repeat spell acts while Antimagic Field suppresses their source effect. */
function antimagicSuppressedInvocationForStaleSubject(
  actor: BattleCreatureState,
  subject: BonusActionSpellBattleResolutionInput["subject"],
): BattleSpellProcedureExecution | undefined {
  const invocation = supportedBonusActionSpellInvocationForSubject(
    actor,
    subject,
  );
  if (
    invocation === undefined ||
    !invocationRefHasAntimagicSuppressedRepeatResolverGuard(
      invocation.procedure,
    )
  ) {
    return undefined;
  }
  return invocation;
}

function invocationRefHasAntimagicSuppressedRepeatResolverGuard(
  procedure: SupportedSpellInvocation["procedure"],
): boolean {
  return (
    procedure === "objectContactDamageRepeat" ||
    procedure === "spatialMeleeSpellAttackProxy"
  );
}
/* v8 ignore stop -- @preserve */

export function resolveBonusActionDashSpellAct(
  input: AdmittedBonusActionDashSpellBattleResolutionInput,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const subject = input.subject;
  const actor = input.state.combatants.get(subject.actorId);
  const invocation =
    actor?.origin.kind === "character"
      ? characterSpellProcedure(
          actor.origin.execution,
          subject.procedureRef,
          actor,
        )
      : undefined;
  /* v8 ignore start -- @preserve -- Bonus Action Dash admission carries a character actor and Expeditious Retreat procedure; this guard preserves a typed invalid result if that admission proof is ever bypassed. */
  if (
    actor?.origin.kind !== "character" ||
    invocation?.procedure !== "grantedAlternateActionCost"
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Bonus Action Dash spell act requires a supported bonus-action Dash effect spell.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const castingState =
    spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
      ? revealHidden(input.state, subject.actorId)
      : input.state;
  const turnConstraintSomaticSpellFailure =
    resolveSaveGatedTurnConstraintSomaticSpellFailure({
      state: input.state,
      castingState,
      subject,
      actorId: subject.actorId,
      invocation,
      fills: input.fills,
    });
  if (turnConstraintSomaticSpellFailure.tag !== "continue") {
    return turnConstraintSomaticSpellFailure;
  }
  const fillSet = spellFillSet(
    input.fills,
    invocation,
    invocation.sourceProcedureRef,
    subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  return resolveRegisteredSpellProcedureExecution(
    executionRegistry,
    spellProcedureResolveDispatchInput(invocation.procedure, {
      input: { ...input, state: castingState },
      actorId: subject.actorId,
      invocation,
      fillSet,
    }),
  );
}

export { resolveSpellRelease } from "./spells-resolve-release.ts";

function paidAttackBurstInvocation(
  progress: AttackBurstProgress | undefined,
  invocation: ReturnType<typeof creatureSpellProcedure>,
) {
  return progress === undefined ? undefined : invocation;
}

function spellCastingState(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  progress: AttackBurstProgress | undefined,
): BattleState {
  if (progress !== undefined) return state;
  return spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
    ? revealHidden(state, actorId)
    : state;
}

function admittedSomaticSpellFailure(
  progress: AttackBurstProgress | undefined,
  input: Parameters<
    typeof resolveSaveGatedTurnConstraintSomaticSpellFailure
  >[0],
) {
  return progress === undefined
    ? resolveSaveGatedTurnConstraintSomaticSpellFailure(input)
    : { tag: "continue" as const };
}
