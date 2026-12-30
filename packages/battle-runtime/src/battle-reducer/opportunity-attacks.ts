import { isSpatialQualificationIssue } from "./ranged-attack-close-combat.ts";
import { attackLimit } from "../statblock-attack-limit-support.ts";
import { attackTimedConditions } from "../statblock-attack-timed-condition-support.ts";
import { hitDamageDecisions } from "./hit-damage-type-decisions.ts";
import { SINGLE_ATTACK_KEY } from "./spell-emanation-target-damage.ts";
import * as Result from "effect/Result";
import { Match } from "effect";
import {
  attackExecutionSelectionForOption,
  type BoundSupportedAttackActionOption,
} from "../battle-action-options.ts";
import { spendAmmunitionForAcceptedAttackPendingContinuation } from "../battle-ammunition.ts";
import { stateWithThrownWeaponReleasedPendingContinuation } from "./thrown-weapon-release.ts";
import { attackWithSettledAlternativeDamage } from "./stat-block-alternative-damage.ts";
import { attackWithSettledStraightMovementRider } from "./stat-block-straight-movement-rider.ts";
import { attackSmothersInsteadOfDamage } from "./stat-block-smothering.ts";
import { attackHitRiders } from "./stat-block-attack-hit-riders.ts";
import { weaponLandingOrMovementFactIssue } from "./attack-forced-movement-fact.ts";
import { reactionAttackWardResult } from "./reaction-attack-ward.ts";
// Opportunity attack resolution owns the movement-triggered Reaction procedure.
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze spell.invocation-conjure-minor-elementals-emanation-aura
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike-option-grant

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import {
  attackDamageDispositionHole,
  attackDamageHole,
  damageDispositionFillValidation,
} from "./attack-damage-apply.ts";
import { attackFillSet } from "./attack-fill-set.ts";
import {
  attackRollHitsWithCriticalThreshold,
  attackRollHitIsCritical,
  criticalThresholdForAttack,
  validateAttackDamageFill,
} from "./attack-resolution.ts";
import {
  attackRollHole,
  attackRollModeMatches,
  attackRollRerollMode,
  attackRollModeWithOptionalOngoingFeature,
  attackRollOngoingFeatureActivationProfile,
  attackRollOngoingFeatureActivations,
  consumeHelpAttackForAttackRoll,
  ongoingFeatureEnemyRelationshipDecisionRequired,
  recordAttackRollOngoingFeatures,
  requiredAttackRollMode,
  tacticalMasterAttackWithReplacement,
  tacticalMasterReplacementDecisionHole,
} from "./attack-roll.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import {
  attackRollHoleWithBrutalStrikeForfeiture,
  attackRollModeAfterBrutalStrike,
  battleStateAfterBrutalStrikeAttackCompletion,
  battleStateAfterBrutalStrikeRollSelection,
  brutalStrikeAttackRollIssue,
  brutalStrikeDamageRider,
  brutalStrikeOnAttackRoll,
  type BrutalStrikePending,
} from "./brutal-strike-attack-roll.ts";
import type { BrutalStrikeSelection } from "./brutal-strike-effect.ts";
import {
  attackTargetHitFillsArePresent,
  weaponAttackDuplicateHit,
} from "./weapon-attack-duplicate-hit.ts";
import {
  attackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
  type AttackRollAfterRoll,
  type AttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import {
  attackHitPointDamageApplication,
  finishAttackDamageApplication,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import {
  damageRollAdjustmentRefusal,
  activeSpellWeaponDamageRiders,
  applyAvailableSpellDamageReduction,
  applyAvailableSourceDamageRollPenalty,
  attackDamageByTypeEntries,
  damageAmountByTypeEntriesToMap,
  damageAmountByTypeMapEntries,
  fixedAttackDamageAmount,
  fixedAttackDamageByTypeEntries,
  ongoingFeatureDamageModifier,
  prospectiveAttackDamageTypes,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
} from "./damage-helpers.ts";
import {
  attackDamageEventAfterPendingReductions,
  attackDamageEventTakenByTarget,
  attackDamageEventHitPointMaximumDecrease,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackDamageInterruptionFrame,
  attackFillsForAttackHitReplay,
} from "./attack-damage-events.ts";
import {
  maybeOpenInterruptWindow,
  maybeOpenAttackHitReactionWindow,
  maybeOpenSightReactionWindow,
  primaryAttackAfterDamageWork,
} from "./interrupt-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { attackTargetHole, revealHidden } from "./hole-helpers.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  cunningStrikeDamageContinuation,
  cunningStrikeOptionAtHit,
  cunningStrikeAfterDamageAtReactionAttack,
  resolveCunningStrikeAfterAttackDamage,
  type CunningStrikeContext,
} from "./cunning-strike.ts";
import {
  attackKindForDeflectRedirect,
  attackTargetDistanceFeet,
} from "./movement-speed.ts";
import {
  attackDeflectionIssue,
  qualifyAttackEnemyProximity,
  attackTargetAdmission,
  attackTargetStatedCover,
} from "./attack-spatial.ts";
import { distanceAfterPushField } from "./distance-after-push.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { stateWithAttackSpellDamageRollAbilityModifierUses } from "./attack-spell-damage-roll-ability-modifier.ts";
import { parseAttackRollRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import {
  attackOutcomeFactsForAttack,
  attackGrantForHostSubject,
  CREATURE_ATTACK_TARGET,
  eligibleAttackDamageRiders,
  frenzyDamageTypeDecision,
  eligibleAttackDamageDieFloorProcedureRefs,
  eligibleWeaponDamageDiceRollChoiceProcedureRefs,
} from "./statblock-attacks.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import type {
  BattleFill,
  AttackDamageRider,
  OfferedAttackDamageRider,
  BattleAttackDamageEvent,
  BattleAttackHitUsesAfterDamage,
  BattleAttackRollResult,
  BattleCreatureState,
  BattleHoleId,
  BattleHiddenState,
  BattleInterruptCheckpointInput,
  BattlePendingAttackDamageReduction,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
  SpellTargetDamageRider,
  WeaponDamageDiceRollChoiceFill,
} from "../battle-state-execution.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
  type AttackFillSet,
} from "./battle-runtime-protocol.ts";
import { spellAttackRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import {
  reactionAttackOption,
  type ReactionAttackSubject,
} from "./reaction-attack-option.ts";
import {
  readiedReleaseFills,
  resolveReadiedReleaseWithWeaponChange,
} from "./readied-attack-weapon-change.ts";
import {
  attackHitAfterDamage,
  attackHitUsesAfterDamageWork,
  HIT_ORDER_WITHOUT_REACTION_WINDOWS,
  NO_HIT_SPELL_CASTING,
  resolveAttackHitUses,
} from "./attack-hit-uses.ts";
import { resolveWeaponMasteryGraze } from "./weapon-mastery-graze.ts";
import {
  resolveWeaponMasteryDamageDealtUses,
  stateAfterVexWeaponDamage,
  weaponMasteryDamageDealtUsesWithoutDamageIssue,
} from "./weapon-mastery-uses.ts";
import { HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID } from "./domain-constants.ts";
import {
  resolveTriggeredUseBodiesAfterAttackDamage,
  triggeredUseFillsArePresent,
  triggeredUseFillsNameAttack,
  type TriggeredUsesAfterAttackDamage,
} from "./triggered-use-stage.ts";

const byReactionAttackDamagePathKind = Match.discriminator("kind");

type OpportunityAttackResolutionInput =
  BattleResolutionInputForSubject<ReactionAttackSubject> & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
    readonly pendingAttackDamageReductions?: ReadonlyNonEmptyArray<BattlePendingAttackDamageReduction>;
  };

type ResolvedAttackFillSet = Extract<AttackFillSet, { readonly tag: "ok" }>;

type ReactionAttackDamagePath =
  | {
      readonly kind: "fixed";
      readonly damageByTypeBeforeTargetAdjustments: Extract<
        BattleAttackDamageEvent,
        { readonly kind: "aggregateDamage" }
      >["damageByTypeBeforeTargetAdjustments"];
    }
  | {
      readonly kind: "rolled";
      readonly damageRollByType: Extract<
        BattleAttackDamageEvent,
        { readonly kind: "rolledDamage" }
      >["damageRollByType"];
      readonly damageEventHoleId: BattleHoleId;
      readonly attackDamageRiders: readonly AttackDamageRider[];
      readonly weaponDamageDiceRollChoice: WeaponDamageDiceRollChoiceFill | null;
      readonly cunningStrike: CunningStrikeContext | null;
    };

type ReactionAttackTargetAdmission = Pick<
  NonNullable<ReturnType<typeof attackTargetAdmission>>,
  "cover" | "projectileDeflected"
>;

type ReactionAttackCommandContext = {
  readonly targetAdmission: ReactionAttackTargetAdmission;
  readonly input: OpportunityAttackResolutionInput;
  readonly commandLabel: string;
  readonly reactor: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fillSet: ResolvedAttackFillSet;
  readonly enemyProximity:
    | import("./ranged-attack-close-combat.ts").RangedAttackEnemyProximityEvidence
    | null;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/**
 * What the attacker of a reaction attack can decide with its roll on its own
 * turn: Reckless Attack, if this is its first attack roll of the turn, and
 * Brutal Strike.
 */
type ReactionAttackOwnTurnUses = {
  readonly activation: ReturnType<
    typeof attackRollOngoingFeatureActivationProfile
  >;
  readonly brutalStrikePending: BrutalStrikePending | null;
  /** The Brutal Strike chosen for this roll, or null. */
  readonly brutalStrike: BrutalStrikeSelection | null;
};

type ReactionAttackRollPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly ownTurnUses: ReactionAttackOwnTurnUses;
      readonly effectiveAttackRoll: BattleAttackRollResult;
      /** Whether the roll as it stands hits: the judgement its added-die offer was made against. */
      readonly hits: boolean;
      readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
      readonly afterRollUses: AttackRollAfterRollUses;
      readonly hiddenBeforeAttack: BattleHiddenState | null;
      readonly attackRollRelationshipFacts: Exclude<
        ReturnType<typeof parseAttackRollRelationshipFacts>,
        null
      >;
    };

export function resolveOpportunityAttackCommand(
  input: OpportunityAttackResolutionInput,
): BattleResolutionResult {
  const subject = input.subject;
  const result =
    subject.command === "releaseReadiedAttack"
      ? resolveReadiedReleaseWithWeaponChange(
          { ...input, subject },
          resolveReactionAttackCommand,
        )
      : resolveReactionAttackCommand(input);
  return finishReadiedAttackRelease(input, result);
}

function finishReadiedAttackRelease(
  input: OpportunityAttackResolutionInput,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (
    input.subject.command !== "releaseReadiedAttack" ||
    result.tag !== "resolved"
  ) {
    return result;
  }
  const readiedResponses = new Map(result.state.readiedResponses);
  const releasedReadiedResponse = readiedResponses.delete(
    input.subject.reactorId,
  );
  if (!releasedReadiedResponse) return result;
  const state = { ...result.state, readiedResponses };
  return { ...result, state, snapshot: snapshotBattle(state) };
}

// Laboratory entry: production continues through resolveOpportunityAttackCommand.
// The accepted roll and its committed costs survive the native defense return.
export function prepareCoreReadiedWeaponRoll(
  input: OpportunityAttackResolutionInput,
) {
  if (input.subject.command !== "releaseReadiedAttack")
    return {
      tag: "result" as const,
      result: invalidResult(
        input.state,
        "invalidFill",
        "Expected an admitted readied weapon attack.",
      ),
    };
  const command = prepareReactionAttackCommand(input);
  if (command.tag === "result") return command;
  const { context } = command;
  const rollPreparation = prepareReactionAttackRoll(context);
  if (rollPreparation.tag === "result") return rollPreparation;
  const afterRoll: ReactionAttackAfterRollInput = {
    context,
    rollPreparation,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions ?? [],
  };
  const state = reactionAttackRolledState(afterRoll);
  const prepared = prepareReactionAttackHit(afterRoll, state);
  if (prepared.tag === "result")
    return {
      ...prepared,
      result: finishReadiedAttackRelease(input, prepared.result),
    };
  const wouldHit = (
    battle: BattleState,
    roll: BattleAttackRollResult,
  ): boolean => {
    const target = battle.combatants.get(input.subject.targetId);
    return (
      target !== undefined &&
      !context.targetAdmission.projectileDeflected &&
      attackRollHitsWithCriticalThreshold(
        roll,
        armorClassAgainstAttack(battle, target, context.targetAdmission.cover),
        rollPreparation.criticalThreshold,
      )
    );
  };
  return {
    tag: "ready" as const,
    state,
    roll: rollPreparation.effectiveAttackRoll,
    wouldHit,
    defense: () => openReactionAttackDefense(prepared.value),
    complete: (result: BattleResolutionResult) =>
      finishReadiedAttackRelease(input, result),
    finish(
      battle: BattleState,
      roll: BattleAttackRollResult,
      damageReductions: readonly BattlePendingAttackDamageReduction[],
      hit: boolean,
      fills: readonly BattleFill[] = input.fills,
    ) {
      const answeredInput = { ...input, state: battle, fills };
      const fillSet = reactionAttackFillSet(
        answeredInput,
        context.commandLabel,
      );
      if (fillSet.tag === "result") return fillSet.result;
      const target = battle.combatants.get(input.subject.targetId);
      const reactor = battle.combatants.get(input.subject.reactorId);
      if (target === undefined || reactor === undefined)
        return invalidResult(
          battle,
          "staleSubject",
          "The readied weapon attack's creature is unavailable.",
        );
      const returned: ReactionAttackAfterRollInput = {
        context: {
          ...context,
          input: answeredInput,
          fillSet,
          reactor,
          target,
        },
        rollPreparation: {
          ...rollPreparation,
          effectiveAttackRoll: roll,
          hits: hit,
        },
        pendingAttackDamageReductions: damageReductions,
      };
      const preparedHit = prepareReactionAttackHit(returned, battle);
      return finishReadiedAttackRelease(
        input,
        preparedHit.tag === "result"
          ? preparedHit.result
          : finishReactionAttackHit(preparedHit.value),
      );
    },
  };
}

function reactionAttackRollHoleWithRelationshipFacts(input: {
  readonly state: BattleState;
  readonly reactorId: BattleCreatureState["combatantId"];
  readonly targetId: BattleCreatureState["combatantId"];
  readonly attack: BoundSupportedAttackActionOption;
  readonly reactor: BattleCreatureState | undefined;
  readonly requiredRollMode: Exclude<
    ReturnType<typeof requiredAttackRollMode>,
    { readonly tag: "invalid" }
  >;
  readonly brutalStrikeChosen: boolean;
}): ReturnType<typeof attackRollHole> {
  return {
    ...attackRollHoleWithBrutalStrikeForfeiture(
      attackRollHole(
        input.reactor,
        input.attack,
        input.requiredRollMode,
        attackRollOngoingFeatureActivations(
          input.state,
          input.reactorId,
          input.attack,
        ),
      ),
      input.brutalStrikeChosen,
    ),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.reactorId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId: input.reactorId,
            targetId: input.targetId,
          },
        }
      : {}),
  };
}

function reactionAttackMissingRollResult(
  input: ReactionAttackCommandContext,
  requiredRollMode: Exclude<
    ReturnType<typeof requiredAttackRollMode>,
    { readonly tag: "invalid" }
  >,
  brutalStrikeChosen: boolean,
): BattleResolutionResult {
  if (
    input.fillSet.damageRoll != null ||
    input.fillSet.damageDispositionFilled ||
    triggeredUseFillsArePresent(input.fillSet.triggeredUseFills)
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      `${input.commandLabel} attack roll must be filled before damage.`,
    );
  }
  return needsHolesResult(input.input.state, input.input.subject, [
    reactionAttackRollHoleWithRelationshipFacts({
      state: input.input.state,
      reactorId: input.input.subject.reactorId,
      targetId: input.input.subject.targetId,
      attack: input.attack,
      reactor: input.input.state.combatants.get(input.input.subject.reactorId),
      requiredRollMode,
      brutalStrikeChosen,
    }),
  ]);
}

function reactionAttackRollIssue(input: {
  readonly context: ReactionAttackCommandContext;
  readonly attackRoll: BattleAttackRollResult;
  /** The mode the circumstances and an activated feature give the roll. */
  readonly rollMode: AttackRollMode | undefined;
  readonly ownTurnUses: ReactionAttackOwnTurnUses;
}): string | null {
  const { attackRoll, ownTurnUses } = input;
  const { state, subject, handledInterruptTrigger } = input.context.input;
  if (!attackRollResultIsValid(attackRoll)) {
    return `${input.context.commandLabel} attack roll result is outside the d20 attack-roll protocol.`;
  }
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(attackRoll);
  if (spellAttackRerollIssue !== null) return spellAttackRerollIssue;
  if (
    attackRoll.activatedOngoingFeatureProcedureRef !== undefined &&
    ownTurnUses.activation === null
  ) {
    return "Attack-roll ongoing feature activation is not available for this attack roll.";
  }
  // The roll was judged before the Reactions to its hit.
  if (handledInterruptTrigger === "attackHit") return null;
  if (ownTurnUses.brutalStrike !== null) {
    return brutalStrikeAttackRollIssue({
      state,
      attackerId: subject.reactorId,
      attackRoll,
      activation: ownTurnUses.activation,
      requiredRollMode: input.rollMode,
    });
  }
  return attackRollModeMatches(attackRoll, input.rollMode)
    ? null
    : `${input.context.commandLabel} attack roll mode does not match the current attack-roll rule.`;
}

function reactionAttackAfterRollResult(input: {
  readonly context: ReactionAttackCommandContext;
  readonly attackRoll: BattleAttackRollResult;
  readonly reactor: BattleCreatureState | undefined;
  readonly requiredRollMode: Exclude<
    ReturnType<typeof requiredAttackRollMode>,
    { readonly tag: "invalid" }
  >;
  readonly brutalStrikeChosen: boolean;
}):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | (Extract<AttackRollAfterRoll, { readonly tag: "resolved" }> & {
      readonly hits: boolean;
      readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
    }) {
  const criticalThreshold = criticalThresholdForAttack(
    input.reactor,
    input.context.attack,
  );
  const targetArmorClass = armorClassAgainstAttack(
    input.context.input.state,
    input.context.target,
    input.context.targetAdmission.cover,
  );
  const hits = (roll: BattleAttackRollResult) =>
    !input.context.targetAdmission.projectileDeflected &&
    attackRollHitsWithCriticalThreshold(
      roll,
      targetArmorClass,
      criticalThreshold,
    );
  const afterRoll = attackRollAfterRollDecisions({
    state: input.context.input.state,
    subject: input.context.input.subject,
    attackerId: input.context.input.subject.reactorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll: input.attackRoll,
    requiredRollMode: input.requiredRollMode,
    misses: (roll) => !hits(roll),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.context.input.state,
        input.context.input.subject,
        [
          attackRollHoleAskedAfterRoll(
            reactionAttackRollHoleWithRelationshipFacts({
              state: input.context.input.state,
              reactorId: input.context.input.subject.reactorId,
              targetId: input.context.input.subject.targetId,
              attack: input.context.attack,
              reactor: input.reactor,
              requiredRollMode: input.requiredRollMode,
              brutalStrikeChosen: input.brutalStrikeChosen,
            }),
            afterRoll.ask,
          ),
        ],
      ),
    };
  }
  return afterRoll.tag === "invalid"
    ? {
        tag: "result",
        result: invalidResult(
          input.context.input.state,
          "invalidFill",
          afterRoll.issue,
        ),
      }
    : {
        ...afterRoll,
        hits: hits(afterRoll.roll),
        criticalThreshold,
      };
}

function prepareReactionAttackRoll(
  input: ReactionAttackCommandContext,
): ReactionAttackRollPreparation {
  const requiredRollMode = requiredAttackRollMode(
    input.input.state,
    input.input.subject.reactorId,
    input.target,
    input.attack,
    input.targetSpatialFacts,
    input.enemyProximity,
    input.input.subject.command === "opportunityAttack",
    input.input.battleObserverSenses,
  );
  if (typeof requiredRollMode === "object")
    return {
      tag: "result",
      result: reactionAttackUnsettledRollModeResult(
        input,
        requiredRollMode.message,
      ),
    };
  const brutalStrike = reactionAttackBrutalStrike(input, requiredRollMode);
  if (brutalStrike.tag === "result") return brutalStrike;
  const { attackRoll } = input.fillSet;
  if (attackRoll == null) {
    const brutalStrikeChosen = brutalStrike.pending !== null;
    return {
      tag: "result",
      result: reactionAttackMissingRollResult(
        input,
        attackRollModeAfterBrutalStrike(requiredRollMode, brutalStrikeChosen),
        brutalStrikeChosen,
      ),
    };
  }
  return prepareRolledReactionAttack(input, {
    attackRoll,
    requiredRollMode,
    ownTurnUses: reactionAttackOwnTurnUses(input, attackRoll, brutalStrike),
  });
}

type ReactionAttackBrutalStrike = Extract<
  ReturnType<typeof brutalStrikeOnAttackRoll>,
  { readonly tag: "settled" }
>;

/** Brutal Strike as decided for the roll, or the question or refusal before it. */
function reactionAttackBrutalStrike(
  { input, attack, fillSet }: ReactionAttackCommandContext,
  rollMode: AttackRollMode | undefined,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | ReactionAttackBrutalStrike {
  const { state, subject } = input;
  const brutalStrike = brutalStrikeOnAttackRoll({
    state,
    subject,
    attackerId: subject.reactorId,
    targetId: subject.targetId,
    attack,
    grantedBy: attackGrantForHostSubject(subject),
    rollMode,
    fillSet,
  });
  if (brutalStrike.tag === "settled") return brutalStrike;
  return {
    tag: "result",
    result:
      brutalStrike.tag === "needsDecision"
        ? needsHolesResult(state, subject, [brutalStrike.hole])
        : invalidResult(state, brutalStrike.reason, brutalStrike.message),
  };
}

function reactionAttackOwnTurnUses(
  { input, attack }: ReactionAttackCommandContext,
  attackRoll: BattleAttackRollResult,
  { pending, selection }: ReactionAttackBrutalStrike,
): ReactionAttackOwnTurnUses {
  return {
    // A replay after a Reaction to the hit finds the feature its roll activated
    // already active, and its Brutal Strike already chosen.
    activation: attackRollOngoingFeatureActivationProfile(
      input.state,
      input.subject.reactorId,
      attack,
      attackRoll.activatedOngoingFeatureProcedureRef,
      input.handledInterruptTrigger === "attackHit",
    ),
    brutalStrikePending: pending,
    brutalStrike: pending === null ? null : selection,
  };
}

/** The roll checked against its mode, with the decisions that follow it made. */
function prepareRolledReactionAttack(
  input: ReactionAttackCommandContext,
  roll: {
    readonly attackRoll: BattleAttackRollResult;
    readonly requiredRollMode: AttackRollMode | undefined;
    readonly ownTurnUses: ReactionAttackOwnTurnUses;
  },
): ReactionAttackRollPreparation {
  const { attackRoll, ownTurnUses } = roll;
  const brutalStrikeChosen = ownTurnUses.brutalStrike !== null;
  const rollMode = attackRollModeWithOptionalOngoingFeature(
    roll.requiredRollMode,
    ownTurnUses.activation,
  );
  const rollIssue = reactionAttackRollIssue({
    context: input,
    attackRoll,
    rollMode,
    ownTurnUses,
  });
  if (rollIssue !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", rollIssue),
    };
  }
  const reactor = input.input.state.combatants.get(
    input.input.subject.reactorId,
  );
  const rerollResult = reactionAttackAfterRollResult({
    context: input,
    attackRoll,
    reactor,
    requiredRollMode: attackRollRerollMode({
      roll: attackRoll,
      requiredMode: attackRollModeAfterBrutalStrike(
        rollMode,
        brutalStrikeChosen,
      ),
      hitReactionsAreDone: input.input.handledInterruptTrigger === "attackHit",
    }),
    brutalStrikeChosen,
  });
  if (rerollResult.tag === "result") {
    return rerollResult;
  }
  const attackRollRelationshipFacts = parseAttackRollRelationshipFacts(
    input.fillSet.attackRollRelationshipFacts,
    input.input.subject.reactorId,
    input.input.subject.targetId,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.input.state,
      input.input.subject.reactorId,
      "attackRollAgainstEnemy",
    ),
  );
  if (attackRollRelationshipFacts === null) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        `${input.commandLabel} relationship facts must answer the attack-roll hole request.`,
      ),
    };
  }
  return {
    tag: "ready",
    ownTurnUses,
    effectiveAttackRoll: rerollResult.roll,
    hits: rerollResult.hits,
    criticalThreshold: rerollResult.criticalThreshold,
    afterRollUses: rerollResult.uses,
    hiddenBeforeAttack:
      input.input.state.combatants.get(input.input.subject.reactorId)?.hidden ??
      null,
    attackRollRelationshipFacts,
  };
}

/**
 * The trigger gives an Opportunity Attack its distance, so its target hole is
 * asked only when something more counts: here, where the source of a Frightened
 * reactor's fear is.
 */
function reactionAttackUnsettledRollModeResult(
  context: ReactionAttackCommandContext,
  message: string,
): BattleResolutionResult {
  const { input, fillSet, attack } = context;
  return fillSet.targetId === undefined && fillSet.attackRoll === undefined
    ? needsHolesResult(input.state, input.subject, [
        fixedReactionAttackTargetHole(input.state, input.subject, attack),
      ])
    : invalidResult(input.state, "invalidFill", message);
}

function resolveReactionAttackCommand(
  input: OpportunityAttackResolutionInput,
): BattleResolutionResult {
  const prepared = prepareReactionAttackCommand(input);
  if (prepared.tag === "result") return prepared.result;
  const { context } = prepared;
  const rollPreparation = prepareReactionAttackRoll(context);
  if (rollPreparation.tag === "result") return rollPreparation.result;
  return resolveReactionAttackAfterRoll({
    context,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions ?? [],
    rollPreparation,
  });
}

function prepareReactionAttackCommand(
  input: OpportunityAttackResolutionInput,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "ready"; readonly context: ReactionAttackCommandContext } {
  const subject = input.subject;
  const commandLabel = Match.value(subject.command).pipe(
    Match.when("retaliationAttack", () => "Retaliation" as const),
    Match.when("opportunityAttack", () => "Opportunity Attack" as const),
    Match.when("releaseReadiedAttack", () => "Readied" as const),
    Match.exhaustive,
  );
  const binding = reactionAttackBinding(input, commandLabel);
  if (binding.tag === "result") return binding;
  const { reactor, target, attack } = binding;
  const fillSet = reactionAttackFillSet(input, commandLabel);
  if (fillSet.tag === "result") return fillSet;
  const targetSpatialFacts = reactionAttackTargetSpatialFacts({
    state: input.state,
    commandLabel,
    subject,
    attack,
    fillSet,
  });
  if (targetSpatialFacts.tag === "needsTargetFacts") {
    return {
      tag: "result",
      result: needsHolesResult(input.state, subject, [
        fixedReactionAttackTargetHole(input.state, subject, attack),
      ]),
    };
  }
  if (targetSpatialFacts.tag !== "ok")
    return {
      tag: "result",
      result: reactionAttackTargetRefusal(input, fillSet, targetSpatialFacts),
    };
  const attackCircumstances = {
    state: input.state,
    attackerId: subject.reactorId,
    target,
    targetSpatialFacts: targetSpatialFacts.facts,
  };
  const beforeRoll = reactionAttackBeforeRoll({
    input,
    fillSet,
    attack: attackWithSettledAlternativeDamage({
      ...attackCircumstances,
      attack: attackWithSettledStraightMovementRider({
        ...attackCircumstances,
        attack,
      }),
    }),
  });
  if (beforeRoll.tag === "result") return beforeRoll;
  const context: ReactionAttackCommandContext = {
    input,
    commandLabel,
    reactor,
    target,
    attack: beforeRoll.attack,
    fillSet,
    targetSpatialFacts: targetSpatialFacts.facts,
    targetAdmission: targetSpatialFacts.targetAdmission,
    enemyProximity: targetSpatialFacts.enemyProximity,
  };
  return { tag: "ready", context };
}

/** The answers to the Reaction attack's questions, or why they are refused. */
function reactionAttackFillSet(
  input: OpportunityAttackResolutionInput,
  label: ReactionAttackCommandContext["commandLabel"],
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | ResolvedAttackFillSet {
  const { subject } = input;
  const fillSet = attackFillSet(
    reactionAttackFills(subject, input.fills),
    subject.reactorId,
    input.state,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      subject.reactorId,
      "attackRollAgainstEnemy",
    ),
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
  const reactionFillIssue = reactionAttackFillIssue(
    fillSet,
    label,
    subject.targetId,
  );
  return reactionFillIssue === null
    ? fillSet
    : {
        tag: "result",
        result: invalidResult(input.state, "invalidFill", reactionFillIssue),
      };
}

/**
 * The ward's save, then Tactical Master's choice, before the roll, as in the
 * attacker's own attack. classes.md, Tactical Master: "When you attack with a
 * weapon whose mastery property you can use, you can replace that property".
 */
function reactionAttackBeforeRoll({
  input,
  fillSet,
  attack,
}: {
  readonly input: OpportunityAttackResolutionInput;
  readonly fillSet: ResolvedAttackFillSet;
  readonly attack: ReactionAttackCommandContext["attack"];
}):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly attack: ReactionAttackCommandContext["attack"];
    } {
  const { state, subject } = input;
  const ward = reactionAttackWardResult({
    state,
    subject,
    fills: input.fills,
    targetHole: fixedReactionAttackTargetHole(state, subject, attack),
  });
  if (ward !== null) return { tag: "result", result: ward };
  const grantedBy = attackGrantForHostSubject(subject);
  const decision = fillSet.tacticalMasterReplacementDecision;
  const hole = tacticalMasterReplacementDecisionHole(
    state,
    subject.reactorId,
    attack,
    grantedBy,
  );
  if (hole !== null && decision === undefined) {
    return {
      tag: "result",
      result:
        fillSet.attackRoll != null || fillSet.damageRoll != null
          ? invalidResult(
              state,
              "invalidFill",
              "Tactical Master replacement must be filled before the attack roll.",
            )
          : needsHolesResult(state, subject, [hole]),
    };
  }
  const replaced = tacticalMasterAttackWithReplacement({
    state,
    attackerId: subject.reactorId,
    attack,
    decision,
    grantedBy,
  });
  return replaced.tag === "invalid"
    ? {
        tag: "result",
        result: invalidResult(state, "invalidFill", replaced.message),
      }
    : replaced;
}

/**
 * The refusal of the target facts. A target where the attack can't be made is
 * marked as such when the attack asked for its distance: a chosen Reaction then
 * ends.
 */
function reactionAttackTargetRefusal(
  { state, subject }: OpportunityAttackResolutionInput,
  { attackRoll }: ResolvedAttackFillSet,
  issue: {
    readonly tag: "invalid" | "attackCannotBeMade";
    readonly message: string;
  },
): BattleResolutionResult {
  const refusal = invalidResult(state, "invalidFill", issue.message);
  return issue.tag === "attackCannotBeMade" &&
    reactionAttackAsksForDistance(subject) &&
    attackRoll == null
    ? { ...refusal, reactionCannotReachTarget: true }
    : refusal;
}

/** An Opportunity Attack takes its distance from the movement that provoked it. */
function reactionAttackAsksForDistance(
  subject: OpportunityAttackResolutionInput["subject"],
): boolean {
  return subject.command !== "opportunityAttack";
}

/** The fills the reaction attack itself reads. */
function reactionAttackFills(
  subject: OpportunityAttackResolutionInput["subject"],
  sentFills: OpportunityAttackResolutionInput["fills"],
): OpportunityAttackResolutionInput["fills"] {
  const fills =
    subject.command === "releaseReadiedAttack"
      ? readiedReleaseFills(subject, sentFills)
      : sentFills;
  const sentWithDecision = fills.find(
    (fill) =>
      fill.kind === "targetSpatialFacts" &&
      fill.holeId === ATTACK_TARGET_HOLE_ID,
  );
  return sentWithDecision?.kind === "targetSpatialFacts" &&
    fills.some(isAttackTargetChoice)
    ? fills
        .filter((fill) => fill !== sentWithDecision)
        .map((fill) =>
          isAttackTargetChoice(fill)
            ? withFactsSentBefore(fill, sentWithDecision.spatialFacts)
            : fill,
        )
    : fills;
}

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

const isAttackTargetChoice = (fill: BattleFill): fill is TargetChoiceFill =>
  fill.kind === "targetChoice" && fill.holeId === ATTACK_TARGET_HOLE_ID;

/** What came with the decision stands, unless the answer about the target says it anew. */
function withFactsSentBefore(
  fill: TargetChoiceFill,
  sentBefore: readonly BattleTargetSpatialFact[],
): TargetChoiceFill {
  const said = fill.spatialFacts ?? [];
  const isSaidAnew = (fact: BattleTargetSpatialFact) =>
    said.some(
      (other) =>
        other.kind === fact.kind &&
        (!("allyId" in other) ||
          !("allyId" in fact) ||
          other.allyId === fact.allyId),
    );
  return {
    ...fill,
    spatialFacts: [...sentBefore.filter((fact) => !isSaidAnew(fact)), ...said],
  };
}

function reactionAttackBinding(
  input: OpportunityAttackResolutionInput,
  commandLabel: ReactionAttackCommandContext["commandLabel"],
):
  | ({ readonly tag: "ready" } & Pick<
      ReactionAttackCommandContext,
      "reactor" | "target" | "attack"
    >)
  | {
      readonly tag: "result";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" }
      >;
    } {
  const subject = input.subject;
  const target = input.state.combatants.get(subject.targetId);
  const reactor = input.state.combatants.get(subject.reactorId);
  if (reactor === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "staleSubject",
        `${commandLabel} reactor is no longer in the battle.`,
      ),
    };
  }
  const attack = reactionAttackOption(input.state, subject);
  if (target === undefined || attack === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.state,
        "staleSubject",
        `${commandLabel} attack is no longer available.`,
      ),
    };
  }
  return { tag: "ready", reactor, target, attack };
}

/**
 * Why a reactor's own attack target fact for an Opportunity Attack can't be
 * used: its distance, and its cover if it states any, must be the ones ruled on
 * the threat.
 */
function suppliedOpportunityAttackTargetFactIssue(
  input: {
    readonly subject: OpportunityAttackResolutionInput["subject"];
    readonly attack: BoundSupportedAttackActionOption;
    readonly fillSet: ResolvedAttackFillSet;
  },
  suppliedDistanceFeet: NonNullable<
    ReturnType<typeof attackTargetDistanceFeet>
  >,
): string | null {
  if (input.subject.command !== "opportunityAttack") return null;
  if (Number(suppliedDistanceFeet) !== Number(input.subject.distanceFeet)) {
    return "Opportunity Attack target distance must match the reach-leaving trigger distance.";
  }
  const statedCover = attackTargetStatedCover(
    input.fillSet.targetSpatialFacts,
    input.subject.reactorId,
    input.subject.targetId,
    input.attack,
  );
  return statedCover === undefined ||
    statedCover === (input.subject.cover ?? "none")
    ? null
    : "Opportunity Attack target cover must match the cover the table ruled on its threat.";
}

function reactionAttackTargetSpatialFacts(input: {
  readonly state: BattleState;
  readonly commandLabel: string;
  readonly subject: OpportunityAttackResolutionInput["subject"];
  readonly attack: BoundSupportedAttackActionOption;
  readonly fillSet: ResolvedAttackFillSet;
}):
  | {
      readonly tag: "ok";
      readonly facts: readonly BattleTargetSpatialFact[];
      readonly targetAdmission: ReactionAttackTargetAdmission;
      readonly enemyProximity:
        | import("./ranged-attack-close-combat.ts").RangedAttackEnemyProximityEvidence
        | null;
    }
  | { readonly tag: "needsTargetFacts" }
  | {
      readonly tag: "invalid" | "attackCannotBeMade";
      readonly message: string;
    } {
  const suppliedDistanceFeet = attackTargetDistanceFeet(
    input.fillSet.targetSpatialFacts,
    input.subject.reactorId,
    input.subject.targetId,
    input.attack,
  );
  const suppliedFactIssue =
    suppliedDistanceFeet === null
      ? null
      : suppliedOpportunityAttackTargetFactIssue(input, suppliedDistanceFeet);
  if (suppliedFactIssue !== null) {
    return { tag: "invalid", message: suppliedFactIssue };
  }
  const facts = reactionAttackDistanceFacts(input, suppliedDistanceFeet);
  if (facts === undefined) return missingReactionAttackDistance(input);
  const deflectionIssue = attackDeflectionIssue(
    input.state,
    input.subject.reactorId,
    input.subject.targetId,
    input.attack,
    facts,
  );
  if (deflectionIssue !== null) {
    return { tag: "invalid", message: deflectionIssue };
  }
  const admission = attackTargetAdmission(
    input.state,
    input.subject.reactorId,
    input.subject.targetId,
    input.attack,
    facts,
  );
  if (admission === null)
    return {
      tag: "attackCannotBeMade",
      message: `${input.commandLabel} target is outside the selected attack's legal range or behind Total Cover.`,
    };
  const enemyProximity = qualifyAttackEnemyProximity(
    input.state,
    input.subject.reactorId,
    input.attack,
    facts,
  );
  if (isSpatialQualificationIssue(enemyProximity)) return enemyProximity;
  const factIssue = weaponLandingOrMovementFactIssue(
    input.subject.reactorId,
    input.subject.targetId,
    input.attack,
    facts,
  );
  if (factIssue !== null) return { tag: "invalid", message: factIssue };
  return { tag: "ok", facts, enemyProximity, targetAdmission: admission };
}

/**
 * A fixed-target reaction attack with no distance, or one whose hit moves its
 * target or can be answered by it: with no target input yet it asks for its
 * target's facts, and any other input lacks the distance fact.
 */
function missingReactionAttackDistance({
  subject,
  fillSet,
}: Pick<
  Parameters<typeof reactionAttackTargetSpatialFacts>[0],
  "subject" | "fillSet"
>):
  | { readonly tag: "needsTargetFacts" }
  | { readonly tag: "invalid"; readonly message: string } {
  return fillSet.targetId === undefined &&
    (fillSet.targetSpatialFacts.length === 0 ||
      !reactionAttackAsksForDistance(subject))
    ? { tag: "needsTargetFacts" }
    : {
        tag: "invalid",
        message:
          "Fixed-target reaction attacks require an exact attack target distance fact.",
      };
}

/**
 * The attack target hole for a reaction attack whose target the trigger fixed
 * but whose distance it didn't measure, such as a released readied attack.
 * Its only choice is that target, and it asks for the same facts as an
 * ordinary attack target: distance, enemy proximity and a thrown landing. An
 * Opportunity Attack has the target's cover from the walk, and doesn't ask it.
 */
function fixedReactionAttackTargetHole(
  state: BattleState,
  subject: OpportunityAttackResolutionInput["subject"],
  attack: BoundSupportedAttackActionOption,
): ReturnType<typeof attackTargetHole> {
  const hole = attackTargetHole(state, subject.reactorId, attack);
  const { damageTakenReactionRequests: _ofEveryTarget, ...ownHole } = hole;
  const { factRequests = [], ...attackRequest } = hole.attack;
  return {
    ...ownHole,
    ...reactionAttackDamageTakenReactionRequestsField(state, subject),
    attack: reactionAttackAsksForDistance(subject)
      ? { ...hole.attack, endsReactionIfImpossible: true }
      : {
          ...attackRequest,
          ...nonEmptyArrayProperty(
            "factRequests",
            factRequests.filter(
              (request) =>
                request.kind !== "attackTargetDistance" ||
                request.field !== "cover",
            ),
          ),
        },
    choices: [subject.targetId],
  };
}

/**
 * What the table says of the target's Reactions to the attack's damage. The
 * attacker has spent its own Reaction on the attack.
 */
function reactionAttackDamageTakenReactionRequestsField(
  state: BattleState,
  { reactorId, targetId }: OpportunityAttackResolutionInput["subject"],
): ReturnType<typeof damageTakenReactionRequestsField> {
  return damageTakenReactionRequestsField(state, {
    damageSourceId: reactorId,
    damagedIds: [targetId],
    distanceIsAsked: true,
  });
}

function reactionAttackDistanceFact(input: {
  readonly subject: OpportunityAttackResolutionInput["subject"];
  readonly attack: BoundSupportedAttackActionOption;
}):
  | Extract<BattleTargetSpatialFact, { readonly kind: "attackTargetDistance" }>
  | undefined {
  return Match.value(input.subject).pipe(
    Match.when({ command: "opportunityAttack" }, (subject) => ({
      kind: "attackTargetDistance" as const,
      actorId: subject.reactorId,
      targetId: subject.targetId,
      ...attackExecutionSelectionForOption(input.attack),
      distanceFeet: subject.distanceFeet,
      ...optionalProperty("cover", subject.cover),
    })),
    Match.whenOr(
      { command: "retaliationAttack" },
      { command: "releaseReadiedAttack" },
      () => undefined,
    ),
    Match.exhaustive,
  );
}

type ReactionAttackAfterRollInput = {
  readonly context: ReactionAttackCommandContext;
  readonly pendingAttackDamageReductions: readonly BattlePendingAttackDamageReduction[];
  readonly rollPreparation: Extract<
    ReactionAttackRollPreparation,
    { readonly tag: "ready" }
  >;
};

/**
 * A question the attack asks after its roll waits on the battle before that
 * roll, less the ammunition or thrown weapon the roll expended. The session
 * keeps the battle a Reaction waits on, and each answer replays the attack from
 * its roll there: what the roll and the hit did would happen twice, and a
 * target the hit knocked Prone would change the roll that hit it.
 */
function resolveReactionAttackAfterRoll(
  input: ReactionAttackAfterRollInput,
): BattleResolutionResult {
  const result = resolveReactionAttackRolled(input);
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    return result;
  }
  const state = stateWithReactionAttackWeaponExpended(
    input.context,
    input.context.input.state,
  );
  return { ...result, state, snapshot: snapshotBattle(state) };
}

/** The accepted roll fired its ammunition or threw its weapon, once. */
function stateWithReactionAttackWeaponExpended(
  { input, attack, targetSpatialFacts }: ReactionAttackCommandContext,
  state: BattleState,
): BattleState {
  const { subject } = input;
  return stateWithThrownWeaponReleasedPendingContinuation({
    state: spendAmmunitionForAcceptedAttackPendingContinuation({
      state,
      actorId: subject.reactorId,
      attack,
      subject,
    }),
    attackerId: subject.reactorId,
    attack,
    facts: targetSpatialFacts,
    subject,
  });
}

type PreparedReactionAttackHit = ReactionAttackDamagePathInput & {
  readonly brutalStrikePending: BrutalStrikePending | null;
};

function resolveReactionAttackRolled(
  afterRollInput: ReactionAttackAfterRollInput,
): BattleResolutionResult {
  const prepared = prepareReactionAttackHit(
    afterRollInput,
    reactionAttackRolledState(afterRollInput),
  );
  if (prepared.tag === "result") return prepared.result;
  return (
    openReactionAttackDefense(prepared.value) ??
    finishReactionAttackHit(prepared.value)
  );
}

function finishReactionAttackHit(
  prepared: PreparedReactionAttackHit,
): BattleResolutionResult {
  return resolveReactionAttackDamagePath({
    ...prepared,
    attackRolledState: battleStateAfterBrutalStrikeAttackCompletion(
      prepared.attackRolledState,
      prepared.brutalStrikePending,
    ),
  });
}

function reactionAttackRolledState(
  afterRollInput: ReactionAttackAfterRollInput,
): BattleState {
  const { input } = afterRollInput.context;
  const { subject } = input;
  const { activation, brutalStrikePending } =
    afterRollInput.rollPreparation.ownTurnUses;
  const { attackRollRelationshipFacts, hits: hit } =
    afterRollInput.rollPreparation;
  return stateWithReactionAttackWeaponExpended(
    afterRollInput.context,
    battleStateAfterBrutalStrikeRollSelection(
      consumeHelpAttackForAttackRoll(
        recordAttackRollOngoingFeatures(
          revealHidden(
            battleStateAfterAttackRollAfterRollUses(
              input.state,
              afterRollInput.rollPreparation.afterRollUses,
            ),
            subject.reactorId,
          ),
          subject.reactorId,
          subject.targetId,
          activation,
          attackRollRelationshipFacts,
          hit,
        ),
        subject.reactorId,
        subject.targetId,
      ),
      brutalStrikePending,
    ),
  );
}

function prepareReactionAttackHit(
  afterRollInput: ReactionAttackAfterRollInput,
  attackRolledState: BattleState,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "ready"; readonly value: PreparedReactionAttackHit } {
  const {
    input: resolutionInput,
    target,
    attack,
    fillSet,
  } = afterRollInput.context;
  const { subject } = resolutionInput;
  const {
    effectiveAttackRoll,
    hiddenBeforeAttack,
    ownTurnUses: { brutalStrike, brutalStrikePending },
  } = afterRollInput.rollPreparation;
  const { pendingAttackDamageReductions } = afterRollInput;
  const input = resolutionInput;
  const { hits: hit, criticalThreshold } = afterRollInput.rollPreparation;
  const critical = attackRollHitIsCritical({
    battle: attackRolledState,
    roll: effectiveAttackRoll,
    criticalThreshold,
    hit,
    attackerId: subject.reactorId,
    target,
    attack,
    targetSpatialFacts: afterRollInput.context.targetSpatialFacts,
  });
  const duplicateHit = weaponAttackDuplicateHit({
    resolution: input,
    attackRolledState,
    attackerId: subject.reactorId,
    targetId: subject.targetId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit,
    roll: effectiveAttackRoll,
    criticalThreshold,
    duplicateRoll: fillSet.duplicateHitInterceptionRoll,
    triggeredUseFills: fillSet.triggeredUseFills,
    targetHitFillsArePresent: attackTargetHitFillsArePresent(fillSet),
  });
  if (duplicateHit.tag === "result") return duplicateHit;
  if (duplicateHit.tag === "hitDuplicate") {
    return {
      tag: "result",
      result: resolvedResult(
        battleStateAfterBrutalStrikeAttackCompletion(
          duplicateHit.state,
          brutalStrikePending,
        ),
      ),
    };
  }
  const decisions = hitDamageDecisions({
    resolution: input,
    attack,
    attackerId: subject.reactorId,
    targetId: subject.targetId,
    selectedFrenzyDamageType: fillSet.frenzyDamageTypeChoice?.value,
    grantedBy: attackGrantForHostSubject(input.subject),
    hit,
    attackRolledState,
    attackKey: SINGLE_ATTACK_KEY,
  });
  if (decisions.tag === "result") return decisions;
  const hitFacts = reactionAttackHitFacts({
    state: attackRolledState,
    targetSpatialFacts: afterRollInput.context.targetSpatialFacts,
    subject,
    attack,
    fillSet,
    effectiveAttackRoll,
    hit,
    hiddenBeforeAttack,
    frenzyDamageType: decisions.frenzyDamageType,
    spellTargetDamageRiders: decisions.spellTargetDamageRiders,
    brutalStrike,
  });
  const {
    eligibleDamageRiders,
    eligibleDamageDiceChoiceUnitIds,
    eligibleDamageDieFloorChoiceUnitIds,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  } = hitFacts;
  return {
    tag: "ready",
    value: {
      context: afterRollInput.context,
      pendingAttackDamageReductions,
      attackRolledState,
      brutalStrikePending,
      brutalStrike,
      target,
      attack,
      fillSet,
      effectiveAttackRoll,
      critical,
      hit,
      eligibleDamageRiders,
      eligibleDamageDiceChoiceUnitIds,
      eligibleDamageDieFloorChoiceUnitIds,
      spellWeaponDamageRiders,
      spellTargetDamageRiders,
      hiddenBeforeAttack,
    },
  };
}

function openReactionAttackDefense(
  prepared: PreparedReactionAttackHit,
): BattleResolutionResult | null {
  const {
    context,
    attackRolledState,
    effectiveAttackRoll,
    critical,
    hit,
    eligibleDamageRiders,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  } = prepared;
  const { input, attack } = context;
  const { subject } = input;
  if (hit && input.handledInterruptTrigger !== "attackHit") {
    const reactionWindow = maybeOpenAttackHitReactionWindow({
      stateBeforeRoll: input.state,
      stateAfterRoll: attackRolledState,
      frame: {
        trigger: "attackHit",
        attackRollHoleId: ATTACK_ROLL_HOLE_ID,
        attackRollDependentFillHoleIds: [],
        attackerId: subject.reactorId,
        targetId: subject.targetId,
        attackRoll: effectiveAttackRoll,
        attackKind: attackKindForDeflectRedirect(attack),
        attackOutcomeFacts: attackOutcomeFactsForAttack(
          attackRolledState,
          subject.reactorId,
          attack,
          CREATURE_ATTACK_TARGET,
          attackGrantForHostSubject(input.subject),
        ),
        damageTypes: prospectiveAttackDamageTypes(
          attackRolledState,
          attackRolledState.combatants.get(subject.reactorId),
          attack,
          critical,
          effectiveAttackRoll,
          eligibleDamageRiders,
          spellWeaponDamageRiders,
          spellTargetDamageRiders,
        ),
        continuation: {
          kind: "replay",
          subject: input.subject,
          fills: attackFillsForAttackHitReplay(input.fills),
        },
      },
      handledInterruptTrigger: input.handledInterruptTrigger,
      battleObserverSenses: input.battleObserverSenses,
    });
    if (reactionWindow !== null) {
      return reactionWindow;
    }
  }
  return null;
}

type ReactionAttackHitFacts = {
  readonly eligibleDamageRiders: readonly OfferedAttackDamageRider[];
  readonly eligibleDamageDiceChoiceUnitIds: ReturnType<
    typeof eligibleWeaponDamageDiceRollChoiceProcedureRefs
  >;
  readonly eligibleDamageDieFloorChoiceUnitIds: ReturnType<
    typeof eligibleAttackDamageDieFloorProcedureRefs
  >;
  readonly spellWeaponDamageRiders: ReturnType<
    typeof activeSpellWeaponDamageRiders
  >;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
};

type ReactionAttackHitRiderFacts = Pick<
  ReactionAttackHitFacts,
  "eligibleDamageRiders" | "spellWeaponDamageRiders" | "spellTargetDamageRiders"
>;

function reactionAttackHitRiderFacts(input: {
  readonly state: BattleState;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly subject: OpportunityAttackResolutionInput["subject"];
  readonly attack: BoundSupportedAttackActionOption;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly hit: boolean;
  readonly frenzyDamageType: Exclude<
    ReturnType<typeof frenzyDamageTypeDecision>,
    { readonly tag: "decisionRequired" | "invalid" }
  >;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  readonly brutalStrike: BrutalStrikeSelection | null;
}): ReactionAttackHitRiderFacts {
  return {
    eligibleDamageRiders: input.hit
      ? [
          ...eligibleAttackDamageRiders(
            input.state,
            input.subject.reactorId,
            input.subject.targetId,
            input.attack,
            attackGrantForHostSubject(input.subject),
            input.effectiveAttackRoll,
            input.targetSpatialFacts,
            input.frenzyDamageType,
          ),
          ...(input.brutalStrike === null
            ? []
            : [brutalStrikeDamageRider(input.brutalStrike)]),
        ]
      : [],
    spellWeaponDamageRiders: input.hit
      ? activeSpellWeaponDamageRiders(
          input.state,
          input.subject.reactorId,
          input.attack,
          CREATURE_ATTACK_TARGET,
          attackGrantForHostSubject(input.subject),
        )
      : [],
    spellTargetDamageRiders: input.spellTargetDamageRiders,
  };
}

function reactionAttackHitFacts(input: {
  readonly state: BattleState;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly subject: OpportunityAttackResolutionInput["subject"];
  readonly attack: BoundSupportedAttackActionOption;
  readonly fillSet: ResolvedAttackFillSet;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly hit: boolean;
  readonly hiddenBeforeAttack: BattleHiddenState | null;
  readonly frenzyDamageType: Exclude<
    ReturnType<typeof frenzyDamageTypeDecision>,
    { readonly tag: "decisionRequired" | "invalid" }
  >;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  readonly brutalStrike: BrutalStrikeSelection | null;
}): ReactionAttackHitFacts {
  const riderFacts = reactionAttackHitRiderFacts(input);
  const {
    eligibleDamageRiders,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  } = riderFacts;
  const eligibleDamageDiceChoiceUnitIds = input.hit
    ? eligibleWeaponDamageDiceRollChoiceProcedureRefs(
        input.state,
        input.subject.reactorId,
        input.attack,
        "creature",
        attackGrantForHostSubject(input.subject),
      )
    : [];
  const eligibleDamageDieFloorChoiceUnitIds = input.hit
    ? eligibleAttackDamageDieFloorProcedureRefs(
        input.state,
        input.subject.reactorId,
        input.attack,
        input.attack.procedureRef,
      )
    : [];
  return {
    eligibleDamageRiders,
    eligibleDamageDiceChoiceUnitIds,
    eligibleDamageDieFloorChoiceUnitIds,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  };
}

type ReactionAttackDamagePathInput = {
  readonly context: ReactionAttackCommandContext;
  readonly pendingAttackDamageReductions: readonly BattlePendingAttackDamageReduction[];
  readonly attackRolledState: BattleState;
  readonly target: BattleCreatureState;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fillSet: ResolvedAttackFillSet;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly critical: boolean;
  readonly hit: boolean;
  readonly eligibleDamageRiders: readonly OfferedAttackDamageRider[];
  readonly eligibleDamageDiceChoiceUnitIds: ReturnType<
    typeof eligibleWeaponDamageDiceRollChoiceProcedureRefs
  >;
  readonly eligibleDamageDieFloorChoiceUnitIds: ReturnType<
    typeof eligibleAttackDamageDieFloorProcedureRefs
  >;
  readonly spellWeaponDamageRiders: ReturnType<
    typeof activeSpellWeaponDamageRiders
  >;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  /** The Brutal Strike chosen for this attack's roll, if any. */
  readonly brutalStrike: BrutalStrikeSelection | null;
  /** Whether the attacker was hidden before the attack, for Cunning Strike. */
  readonly hiddenBeforeAttack: BattleHiddenState | null;
};

/**
 * A reaction attack past its hit point, with the uses its order put after the
 * damage, the damage riders its damage gets, and the Cunning Strike effect
 * added to its Sneak Attack.
 */
type ReactionAttackAfterHitInput = Omit<
  ReactionAttackDamagePathInput,
  | "eligibleDamageRiders"
  | "eligibleDamageDiceChoiceUnitIds"
  | "hiddenBeforeAttack"
> & {
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
  /** The hit's pushes and pulls, which a Reaction window carries on. */
  readonly shovePushesBeforeDamage: readonly BattleShovePushOutcome[];
  /** The hit's damage riders, the Sneak Attack less any Cunning Strike cost. */
  readonly hitDamageRiders: readonly AttackDamageRider[];
  /** The weapon damage dice roll choices taken at the hit. */
  readonly hitWeaponDamageDiceRollChoices: readonly BattleProcedureExecutionRef[];
  readonly cunningStrike: CunningStrikeContext | null;
};

function resolveReactionAttackDamagePath(
  input: ReactionAttackDamagePathInput,
): BattleResolutionResult {
  if (
    !input.hit &&
    (input.fillSet.damageRoll !== undefined ||
      input.fillSet.sourceDamageRollPenaltyRolls.length > 0)
  ) {
    return invalidResult(
      input.context.input.state,
      "invalidFill",
      `${input.context.commandLabel} damage can only be filled after a hit.`,
    );
  }
  const hitUses = reactionAttackHitUses(input);
  if (hitUses.tag === "result") return hitUses.result;
  const { afterHitUses } = hitUses;
  return withReactionAttackShovePushes(
    Match.value(
      resolveWeaponMasteryGraze({
        state: afterHitUses.attackRolledState,
        attacker: input.context.reactor,
        targetId: input.context.target.combatantId,
        attack: input.attack,
        grantedBy: attackGrantForHostSubject(input.context.input.subject),
        hit: input.hit,
        attackRollHoleId: ATTACK_ROLL_HOLE_ID,
        fills: input.fillSet.triggeredUseFills,
      }),
    ).pipe(
      Match.when({ tag: "needsDecision" }, ({ hole }) =>
        needsHolesResult(
          afterHitUses.attackRolledState,
          input.context.input.subject,
          [hole],
        ),
      ),
      Match.when({ tag: "invalid" }, ({ message }) =>
        invalidResult(input.context.input.state, "invalidFill", message),
      ),
      Match.when({ tag: "damage" }, ({ damageByType }) =>
        resolveReactionAttackGrazeDamage(afterHitUses, damageByType),
      ),
      Match.when({ tag: "declined" }, () =>
        resolveReactionAttackMiss(afterHitUses),
      ),
      Match.when({ tag: "notApplicable" }, () =>
        input.hit
          ? resolveReactionAttackHitDamagePath(afterHitUses)
          : resolveReactionAttackMiss(afterHitUses),
      ),
      Match.exhaustive,
    ),
    afterHitUses.shovePushesBeforeDamage,
  );
}

/**
 * The reaction attack's uses at its hit point (Stunning Strike, Push, Topple,
 * Sap), or the
 * result that stops it first: their decision or save hole, or a fill they
 * can't take.
 */
function reactionAttackHitUses(input: ReactionAttackDamagePathInput):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly afterHitUses: ReactionAttackAfterHitInput;
    } {
  const hitUses = resolveAttackHitUses({
    state: input.attackRolledState,
    attacker: input.context.reactor,
    target: input.target,
    attack: input.attack,
    grantedBy: attackGrantForHostSubject(input.context.input.subject),
    hit: input.hit,
    criticalHit: input.critical,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    targetSpatialFacts: input.context.targetSpatialFacts,
    fills: input.fillSet.triggeredUseFills,
    brutalStrike: input.brutalStrike,
    // A reaction attack is no Attack action.
    attackAction: false,
    // A Reaction attack has no Cleave or Horde Breaker after it.
    followUpAttacks: [],
    damageRiders: input.eligibleDamageRiders,
    weaponDamageDiceRollChoices: input.eligibleDamageDiceChoiceUnitIds,
    // A Reaction attack's hit offers no spell cast with the attacker's Bonus
    // Action, and its procedure opens no Reaction window at a step of its hit's
    // order, yet.
    damageSpellUses: [],
    ...NO_HIT_SPELL_CASTING,
    order: HIT_ORDER_WITHOUT_REACTION_WINDOWS,
  });
  if (hitUses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.context.input.state,
        "invalidFill",
        hitUses.message,
      ),
    };
  }
  if (hitUses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.attackRolledState,
        input.context.input.subject,
        hitUses.holes,
      ),
    };
  }
  const hitRiders = attackHitRiders({
    state: hitUses.state,
    invalidState: input.context.input.state,
    attackRolledState: input.attackRolledState,
    subject: input.context.input.subject,
    attackerId: input.context.input.subject.reactorId,
    targetId: input.target.combatantId,
    attack: input.attack,
    smotheringDecision: input.fillSet.smotheringDecision,
    attackRoll: input.effectiveAttackRoll,
    hit: input.hit,
    targetSpatialFacts: input.context.targetSpatialFacts,
  });
  if (hitRiders.tag === "result") return hitRiders;
  const target = hitRiders.state.combatants.get(input.target.combatantId);
  /* v8 ignore start -- @preserve -- Internal invariant: no use at the hit removes a creature from the battle. */
  if (target === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        input.context.input.state,
        "invalidFill",
        "A reaction attack's target left the battle at its hit.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const cunningStrikeOption = cunningStrikeOptionAtHit({
    fill: input.fillSet.cunningStrikeOption,
    attackerId: input.context.input.subject.reactorId,
    targetId: input.context.input.subject.targetId,
    hit: input.hit,
    hitDamageRiders: hitUses.damageRiders,
    hiddenBeforeAttack: input.hiddenBeforeAttack,
    attackRolledState: input.attackRolledState,
    invalidState: input.context.input.state,
    subject: input.context.input.subject,
  });
  if (cunningStrikeOption.tag === "result") return cunningStrikeOption;
  return {
    tag: "ok",
    afterHitUses: {
      ...input,
      attack: hitRiders.attack,
      attackRolledState: hitRiders.state,
      target,
      afterDamage: hitUses.afterDamage,
      shovePushesBeforeDamage: [
        ...hitUses.shovePushes,
        ...hitRiders.shovePushes,
      ],
      hitDamageRiders: cunningStrikeOption.attackDamageRiders,
      hitWeaponDamageDiceRollChoices: hitUses.weaponDamageDiceRollChoices,
      cunningStrike: cunningStrikeOption.cunningStrike,
    },
  };
}

/**
 * The result with pushes that came before its own: the pushes of the uses
 * before the attack's damage come first, then those after it.
 */
function withReactionAttackShovePushes(
  result: BattleResolutionResult,
  shovePushes: readonly BattleShovePushOutcome[],
): BattleResolutionResult {
  return result.tag === "resolved" && shovePushes.length > 0
    ? {
        ...result,
        shovePushes: [...shovePushes, ...(result.shovePushes ?? [])],
      }
    : result;
}

function resolveReactionAttackGrazeDamage(
  input: ReactionAttackAfterHitInput,
  damageByTypeBeforeTargetAdjustments: Extract<
    BattleAttackDamageEvent,
    { readonly kind: "aggregateDamage" }
  >["damageByTypeBeforeTargetAdjustments"],
): BattleResolutionResult {
  return resolveReactionAttackDamageTransaction({
    resolutionInput: input.context.input,
    fillSet: input.fillSet,
    targetSpatialFacts: input.context.targetSpatialFacts,
    preConsumptionState: input.attackRolledState,
    attacker: input.context.reactor,
    target: input.target,
    attack: input.attack,
    effectiveAttackRoll: input.effectiveAttackRoll,
    critical: false,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions,
    afterDamage: input.afterDamage,
    brutalStrikeChosen: input.brutalStrike !== null,
    shovePushesBeforeDamage: input.shovePushesBeforeDamage,
    path: { kind: "fixed", damageByTypeBeforeTargetAdjustments },
  });
}

function resolveReactionAttackHitDamagePath(
  input: ReactionAttackAfterHitInput,
): BattleResolutionResult {
  // A rider (Sneak Attack, Hunter's Mark) rolls its dice on top of a flat
  // weapon's fixed damage, as on the main attack path.
  const fixedDamageAmount =
    !attackSmothersInsteadOfDamage(input.attack) &&
    (input.hitDamageRiders.length > 0 ||
      input.spellTargetDamageRiders.length > 0 ||
      input.spellWeaponDamageRiders.length > 0)
      ? null
      : fixedAttackDamageAmount(
          input.attackRolledState,
          input.attackRolledState.combatants.get(
            input.context.input.subject.reactorId,
          ),
          input.target,
          input.attack,
          input.effectiveAttackRoll,
        );
  if (fixedDamageAmount !== null) {
    return resolveReactionAttackFixedDamage(input);
  }
  const damageRoll = input.fillSet.damageRoll;
  if (damageRoll === undefined)
    return resolveReactionAttackMissingDamage(input);
  return resolveReactionAttackRolledDamage({ ...input, damageRoll });
}

function resolveReactionAttackMiss(
  input: ReactionAttackAfterHitInput,
): BattleResolutionResult {
  const { context, attackRolledState } = input;
  const { input: resolutionInput, fillSet } = context;
  if (fillSet.damageDispositionFilled) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      `${context.commandLabel} damage can only be filled after a hit.`,
    );
  }
  const relationshipIssue =
    fillSet.damageRelationshipDecisions.unexpectedFillForAbsentEvent(
      ATTACK_ROLL_HOLE_ID,
    ) ??
    weaponMasteryDamageDealtUsesWithoutDamageIssue(
      fillSet.triggeredUseFills,
      ATTACK_ROLL_HOLE_ID,
    );
  if (relationshipIssue !== null) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      relationshipIssue,
    );
  }
  // The accepted roll already threw a thrown weapon, hit or miss.
  return {
    tag: "resolved",
    state: attackRolledState,
    snapshot: snapshotBattle(attackRolledState),
  };
}

function resolveReactionAttackFixedDamage(
  input: ReactionAttackAfterHitInput,
): BattleResolutionResult {
  const { context, attackRolledState } = input;
  const { input: resolutionInput, fillSet } = context;
  if (fillSet.damageRoll != null) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      "Fixed attack damage does not use a rolled damage fill.",
    );
  }
  const fixedDamageByTypeBeforeTargetAdjustments =
    fixedAttackDamageByTypeEntries(
      attackRolledState,
      attackRolledState.combatants.get(context.input.subject.reactorId),
      input.attack,
      input.effectiveAttackRoll,
    );
  if (fixedDamageByTypeBeforeTargetAdjustments === null) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      `${context.commandLabel} fixed damage is no longer available.`,
    );
  }
  return resolveReactionAttackDamageTransaction({
    resolutionInput,
    fillSet,
    targetSpatialFacts: context.targetSpatialFacts,
    preConsumptionState: attackRolledState,
    attacker: input.context.reactor,
    target: input.target,
    attack: input.attack,
    effectiveAttackRoll: input.effectiveAttackRoll,
    critical: input.critical,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions,
    afterDamage: input.afterDamage,
    brutalStrikeChosen: input.brutalStrike !== null,
    shovePushesBeforeDamage: input.shovePushesBeforeDamage,
    path: {
      kind: "fixed",
      damageByTypeBeforeTargetAdjustments:
        fixedDamageByTypeBeforeTargetAdjustments,
    },
  });
}

function resolveReactionAttackMissingDamage(
  input: ReactionAttackAfterHitInput,
): BattleResolutionResult {
  const { context, attackRolledState } = input;
  const { input: resolutionInput, fillSet } = context;
  if (fillSet.sourceDamageRollPenaltyRolls.length > 0) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  return needsHolesResult(attackRolledState, resolutionInput.subject, [
    attackDamageHole(
      input.attack,
      input.critical,
      input.effectiveAttackRoll,
      input.hitDamageRiders,
      input.spellWeaponDamageRiders,
      input.spellTargetDamageRiders,
      ongoingFeatureDamageModifier(
        attackRolledState,
        attackRolledState.combatants.get(context.input.subject.reactorId),
        input.attack,
      ),
      input.hitWeaponDamageDiceRollChoices,
      input.eligibleDamageDieFloorChoiceUnitIds,
      { tag: "offered", state: attackRolledState },
    ),
  ]);
}

type ReactionAttackDamageRoll = NonNullable<
  ResolvedAttackFillSet["damageRoll"]
>;

function resolveReactionAttackRolledDamage(
  input: ReactionAttackAfterHitInput & {
    readonly damageRoll: ReactionAttackDamageRoll;
  },
): BattleResolutionResult {
  const { context, attackRolledState } = input;
  const { input: resolutionInput, fillSet } = context;
  const damageValidation = validateAttackDamageFill(
    input.damageRoll,
    input.attack,
    input.critical,
    input.effectiveAttackRoll,
    input.hitDamageRiders,
    input.spellWeaponDamageRiders,
    input.spellTargetDamageRiders,
    ongoingFeatureDamageModifier(
      attackRolledState,
      attackRolledState.combatants.get(context.input.subject.reactorId),
      input.attack,
    ),
    input.hitWeaponDamageDiceRollChoices,
    input.eligibleDamageDieFloorChoiceUnitIds,
    { tag: "offered", state: attackRolledState },
  );
  if (Result.isFailure(damageValidation)) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      damageValidation.failure,
    );
  }
  const damageSource = attackRolledState.combatants.get(
    context.input.subject.reactorId,
  );
  const damageRollByType = attackDamageByTypeEntries(
    attackRolledState,
    damageSource,
    input.attack,
    input.attack.procedureRef,
    input.damageRoll,
    damageValidation.success.abilityModifierChoice,
    input.critical,
    input.effectiveAttackRoll,
    input.hitDamageRiders,
    input.spellWeaponDamageRiders,
    input.spellTargetDamageRiders,
  );
  const expectedSourcePenaltyHole =
    sourceDamageRollPenaltyRollHoleForDamageRoll(
      damageSource,
      damageAmountByTypeEntriesToMap(damageRollByType),
      input.damageRoll.holeId,
    );
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHole === null ? [] : [expectedSourcePenaltyHole],
    ) !== undefined
  ) {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    damageSource,
    damageAmountByTypeEntriesToMap(damageRollByType),
    input.damageRoll.holeId,
    sourceDamageRollPenaltyRollForDamageRoll(
      fillSet.sourceDamageRollPenaltyRolls,
      damageSource,
      damageAmountByTypeEntriesToMap(damageRollByType),
      input.damageRoll.holeId,
    ),
  );
  if (sourcePenalty.tag === "invalid") {
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        sourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    );
  }
  if (sourcePenalty.tag === "needsHoles") {
    return needsHolesResult(attackRolledState, resolutionInput.subject, [
      ...sourcePenalty.holes,
    ]);
  }
  return resolveReactionAttackDamageTransaction({
    resolutionInput,
    fillSet,
    targetSpatialFacts: context.targetSpatialFacts,
    // The casting of each spell roll the damage took a modifier on uses it.
    preConsumptionState: stateWithAttackSpellDamageRollAbilityModifierUses(
      attackRolledState,
      damageValidation.success.components,
      input.damageRoll,
    ),
    attacker: input.context.reactor,
    target: input.target,
    attack: input.attack,
    effectiveAttackRoll: input.effectiveAttackRoll,
    critical: input.critical,
    pendingAttackDamageReductions: input.pendingAttackDamageReductions,
    afterDamage: input.afterDamage,
    brutalStrikeChosen: input.brutalStrike !== null,
    shovePushesBeforeDamage: input.shovePushesBeforeDamage,
    path: {
      kind: "rolled",
      damageRollByType: damageAmountByTypeMapEntries(
        sourcePenalty.damageByType,
      ),
      damageEventHoleId: input.damageRoll.holeId,
      attackDamageRiders: input.hitDamageRiders,
      weaponDamageDiceRollChoice:
        damageValidation.success.weaponDamageDiceRollChoice,
      cunningStrike: input.cunningStrike,
    },
  });
}

function resolveReactionAttackDamageTransaction(input: {
  readonly resolutionInput: OpportunityAttackResolutionInput;
  readonly fillSet: ResolvedAttackFillSet;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly preConsumptionState: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: BoundSupportedAttackActionOption;
  readonly effectiveAttackRoll: BattleAttackRollResult;
  readonly critical: boolean;
  readonly pendingAttackDamageReductions: readonly BattlePendingAttackDamageReduction[];
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
  readonly brutalStrikeChosen: boolean;
  readonly shovePushesBeforeDamage: readonly BattleShovePushOutcome[];
  readonly path: ReactionAttackDamagePath;
}): BattleResolutionResult {
  const {
    resolutionInput,
    fillSet,
    targetSpatialFacts,
    preConsumptionState,
    target,
    attack,
    effectiveAttackRoll,
    critical,
    pendingAttackDamageReductions,
    path,
  } = input;
  const subject = resolutionInput.subject;

  const damageEvent: BattleAttackDamageEvent = Match.value(path).pipe(
    byReactionAttackDamagePathKind("fixed", (fixed) => ({
      kind: "aggregateDamage" as const,
      damageByTypeBeforeTargetAdjustments:
        fixed.damageByTypeBeforeTargetAdjustments,
    })),
    byReactionAttackDamagePathKind("rolled", (rolled) => ({
      kind: "rolledDamage" as const,
      damageRollByType: rolled.damageRollByType,
    })),
    Match.exhaustive,
  );
  const reducedDamageEvent = attackDamageEventAfterPendingReductions(
    damageEvent,
    pendingAttackDamageReductions,
  );
  const spellReduction = applyAvailableSpellDamageReduction(
    target,
    damageAmountByTypeEntriesToMap(
      attackDamageEventEntries(reducedDamageEvent),
    ),
    fillSet.spellDamageReductionRoll,
  );

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellReduction.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        spellReduction,
        "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */

  if (spellReduction.tag === "needsHoles") {
    return needsHolesResult(
      preConsumptionState,
      resolutionInput.subject,
      spellReduction.holes,
    );
  }

  const reducedDamageEventAfterSpellReduction = attackDamageEventWithEntries(
    reducedDamageEvent,
    damageAmountByTypeMapEntries(spellReduction.damageByType),
  );
  const spellReducedState = {
    ...preConsumptionState,
    combatants: new Map(preConsumptionState.combatants).set(
      target.combatantId,
      spellReduction.target,
    ),
  };
  const { damageAmount: reducedDamageAmount, damageTypes: reducedDamageTypes } =
    attackDamageEventTakenByTarget(
      spellReducedState,
      spellReduction.target,
      reducedDamageEventAfterSpellReduction,
    );

  const dispositionCheck = reactionAttackDamageDispositionCheck({
    resolutionInput,
    fillSet,
    preConsumptionState,
    attack,
    target: spellReduction.target,
    damageAmount: reducedDamageAmount,
  });
  if (dispositionCheck !== null) return dispositionCheck;

  const damageEventHoleId = Match.value(path).pipe(
    byReactionAttackDamagePathKind("fixed", () => ATTACK_ROLL_HOLE_ID),
    byReactionAttackDamagePathKind(
      "rolled",
      (rolled) => rolled.damageEventHoleId,
    ),
    Match.exhaustive,
  );
  // The attack's uses after its damage and Slow wait with the damage, so
  // they come once it is dealt (ASSUMPTIONS.md A88, A90).
  const sharedContinuationFacts = {
    kind: "primaryAttackDamage" as const,
    attack,
    fills: reactionAttackFills(subject, resolutionInput.fills),
    hitAfterDamage: attackHitAfterDamage({
      afterDamage: input.afterDamage,
      hitEffectSpellUses: NO_HIT_SPELL_CASTING.hitEffectSpellUses,
      criticalHit: critical,
      brutalStrikeChosen: input.brutalStrikeChosen,
      targetSpatialFacts,
    }),
    concentrationSavingThrows: fillSet.concentrationSavingThrows,
    saveGatedConditionWithRepeatDamageRepeatSaves:
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    damageDisposition: fillSet.damageDisposition,
    damageRelationships: { damageEventHoleId, fills: resolutionInput.fills },
    ...nonEmptyArrayProperty(
      "shovePushesBeforeDamage",
      input.shovePushesBeforeDamage,
    ),
  };
  const attackDamageContinuation = Match.value(path).pipe(
    byReactionAttackDamagePathKind("fixed", () => ({
      ...sharedContinuationFacts,
      attackDamageRiders: [],
    })),
    byReactionAttackDamagePathKind("rolled", (rolled) => ({
      ...sharedContinuationFacts,
      attackDamageRiders: rolled.attackDamageRiders,
      ...(rolled.weaponDamageDiceRollChoice === null
        ? {}
        : { weaponDamageDiceRollChoice: rolled.weaponDamageDiceRollChoice }),
      ...optionalProperty(
        "cunningStrike",
        cunningStrikeDamageContinuation(rolled.cunningStrike),
      ),
    })),
    Match.exhaustive,
  );

  // The attack-damage window resumes from its own frame and finishes the
  // attack there, its uses after the damage included, never returning here.
  // The accepted roll already threw a thrown weapon; the public result
  // reports it once the attack is over.
  const attackDamageReactionWindow = maybeOpenSightReactionWindow(
    spellReducedState,
    {
      trigger: "attackDamage",
      continuation: attackDamageInterruptionFrame({
        participant: resolutionInput.subject,
        targetId: subject.targetId,
        targetSpatialFacts,
        attackResult: effectiveAttackRoll,
        damageInput: reducedDamageEventAfterSpellReduction,
        critical,
        continuation: attackDamageContinuation,
      }),
    },
    resolutionInput.handledInterruptTrigger,
    resolutionInput.battleObserverSenses,
  );
  if (attackDamageReactionWindow !== null) {
    return attackDamageReactionWindow;
  }

  const concentrationSave = concentrationSavingThrowHole(
    spellReducedState,
    spellReduction.target,
    reducedDamageAmount,
  );
  const primaryConcentrationSavingThrow =
    concentrationSave === null
      ? undefined
      : concentrationSavingThrowFillFor(
          fillSet.concentrationSavingThrows,
          concentrationSave,
        );
  const concentrationSaveCheck =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state: spellReducedState,
      target: spellReduction.target,
      damageAmount: reducedDamageAmount,
      fills: fillSet.concentrationSavingThrows,
    });

  if (concentrationSaveCheck.tag === "needsHoles") {
    return needsHolesResult(
      preConsumptionState,
      resolutionInput.subject,
      concentrationSaveCheck.holes,
    );
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (concentrationSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      concentrationSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */

  const saveGatedConditionWithRepeatSaveCheck =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: spellReducedState,
      target: spellReduction.target,
      damageAmount: reducedDamageAmount,
      fills: fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageOccurrenceKey:
        saveGatedConditionDamageOccurrenceKeyForHole(damageEventHoleId),
    });

  if (saveGatedConditionWithRepeatSaveCheck.tag === "needsHoles") {
    return needsHolesResult(
      preConsumptionState,
      resolutionInput.subject,
      saveGatedConditionWithRepeatSaveCheck.holes,
    );
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (saveGatedConditionWithRepeatSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      saveGatedConditionWithRepeatSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */

  const pathDamageApplication = Match.value(path).pipe(
    byReactionAttackDamagePathKind("fixed", () => ({
      attackDamageRiders: [] as const,
    })),
    byReactionAttackDamagePathKind("rolled", (rolled) => ({
      attackDamageRiders: rolled.attackDamageRiders,
      ...(rolled.weaponDamageDiceRollChoice === null
        ? {}
        : { weaponDamageDiceRollChoice: rolled.weaponDamageDiceRollChoice }),
    })),
    Match.exhaustive,
  );
  const attackDamage: Parameters<typeof attackHitPointDamageApplication>[0] = {
    state: spellReducedState,
    attackerId: subject.reactorId,
    targetId: subject.targetId,
    damageAmount: reducedDamageAmount,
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
    ...pathDamageApplication,
    concentrationSavingThrow: primaryConcentrationSavingThrow,
    saveGatedConditionDamageRepeatSave: {
      kind: "repeatSave",
      fills: fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      occurrenceKey:
        saveGatedConditionDamageOccurrenceKeyForHole(damageEventHoleId),
    },
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      fillSet.concentrationSavingThrows,
    spatialFacts: targetSpatialFacts,
  };
  const application = attackHitPointDamageApplication(attackDamage);
  const damage =
    application === undefined
      ? { tag: "ok" as const, state: spellReducedState, consumedFills: [] }
      : resolveDamageRelationshipApplication({
          application,
          damageEventHoleId,
          fills: resolutionInput.fills,
        });
  if (damage.tag === "needsHoles")
    return needsHolesResult(
      preConsumptionState,
      resolutionInput.subject,
      damage.holes,
    );
  if (damage.tag === "invalid")
    return invalidResult(resolutionInput.state, "invalidFill", damage.message);
  const damagedState =
    application === undefined
      ? spellReducedState
      : finishAttackDamageApplication(attackDamage, damage.state);

  const vexState = stateAfterVexWeaponDamage({
    state: damagedState,
    attackerId: subject.reactorId,
    targetId: subject.targetId,
    attack: input.attack,
    grantedBy: attackGrantForHostSubject(subject),
    damageAmount: Number(reducedDamageAmount),
  });
  const afterDamagePath = Match.value(path).pipe(
    byReactionAttackDamagePathKind("fixed", () => ({
      tag: "ok" as const,
      state: vexState,
    })),
    byReactionAttackDamagePathKind("rolled", (rolled) =>
      cunningStrikeAfterDamageAtReactionAttack(
        resolveCunningStrikeAfterAttackDamage({
          state: vexState,
          selected: rolled.cunningStrike,
          savingThrow: fillSet.cunningStrikeSavingThrow,
          movement: fillSet.cunningStrikeMovement,
          toolPossession: fillSet.cunningStrikeToolPossession,
          endTurnCover: fillSet.cunningStrikeEndTurnCover,
        }),
      ),
    ),
    Match.exhaustive,
  );

  const afterDamageEvent = {
    trigger: "afterDamage" as const,
    damageSourceId: subject.reactorId,
    damagedId: subject.targetId,
    damageAmount: reducedDamageAmount,
    reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
      facts: targetSpatialFacts,
      damagedId: subject.targetId,
      damageSourceId: subject.reactorId,
    }),
    ...distanceAfterPushField({
      attackerId: subject.reactorId,
      targetId: subject.targetId,
      facts: targetSpatialFacts,
      pushes: input.shovePushesBeforeDamage,
      relocatedCreatureIds: input.afterDamage.earlier.relocatedCreatureIds,
    }),
  };
  const workAfterDamage = {
    ...input,
    afterDamagePath,
    damageAmount: Number(reducedDamageAmount),
  };
  const hitUsesAfterDamage = reactionAttackHitUsesAfterDamage(workAfterDamage);
  const damageDealtUses = reactionAttackReactionThenDamageDealtUses({
    ...workAfterDamage,
    afterDamageEvent,
    hitUsesAfterDamage,
  });
  if (damageDealtUses.tag === "result") return damageDealtUses.result;

  const afterDamageReactionWindow =
    reactionAttackAfterDamageReactionWindowWithoutHitUses({
      state: damageDealtUses.state,
      afterDamageEvent,
      hitUsesAfterDamage,
      resolutionInput,
      shovePushes: [
        ...input.shovePushesBeforeDamage,
        ...damageDealtUses.shovePushes,
      ],
    });
  if (afterDamageReactionWindow !== null) {
    return afterDamageReactionWindow;
  }

  return withReactionAttackShovePushes(
    {
      tag: "resolved",
      state: damageDealtUses.state,
      snapshot: snapshotBattle(damageDealtUses.state),
    },
    damageDealtUses.shovePushes,
  );
}

function reactionAttackDamageDispositionCheck(
  input: Pick<
    Parameters<typeof resolveReactionAttackDamageTransaction>[0],
    "resolutionInput" | "fillSet" | "preConsumptionState" | "attack" | "target"
  > & {
    readonly damageAmount: Parameters<
      typeof attackDamageDispositionHole
    >[0]["damageAmount"];
  },
): BattleResolutionResult | null {
  const { resolutionInput, fillSet, preConsumptionState, attack } = input;
  const damageDispositionHole = attackDamageDispositionHole({
    state: preConsumptionState,
    attack,
    attackerId: resolutionInput.subject.reactorId,
    target: input.target,
    damageAmount: input.damageAmount,
  });
  const damageDispositionValidation = damageDispositionFillValidation({
    hole: damageDispositionHole,
    filled: fillSet.damageDispositionFilled,
    value: fillSet.damageDisposition,
  });

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      resolutionInput.state,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */

  if (damageDispositionHole !== null && !fillSet.damageDispositionFilled) {
    return needsHolesResult(preConsumptionState, resolutionInput.subject, [
      damageDispositionHole,
    ]);
  }

  return null;
}

type ReactionAttackWorkAfterDamageInput = Parameters<
  typeof reactionAttackDamageDealtUses
>[0];

type ReactionAttackAfterDamageEvent = Omit<
  Extract<BattleInterruptCheckpointInput, { readonly trigger: "afterDamage" }>,
  "continuation"
>;

/**
 * The hit's work after the reaction attack's damage, when it has any: the
 * uses its order put after the damage, or Slow.
 */
function reactionAttackHitUsesAfterDamage(
  input: ReactionAttackWorkAfterDamageInput,
): BattleAttackHitUsesAfterDamage | undefined {
  const { afterDamagePath } = input;
  return afterDamagePath.tag === "ok"
    ? attackHitUsesAfterDamageWork({
        afterDamage: input.afterDamage,
        damageDealt: {
          state: afterDamagePath.state,
          attacker: input.attacker,
          target: input.target,
          attack: input.attack,
          grantedBy: attackGrantForHostSubject(input.resolutionInput.subject),
          attackRollHoleId: ATTACK_ROLL_HOLE_ID,
          fills: input.fillSet.triggeredUseFills,
          damageAmount: input.damageAmount,
        },
        hitEffectSpellUses: NO_HIT_SPELL_CASTING.hitEffectSpellUses,
        criticalHit: input.critical,
        brutalStrikeChosen: input.brutalStrikeChosen,
        targetSpatialFacts: input.targetSpatialFacts,
      })
    : undefined;
}

/**
 * A Reaction to the reaction attack's damage, when the hit has work after the
 * damage: it comes right after the damage, before the uses the hit's order put
 * after the damage and Slow, which wait with the attack (ASSUMPTIONS.md A90).
 * With no such Reaction, the uses at the damage-dealt point run here.
 */
function reactionAttackReactionThenDamageDealtUses(
  input: ReactionAttackWorkAfterDamageInput & {
    readonly afterDamageEvent: ReactionAttackAfterDamageEvent;
    readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage | undefined;
  },
): ReturnType<typeof reactionAttackDamageDealtUses> {
  const { afterDamagePath, hitUsesAfterDamage, resolutionInput } = input;
  const subject = resolutionInput.subject;
  const window =
    afterDamagePath.tag === "ok" && hitUsesAfterDamage !== undefined
      ? maybeOpenInterruptWindow(
          afterDamagePath.state,
          {
            ...input.afterDamageEvent,
            continuation: primaryAttackAfterDamageWork({
              subject,
              firstTargetId: subject.targetId,
              attack: input.attack,
              fills: reactionAttackFills(subject, resolutionInput.fills),
              hitUsesAfterDamage,
              ...nonEmptyArrayProperty(
                "shovePushesBeforeDamage",
                input.shovePushesBeforeDamage,
              ),
            }),
          },
          resolutionInput.handledInterruptTrigger,
        )
      : null;
  return window === null
    ? reactionAttackDamageDealtUses(input)
    : { tag: "result", result: window };
}

/**
 * A Reaction to the reaction attack's damage once its uses are done, for a
 * hit with no work after the damage (otherwise that Reaction came first).
 */
function reactionAttackAfterDamageReactionWindowWithoutHitUses(input: {
  readonly state: BattleState;
  readonly afterDamageEvent: ReactionAttackAfterDamageEvent;
  readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage | undefined;
  readonly resolutionInput: OpportunityAttackResolutionInput;
  /** The attack's pushes and pulls, reported once the Reaction is over. */
  readonly shovePushes: readonly BattleShovePushOutcome[];
}): ReturnType<typeof maybeOpenInterruptWindow> {
  return input.hitUsesAfterDamage === undefined
    ? maybeOpenInterruptWindow(
        input.state,
        {
          ...input.afterDamageEvent,
          continuation: {
            kind: "afterDamageSequence",
            subject: input.resolutionInput.subject,
            ...nonEmptyArrayProperty(
              "shovePushesBeforeDamage",
              input.shovePushes,
            ),
            events: [],
            objectDamages: [],
            objectIgnitions: [],
            droppedObjects: [],
          },
        },
        input.resolutionInput.handledInterruptTrigger,
      )
    : null;
}

/**
 * The reaction attack's uses at its damage-dealt point (Slow), or the result
 * that stops it first: their decision hole, or a fill they can't take.
 */
function reactionAttackDamageDealtUses(
  input: Parameters<typeof resolveReactionAttackDamageTransaction>[0] & {
    readonly afterDamagePath:
      | { readonly tag: "ok"; readonly state: BattleState }
      | ReturnType<typeof cunningStrikeAfterDamageAtReactionAttack>;
    readonly damageAmount: number;
  },
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    } {
  const { afterDamagePath } = input;
  if (afterDamagePath.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.preConsumptionState,
        input.resolutionInput.subject,
        afterDamagePath.holes,
      ),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterDamagePath.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.resolutionInput.state,
        "invalidFill",
        afterDamagePath.message,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const hitUses = resolveTriggeredUseBodiesAfterAttackDamage({
    state: afterDamagePath.state,
    fills: input.fillSet.triggeredUseFills,
    afterDamage: input.afterDamage,
  });
  if (hitUses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.preConsumptionState,
        input.resolutionInput.subject,
        hitUses.holes,
      ),
    };
  }
  if (hitUses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.resolutionInput.state,
        "invalidFill",
        hitUses.message,
      ),
    };
  }
  const uses = resolveWeaponMasteryDamageDealtUses({
    state: hitUses.state,
    attacker: input.attacker,
    target: input.target,
    attack: input.attack,
    grantedBy: attackGrantForHostSubject(input.resolutionInput.subject),
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    fills: input.fillSet.triggeredUseFills,
    damageAmount: input.damageAmount,
  });
  if (uses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.preConsumptionState,
        input.resolutionInput.subject,
        uses.holes,
      ),
    };
  }
  if (uses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.resolutionInput.state,
        "invalidFill",
        uses.message,
      ),
    };
  }
  return uses.tag === "ok"
    ? { tag: "ok", state: uses.state, shovePushes: hitUses.shovePushes }
    : uses;
}

function reactionAttackDistanceFacts(
  input: Parameters<typeof reactionAttackTargetSpatialFacts>[0],
  suppliedDistanceFeet: ReturnType<typeof attackTargetDistanceFeet>,
): readonly BattleTargetSpatialFact[] | undefined {
  if (suppliedDistanceFeet !== null)
    return withCoverOfWalk(input.subject, input.fillSet.targetSpatialFacts);
  const distanceFact = reactionAttackDistanceFact({
    subject: input.subject,
    attack: input.attack,
  });
  return distanceFact === undefined ||
    movedTargetFactsAreMissing(input) ||
    targetReactionFactsAreMissing(input)
    ? undefined
    : [...input.fillSet.targetSpatialFacts, distanceFact];
}

/** The walk that provoked an Opportunity Attack reported the mover's cover. */
const withCoverOfWalk = (
  subject: OpportunityAttackResolutionInput["subject"],
  facts: readonly BattleTargetSpatialFact[],
): readonly BattleTargetSpatialFact[] =>
  subject.command === "opportunityAttack"
    ? facts.map((fact) =>
        fact.kind === "attackTargetDistance"
          ? { ...fact, ...optionalProperty("cover", subject.cover) }
          : fact,
      )
    : facts;

/** The target could react to the damage, and the table hasn't been asked how near and in sight the attacker is. */
const targetReactionFactsAreMissing = ({
  state,
  subject,
  fillSet,
}: Pick<
  Parameters<typeof reactionAttackTargetSpatialFacts>[0],
  "state" | "subject" | "fillSet"
>): boolean =>
  fillSet.targetId === undefined &&
  reactionAttackDamageTakenReactionRequestsField(state, subject)
    .damageTakenReactionRequests !== undefined;

/** The attack pushes or pulls on a hit, and the table hasn't said where to. */
function movedTargetFactsAreMissing({
  attack,
  fillSet,
}: Pick<
  Parameters<typeof reactionAttackTargetSpatialFacts>[0],
  "attack" | "fillSet"
>): boolean {
  return (
    fillSet.targetId === undefined &&
    attack.kind === "statBlockAttack" &&
    attack.attack.onHit.forcedMovementRider !== undefined
  );
}

/**
 * A reaction attack's target is fixed by its trigger. Its target hole, when it
 * asks for target facts, offers only that target.
 */
function reactionAttackFillIssue(
  fillSet: ResolvedAttackFillSet,
  attackLabel: string,
  fixedTargetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.targetId !== undefined && fillSet.targetId !== fixedTargetId) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return `${attackLabel} target is fixed by the reaction trigger.`;
  }
  /* v8 ignore stop -- @preserve */
  if (
    triggeredUseFillsNameAttack(
      fillSet.triggeredUseFills,
      HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
    )
  ) {
    return `${attackLabel} does not include a Horde Breaker attack.`;
  }
  return null;
}
