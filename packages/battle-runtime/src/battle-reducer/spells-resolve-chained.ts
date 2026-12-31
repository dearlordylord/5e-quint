import {
  attackDamageEventAfterPendingReductions,
  attackDamageEventEntries,
} from "./attack-damage-events.ts";
import { spellTargetRefusal } from "./spells-targeting.ts";
import { spellAttackRollHits } from "./spell-attack-roll-hits.ts";
import { combatantSenses } from "./observer-senses.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";
import {
  criticalHitCurseDamageRider,
  resolveSpellDamageRollWithCurses,
  spellCurseDamageRiders,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { fromNullishOr } from "effect/Array";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
import {
  qualifyRangedAttackEnemyProximity,
  type RangedAttackEnemyProximityEvidence,
} from "./ranged-attack-close-combat.ts";
// Chained spell attack-damage resolution, currently Chromatic Orb.
// Extracted from spells-resolve.ts as a procedure-local resolver slice.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll

import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { optionalProperty } from "../optional-property.ts";
import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import { damageAmount as toDamageAmount, Index } from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleAttackOutcomePoint,
  type BattleAttackDamageDisposition,
  type BattleAttackDamageDispositionHole,
  type BattleConcentrationSavingThrowHole,
  type BattleCreatureState,
  type BattleDamageRelationshipDecisions,
  type BattleFill,
  type BattleHoleId,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleSpellAttackSequenceProgress,
  type BattleSpellCastReactionFact,
  type BattleTargetSpatialFact,
  type BonusActionSpellBattleResolutionInput,
  type BattleExecutableSpellInvocation,
  type TriggeredUseFills,
  validateRolledDiceFillForDiceExpr,
} from "../battle-state-execution.ts";
import { spellAttackRollHitIsCritical } from "./attack-resolution.ts";
import {
  maybeOpenSpellCastInterruptWindow,
  maybeOpenAttackHitReactionWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { spellInvocationCastLevel } from "./spells-effective-level.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { spellAttackRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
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
  recordAttackRollOngoingFeatures,
  replayingFirstAttackRollOfSequence,
  ongoingFeatureEnemyRelationshipDecisionRequired,
  requiredSpellAttackRollMode,
} from "./attack-roll.ts";
import { validateUniqueAttackSightFacts } from "./attack-fill-set.ts";
import {
  DamageRelationshipDecisionsByHole,
  resolveDamageRelationshipApplication,
  isDamageRelationshipAnswer,
} from "./damage-relationship-decisions.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import {
  applyBattleHitPointDamage,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
} from "./damage-apply.ts";
import {
  addDamageAmountForType,
  isSourceDamageRollPenaltyRollFill,
  isSpellDamageReductionRollFill,
  SPELL_DAMAGE_REDUCTION_MISMATCH,
  spellDamageAfterLoweringDice,
  spellDamageReductionRollsForTarget,
  sourceDamageRollPenaltyRollForDamageRoll,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  damageAmountByTypeMapEntries,
  damageAmountByTypeEntriesToMap,
  type DamageTaken,
} from "./damage-helpers.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import {
  isSaveGatedConditionWithRepeatDamageRepeatSaveFill,
  saveGatedConditionDamageOccurrenceKeyForChainedSpellStep,
} from "./staged-condition-repeat-save.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  duplicateHitInterceptionCheck,
  duplicateHitInterceptionRollHoleId,
  duplicateHitInterceptionRollIsUnasked,
  isDuplicateHitInterceptionDuplicateRollFill,
} from "./duplicate-hit-interception.ts";
import {
  parseAttackTargetChoiceFill,
  type BattleAttackTargetChoiceFill,
} from "./roll-trigger-relationship-facts.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import { spellAttackMeleeHit } from "./melee-hit-on-creature.ts";
import {
  receivedTriggeredUseFills,
  triggeredUseFillsNameAttack,
} from "./triggered-use-stage.ts";
import {
  targetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
} from "./targeting-save-interdiction.ts";
import { spellCastInterruptFrame } from "./spell-cast-interrupt-frame.ts";
import {
  spellAttackQuestionFrom,
  spellAttackSequenceHitReplay,
  spellAttackSequenceProgressDoesNotMatch,
  spellAttackSequenceRedirectedInput,
  spellAttackSequencePartHitWindowIsHandled,
  spellAttackSequencePartRollWasJudged,
} from "./spells-resolve-attack-sequence.ts";
import {
  chainedSpellAttackRollHole,
  chainedSpellAttackRollHoleId,
  chainedSpellDamageRollHole,
  chainedSpellDamageRollHoleId,
  chainedSpellLeapTargetAdmission,
  chainedSpellTargetHole,
  chainedSpellTargetHoleId,
  isNoSpellLeapTargetFill,
  noSpellLeapTargetHole,
  type NoSpellLeapTargetFill,
  spellDamageTypeChoiceHole,
  spellTargetInterdictionRequests,
  spellTargetAdmission,
} from "./spells-holes-fills.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";
import {
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
  attackRollHitAfterMissToHitReplacement,
} from "./statblock-attacks.ts";

import {
  spellCastingTimeResourceForSpellCast,
  spendSpellCastResources,
} from "./spells-resolve-resources.ts";

import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import {
  admitSpellTriggeredUseFill,
  type SpellCastReactionFact,
} from "./spells-resolve-fill-set.ts";
import { parseSpellCastReactionFactsFill } from "./spell-cast-reaction-facts-fill.ts";
import {
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierOptionsNotTaken,
  spellDamageRollAbilityModifierResolution,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";

type ChainedSpellTargetChoiceFill = Omit<
  BattleAttackTargetChoiceFill,
  "spatialFacts"
> & {
  readonly enemyProximity: RangedAttackEnemyProximityEvidence;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
};

export type ChainedSpellStepFills = {
  readonly target: ChainedSpellTargetChoiceFill | undefined;
  readonly attackRoll:
    | Extract<BattleFill, { readonly kind: "attackRoll" }>
    | undefined;
  readonly duplicateHitInterceptionRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly damageRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
};

export type ChainedSpellFillSet =
  | {
      readonly tag: "ok";
      readonly damageType:
        | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
        | undefined;
      readonly steps: readonly ChainedSpellStepFills[];
      /** The table's word that a leap finds nobody near enough. */
      readonly noLeapTarget: readonly NoSpellLeapTargetFill[];
      /** The fills for the Triggered Uses at the hit of each step's attack roll. */
      readonly triggeredUseFills: TriggeredUseFills;
      readonly concentrationSavingThrows: readonly Extract<
        BattleFill,
        { readonly kind: "concentrationSavingThrow" }
      >[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
        BattleFill,
        { readonly kind: "savingThrowOutcome" }
      >[];
      readonly damageDispositions: readonly Extract<
        BattleFill,
        { readonly kind: "attackDamageDisposition" }
      >[];
      readonly sourceDamageRollPenaltyRolls: readonly Extract<
        BattleFill,
        { readonly kind: "rolledDice" }
      >[];
      readonly spellDamageReductionRolls: readonly Extract<
        BattleFill,
        { readonly kind: "rolledDice" }
      >[];
      readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
      readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

function isSpellDamageReductionDieFill(
  fill: BattleFill,
): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> {
  return fill.kind === "rolledDice" && isSpellDamageReductionRollFill(fill);
}

function matchingHoleIdFills<F extends { readonly holeId: BattleHoleId }>(
  fills: readonly F[],
  holes: readonly { readonly holeId: BattleHoleId }[],
): readonly F[] {
  const holeIds = new Set(holes.map((hole) => String(hole.holeId)));
  return fills.filter((fill) => holeIds.has(String(fill.holeId)));
}

function chainedSpellStepTargetAdmission(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >;
  readonly targetId: CombatantId;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly stepIndex: number;
  readonly previousTargetId: CombatantId;
}): {
  readonly cover: import("@dnd/shared-algebras/cover-algebra").DirectTargetCover;
} | null {
  const targetAdmission = spellTargetAdmission(
    input.state,
    input.actorId,
    input.targetId,
    input.invocation,
    input.spatialFacts,
    {
      attackOrigin: input.stepIndex === 0 ? "caster" : "previousTarget",
    },
  );
  if (targetAdmission === null || input.stepIndex === 0) return targetAdmission;
  return chainedSpellLeapTargetAdmission(
    input.invocation,
    input.previousTargetId,
    input.targetId,
    input.spatialFacts,
  );
}

function chainedSpellStepTargetRefusal(
  input: Parameters<typeof chainedSpellStepTargetAdmission>[0],
): string {
  if (input.stepIndex === 0)
    return spellTargetRefusal(
      "Spell target must be a combatant within the selected spell's supported range.",
      input.state,
      input.actorId,
      input.targetId,
      input.invocation,
      input.spatialFacts,
    );
  const withoutCover = input.spatialFacts.map((fact) => {
    if (fact.kind !== "spellLeapTargetWithinRange" || fact.cover !== "total")
      return fact;
    const { cover: _cover, ...uncovered } = fact;
    return uncovered;
  });
  return chainedSpellStepTargetAdmission({
    ...input,
    spatialFacts: withoutCover,
  }) !== null
    ? "Total Cover prevents directly targeting this spell leap target."
    : "chosen-damage bouncing attack leap target must be different and within 30 feet of the previous target.";
}

type ChainedSpellActInput =
  | ActionSpellBattleResolutionInput
  | BonusActionSpellBattleResolutionInput;

/** Where a cast starts: its first attack, or the step a Reaction stopped at. */
type ChainedSpellStart = {
  readonly stepIndex: number;
  /** The step whose hit's Reactions are done, if the replay follows them. */
  readonly hitWindowHandledStepIndex: number | undefined;
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
  /** The fills the earlier steps' damage used, which is already dealt. */
  readonly completedDamageFillHoleIds: ReadonlySet<BattleHoleId>;
};

function chainedSpellStart(
  progress: BattleSpellAttackSequenceProgress | undefined,
): ChainedSpellStart {
  return {
    stepIndex: Number(progress?.partIndex ?? 0),
    hitWindowHandledStepIndex:
      progress?.hitWindowHandled === true
        ? Number(progress.partIndex)
        : undefined,
    afterDamageEvents: progress?.afterDamageEvents ?? [],
    completedDamageFillHoleIds: new Set(
      progress?.completedDamageLifecycleFillHoleIds,
    ),
  };
}

/** The fills without those that the damage already dealt has used. */
function chainedSpellFillsFrom(
  fillSet: Extract<ChainedSpellFillSet, { readonly tag: "ok" }>,
  start: ChainedSpellStart,
): Extract<ChainedSpellFillSet, { readonly tag: "ok" }> {
  const isPending = (fill: { readonly holeId: BattleHoleId }) =>
    !start.completedDamageFillHoleIds.has(fill.holeId);
  return {
    ...fillSet,
    concentrationSavingThrows:
      fillSet.concentrationSavingThrows.filter(isPending),
    saveGatedConditionWithRepeatDamageRepeatSaves:
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.filter(isPending),
    damageDispositions: fillSet.damageDispositions.filter(isPending),
  };
}

type PendingChainedSpellStep = {
  readonly input: ChainedSpellActInput;
  readonly stateBeforeStep: BattleState;
  readonly beforeStep: BattleSpellAttackSequenceProgress;
};

/**
 * A cast inside a Reaction or after one keeps the battle its question returns,
 * and the answer resolves from there again. So after a Reaction to this cast
 * its question waits on the battle from before the step, with the progress up
 * to it. Without progress (a Readied or stored spell's release) the cast starts
 * from the first attack each time, so it waits on the battle it began from.
 */
function retainPendingChainedSpellStep<Result extends BattleResolutionResult>(
  result: Result,
  step: PendingChainedSpellStep,
): Result | Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> {
  if (
    step.input.handledInterruptTrigger === undefined &&
    step.input.state.interruptStack.length === 0
  )
    return result;
  return step.input.spellAttackSequenceProgress === undefined
    ? spellAttackQuestionFrom(result, step.input.state, undefined)
    : spellAttackQuestionFrom(result, step.stateBeforeStep, step.beforeStep);
}

/** The battle a step's hit opens its Reactions on, and how the cast resumes. */
function chainedSpellHitWindow(step: {
  readonly input: ChainedSpellActInput;
  readonly stateBeforeStep: BattleState;
  readonly stateAtHit: BattleState;
  readonly beforeStep: BattleSpellAttackSequenceProgress;
  readonly hitReactionsAreDone: boolean;
}) {
  const continuation = spellAttackSequenceHitReplay(
    spellReplayContinuation(step.input),
    step.beforeStep.sourceProcedureRef,
    step.beforeStep,
  );
  // A replay without progress deals the earlier steps' damage again, so its
  // window opens on the battle from before them.
  const dealsEarlierDamageAgain =
    continuation.spellAttackSequenceProgress === undefined &&
    step.beforeStep.partIndex > 0;
  return {
    continuation,
    ...(dealsEarlierDamageAgain
      ? { stateBeforeRoll: step.input.state, stateAfterRoll: step.input.state }
      : {
          stateBeforeRoll: step.stateBeforeStep,
          stateAfterRoll: step.stateAtHit,
        }),
    handledInterruptTrigger: step.hitReactionsAreDone
      ? ("attackHit" as const)
      : undefined,
  };
}

type ChainedSpellAct = {
  readonly input: ChainedSpellActInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >;
  readonly fillSet?: ChainedSpellFillSet;
  readonly opensSpellCastReactionWindow?: boolean;
  readonly spendsCastResources?: boolean;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
};

/** Where the cast starts, and its fills from there. */
function chainedSpellOpening(input: ChainedSpellAct):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly start: ChainedSpellStart;
      readonly fillSet: Extract<ChainedSpellFillSet, { readonly tag: "ok" }>;
    } {
  const receivedFillSet =
    input.fillSet ??
    chainedSpellFillSet(
      input.input.fills,
      input.invocation,
      input.actorId,
      input.input.state,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (receivedFillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        receivedFillSet.message,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const progress = input.input.spellAttackSequenceProgress;
  if (
    spellAttackSequenceProgressDoesNotMatch(progress, {
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      partCount: Number(spellInvocationCastLevel(input.invocation)) + 1,
    })
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "staleSubject",
        "Chained spell continuation does not match this cast.",
      ),
    };
  }
  const start = chainedSpellStart(progress);
  return {
    tag: "ok",
    start,
    fillSet: chainedSpellFillsFrom(receivedFillSet, start),
  };
}

export function resolveChainedSpellAttackDamageAct(
  input: ChainedSpellAct,
): BattleResolutionResult {
  const opening = chainedSpellOpening(input);
  if (opening.tag === "result") return opening.result;
  const { start, fillSet } = opening;
  if (fillSet.damageType === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellDamageTypeChoiceHole(input.invocation),
    ]);
  }
  const selectedDamageType = fillSet.damageType.value;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!input.invocation.damageTypeChoices.includes(selectedDamageType)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Chained spell damage type must be one of the selected spell's choices.",
    );
  }
  /* v8 ignore stop -- @preserve */

  let replayState = input.input.state;
  const afterDamageEvents = [...start.afterDamageEvents];
  // The chain goes on only past a step that damaged its target.
  let targeted = afterDamageEvents.map(({ damagedId }) => damagedId);
  const consumedRelationships = new Set<BattleFill["holeId"]>();
  const relationships = input.input.fills.filter(
    (fill) =>
      isDamageRelationshipAnswer(fill) &&
      !start.completedDamageFillHoleIds.has(fill.holeId),
  );
  const concentrationHoles: BattleConcentrationSavingThrowHole[] = [];
  const stagedConditionDamageRepeatSaveHoleIds = new Set<BattleHoleId>();
  const damageDispositionHoles: BattleAttackDamageDispositionHole[] = [];
  const checkedReductionRolls = new Set<BattleHoleId>(
    start.completedDamageFillHoleIds,
  );
  const maxLeaps = Number(spellInvocationCastLevel(input.invocation));

  for (let stepIndex = start.stepIndex; stepIndex <= maxLeaps; stepIndex += 1) {
    const stateBeforeStep = replayState;
    const beforeStep: BattleSpellAttackSequenceProgress = {
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      partIndex: Index(stepIndex),
      hitWindowHandled: stepIndex === start.hitWindowHandledStepIndex,
      objectDamages: [],
      afterDamageEvents: [...afterDamageEvents],
      completedDamageLifecycleFillHoleIds: [
        ...start.completedDamageFillHoleIds,
        ...consumedRelationships,
        ...concentrationHoles.map((hole) => hole.holeId),
        ...stagedConditionDamageRepeatSaveHoleIds,
        ...damageDispositionHoles.map((hole) => hole.holeId),
        ...checkedReductionRolls,
      ],
    };
    const pendingStep = <Result extends BattleResolutionResult>(
      result: Result,
    ) =>
      retainPendingChainedSpellStep(result, {
        input: input.input,
        stateBeforeStep,
        beforeStep,
      });
    const hitReactionsAreDone = spellAttackSequencePartHitWindowIsHandled({
      input: input.input,
      beforePart: beforeStep,
    });
    const endsAfter = (
      end: Pick<EndedChainedSpell, "lastStepIndex" | "issue" | "nobodyNear">,
    ) =>
      endedChainedSpell({
        ...end,
        act: input,
        fillSet,
        state: replayState,
        relationships,
        consumedRelationships,
        afterDamageEvents,
        concentrationHoles,
        stagedConditionDamageRepeatSaveHoleIds,
        damageDispositionHoles,
        checkedReductionRolls,
      });
    const step = fillSet.steps[stepIndex] ?? emptyChainedSpellStepFills();
    if (step.target === undefined) {
      const question = chainedSpellTargetQuestion({
        state: replayState,
        actorId: input.actorId,
        invocation: input.invocation,
        stepIndex,
        targeted,
        noLeapTarget: fillSet.noLeapTarget,
      });
      if (question.tag === "asked")
        return pendingStep(
          needsHolesResult(replayState, input.input.subject, question.holes),
        );
      return question.tag === "invalid"
        ? invalidResult(input.input.state, "invalidFill", question.message)
        : endsAfter({
            lastStepIndex: stepIndex - 1,
            issue:
              "chosen-damage bouncing attack chain cannot continue with nobody to leap to.",
            nobodyNear: question.answer,
          });
    }
    const target = replayState.combatants.get(step.target.value);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (target === undefined) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Chained spell target must be a combatant.",
      );
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (targeted.includes(target.combatantId)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "chosen-damage bouncing attack cannot target a creature more than once in the same casting.",
      );
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    const targetAdmission = chainedSpellStepTargetAdmission({
      state: replayState,
      actorId: input.actorId,
      targetId: target.combatantId,
      invocation: input.invocation,
      spatialFacts: step.target.spatialFacts,
      stepIndex,
      previousTargetId: targeted[stepIndex - 1],
    });
    if (targetAdmission === null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        chainedSpellStepTargetRefusal({
          state: replayState,
          actorId: input.actorId,
          targetId: target.combatantId,
          invocation: input.invocation,
          spatialFacts: step.target.spatialFacts,
          stepIndex,
          previousTargetId: targeted[stepIndex - 1],
        }),
      );
    }
    /* v8 ignore stop -- @preserve */
    targeted = [...targeted, target.combatantId];

    const targetHole = chainedSpellTargetHole({
      state: replayState,
      actorId: input.actorId,
      invocation: input.invocation,
      stepIndex,
      targeted,
    });
    const targetEventId = targetHole.holeId;
    const interdictionCheck = targetingSaveInterdictionCheck({
      state: replayState,
      triggeringProcedureRef: input.invocation.sourceProcedureRef,
      triggeringCombatantId: input.actorId,
      wardedCombatantId: target.combatantId,
      triggeringTargetEventId: targetEventId,
      ...spellTargetInterdictionRequests(targetHole),
      replacementTargetKind: "attackRoll",
      fills: input.input.fills,
    });
    if (interdictionCheck.tag === "needsHoles") {
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, [
          interdictionCheck.hole,
        ]),
      );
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
      if (input.spendsCastResources === false) {
        return {
          tag: "resolved",
          state: replayState,
          snapshot: snapshotBattle(replayState),
        };
      }
      return spendSpellCastResources({
        state: replayState,
        actorId: input.actorId,
        invocation: input.invocation,
        errorState: input.input.state,
        ...optionalProperty("actionCostOverride", input.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          input.metamagicApplications,
        ),
      });
    }
    if (interdictionCheck.tag === "newTarget") {
      const replacementTarget = replayState.combatants.get(
        interdictionCheck.targetId,
      );
      const replacementIsLegal =
        replacementTarget !== undefined &&
        chainedSpellStepTargetAdmission({
          state: replayState,
          actorId: input.actorId,
          targetId: replacementTarget.combatantId,
          invocation: input.invocation,
          spatialFacts: interdictionCheck.spatialFacts,
          stepIndex,
          previousTargetId: targeted[stepIndex - 1],
        }) !== null;
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (replacementTarget === undefined || !replacementIsLegal) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          stepIndex === 0
            ? "attack-redirection ward replacement chosen-damage bouncing attack target must be legal for the selected spell."
            : "Attack-redirection ward replacement chosen-damage bouncing attack leap target must be different and within 30 feet of the previous target.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const originalTargetFill = input.input.fills.find(
        (
          fill,
        ): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
          fill.kind === "targetChoice" && fill.holeId === targetEventId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (originalTargetFill === undefined) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          "attack-redirection ward replacement requires the original chosen-damage bouncing attack target fill.",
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
      const replacementFillSet = chainedSpellFillSet(
        fills,
        input.invocation,
        input.actorId,
        input.input.state,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (replacementFillSet.tag === "invalid") {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          replacementFillSet.message,
        );
      }
      /* v8 ignore stop -- @preserve */
      return resolveChainedSpellAttackDamageAct({
        ...input,
        input: spellAttackSequenceRedirectedInput({
          input: input.input,
          fills,
          state: stateBeforeStep,
          beforePart: beforeStep,
        }),
        fillSet: replacementFillSet,
      });
    }

    if (stepIndex === 0 && input.opensSpellCastReactionWindow !== false) {
      const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
        replayState,
        spellCastInterruptFrame({
          casterId: input.actorId,
          invocation: input.invocation,
          targetIds: [target.combatantId],
          reactionSpellTargetFacts: fillSet.reactionSpellTargetFacts,
          castingResource: spellCastingTimeResourceForSpellCast({
            invocation: input.invocation,
            actionCostOverride: input.actionCostOverride,
          }),
          continuation: spellReplayContinuation(input.input),
        }),
        input.input,
      );
      if (spellCastReactionWindow !== null) {
        return spellCastReactionWindow;
      }
    }

    const calculatedRollMode = requiredSpellAttackRollMode(
      replayState,
      input.actorId,
      target,
      input.invocation,
      step.target.spatialFacts,
      step.target.enemyProximity,
      input.input.battleObserverSenses,
      chainedSpellAttackRollHoleId(input.invocation, stepIndex),
    );
    const rollInput = prepareAttackRollInput({
      errorState: input.input.state,
      requiredRollMode: calculatedRollMode,
      attackRoll: step.attackRoll,
      requestRoll: (requiredRollMode) =>
        needsHolesResult(replayState, input.input.subject, [
          chainedSpellAttackRollHole(
            replayState,
            input.actorId,
            input.invocation,
            stepIndex,
            requiredRollMode,
          ),
        ]),
    });
    if (rollInput.tag === "result") return pendingStep(rollInput.result);
    const { attackRoll } = rollInput;
    const judgedRoll = {
      roll: attackRoll.value,
      requiredMode: rollInput.requiredRollMode,
      hitReactionsAreDone: spellAttackSequencePartRollWasJudged({
        input: input.input,
        beforePart: beforeStep,
      }),
    };
    const requiredRollMode = attackRollRerollMode(judgedRoll);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!attackRollResultIsValid(attackRoll.value)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Spell attack roll result is outside the d20 attack-roll protocol.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(
      attackRoll.value,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spellAttackRerollIssue !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        spellAttackRerollIssue,
      );
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!attackRollModeStands(judgedRoll)) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Spell attack roll mode does not match the current attack-roll rule.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const targetArmorClass = armorClassAgainstAttack(
      replayState,
      target,
      targetAdmission.cover,
    );
    const afterRoll = spellAttackRollAfterRollDecisions({
      replayingAcceptedOpeningRoll: replayingFirstAttackRollOfSequence(
        stepIndex,
        input.input.handledInterruptTrigger,
      ),
      state: replayState,
      subject: input.input.subject,
      attackerId: input.actorId,
      attackRollHoleId: chainedSpellAttackRollHoleId(
        input.invocation,
        stepIndex,
      ),
      attackRoll: attackRoll.value,
      requiredRollMode,
      misses: (roll) => !spellAttackRollHits(target, roll, targetArmorClass),
    });
    if (afterRoll.tag === "decisionsRequired") {
      return pendingStep(
        needsHolesResult(input.input.state, input.input.subject, [
          attackRollHoleAskedAfterRoll(
            chainedSpellAttackRollHole(
              replayState,
              input.actorId,
              input.invocation,
              stepIndex,
              requiredRollMode,
            ),
            afterRoll.ask,
          ),
        ]),
      );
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
      state: replayState,
      subject: input.input.subject,
      attackerId: input.actorId,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
      ordinaryHit,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      attackRoll.value.missToHitReplacementProcedureRef !== undefined &&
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
    const attackRolledState = recordAttackRollMissToHitReplacementUsed(
      consumeHelpAttackForAttackRoll(
        recordAttackRollOngoingFeatures(
          battleStateAfterAttackRollAfterRollUses(replayState, afterRoll.uses),
          input.actorId,
          target.combatantId,
          afterRoll.activation,
          [...(step.target.relationshipFacts ?? [])],
          attackRollHitAfterMissToHitReplacement(
            ordinaryHit,
            missToHitReplacement,
          ),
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
    replayState = attackRolledState;
    const hit = attackRollHitAfterMissToHitReplacement(
      ordinaryHit,
      missToHitReplacement,
    );
    const critical = spellAttackRollHitIsCritical({
      battle: replayState,
      roll: effectiveAttackRoll,
      hit,
      attackerId: input.actorId,
      target,
      invocation: input.invocation,
      targetSpatialFacts: step.target.spatialFacts,
    });
    const attackOutcome = chainedSpellStepAttackOutcome({
      input: input.input,
      actorId: input.actorId,
      state: attackRolledState,
      target,
      targetSpatialFacts: step.target.spatialFacts,
      attackRollHoleId: chainedSpellAttackRollHoleId(
        input.invocation,
        stepIndex,
      ),
      hit,
      critical,
      hitReactionsAreDone,
      step,
      triggeredUseFills: fillSet.triggeredUseFills,
    });
    if (attackOutcome.tag === "result")
      return pendingStep(attackOutcome.result);
    if (attackOutcome.tag === "targetNotHit") {
      replayState = attackOutcome.state;
      return endsAfter({
        lastStepIndex: stepIndex,
        issue:
          "chosen-damage bouncing attack chain cannot continue after an attack that doesn't hit its target.",
      });
    }

    const hitWindow = chainedSpellHitWindow({
      input: input.input,
      stateBeforeStep,
      stateAtHit: replayState,
      beforeStep,
      hitReactionsAreDone,
    });
    const attackHitReactionWindow = maybeOpenAttackHitReactionWindow({
      stateBeforeRoll: hitWindow.stateBeforeRoll,
      stateAfterRoll: hitWindow.stateAfterRoll,
      frame: {
        trigger: "attackHit",
        attackRollHoleId: chainedSpellAttackRollHoleId(
          input.invocation,
          stepIndex,
        ),
        attackRollDependentFillHoleIds: [
          ...fromNullishOr(step.damageRoll).map((fill) => fill.holeId),
          ...fillSet.concentrationSavingThrows
            .filter(
              (fill) =>
                !concentrationHoles.some((hole) => hole.holeId === fill.holeId),
            )
            .map((fill) => fill.holeId),
          ...fillSet.damageDispositions
            .filter(
              (fill) =>
                !damageDispositionHoles.some(
                  (hole) => hole.holeId === fill.holeId,
                ),
            )
            .map((fill) => fill.holeId),
          ...fillSet.saveGatedConditionWithRepeatDamageRepeatSaves
            .filter(
              (fill) =>
                !stagedConditionDamageRepeatSaveHoleIds.has(fill.holeId),
            )
            .map((fill) => fill.holeId),
        ],
        attackerId: input.actorId,
        targetId: target.combatantId,
        attackRoll: effectiveAttackRoll,
        attackKind: spellAttackKindForRedirect(input.invocation.attackKind),
        attackOutcomeFacts: spellAttackOutcomeFacts(
          replayState,
          input.actorId,
          input.invocation.attackKind,
        ),
        damageTypes: [
          selectedDamageType,
          ...spellCurseDamageRiders(
            replayState,
            input.actorId,
            target.combatantId,
          ).map((rider) => rider.damage.damageType),
        ],
        continuation: hitWindow.continuation,
      },
      handledInterruptTrigger: hitWindow.handledInterruptTrigger,
      battleObserverSenses: input.input.battleObserverSenses,
    });
    if (attackHitReactionWindow !== null) {
      return attackHitReactionWindow;
    }

    const hitUses = resolveAnyAttackHitUsesForSubject({
      state: replayState,
      subject: input.input.subject,
      invalidFillState: input.input.state,
      actorId: input.actorId,
      attackRollHoleId: chainedSpellAttackRollHoleId(
        input.invocation,
        stepIndex,
      ),
      hit,
      criticalHit: critical,
      fills: fillSet.triggeredUseFills,
      meleeHit: spellAttackMeleeHit({
        attackKind: input.invocation.attackKind,
        casterId: input.actorId,
        targetId: target.combatantId,
        targetSpatialFacts: step.target.spatialFacts,
      }),
    });
    if (hitUses.tag === "result") return pendingStep(hitUses.result);
    replayState = hitUses.state;

    const damageRollInput = {
      caster: replayState.combatants.get(input.actorId),
      invocation: input.invocation,
      damageType: selectedDamageType,
      step: { stepIndex, critical },
      earlierDamageRolls: fillSet.steps
        .slice(0, stepIndex)
        .map((earlier) => earlier.damageRoll),
    };
    const curseRiders = spellCurseDamageRiders(
      replayState,
      input.actorId,
      target.combatantId,
    );
    if (step.damageRoll === undefined) {
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, [
          withSpellCurseDamageRiders(
            chainedSpellDamageRollHoleWithModifiers(damageRollInput),
            curseRiders,
          ),
        ]),
      );
    }
    const damageRollResolution = resolveSpellDamageRollWithCurses(
      step.damageRoll,
      curseRiders.map((rider) =>
        critical ? criticalHitCurseDamageRider(rider) : rider,
      ),
      (ownRoll) =>
        chainedSpellDamageRollResolution({
          ...damageRollInput,
          damageRoll: ownRoll,
        }),
    );
    if (damageRollResolution.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        damageRollResolution.message,
      );
    }
    const damageByType = chainedSpellDamageByType(
      damageRollResolution.invocation,
      selectedDamageType,
      damageRollResolution.ownRoll,
    );
    const damageSource = replayState.combatants.get(input.actorId);
    const targetDice = spellDamageReductionRollsForTarget(
      fillSet.spellDamageReductionRolls,
      target,
    );
    targetDice.forEach((die) => checkedReductionRolls.add(die.holeId));
    const lowered = spellDamageAfterLoweringDice({
      damageSource,
      target,
      spellDamageByType: damageByType,
      damageRollHoleId: step.damageRoll.holeId,
      sourceDamageRollPenaltyRoll: sourceDamageRollPenaltyRollForDamageRoll(
        fillSet.sourceDamageRollPenaltyRolls,
        damageSource,
        damageByType,
        step.damageRoll.holeId,
      ),
      spellDamageReductionRolls: targetDice,
      afterPenalty: (penalized) => {
        const damageEvent = {
          kind: "rolledDamage" as const,
          damageRollByType: damageAmountByTypeMapEntries(
            damageByTypeWithCurseDamage(
              replayState,
              penalized,
              damageRollResolution.curseDamage,
            ),
          ),
        };
        const reduced = attackDamageEventAfterPendingReductions(
          damageEvent,
          (input.input.pendingAttackDamageReductions ?? []).filter(
            ({ reactorId }) => reactorId === target.combatantId,
          ),
        );
        return damageAmountByTypeEntriesToMap(
          attackDamageEventEntries(reduced),
        );
      },
    });
    if (lowered.tag === "invalid")
      return invalidResult(input.input.state, "invalidFill", lowered.message);
    if (lowered.tag === "needsHoles") {
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, [...lowered.holes]),
      );
    }
    const damageTaken = damageTakenByTarget(
      replayState,
      lowered.target,
      lowered.damageByType,
    );
    const { damageAmount } = damageTaken;
    const damageOccurrenceKey =
      saveGatedConditionDamageOccurrenceKeyForChainedSpellStep({
        sourceProcedureRef: input.invocation.sourceProcedureRef,
        stepIndex: Index(stepIndex),
        targetId: target.combatantId,
      });
    const concentrationLifecycleHoles =
      damageLifecycleConcentrationSavingThrowHoles({
        state: replayState,
        target,
        damageAmount,
      });
    concentrationHoles.push(...concentrationLifecycleHoles);
    const concentrationLifecycleFills = matchingHoleIdFills(
      fillSet.concentrationSavingThrows,
      concentrationLifecycleHoles,
    );
    const concentrationSaveCheck =
      damageLifecycleConcentrationSavingThrowFillCheck({
        state: replayState,
        target,
        damageAmount,
        fills: concentrationLifecycleFills,
      });
    if (concentrationSaveCheck.tag === "needsHoles") {
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, [
          ...concentrationSaveCheck.holes,
        ]),
      );
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (concentrationSaveCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        concentrationSaveCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    const concentrationSave = concentrationSavingThrowHole(
      replayState,
      target,
      damageAmount,
    );
    const concentrationFill =
      concentrationSave === null
        ? undefined
        : concentrationSavingThrowFillFor(
            concentrationLifecycleFills,
            concentrationSave,
          );
    const dispositionHole = zeroHitPointReplacementDispositionHole({
      state: replayState,
      damageSourceId: input.actorId,
      target,
      damageAmount,
    });
    if (dispositionHole !== null) {
      damageDispositionHoles.push(dispositionHole);
      if (
        damageDispositionFillFor(
          fillSet.damageDispositions,
          dispositionHole,
        ) === undefined
      ) {
        return pendingStep(
          needsHolesResult(replayState, input.input.subject, [dispositionHole]),
        );
      }
    }
    const stagedConditionLifecycleHoles =
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
        state: replayState,
        target,
        damageAmount,
        damageOccurrenceKey: damageOccurrenceKey,
      });
    const stagedConditionLifecycleFills = matchingHoleIdFills(
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      stagedConditionLifecycleHoles,
    );
    const stagedConditionSaveCheck =
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
        state: replayState,
        target,
        damageAmount,
        fills: stagedConditionLifecycleFills,
        damageOccurrenceKey: damageOccurrenceKey,
      });
    if (stagedConditionSaveCheck.tag === "needsHoles") {
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, [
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
    for (const hole of stagedConditionSaveCheck.holes) {
      stagedConditionDamageRepeatSaveHoleIds.add(hole.holeId);
    }
    const damageDisposition = damageDispositionForTarget(
      dispositionHole === null ? [] : [dispositionHole],
      fillSet.damageDispositions,
      target.combatantId,
    );
    const application = chainedSpellDamageApplication(
      replayState,
      lowered.target,
      damageTaken,
      critical,
      {
        concentrationSavingThrow: concentrationFill,
        damageDisposition,
        linkedDefenseResistanceDamageShareConcentrationSavingThrows:
          concentrationLifecycleFills,
        saveGatedConditionDamageRepeatSave: {
          kind: "repeatSave",
          fills: stagedConditionLifecycleFills,
          occurrenceKey: damageOccurrenceKey,
        },
        damageSourceId: input.actorId,
        spatialFacts: step.target.spatialFacts,
      },
    );
    const damage = resolveDamageRelationshipApplication({
      application,
      damageEventHoleId: step.damageRoll.holeId,
      fills: input.input.fills,
    });
    if (damage.tag === "needsHoles")
      return pendingStep(
        needsHolesResult(replayState, input.input.subject, damage.holes),
      );
    if (damage.tag === "invalid")
      return invalidResult(input.input.state, "invalidFill", damage.message);
    for (const fill of damage.consumedFills)
      consumedRelationships.add(fill.holeId);
    replayState = damage.state;
    afterDamageEvents.push({
      damageSourceId: input.actorId,
      damagedId: target.combatantId,
      damageAmount: toDamageAmount(damageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: step.target.spatialFacts,
        damagedId: target.combatantId,
        damageSourceId: input.actorId,
      }),
    });

    if (
      // Only the spell's own d8s can make it leap, not a curse's.
      !damageRollHasDuplicateD8Face(damageRollResolution.ownRoll) ||
      stepIndex >= maxLeaps
    ) {
      return endsAfter({
        lastStepIndex: stepIndex,
        issue:
          "chosen-damage bouncing attack chain can continue only after duplicate d8 damage faces and remaining leap budget.",
      });
    }
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
  return invalidResult(
    input.input.state,
    "invalidFill",
    "chosen-damage bouncing attack chain exceeded its spell-slot leap budget.",
  );
  /* v8 ignore stop -- @preserve */
}

type ChainedSpellTargetQuestion =
  | {
      readonly tag: "asked";
      readonly holes: Parameters<typeof needsHolesResult>[2];
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "nobodyNear";
      /** Undefined when no creature is left to ask about. */
      readonly answer: NoSpellLeapTargetFill | undefined;
    };

/**
 * Whom the next attack is made against. A leap needs somebody within its range
 * whom this casting hasn't targeted, and only the table knows who is: beside
 * the question for the target stands the other answer, that nobody is.
 */
function chainedSpellTargetQuestion(
  input: Parameters<typeof chainedSpellTargetHole>[0] &
    Pick<Extract<ChainedSpellFillSet, { readonly tag: "ok" }>, "noLeapTarget">,
): ChainedSpellTargetQuestion {
  const targetHole = chainedSpellTargetHole(input);
  const previousTargetId = input.targeted[input.stepIndex - 1];
  if (previousTargetId === undefined)
    return { tag: "asked", holes: [targetHole] };
  if (targetHole.choices.length === 0)
    return { tag: "nobodyNear", answer: undefined };
  const nobodyHole = noSpellLeapTargetHole({ ...input, previousTargetId });
  const answer = input.noLeapTarget.find(
    ({ holeId }) => holeId === nobodyHole.holeId,
  );
  if (answer === undefined)
    return { tag: "asked", holes: [targetHole, nobodyHole] };
  return canonicalStructuralKey(answer.spatialFacts) ===
    canonicalStructuralKey([nobodyHole.noLeapTargetRequest])
    ? { tag: "nobodyNear", answer }
    : {
        tag: "invalid",
        message:
          "A leap with nobody to target needs exactly the fact in noLeapTargetRequest.",
      };
}

type EndedChainedSpell = Pick<
  Parameters<typeof resolveCompletedChainedSpell>[0],
  "relationships" | "consumedRelationships" | "state" | "afterDamageEvents"
> &
  Pick<
    Parameters<typeof validateChainedSpellFollowUpFills>[0],
    | "concentrationHoles"
    | "stagedConditionDamageRepeatSaveHoleIds"
    | "damageDispositionHoles"
  > & {
    readonly act: ChainedSpellAct;
    readonly fillSet: Extract<ChainedSpellFillSet, { readonly tag: "ok" }>;
    readonly lastStepIndex: number;
    /** Why a fill for a later step is refused. */
    readonly issue: string;
    /** The table's answer that ended the chain, if it did. */
    readonly nobodyNear?: NoSpellLeapTargetFill | undefined;
    /** The Resistance dice of the creatures the chain damaged. */
    readonly checkedReductionRolls: ReadonlySet<BattleHoleId>;
  };

/** Ends the cast after its last attack, with what every attack has done. */
function endedChainedSpell(ended: EndedChainedSpell): BattleResolutionResult {
  const { act, fillSet } = ended;
  const refused = (message: string) =>
    invalidResult(act.input.state, "invalidFill", message);
  if (
    fillSet.noLeapTarget.some((fill) => fill !== ended.nobodyNear) ||
    !chainedSpellLaterStepsAreEmpty(
      fillSet,
      act.invocation,
      ended.lastStepIndex,
    )
  )
    return refused(ended.issue);
  if (
    fillSet.spellDamageReductionRolls.some(
      (die) => !ended.checkedReductionRolls.has(die.holeId),
    )
  )
    return refused(SPELL_DAMAGE_REDUCTION_MISMATCH);
  const followUpIssue = validateChainedSpellFollowUpFills({
    ...ended,
    concentrationFills: fillSet.concentrationSavingThrows,
    stagedConditionDamageRepeatSaveFills:
      fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    damageDispositionFills: fillSet.damageDispositions,
  });
  return followUpIssue === null
    ? resolveCompletedChainedSpell({ ...ended, input: act })
    : refused(followUpIssue);
}

type ChainedSpellStepAttack = {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  /** The state with the attack roll recorded. */
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly attackRollHoleId: BattleHoleId;
  readonly hit: boolean;
  readonly critical: boolean;
  readonly hitReactionsAreDone: boolean;
  readonly step: Pick<
    ChainedSpellStepFills,
    "duplicateHitInterceptionRoll" | "damageRoll"
  >;
  readonly triggeredUseFills: TriggeredUseFills;
};

type ChainedSpellStepAttackResult = {
  readonly tag: "result";
  readonly result: Exclude<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
};

type ChainedSpellStepAttackOutcome =
  | ChainedSpellStepAttackResult
  | { readonly tag: "targetHit" }
  | { readonly tag: "targetNotHit"; readonly state: BattleState };

/**
 * Whether a step's attack hits its target. A miss and a hit that a duplicate
 * takes don't: no damage is rolled, so the orb has nothing to leap on (A132).
 */
function chainedSpellStepAttackOutcome(
  attack: ChainedSpellStepAttack,
): ChainedSpellStepAttackOutcome {
  const struck = attack.hit
    ? chainedSpellStepHitOutcome(attack)
    : chainedSpellStepMissOutcome(attack);
  if (struck.tag !== "targetNotHit") return struck;
  const uses = resolveAnyAttackHitUsesForSubject({
    state: struck.state,
    beforeDuplicateDestroyed: attack.state,
    subject: attack.input.subject,
    invalidFillState: attack.input.state,
    actorId: attack.actorId,
    attackRollHoleId: attack.attackRollHoleId,
    hit: attack.hit,
    criticalHit: attack.critical,
    fills: attack.triggeredUseFills,
    meleeHit: null,
  });
  return uses.tag === "result"
    ? uses
    : { tag: "targetNotHit", state: uses.state };
}

function chainedSpellStepMissOutcome(
  attack: ChainedSpellStepAttack,
): ChainedSpellStepAttackOutcome {
  return duplicateHitInterceptionRollIsUnasked({
    hit: attack.hit,
    hitReactionsAreDone: attack.hitReactionsAreDone,
    roll: attack.step.duplicateHitInterceptionRoll,
  })
    ? invalidChainedSpellStepAttack(
        attack,
        "Duplicate-interception roll is only valid after a chained spell attack hits.",
      )
    : { tag: "targetNotHit", state: attack.state };
}

/** The target's duplicates are rolled for before the Reactions to the hit. */
function chainedSpellStepHitOutcome(
  attack: ChainedSpellStepAttack,
): ChainedSpellStepAttackOutcome {
  const attacker = attack.state.combatants.get(attack.actorId);
  /* v8 ignore start -- @preserve -- Internal replay invariant: recording an attack roll preserves the already-resolved spell attacker in the combatant map. */
  if (attacker === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        attack.input.state,
        "missingCombatant",
        "Chained spell attacker is no longer in this battle.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const interception = duplicateHitInterceptionCheck({
    state: attack.state,
    attacker,
    target:
      attack.state.combatants.get(attack.target.combatantId) ?? attack.target,
    attackerSenses: combatantSenses(
      attack.state,
      attack.actorId,
      attack.input.battleObserverSenses,
    ),
    triggeringAttackRollHoleId: attack.attackRollHoleId,
    fill: attack.step.duplicateHitInterceptionRoll,
  });
  if (interception.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(attack.state, attack.input.subject, [
        interception.hole,
      ]),
    };
  }
  if (interception.tag === "invalid") {
    return invalidChainedSpellStepAttack(attack, interception.message);
  }
  if (interception.tag !== "hitDuplicate") return { tag: "targetHit" };
  return attack.step.damageRoll === undefined
    ? { tag: "targetNotHit", state: interception.state }
    : invalidChainedSpellStepAttack(
        attack,
        "Chained spell damage is not valid when a duplicate takes the hit.",
      );
}

function invalidChainedSpellStepAttack(
  attack: ChainedSpellStepAttack,
  message: string,
): ChainedSpellStepAttackResult {
  return {
    tag: "result",
    result: invalidResult(attack.input.state, "invalidFill", message),
  };
}

export function resolveCompletedChainedSpell(input: {
  readonly relationships: readonly BattleFill[];
  readonly consumedRelationships: ReadonlySet<BattleFill["holeId"]>;
  readonly input: {
    readonly input:
      | ActionSpellBattleResolutionInput
      | BonusActionSpellBattleResolutionInput;
    readonly actorId: CombatantId;
    readonly invocation: Extract<
      BattleExecutableSpellInvocation,
      { readonly procedure: "chainedSpellAttackDamage" }
    >;
    readonly spendsCastResources?: boolean;
    readonly actionCostOverride?: "magicAction" | "bonusAction";
    readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  };
  readonly state: BattleState;
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
}): BattleResolutionResult {
  if (
    input.relationships.some(
      (fill) => !input.consumedRelationships.has(fill.holeId),
    )
  ) {
    return invalidResult(
      input.input.input.state,
      "invalidFill",
      "Damage relationship or Blessing receipt fill requires its emitted chain damage occurrence.",
    );
  }
  if (input.input.spendsCastResources === false) {
    return openAfterDamageSequenceInterruptWindow({
      state: input.state,
      subject: input.input.input.subject,
      events: input.afterDamageEvents,
      objectDamages: [],
      objectIgnitions: [],
      droppedObjects: [],
      handledInterruptTrigger: input.input.input.handledInterruptTrigger,
    });
  }
  const spentResources = spendSpellCastResources({
    state: input.state,
    actorId: input.input.actorId,
    invocation: input.input.invocation,
    errorState: input.input.input.state,
    ...optionalProperty("actionCostOverride", input.input.actionCostOverride),
    ...optionalProperty(
      "metamagicApplications",
      input.input.metamagicApplications,
    ),
  });
  if (spentResources.tag !== "resolved") {
    return spentResources;
  }
  return openAfterDamageSequenceInterruptWindow({
    state: spentResources.state,
    subject: input.input.input.subject,
    events: input.afterDamageEvents,
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: input.input.input.handledInterruptTrigger,
  });
}

export function emptyChainedSpellStepFills(): ChainedSpellStepFills {
  return {
    target: undefined,
    attackRoll: undefined,
    duplicateHitInterceptionRoll: undefined,
    damageRoll: undefined,
  };
}

/** Admit one fill's Reaction observations before the chained spell consumes it. */
function admitChainedSpellReactionFacts(
  fill: BattleFill,
  reactionSpellTargetFactsFilled: boolean,
): ReturnType<typeof parseSpellCastReactionFactsFill> {
  const reactionFactsIssue = reactionSpatialFactsFillIssue(fill);
  if (reactionFactsIssue !== null)
    return { tag: "invalid", message: reactionFactsIssue };
  const parsed = parseSpellCastReactionFactsFill(fill);
  if (parsed.tag === "notSpellCastReactionFactsFill") return parsed;
  if (reactionSpellTargetFactsFilled) {
    return {
      tag: "invalid",
      message: "Spell-cast Reaction trigger facts were filled twice.",
    };
  }
  return parsed;
}

export function chainedSpellFillSet(
  fills: readonly BattleFill[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  actorId: CombatantId,
  state: BattleState,
): ChainedSpellFillSet {
  let damageType:
    | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
    | undefined;
  const steps = Array.from(
    { length: Number(spellInvocationCastLevel(invocation)) + 1 },
    () => emptyChainedSpellStepFills(),
  );
  const triggeredUseFills = receivedTriggeredUseFills();
  const triggeredUsePoints = chainedSpellOutcomePointsWithUses(invocation);
  const concentrationSavingThrows: Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[] = [];
  const saveGatedConditionWithRepeatDamageRepeatSaves: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[] = [];
  const damageDispositions: Extract<
    BattleFill,
    { readonly kind: "attackDamageDisposition" }
  >[] = [];
  const sourceDamageRollPenaltyRolls: Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[] = [];
  const spellDamageReductionRolls = fills.filter(isSpellDamageReductionDieFill);
  let reactionSpellTargetFacts: readonly SpellCastReactionFact[] = [];
  let reactionSpellTargetFactsFilled = false;

  const ordinaryFills = fills.filter(
    (fill) =>
      !isDamageRelationshipAnswer(fill) &&
      !isNoSpellLeapTargetFill(fill) &&
      !isSpellDamageReductionDieFill(fill),
  );
  for (const fill of ordinaryFills) {
    if (fill.kind === "turnConstraintSomaticSpellFailureOutcome") {
      continue;
    }

    const spellCastReactionFacts = admitChainedSpellReactionFacts(
      fill,
      reactionSpellTargetFactsFilled,
    );
    if (spellCastReactionFacts.tag === "invalid") return spellCastReactionFacts;
    if (spellCastReactionFacts.tag === "ok") {
      reactionSpellTargetFacts = spellCastReactionFacts.facts;
      reactionSpellTargetFactsFilled = true;
      continue;
    }
    if (fill.kind === "rolledDice" && isSourceDamageRollPenaltyRollFill(fill)) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        sourceDamageRollPenaltyRolls.some(
          (candidate) => candidate.holeId === fill.holeId,
        )
      ) {
        return {
          tag: "invalid",
          message: "Source damage roll penalty was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      sourceDamageRollPenaltyRolls.push(fill);
      continue;
    }
    if (fill.kind === "damageTypeChoice") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (fill.holeId !== spellDamageTypeChoiceHole(invocation).holeId) {
        return {
          tag: "invalid",
          message:
            "Damage type choice must use the selected chained spell act damage-type hole.",
        };
      }
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (damageType !== undefined) {
        return {
          tag: "invalid",
          message: "Chained spell damage type was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      damageType = fill;
      continue;
    }
    const triggeredUse = admitSpellTriggeredUseFill(
      triggeredUseFills,
      fill,
      triggeredUsePoints,
    );
    if (triggeredUse.tag === "invalid") return triggeredUse;
    if (triggeredUse.tag === "admitted") continue;
    if (
      fill.kind === "targetChoice" ||
      fill.kind === "attackRoll" ||
      fill.kind === "rolledDice"
    ) {
      const stepIndex = chainedSpellStepIndexForFill(fill, invocation);
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (stepIndex === null || steps[stepIndex] === undefined) {
        return {
          tag: "invalid",
          message: `Fill ${fill.kind} does not match the chained spell replay holes.`,
        };
      }
      /* v8 ignore stop -- @preserve */
      const step = steps[stepIndex];
      if (fill.kind === "targetChoice") {
        const parsed = parseAttackTargetChoiceFill(
          fill,
          actorId,
          ongoingFeatureEnemyRelationshipDecisionRequired(
            state,
            actorId,
            "attackRollAgainstEnemy",
          ),
        );
        if (parsed.tag === "invalid") return parsed;
        /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
        if (step.target !== undefined) {
          return {
            tag: "invalid",
            message: "Chained spell target was filled twice for one step.",
          };
        }
        /* v8 ignore stop -- @preserve */
        const spatialFacts = fill.spatialFacts ?? [];
        const spatialValidation = qualifyChainedSpellAttackSpatialFacts({
          state,
          scope: {
            attackerId: actorId,
            procedureRef: invocation.sourceProcedureRef,
          },
          facts: spatialFacts,
        });
        if (spatialValidation.tag === "invalid") return spatialValidation;
        steps[stepIndex] = {
          ...step,
          target: {
            ...parsed.fill,
            spatialFacts,
            enemyProximity: spatialValidation,
          },
        };
        continue;
      }
      if (fill.kind === "attackRoll") {
        /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
        if (step.attackRoll !== undefined) {
          return {
            tag: "invalid",
            message: "Chained spell attack roll was filled twice for one step.",
          };
        }
        /* v8 ignore stop -- @preserve */
        steps[stepIndex] = { ...step, attackRoll: fill };
        continue;
      }
      const rolledDiceField = chainedSpellStepRolledDiceField(fill);
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (step[rolledDiceField] !== undefined) {
        return {
          tag: "invalid",
          message: `Chained spell roll (${rolledDiceField}) was filled twice for one step.`,
        };
      }
      /* v8 ignore stop -- @preserve */
      steps[stepIndex] = { ...step, [rolledDiceField]: fill };
      continue;
    }
    if (fill.kind === "concentrationSavingThrow") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        concentrationSavingThrows.some(
          (candidate) => candidate.holeId === fill.holeId,
        )
      ) {
        return {
          tag: "invalid",
          message: "Concentration Saving Throw was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      concentrationSavingThrows.push(fill);
      continue;
    }
    if (
      fill.kind === "savingThrowOutcome" &&
      isSaveGatedConditionWithRepeatDamageRepeatSaveFill(fill)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        saveGatedConditionWithRepeatDamageRepeatSaves.some(
          (candidate) => candidate.holeId === fill.holeId,
        )
      ) {
        return {
          tag: "invalid",
          message: "Staged-condition repeat save was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      saveGatedConditionWithRepeatDamageRepeatSaves.push(fill);
      continue;
    }
    if (fill.kind === "attackDamageDisposition") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        damageDispositions.some((candidate) => candidate.holeId === fill.holeId)
      ) {
        return {
          tag: "invalid",
          message: "Damage disposition was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      damageDispositions.push(fill);
      continue;
    }
    if (fill.kind === "targetingSaveInterdictionOutcome") {
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: every fill kind emitted for a chained-spell replay is consumed by a preceding parser branch. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the chained spell replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }

  const relationshipDecisions = DamageRelationshipDecisionsByHole.parse({
    fills,
    damageEventHoleIds: new Set(
      steps.flatMap((step) =>
        [step.damageRoll].flatMap((fill) =>
          fill === undefined ? [] : [fill.holeId],
        ),
      ),
    ),
    owner: "a chained Spell",
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipDecisions.tag === "invalid") {
    return {
      tag: "invalid",
      message: relationshipDecisions.message,
    };
  }
  /* v8 ignore stop -- @preserve */

  return {
    tag: "ok",
    damageType,
    steps,
    noLeapTarget: fills.filter(isNoSpellLeapTargetFill),
    triggeredUseFills,
    concentrationSavingThrows,
    saveGatedConditionWithRepeatDamageRepeatSaves,
    damageDispositions,
    sourceDamageRollPenaltyRolls,
    spellDamageReductionRolls,
    reactionSpellTargetFacts,
    damageRelationshipDecisions:
      relationshipDecisions.decisionsByRelationshipHole,
  };
}

function qualifyChainedSpellAttackSpatialFacts(
  input: Parameters<typeof qualifyRangedAttackEnemyProximity>[0],
):
  | RangedAttackEnemyProximityEvidence
  | Extract<ChainedSpellFillSet, { readonly tag: "invalid" }> {
  const proximityIssue = qualifyRangedAttackEnemyProximity(input);
  if (proximityIssue.tag === "invalid") return proximityIssue;
  const message = validateUniqueAttackSightFacts(input.facts);
  return message === null ? proximityIssue : { tag: "invalid", message };
}

export function chainedSpellStepIndexForFill(
  fill: Extract<
    BattleFill,
    { readonly kind: "targetChoice" | "attackRoll" | "rolledDice" }
  >,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
): number | null {
  for (
    let stepIndex = 0;
    stepIndex <= Number(spellInvocationCastLevel(invocation));
    stepIndex += 1
  ) {
    if (
      fill.kind === "targetChoice" &&
      fill.holeId === chainedSpellTargetHoleId(invocation, stepIndex)
    ) {
      return stepIndex;
    }
    if (
      fill.kind === "attackRoll" &&
      fill.holeId === chainedSpellAttackRollHoleId(invocation, stepIndex)
    ) {
      return stepIndex;
    }
    if (
      fill.kind === "rolledDice" &&
      chainedSpellStepRolledDiceHoleIds(invocation, stepIndex).includes(
        fill.holeId,
      )
    ) {
      return stepIndex;
    }
  }
  /* v8 ignore next -- @preserve -- Malformed resolution input: callers pass only target, attack-roll, duplicate-interception, or damage fills whose hole ids were emitted for this chained spell. */
  return null;
}

/** The dice a step can roll: for its target's duplicates and for damage. */
function chainedSpellStepRolledDiceHoleIds(
  invocation: ChainedSpellInvocation,
  stepIndex: number,
): readonly BattleHoleId[] {
  return [
    duplicateHitInterceptionRollHoleId(
      chainedSpellAttackRollHoleId(invocation, stepIndex),
    ),
    chainedSpellDamageRollHoleId(invocation, stepIndex, false),
    chainedSpellDamageRollHoleId(invocation, stepIndex, true),
  ];
}

/** Which of a step's rolls a dice fill of that step answers. */
function chainedSpellStepRolledDiceField(
  fill: BattleRolledDiceFill,
): "duplicateHitInterceptionRoll" | "damageRoll" {
  return isDuplicateHitInterceptionDuplicateRollFill(fill)
    ? "duplicateHitInterceptionRoll"
    : "damageRoll";
}

/**
 * Whether the chain received no fill for a step after the completed one:
 * neither a step fill nor a triggered use fill at a later step's hit.
 */
export function chainedSpellLaterStepsAreEmpty(
  fillSet: Extract<ChainedSpellFillSet, { readonly tag: "ok" }>,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  completedStepIndex: number,
): boolean {
  return fillSet.steps.every(
    (step, stepIndex) =>
      stepIndex <= completedStepIndex ||
      (step.target === undefined &&
        step.attackRoll === undefined &&
        step.duplicateHitInterceptionRoll === undefined &&
        step.damageRoll === undefined &&
        !triggeredUseFillsNameAttack(
          fillSet.triggeredUseFills,
          chainedSpellAttackRollHoleId(invocation, stepIndex),
        )),
  );
}

/** The Outcome Points a chain offers triggered uses at: each step's hit. */
function chainedSpellOutcomePointsWithUses(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
): readonly BattleAttackOutcomePoint[] {
  return Array.from(
    { length: Number(spellInvocationCastLevel(invocation)) + 1 },
    (_, stepIndex) => ({
      attackRollHoleId: chainedSpellAttackRollHoleId(invocation, stepIndex),
      outcome: "attackHit",
    }),
  );
}

export function validateChainedSpellFollowUpFills(input: {
  readonly concentrationHoles: readonly BattleConcentrationSavingThrowHole[];
  readonly concentrationFills: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly stagedConditionDamageRepeatSaveHoleIds: ReadonlySet<string>;
  readonly stagedConditionDamageRepeatSaveFills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly damageDispositionHoles: readonly BattleAttackDamageDispositionHole[];
  readonly damageDispositionFills: readonly Extract<
    BattleFill,
    { readonly kind: "attackDamageDisposition" }
  >[];
}): string | null {
  const concentrationHoleIds = new Set(
    input.concentrationHoles.map((hole) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: replay accepts Concentration fills only for holes derived from the damaged chained-spell targets. */
  if (
    input.concentrationFills.some(
      (fill) => !concentrationHoleIds.has(fill.holeId),
    )
  ) {
    return "Concentration Saving Throw fill is only valid for a concentrating damaged target.";
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: replay accepts Hideous Laughter repeat saves only for event-scoped holes derived while applying chained damage. */
  if (
    input.stagedConditionDamageRepeatSaveFills.some(
      (fill) =>
        !input.stagedConditionDamageRepeatSaveHoleIds.has(String(fill.holeId)),
    )
  ) {
    return "damage-triggered repeat-save condition repeat save fills are only valid for a damaged target affected by damage-triggered repeat-save condition.";
  }
  /* v8 ignore stop -- @preserve */
  return damageDispositionFillsValidation({
    holes: input.damageDispositionHoles,
    fills: input.damageDispositionFills,
  });
}

type ChainedSpellInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "chainedSpellAttackDamage" }
>;

type ChainedSpellDamageRollInput = {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: ChainedSpellInvocation;
  readonly damageType: DamageType;
  readonly step: { readonly stepIndex: number; readonly critical: boolean };
  /** The damage rolls of this cast's earlier attacks. */
  readonly earlierDamageRolls: readonly (
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined
  )[];
};

/**
 * The ability modifiers the caster can add to this attack's damage roll: a
 * chained spell is one spell, so a modifier an earlier attack's roll took
 * isn't offered again ("one damage roll of that spell").
 */
function chainedSpellDamageRollAbilityModifierOptions(
  input: ChainedSpellDamageRollInput,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return spellDamageRollAbilityModifierOptionsNotTaken(
    spellDamageRollAbilityModifierOptions(
      input.caster,
      input.invocation.spellRuleFacts,
      [input.damageType],
    ),
    input.earlierDamageRolls,
  );
}

function chainedSpellDamageRollHoleWithModifiers(
  input: ChainedSpellDamageRollInput,
): ReturnType<typeof chainedSpellDamageRollHole> {
  const hole = chainedSpellDamageRollHole(
    input.invocation,
    input.damageType,
    input.step,
  );
  const modifiers = chainedSpellDamageRollAbilityModifierOptions(input);
  return withSpellDamageRollAbilityModifierOptions(hole, modifiers);
}

/**
 * The spell with the modifiers the caster added to this attack's damage roll,
 * or why the fill doesn't match its hole.
 */
function chainedSpellDamageRollResolution(
  input: ChainedSpellDamageRollInput & {
    readonly damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  },
):
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "resolved"; readonly invocation: ChainedSpellInvocation } {
  return spellDamageRollAbilityModifierResolution({
    offered: chainedSpellDamageRollAbilityModifierOptions(input) ?? [],
    damageRoll: input.damageRoll,
    invocation: input.invocation,
    validateRolledDamage: (rolledDamage) =>
      validateChainedSpellDamageFill(
        rolledDamage,
        input.invocation,
        input.damageType,
        input.step,
      ),
  });
}

export function damageRollHasDuplicateD8Face(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): boolean {
  const counts = new Map<number, number>();
  for (const group of fill.value) {
    for (const result of group.results) {
      const face = Number(result);
      counts.set(face, (counts.get(face) ?? 0) + 1);
    }
  }
  return [...counts.values()].some((count) => count >= 2);
}

export function validateChainedSpellDamageFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  damageType: DamageType,
  step: { readonly stepIndex: number; readonly critical: boolean },
): string | null {
  /* v8 ignore start -- @preserve -- Malformed resolution input: discovery emits the damage hole for this exact chained step and critical-hit state. */
  if (
    fill.holeId !==
    chainedSpellDamageRollHole(invocation, damageType, step).holeId
  ) {
    return step.critical
      ? "Critical hit chained spell damage must use the critical step damage hole."
      : "Chained spell damage must use the selected step damage hole.";
  }
  /* v8 ignore stop -- @preserve */
  return validateRolledDiceFillForDiceExpr(fill, {
    dice: invocation.damage.expr.dice * (step.critical ? 2 : 1),
    dieSize: invocation.damage.expr.dieSize,
  });
}

function chainedSpellDamageByType(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  damageType: DamageType,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): ReadonlyMap<DamageType, number> {
  const diceTotal = rolledDiceTotal(damageRoll.value);
  return addDamageAmountForType(
    new Map(),
    damageType,
    diceTotal + (invocation.damage.expr.flat ?? 0),
  );
}

type ChainedSpellDamageContext = {
  concentrationSavingThrow:
    | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
    | undefined;
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly saveGatedConditionDamageRepeatSave: Parameters<
    typeof applyBattleHitPointDamage
  >[0]["saveGatedConditionDamageRepeatSave"];
  readonly damageSourceId: CombatantId;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
};

export function applyChainedSpellDamage(
  state: BattleState,
  target: BattleCreatureState,
  damage: DamageTaken,
  critical: boolean,
  context: ChainedSpellDamageContext,
): BattleState {
  return applyBattleHitPointDamage(
    chainedSpellDamageApplication(state, target, damage, critical, context),
  );
}

function chainedSpellDamageApplication(
  state: BattleState,
  target: BattleCreatureState,
  damage: DamageTaken,
  critical: boolean,
  context: ChainedSpellDamageContext,
): Parameters<typeof applyBattleHitPointDamage>[0] {
  return {
    state,
    target,
    ...damage,
    deathFailuresAtZeroHp: critical ? 2 : 1,
    damageDisposition: context.damageDisposition,
    damageSourceId: context.damageSourceId,
    spatialFacts: context.spatialFacts,
    ...optionalProperty("relationshipDecisions", context.relationshipDecisions),
    concentrationSavingThrow: context.concentrationSavingThrow,
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      context.linkedDefenseResistanceDamageShareConcentrationSavingThrows,
    saveGatedConditionDamageRepeatSave:
      context.saveGatedConditionDamageRepeatSave,
  };
}
