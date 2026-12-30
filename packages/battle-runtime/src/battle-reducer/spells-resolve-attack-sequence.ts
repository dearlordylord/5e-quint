import { spellTargetRefusal } from "./spells-targeting.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { spellAttackRollHits } from "./spell-attack-roll-hits.ts";
import { spellHitTargetDamageRiders } from "./spell-emanation-target-damage.ts";
import { spellDamageApplication } from "./spells-damage-fills.ts";
import { fromNullishOr } from "effect/Array";
import { Match, Result } from "effect";
import {
  armorClassBehindCover,
  type DirectTargetCover,
} from "@dnd/shared-algebras/cover-algebra";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { SpellTargetDamageRider } from "../battle-state-execution.ts";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
import { combatantOnBattlefield } from "./away-from-battlefield.ts";
import type { SpatialQualificationIssue } from "./ranged-attack-close-combat.ts";
import type { AdmittedSpellObjectTargetFact } from "./spells-targeting.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import {
  attackRollHits,
  attackRollResultIsValid,
} from "@dnd/shared-algebras/attack-roll-algebra";
import {
  holeId,
  holeInstanceKey,
  type AttackRollMode,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleConcentrationSavingThrowHole,
  type BattleFill,
  type BattleObjectDamageOutcome,
  type BattleResolutionResult,
  type BattleShovePushOutcome,
  type BattleSpellAttackSequenceProgress,
  type BattleTargetSpatialFact,
  type BattleSpellDamageReductionRollHole,
  type BonusActionSpellBattleResolutionInput,
  type SpellDamageReductionRoll,
  type BattleExecutableSpellInvocation,
} from "../battle-state-execution.ts";
import {
  attackRollIsCriticalHit,
  spellAttackRollHitIsCritical,
} from "./attack-resolution.ts";
import {
  maybeOpenSpellCastInterruptWindow,
  maybeOpenAttackHitReactionWindow,
  maybeOpenInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import {
  creaturesDealtDamage,
  settleCantripDamageTemporaryHitPoints,
} from "./cantrip-damage-temporary-hit-points.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { spellAttackRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import {
  Index,
  damageAmount as toDamageAmount,
  movementFeet,
} from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  attackRollModeStands,
  attackRollRerollMode,
  consumeHelpAttackForAttackRoll,
  consumeSelfAttackRollEffects,
  recordAttackRollOngoingFeatures,
  recordCurrentTurnAttackRoll,
  replayingFirstAttackRollOfSequence,
  requiredSpellObjectTargetAttackRollMode,
  requiredSpellAttackRollMode,
} from "./attack-roll.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  cantripHitPushOfferFor,
  distanceAfterCantripPushes,
  NO_PUSH,
  type NoPush,
} from "./cantrip-hit-push.ts";
import {
  feetPushedAway,
  spellTargetFactsAfterPushes,
} from "./distance-after-push.ts";
import {
  spellAttackMeleeHit,
  type MeleeHitOnCreature,
} from "./melee-hit-on-creature.ts";
import {
  targetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
} from "./targeting-save-interdiction.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSpellDamageReduction,
  applyAvailableSourceDamageRollPenalty,
  damageAmountByTypeAfterTargetAdjustments,
  spellDamageReductionRollHole,
  sourceDamageRollPenaltyRollForDamageRoll,
} from "./damage-helpers.ts";
import { damageLifecycleConcentrationAnswers } from "./damage-lifecycle-answers.ts";
import {
  resolveDamageRelationshipApplication,
  isDamageRelationshipAnswer,
} from "./damage-relationship-decisions.ts";
import {
  saveGatedConditionDamageOccurrenceKeyForHole,
  saveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  saveGatedConditionWithRepeatDamageRepeatSaveFillsForTarget,
} from "./staged-condition-repeat-save.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import {
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
} from "./statblock-attacks.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";
import { spellAttackSequencePartName } from "./spells-execution-facts.ts";
import {
  spellAttackSequencePartAttackRollHole,
  spellAttackSequencePartAttackRollHoleId,
  spellAttackSequencePartDamageHole,
  spellDamageByTypeForTarget,
  spellDamageTypes,
  spellAttackSequencePartTargetHole,
  spellAttackSequencePartObjectTargetHole,
  spellObjectDamageByType,
  objectDamageComponentsFromMap,
  objectDamageOutcomeFromComponents,
  spellObjectTargetFact,
  admitSpellObjectTargetSight,
  spellObjectTargetSightFailureMessage,
  spellTargetIsLegal,
  spellTargetAdmission,
  spellTargetInterdictionRequests,
  validateSpellAttackSequencePartDamageFill,
} from "./spells-holes-fills.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  duplicateHitInterceptionCheck,
  duplicateHitInterceptionRollIsUnasked,
} from "./duplicate-hit-interception.ts";
import type {
  SpellFillSet,
  SpellAttackSequencePartFillSet,
} from "./spells-resolve-fill-set.ts";
import { spellFillSet } from "./spells-resolve-fill-set.ts";
import {
  type BattleSpellDamageRollAbilityModifierOption,
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierOptionsNotTaken,
  spellDamageRollAbilityModifierResolution,
  type SpellDamageRollAbilityModifierAddition,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import {
  spellAttackRiderDamageRollAbilityModifierOptions,
  spellOwnDamageGroupCount,
  spellTargetDamageRidersWithAbilityModifiers,
  stateWithSpellAttackRiderDamageRollAbilityModifierUses,
  withSpellAttackRiderDamageRollAbilityModifierOptions,
} from "./spell-attack-rider-damage-roll-ability-modifier.ts";
import { spellOutcomeHalfDamageApplies } from "./spell-outcome-half-damage.ts";
import {
  spellCastingTimeResourceForSpellCast,
  spendSpellCastResources,
} from "./spells-resolve-resources.ts";
import {
  transmutedSpellDamageInvocation,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";

type ResolvedSpellAttackSequencePart = {
  readonly tag: "resolved";
  readonly sequenceStopped?: true;
  readonly state: ActionSpellBattleResolutionInput["state"];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
  readonly usedExtraFillHoleIds: readonly BattleFill["holeId"][];
  /** The creatures the part's hit pushed (Repelling Blast). */
  readonly shovePushes?: readonly BattleShovePushOutcome[];
};

export function resolveSpellAttackSequenceAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (hasUnindexedSpellAttackSequenceFill(input.fillSet)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      `Spell spell attack sequence must use indexed target, attack-roll, and damage fills.`,
    );
  }
  /* v8 ignore stop -- @preserve */

  const progress = input.input.spellAttackSequenceProgress;
  if (
    spellAttackSequenceProgressDoesNotMatch(progress, {
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      partCount: input.fillSet.attackSequencePartFills.length,
    })
  ) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Spell attack sequence continuation does not match this cast.",
    );
  }

  const targetNaming = spellAttackSequenceTargetNaming(input);
  if (targetNaming !== undefined) return targetNaming;

  const spellCastReactionWindow = openSpellAttackSequenceCastWindow(input);
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  let state = input.input.state;
  const objectDamages = [...(progress?.objectDamages ?? [])];
  const afterDamageEvents = [...(progress?.afterDamageEvents ?? [])];
  // Damage whose Reactions are still to come once the cast is settled.
  let unansweredDamage: readonly BattleAfterDamageEvent[] = [];
  const shovePushes = [...shovePushesOf(progress)];
  const usedExtraFillHoleIds = new Set(
    progress?.completedDamageLifecycleFillHoleIds,
  );
  for (const [
    partIndex,
    partFill,
  ] of input.fillSet.attackSequencePartFills.entries()) {
    if (progress !== undefined && partIndex < progress.partIndex) continue;
    const beforePart: BattleSpellAttackSequenceProgress = {
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      partIndex: Index(partIndex),
      hitWindowHandled: resumesAfterHitWindow(progress, partIndex),
      objectDamages,
      afterDamageEvents,
      completedDamageLifecycleFillHoleIds: [...usedExtraFillHoleIds],
      ...nonEmptyArrayProperty("shovePushes", [...shovePushes]),
    };
    const resolved = resolveSpellAttackSequencePart({
      ...input,
      state,
      invocation: transmutedSpellDamageInvocation(
        input.invocation,
        input.metamagicApplications,
      ),
      partFill: withEnemiesAfterPushes(partFill, shovePushes),
      partIndex,
      completedDamageLifecycleFillHoleIds: usedExtraFillHoleIds,
      beforePart,
    });
    if (resolved.tag !== "resolved") {
      return retainPendingSpellAttackSequencePart(
        resolved,
        state,
        progress,
        beforePart,
      );
    }
    if (!isResolvedSpellAttackSequencePart(resolved)) {
      return resolved;
    }
    state = resolved.state;
    objectDamages.push(...resolved.objectDamages);
    afterDamageEvents.push(...resolved.afterDamageEvents);
    shovePushes.push(...shovePushesOf(resolved));
    for (const holeId of resolved.usedExtraFillHoleIds) {
      usedExtraFillHoleIds.add(holeId);
    }
    if (resolved.sequenceStopped) break;
    const reactions = reactionsToSpellAttackSequencePart(
      input,
      state,
      [...unansweredDamage, ...resolved.afterDamageEvents],
      {
        sourceProcedureRef: input.invocation.sourceProcedureRef,
        partIndex: Index(partIndex + 1),
        hitWindowHandled: false,
        objectDamages,
        afterDamageEvents,
        completedDamageLifecycleFillHoleIds: [...usedExtraFillHoleIds],
        ...nonEmptyArrayProperty("shovePushes", [...shovePushes]),
      },
    );
    if (reactions.tag === "opened") return reactions.result;
    unansweredDamage = reactions.unanswered;
  }
  const unusedExtraFill = [
    ...input.input.fills.filter(isDamageRelationshipAnswer),
    ...input.fillSet.sourceDamageRollPenaltyRolls,
    ...input.fillSet.spellDamageReductionRolls,
    ...input.fillSet.concentrationSavingThrows,
    ...input.fillSet.damageDispositions,
  ].find((fill) => !usedExtraFillHoleIds.has(fill.holeId));
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unusedExtraFill !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack sequence damage lifecycle fill does not match an attack that currently needs it.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return settleSpellAttackSequenceCast(
    input,
    state,
    { all: afterDamageEvents, unanswered: unansweredDamage },
    objectDamages,
    shovePushes,
  );
}

/**
 * The Reactions to one attack's damage, before the next attack is rolled. Each
 * attack is a trigger of its own, and the attacks that are left resume from
 * `progress` on the battle as the Reactions leave it (ASSUMPTIONS.md A190). A
 * replay that can't hold the progress starts from the first attack again, so its
 * Reactions wait for the last. No spell of this kind is Readied or stored today.
 */
function reactionsToSpellAttackSequencePart(
  input: SpellAttackSequenceActInput,
  state: SpellAttackSequenceActInput["input"]["state"],
  unanswered: readonly BattleAfterDamageEvent[],
  progress: BattleSpellAttackSequenceProgress,
):
  | {
      readonly tag: "opened";
      readonly result: Extract<BattleResolutionResult, { tag: "needsHoles" }>;
    }
  | {
      readonly tag: "goesOn";
      /** The damage whose Reactions wait until the cast is settled. */
      readonly unanswered: readonly BattleAfterDamageEvent[];
    } {
  const continuation = spellAttackSequenceReplay(
    spellReplayContinuation(input.input),
    progress,
  );
  if (
    progress.partIndex === input.fillSet.attackSequencePartFills.length ||
    continuation.spellAttackSequenceProgress === undefined
  )
    return { tag: "goesOn", unanswered };
  const [hit] = withDistancesAfterPushes(
    input,
    unanswered,
    shovePushesOf(progress),
  );
  const result =
    hit === undefined
      ? null
      : maybeOpenInterruptWindow(
          state,
          { trigger: "afterDamage", ...hit, continuation },
          undefined,
        );
  return result === null
    ? { tag: "goesOn", unanswered: [] }
    : { tag: "opened", result };
}

/** Whether a replay resumes at this attack, after the Reactions to its hit. */
function resumesAfterHitWindow(
  progress: BattleSpellAttackSequenceProgress | undefined,
  partIndex: number,
): boolean {
  return progress?.partIndex === partIndex && progress.hitWindowHandled;
}

/**
 * The part with each enemy an earlier beam pushed that much farther away, for
 * the Disadvantage of an enemy within 5 feet (ASSUMPTIONS.md A193).
 */
function withEnemiesAfterPushes(
  partFill: SpellAttackSequencePartFillSet,
  pushes: readonly BattleShovePushOutcome[],
): SpellAttackSequencePartFillSet {
  const { target } = partFill;
  const proximity = target?.enemyProximity;
  if (target === undefined || proximity == null || pushes.length === 0)
    return partFill;
  const enemies = proximity.qualification.enemies.map((enemy) => ({
    ...enemy,
    distanceFeet: movementFeet(
      enemy.distanceFeet + feetPushedAway(enemy.enemyId, pushes),
    ),
  }));
  return {
    ...partFill,
    target: {
      ...target,
      enemyProximity: {
        ...proximity,
        qualification: { ...proximity.qualification, enemies },
      },
    },
  };
}

/** The pushes a part or the sequence's progress has made so far. */
function shovePushesOf(
  from:
    | { readonly shovePushes?: readonly BattleShovePushOutcome[] }
    | undefined,
): readonly BattleShovePushOutcome[] {
  return from?.shovePushes ?? [];
}

type SpellAttackSequenceActInput = Parameters<
  typeof resolveSpellAttackSequenceAct
>[0];

export function spellAttackSequenceProgressDoesNotMatch(
  progress: BattleSpellAttackSequenceProgress | undefined,
  cast: Pick<BattleSpellAttackSequenceProgress, "sourceProcedureRef"> & {
    readonly partCount: number;
  },
): boolean {
  return (
    progress !== undefined &&
    (progress.sourceProcedureRef !== cast.sourceProcedureRef ||
      !Number.isInteger(progress.partIndex) ||
      progress.partIndex < 0 ||
      progress.partIndex >= cast.partCount)
  );
}

function settleSpellAttackSequenceCast(
  input: SpellAttackSequenceActInput,
  state: SpellAttackSequenceActInput["input"]["state"],
  damage: {
    readonly all: readonly BattleAfterDamageEvent[];
    /** The damage that no Reaction has had its turn at. */
    readonly unanswered: readonly BattleAfterDamageEvent[];
  },
  objectDamages: readonly BattleObjectDamageOutcome[],
  shovePushes: readonly BattleShovePushOutcome[],
): BattleResolutionResult {
  const spent = spendSpellCastResources({
    state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (spent.tag !== "resolved") {
    return spent;
  }
  const granted = settleCantripDamageTemporaryHitPoints({
    state: spent.state,
    checkpointState: input.input.state,
    subject: input.input.subject,
    casterId: input.actorId,
    procedure: input.invocation.procedure,
    spellRuleFacts: input.invocation.spellRuleFacts,
    damagedCreatureIds: creaturesDealtDamage(
      damage.all.map(({ damagedId, damageAmount }) => ({
        targetId: damagedId,
        damageAmount,
      })),
    ),
    fills: input.fillSet.cantripDamageTemporaryHitPoints,
  });
  if (granted.tag === "result") {
    return retainSpellAttackSequenceProgress(
      granted.result,
      input.input.spellAttackSequenceProgress,
    );
  }
  const afterDamageReactionWindow = openAfterDamageSequenceInterruptWindow({
    state: granted.state,
    subject: input.input.subject,
    events: withDistancesAfterPushes(input, damage.unanswered, shovePushes),
    objectDamages,
    objectIgnitions: [],
    droppedObjects: [],
    // With progress, the window that was handled is an earlier attack's.
    handledInterruptTrigger:
      input.input.spellAttackSequenceProgress === undefined
        ? input.input.handledInterruptTrigger
        : undefined,
    ...nonEmptyArrayProperty("shovePushesBeforeDamage", shovePushes),
  });
  if (afterDamageReactionWindow.tag !== "resolved") {
    return afterDamageReactionWindow;
  }
  return {
    tag: "resolved",
    state: afterDamageReactionWindow.state,
    snapshot: snapshotBattle(afterDamageReactionWindow.state),
    ...optionalProperty(
      "objectDamages",
      afterDamageReactionWindow.objectDamages,
    ),
    ...optionalProperty("shovePushes", afterDamageReactionWindow.shovePushes),
  };
}

/** The damage events with where the pushes so far left each creature. */
function withDistancesAfterPushes(
  input: SpellAttackSequenceActInput,
  events: readonly BattleAfterDamageEvent[],
  pushes: readonly BattleShovePushOutcome[],
): readonly BattleAfterDamageEvent[] {
  const facts = input.fillSet.attackSequencePartFills.flatMap(({ target }) =>
    target?.kind === "combatant" ? target.spatialFacts : [],
  );
  return events.map((event) => ({
    ...event,
    ...distanceAfterCantripPushes({
      casterId: input.actorId,
      damagedId: event.damagedId,
      facts,
      pushes,
    }),
  }));
}

/**
 * A hole asked after every part of a resumed sequence hands back the progress
 * it resumed from, so the answer replays the sequence from that part.
 */
function retainSpellAttackSequenceProgress(
  result: BattleResolutionResult,
  progress: BattleSpellAttackSequenceProgress | undefined,
): BattleResolutionResult {
  return result.tag === "needsHoles" && progress !== undefined
    ? { ...result, spellAttackSequenceProgress: progress }
    : result;
}

function retainPendingSpellAttackSequencePart(
  result: Exclude<BattleResolutionResult, { tag: "resolved" }>,
  state: SpellAttackSequenceActInput["input"]["state"],
  progress: BattleSpellAttackSequenceProgress | undefined,
  beforePart: BattleSpellAttackSequenceProgress,
): Exclude<BattleResolutionResult, { tag: "resolved" }> {
  // Reoffer the ray before its provisional effects. The checkpoint can
  // already include accepted roll costs and their exact replay receipts.
  return progress === undefined ||
    (result.tag === "needsHoles" &&
      result.spellAttackSequenceProgress !== undefined)
    ? result
    : spellAttackQuestionFrom(result, state, beforePart);
}

/** A question asked again from a battle, with the progress made by then. */
export function spellAttackQuestionFrom<Result extends BattleResolutionResult>(
  result: Result,
  state: SpellAttackSequenceActInput["input"]["state"],
  progress: BattleSpellAttackSequenceProgress | undefined,
): Result | Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> {
  if (
    result.tag !== "needsHoles" ||
    result.frontier.kind !== "holes" ||
    result.checkpointBoundary !== undefined
  )
    return result;
  return {
    ...result,
    state,
    snapshot: snapshotBattle(state),
    ...optionalProperty("spellAttackSequenceProgress", progress),
  };
}

/** The cast with a part's target replaced, resumed at that part in a replay. */
export function spellAttackSequenceRedirectedInput(part: {
  readonly input: SpellAttackSequenceActInput["input"];
  readonly state: SpellAttackSequenceActInput["input"]["state"];
  readonly beforePart: BattleSpellAttackSequenceProgress;
  readonly fills: SpellAttackSequenceActInput["input"]["fills"];
}): SpellAttackSequenceActInput["input"] {
  const redirected = { ...part.input, fills: part.fills };
  return redirected.replayingInterruptedProcedure === true &&
    redirected.spellAttackSequenceProgress !== undefined
    ? {
        ...redirected,
        state: part.state,
        spellAttackSequenceProgress: part.beforePart,
      }
    : redirected;
}

function retainPendingSpellAttackSequenceAfterRoll(
  part: Pick<
    Parameters<typeof resolveSpellAttackSequencePart>[0],
    "input" | "beforePart"
  >,
  paidState: SpellAttackSequenceActInput["input"]["state"],
) {
  return (result: Exclude<BattleResolutionResult, { tag: "resolved" }>) =>
    retainPendingSpellAttackSequencePart(
      result,
      paidState,
      part.input.spellAttackSequenceProgress,
      part.beforePart,
    );
}

function hasUnindexedSpellAttackSequenceFill(
  fills: SpellAttackSequenceActInput["fillSet"],
): boolean {
  return [
    fills.targetId,
    fills.objectTarget,
    fills.targetList,
    fills.attackRoll,
    fills.savingThrowOutcomes,
    fills.skillChoice,
    fills.targetAbilityChoices,
    fills.duplicateHitInterceptionRoll,
    fills.damageRoll,
  ].some((fill) => fill !== undefined);
}

/**
 * Every attack's target is named before the first attack roll. The target that
 * was just named is refused if the spell can't target it, so that its question
 * stays open for another creature or object: the same check at its attack roll
 * would come when no question is left to answer differently.
 */
function spellAttackSequenceTargetNaming(
  input: SpellAttackSequenceActInput,
): BattleResolutionResult | undefined {
  const { state, subject } = input.input;
  const refused = refusedSpellAttackSequenceTarget(input);
  if (refused !== undefined)
    return invalidResult(state, "invalidFill", refused.message);
  const missingTargetIndex = input.fillSet.attackSequencePartFills.findIndex(
    ({ target }) => target === undefined,
  );
  return missingTargetIndex < 0
    ? undefined
    : needsHolesResult(state, subject, [
        spellAttackSequencePartTargetHole(
          state,
          input.actorId,
          input.invocation,
          missingTargetIndex,
        ),
        spellAttackSequencePartObjectTargetHole(
          input.actorId,
          input.invocation,
          missingTargetIndex,
        ),
      ]);
}

/** A replay after a Reaction has its targets named, in an earlier battle state. */
function refusedSpellAttackSequenceTarget(
  input: SpellAttackSequenceActInput,
): SpatialQualificationIssue | undefined {
  const { state, handledInterruptTrigger, spellAttackSequenceProgress } =
    input.input;
  if (
    handledInterruptTrigger !== undefined ||
    spellAttackSequenceProgress !== undefined
  )
    return undefined;
  for (const [
    partIndex,
    { target },
  ] of input.fillSet.attackSequencePartFills.entries()) {
    if (target === undefined) continue;
    const part = { ...input, state, partIndex };
    const admission =
      target.kind === "combatant"
        ? admittedSequenceCreatureTarget({ ...part, target })
        : admittedSequenceObjectTarget({ ...part, target });
    if ("tag" in admission) return admission;
  }
  return undefined;
}

function openSpellAttackSequenceCastWindow(input: SpellAttackSequenceActInput) {
  const targetIds = input.fillSet.attackSequencePartFills.flatMap((partFill) =>
    partFill.target?.kind === "combatant" ? [partFill.target.targetId] : [],
  );
  return maybeOpenSpellCastInterruptWindow(
    input.input.state,
    spellCastInterruptFrame({
      casterId: input.actorId,
      invocation: input.invocation,
      targetIds: [...new Set(targetIds)],
      reactionSpellTargetFacts: input.fillSet.reactionSpellTargetFacts,
      castingResource: spellCastingTimeResourceForSpellCast({
        invocation: input.invocation,
        actionCostOverride: input.actionCostOverride,
      }),
      ...spellCastMetamagicApplicationsInput(input.metamagicApplications ?? []),
      continuation: spellReplayContinuation(input.input),
    }),
    input.input,
  );
}

function resolveSpellAttackSequencePart(input: {
  readonly state: ActionSpellBattleResolutionInput["state"];
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly partFill: SpellAttackSequencePartFillSet;
  readonly partIndex: number;
  readonly completedDamageLifecycleFillHoleIds: ReadonlySet<
    BattleFill["holeId"]
  >;
  readonly beforePart: BattleSpellAttackSequenceProgress;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): ResolvedSpellAttackSequencePart | BattleResolutionResult {
  const target = input.partFill.target;
  /* v8 ignore start -- @preserve -- Internal replay invariant: the outer resolver requests every missing sequence target before iterating its completed part fills. */
  if (target === undefined) {
    const partName = spellAttackSequencePartName();
    return invalidResult(
      input.input.state,
      "invalidFill",
      `Spell ${partName} target was not filled.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (target.kind === "object")
    return resolveSpellAttackSequenceObjectPart({ ...input, target });
  // A familiar or a summoned creature may have disappeared at an earlier attack.
  return combatantOnBattlefield(input.state, target.targetId) === undefined
    ? {
        tag: "resolved",
        state: input.state,
        objectDamages: [],
        afterDamageEvents: [],
        usedExtraFillHoleIds: [],
      }
    : resolveSpellAttackSequenceCreaturePart({ ...input, target });
}

/**
 * Whether the Reactions to this part's hit are done. A sequence replayed from
 * its start, without progress, opens no window after its first.
 */
export function spellAttackSequencePartHitWindowIsHandled(
  part: Pick<
    Parameters<typeof resolveSpellAttackSequencePart>[0],
    "input" | "beforePart"
  >,
): boolean {
  return (
    part.input.handledInterruptTrigger === "attackHit" &&
    (part.input.spellAttackSequenceProgress === undefined ||
      part.beforePart.hitWindowHandled)
  );
}

/**
 * Whether this part's roll was judged before the Reactions to its hit. In a
 * replay from the sequence's start only its opening roll can have been.
 */
export function spellAttackSequencePartRollWasJudged(
  part: Parameters<typeof spellAttackSequencePartHitWindowIsHandled>[0],
): boolean {
  return (
    spellAttackSequencePartHitWindowIsHandled(part) &&
    (part.input.spellAttackSequenceProgress !== undefined ||
      part.beforePart.partIndex === 0)
  );
}

function openSpellAttackSequencePartHitWindow(input: {
  readonly part: Parameters<typeof resolveSpellAttackSequenceCreaturePart>[0];
  readonly hit: boolean;
  readonly attackRolledState: SpellAttackSequenceActInput["input"]["state"];
  readonly target: BattleCreatureState;
  readonly effectiveAttackRoll: Extract<
    ReturnType<typeof spellAttackRollAfterRollDecisions>,
    { tag: "resolved" }
  >["roll"];
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
}) {
  const {
    part,
    attackRolledState,
    target,
    effectiveAttackRoll,
    spellTargetDamageRiders,
  } = input;
  if (!input.hit) return null;
  if (spellAttackSequencePartHitWindowIsHandled(part)) return null;

  const continuation = spellReplayContinuation(part.input);
  return maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: part.state,
    stateAfterRoll: attackRolledState,
    frame: {
      trigger: "attackHit",
      attackRollHoleId: spellAttackSequencePartAttackRollHoleId(
        part.invocation,
        part.partIndex,
      ),
      attackRollDependentFillHoleIds: [
        ...fromNullishOr(part.partFill.damageRoll).map((fill) => fill.holeId),
        ...[
          ...part.fillSet.sourceDamageRollPenaltyRolls,
          ...part.fillSet.spellDamageReductionRolls,
          ...part.fillSet.concentrationSavingThrows,
          ...part.fillSet.damageDispositions,
        ]
          .filter(
            (fill) =>
              !part.completedDamageLifecycleFillHoleIds.has(fill.holeId),
          )
          .map((fill) => fill.holeId),
      ],
      attackerId: part.actorId,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
      attackKind: spellAttackKindForRedirect(part.invocation.attackKind),
      attackOutcomeFacts: spellAttackOutcomeFacts(
        attackRolledState,
        part.actorId,
        part.invocation.attackKind,
      ),
      damageTypes: [
        ...new Set([
          ...spellDamageTypes(part.invocation),
          ...spellTargetDamageRiders.map((rider) => rider.damage.damageType),
        ]),
      ],
      continuation: spellAttackSequenceReplay(continuation, {
        ...part.beforePart,
        hitWindowHandled: true,
      }),
    },
    handledInterruptTrigger: undefined,
    battleObserverSenses: part.input.battleObserverSenses,
  });
}

export function spellAttackSequenceReplay(
  replay: ReturnType<typeof spellReplayContinuation>,
  progress: BattleSpellAttackSequenceProgress,
): ReturnType<typeof spellReplayContinuation> {
  const { subject } = replay;
  if (
    replay.glyphStoredSpellReleaseReplay !== undefined ||
    replay.parentPosition !== undefined ||
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.mode.tag !== "cast" ||
    subject.procedureRef !== progress.sourceProcedureRef
  )
    return replay;
  return {
    ...replay,
    spellAttackSequenceProgress: progress,
  };
}

function resolveSpellAttackSequenceCreaturePart(input: {
  readonly state: ActionSpellBattleResolutionInput["state"];
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly partFill: SpellAttackSequencePartFillSet;
  readonly partIndex: number;
  readonly completedDamageLifecycleFillHoleIds: ReadonlySet<
    BattleFill["holeId"]
  >;
  readonly beforePart: BattleSpellAttackSequenceProgress;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  readonly target: Extract<
    NonNullable<SpellAttackSequencePartFillSet["target"]>,
    { readonly kind: "combatant" }
  >;
}): ResolvedSpellAttackSequencePart | BattleResolutionResult {
  const admission = admittedSequenceCreatureTarget(input);
  if ("tag" in admission)
    return invalidResult(input.input.state, "invalidFill", admission.message);
  const { target, cover, targetSpatialFacts } = admission;
  const originalTargetHole = spellAttackSequencePartTargetHole(
    input.state,
    input.actorId,
    input.invocation,
    input.partIndex,
  );
  const interdictionCheck = targetingSaveInterdictionCheck({
    state: input.state,
    triggeringProcedureRef: input.invocation.sourceProcedureRef,
    triggeringCombatantId: input.actorId,
    wardedCombatantId: target.combatantId,
    triggeringTargetEventId: originalTargetHole.holeId,
    ...spellTargetInterdictionRequests(originalTargetHole),
    replacementTargetKind: "attackRoll",
    fills: input.input.fills,
  });
  if (interdictionCheck.tag === "needsHoles") {
    return needsHolesResult(input.state, input.input.subject, [
      interdictionCheck.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (interdictionCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      interdictionCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (interdictionCheck.tag === "lost") {
    return {
      tag: "resolved",
      sequenceStopped: true,
      state: input.state,
      objectDamages: [],
      afterDamageEvents: [],
      usedExtraFillHoleIds: [],
    };
  }
  if (interdictionCheck.tag === "newTarget") {
    const replacementTarget = input.state.combatants.get(
      interdictionCheck.targetId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: Sanctuary replacement facts must identify a roster combatant legal for this exact sequence spell. */
    if (
      replacementTarget === undefined ||
      !spellTargetIsLegal(
        input.state,
        input.actorId,
        replacementTarget.combatantId,
        input.invocation,
        interdictionCheck.spatialFacts,
      )
    ) {
      const partName = spellAttackSequencePartName();
      return invalidResult(
        input.input.state,
        "invalidFill",
        spellTargetRefusal(
          `Targeting-interdiction replacement Spell ${partName} target must be legal for the selected spell.`,
          input.state,
          input.actorId,
          interdictionCheck.targetId,
          input.invocation,
          interdictionCheck.spatialFacts,
        ),
      );
    }
    /* v8 ignore stop -- @preserve */
    const originalTargetFill = input.input.fills.find(
      (fill): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
        fill.kind === "targetChoice" &&
        fill.holeId === originalTargetHole.holeId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: a Sanctuary outcome is accepted only for the sequence target fill that emitted its event id. */
    if (originalTargetFill === undefined) {
      const partName = spellAttackSequencePartName();
      return invalidResult(
        input.input.state,
        "invalidFill",
        `Targeting-interdiction replacement requires the original Spell ${partName} target fill.`,
      );
    }
    /* v8 ignore stop -- @preserve */
    const replacementTargetFill =
      targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
        fill: originalTargetFill,
        replacement: interdictionCheck,
      });

    const fills = fillsWithMovedTarget({
      fills: input.input.fills,
      originalFill: originalTargetFill,
      movedFill: replacementTargetFill,
    });
    const fillSet = spellFillSet(
      fills,
      input.invocation,
      input.invocation.sourceProcedureRef,
      input.actorId,
      input.input.state,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.input.state, "invalidFill", fillSet.message);
    }
    /* v8 ignore stop -- @preserve */
    return resolveSpellAttackSequenceAct({
      ...input,
      input: spellAttackSequenceRedirectedInput({ ...input, fills }),
      fillSet,
    });
  }
  if (input.partFill.attackRoll === undefined) {
    return needsHolesResult(input.state, input.input.subject, [
      spellAttackSequencePartAttackRollHole(
        input.state,
        input.actorId,
        input.invocation,
        input.partIndex,
        admission.requiredRollMode,
      ),
    ]);
  }
  const judgedRoll = {
    roll: input.partFill.attackRoll,
    requiredMode: admission.requiredRollMode,
    hitReactionsAreDone: spellAttackSequencePartRollWasJudged(input),
  };
  const requiredRollMode = attackRollRerollMode(judgedRoll);
  const attackRollError = validateSpellAttackSequencePartAttackRoll(judgedRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackRollError !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", attackRollError);
  }
  /* v8 ignore stop -- @preserve */
  const targetArmorClass = armorClassAgainstAttack(input.state, target, cover);
  const afterRoll = spellAttackRollAfterRollDecisions({
    replayingAcceptedOpeningRoll: replayingFirstAttackRollOfSequence(
      input.partIndex,
      input.input.handledInterruptTrigger,
    ),
    state: input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    attackRollHoleId: spellAttackSequencePartAttackRollHoleId(
      input.invocation,
      input.partIndex,
    ),
    attackRoll: input.partFill.attackRoll,
    requiredRollMode,
    misses: (roll) => !spellAttackRollHits(target, roll, targetArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return needsHolesResult(input.state, input.input.subject, [
      attackRollHoleAskedAfterRoll(
        spellAttackSequencePartAttackRollHole(
          input.state,
          input.actorId,
          input.invocation,
          input.partIndex,
          requiredRollMode,
        ),
        afterRoll.ask,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", afterRoll.issue);
  }
  /* v8 ignore stop -- @preserve */
  const effectiveAttackRoll = afterRoll.roll;
  const ordinaryHit = spellAttackRollHits(
    target,
    effectiveAttackRoll,
    targetArmorClass,
  );
  const missToHitReplacement = selectedAttackRollMissToHitReplacement({
    state: input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    targetId: target.combatantId,
    attackRoll: effectiveAttackRoll,
    ordinaryHit,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.partFill.attackRoll.missToHitReplacementProcedureRef !== undefined &&
    missToHitReplacement === null
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      ordinaryHit
        ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
        : "Attack-roll miss-to-hit replacement is not available for this spell attack roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const hit = ordinaryHit || missToHitReplacement !== null;
  const critical = spellAttackRollHitIsCritical({
    battle: input.state,
    roll: effectiveAttackRoll,
    hit,
    attackerId: input.actorId,
    target,
    invocation: input.invocation,
    targetSpatialFacts,
  });
  const paidState = battleStateAfterAttackRollAfterRollUses(
    input.state,
    afterRoll.uses,
  );
  const retainPendingAfterRoll = retainPendingSpellAttackSequenceAfterRoll(
    input,
    paidState,
  );
  const attackRolledState = recordAttackRollMissToHitReplacementUsed(
    consumeHelpAttackForAttackRoll(
      recordAttackRollOngoingFeatures(
        paidState,
        input.actorId,
        target.combatantId,
        afterRoll.activation,
        input.target.relationshipFacts,
        hit,
      ),
      input.actorId,
      target.combatantId,
    ),
    input.actorId,
    missToHitReplacement,
    {
      subject: input.input.subject,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: Mirror Image emits a duplicate roll only after this sequence attack has hit. */
  if (
    duplicateHitInterceptionRollIsUnasked({
      hit,
      hitReactionsAreDone: spellAttackSequencePartHitWindowIsHandled(input),
      roll: input.partFill.duplicateHitInterceptionRoll,
    })
  ) {
    const partName = spellAttackSequencePartName();
    return invalidResult(
      input.input.state,
      "invalidFill",
      `Spell ${partName} duplicate-interception roll is only valid after an attack-roll hit.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  // A hit on the target can push it; one on a duplicate can't.
  const targetPush = cantripHitPushOfferFor({
    invocation: input.invocation,
    casterId: input.actorId,
    targetId: target.combatantId,
    targetSpatialFacts,
  });
  const resolveHitUses = (
    state: typeof attackRolledState,
    meleeHit: MeleeHitOnCreature | null,
    criticalHit: boolean,
    push: typeof targetPush | NoPush,
  ) =>
    resolveAnyAttackHitUsesForSubject({
      state,
      meleeHit,
      beforeDuplicateDestroyed: attackRolledState,
      subject: input.input.subject,
      invalidFillState: attackRolledState,
      actorId: input.actorId,
      attackRollHoleId: spellAttackSequencePartAttackRollHoleId(
        input.invocation,
        input.partIndex,
      ),
      hit,
      criticalHit,
      fills: input.fillSet.triggeredUseFills,
      ...push,
    });
  if (hit) {
    const duplicateInterceptionAttacker = attackRolledState.combatants.get(
      input.actorId,
    );
    /* v8 ignore start -- @preserve -- Internal replay invariant: recording an attack roll and consuming Help preserve the already-resolved spell attacker in the combatant map. */
    if (duplicateInterceptionAttacker === undefined) {
      return invalidResult(
        input.input.state,
        "missingCombatant",
        "Spell attack sequence actor is no longer in this battle.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const duplicateInterceptionCheck = duplicateHitInterceptionCheck({
      state: attackRolledState,
      attacker: duplicateInterceptionAttacker,
      target: attackRolledState.combatants.get(target.combatantId) ?? target,
      attackerSenses: combatantSenses(
        attackRolledState,
        input.actorId,
        input.input.battleObserverSenses,
      ),
      triggeringAttackRollHoleId: spellAttackSequencePartAttackRollHoleId(
        input.invocation,
        input.partIndex,
      ),
      fill: input.partFill.duplicateHitInterceptionRoll,
    });
    if (duplicateInterceptionCheck.tag === "needsHoles") {
      return retainPendingAfterRoll(
        needsHolesResult(attackRolledState, input.input.subject, [
          duplicateInterceptionCheck.hole,
        ]),
      );
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (duplicateInterceptionCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        duplicateInterceptionCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (duplicateInterceptionCheck.tag === "hitDuplicate") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (input.partFill.damageRoll !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          "Spell attack sequence damage is not valid when duplicate-hit interception redirects the hit to a duplicate.",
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
        Match.when({ tag: "result" }, ({ result }) =>
          retainPendingAfterRoll(result),
        ),
        Match.when({ tag: "ok" }, ({ state }) => ({
          tag: "resolved" as const,
          state,
          objectDamages: [],
          afterDamageEvents: [],
          usedExtraFillHoleIds: [],
        })),
        Match.exhaustive,
      );
    }
  }
  const targetDamage = spellHitTargetDamageRiders({
    resolution: input.input,
    state: attackRolledState,
    attackerId: input.actorId,
    targetId: target.combatantId,
    hit,
    attackKey: String(input.partIndex),
  });
  if (targetDamage.tag === "result") {
    return retainPendingAfterRoll(targetDamage.result);
  }
  const spellTargetDamageRiders = targetDamage.riders;
  const reactionWindow = openSpellAttackSequencePartHitWindow({
    part: input,
    hit,
    attackRolledState,
    target,
    effectiveAttackRoll,
    spellTargetDamageRiders,
  });
  if (reactionWindow !== null) return reactionWindow;
  const hitUses = resolveHitUses(
    attackRolledState,
    spellAttackMeleeHit({
      attackKind: input.invocation.attackKind,
      casterId: input.actorId,
      targetId: target.combatantId,
      targetSpatialFacts,
    }),
    critical,
    targetPush,
  );
  if (hitUses.tag === "result") return retainPendingAfterRoll(hitUses.result);
  const postAttackHitUsesState = hitUses.state;
  const { shovePushes } = hitUses;
  const damageScale = spellAttackSequencePartDamageScale({
    hit,
    caster: postAttackHitUsesState.combatants.get(input.actorId),
    invocation: input.invocation,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: a sequence attack that deals no damage emits no damage-roll hole. */
  if (damageScale === null && input.partFill.damageRoll !== undefined) {
    const partName = spellAttackSequencePartName();
    return invalidResult(
      input.input.state,
      "invalidFill",
      `Spell ${partName} damage can only be filled after a hit.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (damageScale === null) {
    return {
      tag: "resolved",
      state: postAttackHitUsesState,
      objectDamages: [],
      afterDamageEvents: [],
      usedExtraFillHoleIds: [],
      shovePushes,
    };
  }
  const damageRollInput = {
    ...input,
    caster: postAttackHitUsesState.combatants.get(input.actorId),
    critical,
    spellTargetDamageRiders,
    riderModifierOptions: spellAttackRiderDamageRollAbilityModifierOptions(
      postAttackHitUsesState,
      spellOwnDamageGroupCount(input.invocation),
      spellTargetDamageRiders,
    ),
  };
  if (input.partFill.damageRoll === undefined) {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        spellAttackSequencePartDamageHoleWithModifiers(damageRollInput),
      ]),
    );
  }
  const damageRollResolution = spellAttackSequencePartDamageRollResolution({
    ...damageRollInput,
    damageRoll: input.partFill.damageRoll,
  });
  if (damageRollResolution.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollResolution.message,
    );
  }
  // The riders' damage with their castings' modifiers added.
  const modifiedTargetDamageRiders =
    spellTargetDamageRidersWithAbilityModifiers(
      spellOwnDamageGroupCount(input.invocation),
      spellTargetDamageRiders,
      damageRollResolution.additions,
    );
  const spellDamageByType = spellDamageByTypeForTarget(
    postAttackHitUsesState,
    damageRollResolution.invocation,
    input.partFill.damageRoll,
    damageScale,
    modifiedTargetDamageRiders,
    critical,
  );
  const spellReductionRollHoleForPart = (reduction: SpellDamageReductionRoll) =>
    spellAttackSequencePartDamageReductionRollHole(
      input.invocation,
      input.partIndex,
      reduction,
    );
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    postAttackHitUsesState.combatants.get(input.actorId),
    spellDamageByType,
    input.partFill.damageRoll.holeId,
    sourceDamageRollPenaltyRollForDamageRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      postAttackHitUsesState.combatants.get(input.actorId),
      spellDamageByType,
      input.partFill.damageRoll.holeId,
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (sourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        sourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        ...sourcePenalty.holes,
      ]),
    );
  }
  const spellReductionCandidate = applyAvailableSpellDamageReduction(
    target,
    sourcePenalty.damageByType,
    undefined,
    spellReductionRollHoleForPart,
  );
  const spellReductionRoll =
    spellReductionCandidate.tag === "needsHoles"
      ? input.fillSet.spellDamageReductionRolls.find(
          (roll) => roll.holeId === spellReductionCandidate.holes[0]?.holeId,
        )
      : undefined;
  const spellReduction = applyAvailableSpellDamageReduction(
    target,
    sourcePenalty.damageByType,
    spellReductionRoll,
    spellReductionRollHoleForPart,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellReduction.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        spellReduction,
        "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (spellReduction.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        ...spellReduction.holes,
      ]),
    );
  }
  const spellDamageAmount = damageAmountByTypeAfterTargetAdjustments(
    postAttackHitUsesState,
    spellReduction.target,
    spellReduction.damageByType,
  );
  const concentration = damageLifecycleConcentrationAnswers({
    state: postAttackHitUsesState,
    target: spellReduction.target,
    damageAmount: spellDamageAmount,
    fills: input.fillSet.concentrationSavingThrows,
    holeOf: (hole) =>
      spellAttackSequencePartConcentrationSavingThrowHole(
        input.invocation,
        input.partIndex,
        hole,
      ),
  });
  /* v8 ignore start -- @preserve -- Internal invariant: the spell's fill set holds one Concentration fill for each hole. */
  if (concentration.tag === "duplicateFill") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack received duplicate Concentration fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (concentration.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(
        postAttackHitUsesState,
        input.input.subject,
        concentration.holes,
      ),
    );
  }
  const damageOccurrenceKey = saveGatedConditionDamageOccurrenceKeyForHole(
    spellAttackSequencePartDamageDispositionHoleKey(
      input.invocation,
      input.partIndex,
      spellReduction.target.combatantId,
    ).holeId,
  );
  const damageDispositionHole = zeroHitPointReplacementDispositionHole({
    state: postAttackHitUsesState,
    damageSourceId: input.actorId,
    target: spellReduction.target,
    damageAmount: spellDamageAmount,
    holeKey: spellAttackSequencePartDamageDispositionHoleKey(
      input.invocation,
      input.partIndex,
      spellReduction.target.combatantId,
    ),
  });
  const damageDispositionFills = input.fillSet.damageDispositions;
  const relevantDamageDispositionFills =
    damageDispositionHole === null
      ? []
      : damageDispositionFills.filter(
          (fill) => fill.holeId === damageDispositionHole.holeId,
        );
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHole === null ? [] : [damageDispositionHole],
    fills: relevantDamageDispositionFills,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    damageDispositionHole !== null &&
    damageDispositionFillFor(
      relevantDamageDispositionFills,
      damageDispositionHole,
    ) === undefined
  ) {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        damageDispositionHole,
      ]),
    );
  }
  const relevantStagedConditionDamageRepeatSaves =
    saveGatedConditionWithRepeatDamageRepeatSaveFillsForTarget(
      postAttackHitUsesState,
      spellReduction.target,
      input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageOccurrenceKey,
    );
  const stagedConditionSaveCheck =
    saveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: postAttackHitUsesState,
      target: spellReduction.target,
      damageAmount: spellDamageAmount,
      fills: relevantStagedConditionDamageRepeatSaves,
      occurrenceKey: damageOccurrenceKey,
    });
  if (stagedConditionSaveCheck.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        ...stagedConditionSaveCheck.holes,
      ]),
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (stagedConditionSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      stagedConditionSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const sourceDamageRollPenaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    input.fillSet.sourceDamageRollPenaltyRolls,
    postAttackHitUsesState.combatants.get(input.actorId),
    spellDamageByType,
    input.partFill.damageRoll.holeId,
  );
  const damageDisposition = damageDispositionForTarget(
    damageDispositionHole === null ? [] : [damageDispositionHole],
    relevantDamageDispositionFills,
    target.combatantId,
  );
  const application = spellDamageApplication(
    postAttackHitUsesState,
    target.combatantId,
    damageRollResolution.invocation,
    input.partFill.damageRoll,
    critical,
    {
      ...concentration.answers,
      damageDisposition,
      saveDamageResult: damageScale,
      spellTargetDamageRiders: modifiedTargetDamageRiders,
      spellDamageReductionRoll: spellReductionRoll,
      spellDamageReductionRollHoleForReduction: spellReductionRollHoleForPart,
      sourceDamageRollPenaltyRoll,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: relevantStagedConditionDamageRepeatSaves,
        occurrenceKey: damageOccurrenceKey,
      },
      damageSourceId: input.actorId,
      spatialFacts: input.target.spatialFacts,
    },
  );
  const damage =
    application === undefined
      ? { tag: "ok" as const, state: postAttackHitUsesState, consumedFills: [] }
      : resolveDamageRelationshipApplication({
          application,
          damageEventHoleId: input.partFill.damageRoll.holeId,
          fills: input.input.fills,
        });
  if (damage.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(
        postAttackHitUsesState,
        input.input.subject,
        damage.holes,
      ),
    );
  }
  if (damage.tag === "invalid") {
    return invalidResult(input.input.state, "invalidFill", damage.message);
  }
  const damaged = stateWithSpellAttackRiderDamageRollAbilityModifierUses(
    damage.state,
    spellOwnDamageGroupCount(input.invocation),
    spellTargetDamageRiders,
    input.partFill.damageRoll,
  );
  const damagingRolls =
    spellDamageAmount <= 0 ? [] : [input.partFill.damageRoll];
  const usedExtraFillHoleIds = [
    // Saved progress shows by this roll which attacks have dealt damage.
    ...damagingRolls.map((fill) => fill.holeId),
    ...damage.consumedFills.map((fill) => fill.holeId),
    ...(sourceDamageRollPenaltyRoll === undefined
      ? []
      : [sourceDamageRollPenaltyRoll.holeId]),
    ...(spellReductionRoll === undefined ? [] : [spellReductionRoll.holeId]),
    ...concentration.holeIds,
    ...relevantDamageDispositionFills.map((fill) => fill.holeId),
    ...relevantStagedConditionDamageRepeatSaves.map((fill) => fill.holeId),
  ];
  return {
    tag: "resolved",
    state: damaged,
    objectDamages: [],
    shovePushes,
    afterDamageEvents: damagingRolls.map(() => ({
      damageSourceId: input.actorId,
      damagedId: target.combatantId,
      damageAmount: toDamageAmount(spellDamageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: input.target.spatialFacts,
        damagedId: target.combatantId,
        damageSourceId: input.actorId,
      }),
    })),
    usedExtraFillHoleIds,
  };
}

type SpellAttackSequencePartDamageRollInput = {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly partIndex: number;
  readonly critical: boolean;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  /** What the hit's riders' rolls offer, as their castings' uses. */
  readonly riderModifierOptions: readonly BattleSpellDamageRollAbilityModifierOption[];
};

/**
 * The ability modifiers the caster can add to this attack's damage roll: the
 * sequence is one spell, so a feature's modifier an earlier attack's damage
 * roll took ("one damage roll of that spell") isn't offered again. Its
 * riders' rolls offer their own castings' modifiers after the spell's.
 */
function spellAttackSequencePartDamageRollAbilityModifierOptions(
  input: SpellAttackSequencePartDamageRollInput,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return withSpellAttackRiderDamageRollAbilityModifierOptions(
    spellDamageRollAbilityModifierOptionsNotTaken(
      spellDamageRollAbilityModifierOptions(
        input.caster,
        input.invocation.spellRuleFacts,
        [input.invocation.damage.damageType],
      ),
      input.fillSet.attackSequencePartFills
        .slice(0, input.partIndex)
        .map((partFill) => partFill.damageRoll),
    ),
    input.riderModifierOptions,
  );
}

/** This attack's damage roll hole, with the modifiers it offers. */
function spellAttackSequencePartDamageHoleWithModifiers(
  input: SpellAttackSequencePartDamageRollInput,
): ReturnType<typeof spellAttackSequencePartDamageHole> {
  const hole = spellAttackSequencePartDamageHole(
    input.invocation,
    input.partIndex,
    input.critical,
    input.spellTargetDamageRiders,
  );
  const modifiers =
    spellAttackSequencePartDamageRollAbilityModifierOptions(input);
  return withSpellDamageRollAbilityModifierOptions(hole, modifiers);
}

/**
 * This attack's damage with the ability modifiers the caster added to its
 * roll, or why the damage roll fill doesn't match its hole.
 */
function spellAttackSequencePartDamageRollResolution(
  input: SpellAttackSequencePartDamageRollInput & {
    readonly damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  },
):
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly invocation: SpellAttackSequencePartDamageRollInput["invocation"];
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    } {
  return spellDamageRollAbilityModifierResolution({
    offered:
      spellAttackSequencePartDamageRollAbilityModifierOptions(input) ?? [],
    damageRoll: input.damageRoll,
    invocation: input.invocation,
    validateRolledDamage: (rolledDamage) =>
      validateSpellAttackSequencePartDamageFill(
        rolledDamage,
        input.invocation,
        input.partIndex,
        input.critical,
        input.spellTargetDamageRiders,
      ),
  });
}

/**
 * How much of its damage one sequence attack deals to a creature: all of it on
 * a hit; half of it on a miss when one of the caster's features says so, as
 * Potent Cantrip does for each Eldritch Blast beam; otherwise none.
 */
function spellAttackSequencePartDamageScale(input: {
  readonly hit: boolean;
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
}): "full" | "half" | null {
  if (input.hit) return "full";
  return spellOutcomeHalfDamageApplies({
    caster: input.caster,
    event: "attackMissed",
    spell: input.invocation,
  })
    ? "half"
    : null;
}

function isResolvedSpellAttackSequencePart(
  result:
    | Extract<BattleResolutionResult, { readonly tag: "resolved" }>
    | ResolvedSpellAttackSequencePart,
): result is ResolvedSpellAttackSequencePart {
  return "afterDamageEvents" in result && "usedExtraFillHoleIds" in result;
}

function resolveSpellAttackSequenceObjectPart(input: {
  readonly state: ActionSpellBattleResolutionInput["state"];
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly partFill: SpellAttackSequencePartFillSet;
  readonly partIndex: number;
  readonly beforePart: BattleSpellAttackSequenceProgress;
  readonly target: Extract<
    NonNullable<SpellAttackSequencePartFillSet["target"]>,
    { readonly kind: "object" }
  >;
}):
  | {
      readonly tag: "resolved";
      readonly state: ActionSpellBattleResolutionInput["state"];
      readonly objectDamages: readonly BattleObjectDamageOutcome[];
      readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
      readonly usedExtraFillHoleIds: readonly BattleFill["holeId"][];
    }
  | Exclude<BattleResolutionResult, { readonly tag: "resolved" }> {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellObjectPartHasDuplicateHitInterceptionRoll(input.partFill)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "duplicate-hit interception duplicate roll is only valid for a hit against a combatant.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const admission = admittedSequenceObjectTarget(input);
  if ("tag" in admission)
    return invalidResult(input.input.state, "invalidFill", admission.message);
  const { objectFact } = admission;
  const rollInput = prepareAttackRollInput({
    errorState: input.input.state,
    requiredRollMode: admission.requiredRollMode,
    attackRoll: input.partFill.attackRoll,
    requestRoll: (requiredRollMode) =>
      needsHolesResult(input.state, input.input.subject, [
        spellAttackSequencePartAttackRollHole(
          input.state,
          input.actorId,
          input.invocation,
          input.partIndex,
          requiredRollMode,
        ),
      ]),
  });
  if (rollInput.tag === "result") return rollInput.result;
  const { requiredRollMode, attackRoll } = rollInput;
  const attackRollError = validateSpellAttackSequencePartAttackRoll({
    roll: attackRoll,
    requiredMode: requiredRollMode,
    // Nobody reacts to a hit on an object.
    hitReactionsAreDone: false,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackRollError !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", attackRollError);
  }
  /* v8 ignore stop -- @preserve */
  const objectArmorClass = armorClassBehindCover(
    objectFact.armorClass,
    objectFact.cover,
  );
  const afterRoll = spellAttackRollAfterRollDecisions({
    replayingAcceptedOpeningRoll: replayingFirstAttackRollOfSequence(
      input.partIndex,
      input.input.handledInterruptTrigger,
    ),
    state: input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    attackRollHoleId: spellAttackSequencePartAttackRollHoleId(
      input.invocation,
      input.partIndex,
    ),
    attackRoll: attackRoll,
    requiredRollMode,
    misses: (roll) => !attackRollHits(roll, objectArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return needsHolesResult(input.state, input.input.subject, [
      attackRollHoleAskedAfterRoll(
        spellAttackSequencePartAttackRollHole(
          input.state,
          input.actorId,
          input.invocation,
          input.partIndex,
          requiredRollMode,
        ),
        afterRoll.ask,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", afterRoll.issue);
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackRoll.missToHitReplacementProcedureRef !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Object-target spell attacks do not use miss-to-hit replacements.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effectiveAttackRoll = afterRoll.roll;
  const hit = attackRollHits(effectiveAttackRoll, objectArmorClass);
  const critical = attackRollIsCriticalHit(effectiveAttackRoll);
  const spentState = battleStateAfterAttackRollAfterRollUses(
    input.state,
    afterRoll.uses,
  );
  const retainPendingAfterRoll = retainPendingSpellAttackSequenceAfterRoll(
    input,
    spentState,
  );
  const attackRolledState = consumeSelfAttackRollEffects(
    recordCurrentTurnAttackRoll(
      spentState,
      input.actorId,
      afterRoll.activation,
    ),
    input.actorId,
  );
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: attackRolledState,
    subject: input.input.subject,
    invalidFillState: attackRolledState,
    actorId: input.actorId,
    attackRollHoleId: spellAttackSequencePartAttackRollHoleId(
      input.invocation,
      input.partIndex,
    ),
    hit: hit,
    criticalHit: critical,
    fills: input.fillSet.triggeredUseFills,
    // An object is no creature.
    meleeHit: null,
  });
  if (hitUses.tag === "result") return retainPendingAfterRoll(hitUses.result);
  const postAttackHitUsesState = hitUses.state;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!hit && input.partFill.damageRoll !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack sequence damage can only be filled after a hit.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (!hit) {
    return {
      tag: "resolved",
      state: postAttackHitUsesState,
      objectDamages: [],
      afterDamageEvents: [],
      usedExtraFillHoleIds: [],
    };
  }
  if (input.partFill.damageRoll === undefined) {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        spellAttackSequencePartDamageHole(
          input.invocation,
          input.partIndex,
          critical,
        ),
      ]),
    );
  }
  const damageValidation = validateSpellAttackSequencePartDamageFill(
    input.partFill.damageRoll,
    input.invocation,
    input.partIndex,
    critical,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", damageValidation);
  }
  /* v8 ignore stop -- @preserve */
  const objectDamageByType = spellObjectDamageByType(
    input.invocation,
    input.partFill.damageRoll,
  );
  const sourceDamageRollPenaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    input.fillSet.sourceDamageRollPenaltyRolls,
    postAttackHitUsesState.combatants.get(input.actorId),
    objectDamageByType,
    input.partFill.damageRoll.holeId,
  );
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    postAttackHitUsesState.combatants.get(input.actorId),
    objectDamageByType,
    input.partFill.damageRoll.holeId,
    sourceDamageRollPenaltyRoll,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (sourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        sourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return retainPendingAfterRoll(
      needsHolesResult(postAttackHitUsesState, input.input.subject, [
        ...sourcePenalty.holes,
      ]),
    );
  }
  const objectDamageComponents = objectDamageComponentsFromMap(
    sourcePenalty.damageByType,
  );
  if (objectDamageComponents.tag === "emptyDamageByType") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A resolved object-damage spell attack requires at least one rolled damage component.",
    );
  }
  return {
    tag: "resolved",
    state: postAttackHitUsesState,
    objectDamages: [
      objectDamageOutcomeFromComponents({
        objectId: input.target.objectId,
        components: objectDamageComponents.components,
        disposition: objectFact.damageDisposition,
      }),
    ],
    afterDamageEvents: [],
    usedExtraFillHoleIds:
      sourceDamageRollPenaltyRoll === undefined
        ? []
        : [sourceDamageRollPenaltyRoll.holeId],
  };
}

function spellObjectPartHasDuplicateHitInterceptionRoll(
  partFill: SpellAttackSequencePartFillSet,
): boolean {
  return partFill.duplicateHitInterceptionRoll !== undefined;
}

function validateSpellAttackSequencePartAttackRoll(
  judgedRoll: Parameters<typeof attackRollModeStands>[0],
): string | null {
  const { roll: attackRoll } = judgedRoll;
  /* v8 ignore start -- @preserve -- Malformed resolution input: decoded sequence attack rolls must satisfy the d20 result protocol attached to the emitted attack-roll hole. */
  if (!attackRollResultIsValid(attackRoll)) {
    return "Spell attack roll result is outside the d20 attack-roll protocol.";
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(attackRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: sequence spells do not emit the spell-attack reroll options rejected by this validator. */
  if (spellAttackRerollIssue !== null) {
    return spellAttackRerollIssue;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: the roll mode must match the Advantage and Disadvantage facts used to emit this sequence attack-roll hole. */
  if (!attackRollModeStands(judgedRoll)) {
    return "Spell attack roll mode does not match the current attack-roll rule.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function spellAttackSequencePartDamageReductionRollHole(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  reduction: SpellDamageReductionRoll,
): BattleSpellDamageReductionRollHole {
  const base = spellDamageReductionRollHole(reduction);
  const protocolId = [
    "battle:spell:attack-sequence-part-damage-reduction-roll",
    invocation.sourceProcedureRef,
    partIndex,
    reduction.sourceProcedureRef,
    reduction.sourceCombatantId,
    reduction.targetId,
    reduction.damageType,
  ].join(":");
  const partName = spellAttackSequencePartName();
  return {
    ...base,
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell ${partName} ${partIndex + 1} damage reduction`,
  };
}

function spellAttackSequencePartConcentrationSavingThrowHole(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  base: BattleConcentrationSavingThrowHole,
): BattleConcentrationSavingThrowHole {
  const protocolId = [
    "battle:spell:attack-sequence-part-concentration-save",
    invocation.sourceProcedureRef,
    partIndex,
    base.combatantId,
  ].join(":");
  const partName = spellAttackSequencePartName();
  return {
    ...base,
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell ${partName} ${partIndex + 1} Concentration Constitution Saving Throw`,
  };
}

function spellAttackSequencePartDamageDispositionHoleKey(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  targetId: CombatantId,
) {
  const protocolId = [
    "battle:spell:attack-sequence-part-damage-disposition",
    invocation.sourceProcedureRef,
    partIndex,
    targetId,
  ].join(":");
  const partName = spellAttackSequencePartName();
  return {
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell ${partName} ${partIndex + 1} damage disposition`,
  };
}

type SequencePartTargeting = Pick<
  Parameters<typeof resolveSpellAttackSequencePart>[0],
  "state" | "input" | "actorId" | "invocation" | "partIndex"
> & {
  /** Absent while the targets are named: no attack has pushed anyone yet. */
  readonly beforePart?: BattleSpellAttackSequenceProgress;
};

/**
 * The creature an attack is made against and the roll for it, or why neither.
 * Its range was measured when it was named. The roll and the hit go by where
 * the cast's earlier pushes left it (ASSUMPTIONS.md A193).
 */
function admittedSequenceCreatureTarget(
  part: SequencePartTargeting &
    Pick<
      Parameters<typeof resolveSpellAttackSequenceCreaturePart>[0],
      "target"
    >,
):
  | {
      readonly target: BattleCreatureState;
      readonly cover: DirectTargetCover;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly requiredRollMode: AttackRollMode | undefined;
    }
  | SpatialQualificationIssue {
  const { targetId, spatialFacts, enemyProximity } = part.target;
  const target = part.state.combatants.get(targetId);
  const admission = spellTargetAdmission(
    part.state,
    part.actorId,
    targetId,
    part.invocation,
    spatialFacts,
  );
  if (target === undefined || admission === null)
    return {
      tag: "invalid",
      message: spellTargetRefusal(
        `Spell ${spellAttackSequencePartName()} target must be a combatant within the selected spell's supported range.`,
        part.state,
        part.actorId,
        targetId,
        part.invocation,
        spatialFacts,
      ),
    };
  const targetSpatialFacts = spellTargetFactsAfterPushes(
    spatialFacts,
    targetId,
    shovePushesOf(part.beforePart),
  );
  const requiredRollMode = requiredSpellAttackRollMode(
    part.state,
    part.actorId,
    target,
    part.invocation,
    targetSpatialFacts,
    enemyProximity,
    part.input.battleObserverSenses,
    spellAttackSequencePartAttackRollHoleId(part.invocation, part.partIndex),
  );
  return typeof requiredRollMode === "object"
    ? requiredRollMode
    : { target, cover: admission.cover, targetSpatialFacts, requiredRollMode };
}

/** The object an attack is made against and the roll for it, or why neither. */
function admittedSequenceObjectTarget(
  part: SequencePartTargeting &
    Pick<Parameters<typeof resolveSpellAttackSequenceObjectPart>[0], "target">,
):
  | {
      readonly objectFact: AdmittedSpellObjectTargetFact;
      readonly requiredRollMode: AttackRollMode | undefined;
    }
  | SpatialQualificationIssue {
  const { objectId, spatialFacts, enemyProximity } = part.target;
  const objectFact = spellObjectTargetFact(
    spatialFacts.filter((fact) => fact.kind === "spellObjectTarget"),
    part.actorId,
    objectId,
    part.invocation,
  );
  if (objectFact === null)
    return {
      tag: "invalid",
      message: `Spell object ${spellAttackSequencePartName()} must include a matching table-supplied range and object Armor Class fact.`,
    };
  const sight = admitSpellObjectTargetSight({
    facts: spatialFacts,
    casterId: part.actorId,
    objectId,
    sourceProcedureRef: part.invocation.sourceProcedureRef,
  });
  if (Result.isFailure(sight))
    return {
      tag: "invalid",
      message: spellObjectTargetSightFailureMessage(sight.failure),
    };
  const requiredRollMode = requiredSpellObjectTargetAttackRollMode(
    part.state,
    part.actorId,
    part.invocation,
    {
      fact: objectFact,
      attackerCanSeeObject: sight.success.attackerCanSeeObject,
    },
    enemyProximity,
    part.input.battleObserverSenses,
    spellAttackSequencePartAttackRollHoleId(part.invocation, part.partIndex),
  );
  return typeof requiredRollMode === "object"
    ? requiredRollMode
    : { objectFact, requiredRollMode };
}
