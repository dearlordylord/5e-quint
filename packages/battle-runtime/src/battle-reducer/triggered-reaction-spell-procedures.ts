// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { spellDamageApplication } from "./spells-damage-fills.ts";
import { spellCurseDamageRiders } from "./spell-curse-damage.ts";
import { spellFillSetTargetSelection } from "./spells-resolve-fill-set.ts";
import { optionalProperty } from "../optional-property.ts";
import { Match } from "effect";
import * as Result from "effect/Result";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";
import type {
  BattleFill,
  BattleInterruptCheckpoint,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { TriggeredReactionSaveGatedDamageExecution } from "./spell-procedure-profiles/resolution-contract.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  fillsMatchingHoleIds,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  damageAmountByTypeAfterTargetAdjustments,
  sourceDamageRollPenaltyRollForDamageRoll,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  damageByTypeWithCurseDamage,
} from "./damage-helpers.ts";
import { resolveDamageRelationshipSequence } from "./damage-relationship-decisions.ts";
import {
  maybeOpenInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import {
  afterDamageReactionSpellSaveHole,
  afterDamageRetaliationReactionSpellMatchesTrigger,
  reactionSpellTargetFactsForAfterDamage,
  triggeredReactionSpellTurnResourceAvailable,
} from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import { spellCastInterruptFrame } from "./spell-cast-interrupt-frame.ts";
import { stateAfterSpellCastDeclared } from "./spell-cast-declaration.ts";
import {
  completeReactionSpellCast,
  expendReactionSpellSlot,
} from "./reaction-spell-resolution.ts";
import { fillsBelongToSpellCastHoles } from "./fill-hole-protocol.ts";
import { stateAfterRuleBegins, type RuleReactions } from "./rule-reactions.ts";
import {
  spendSpellAccessResource,
  type SpellCastResourceSpendResult,
} from "./spells-resolve-resources.ts";
import { preventedCastReason } from "./soundless-area-spellcasting.ts";
import { spellFillSet } from "./spells-resolve-fill-set.ts";
import {
  damageAmountByTypeAfterSaveDamageResult,
  saveGateDamageResultForOutcome,
  spellDamageByTypeForTarget,
  NO_SAVE_METAMAGIC_SELECTIONS,
} from "./spells-holes-fills.ts";
import {
  saveGatedDamageRollHole,
  saveGatedDamageRollResolution,
} from "./save-gated-damage-roll-options.ts";
import { resolveSavingThrowOutcomes } from "./spells-resolve-save-gates.ts";
import { isTriggeredReactionSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import {
  spellProcedureExecutionFor,
  type SpellProcedureExecutionRegistry,
} from "./spell-procedure-profiles/execution-registry.ts";
import { spellHasAvailableSpend } from "./spell-turn-resources.ts";
import { needsHolesResult } from "./needs-holes-result.ts";

export function resolveCastTriggeredReactionSpellCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "castTriggeredReactionSpell";
      }
    >
  > & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
    readonly rules?: RuleReactions;
  },
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const frame = currentInterruptCheckpoint(input.state);
  const activeInterrupt = frame?.activeInterrupt;
  const reactor = input.state.combatants.get(input.subject.reactorId);
  const invocation =
    reactor?.origin.kind === "character"
      ? characterSpellProcedure(
          reactor.origin.execution,
          input.subject.procedureRef,
          reactor,
        )
      : undefined;
  if (
    (frame?.trigger !== "attackHit" &&
      frame?.trigger !== "spellCast" &&
      frame?.trigger !== "afterDamage" &&
      frame?.trigger !== "creatureFalls") ||
    activeInterrupt === undefined ||
    activeInterrupt.responderId !== input.subject.reactorId ||
    !sameBattleSubject(activeInterrupt.subject, input.subject)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Triggered Reaction spell casting requires an active matching interrupt checkpoint.",
    );
  }
  /* v8 ignore next -- @preserve -- The interrupt choice admission already narrows this command to a supported triggered-reaction invocation. */
  if (
    reactor?.origin.kind !== "character" ||
    invocation === undefined ||
    !isTriggeredReactionSpellInvocation(invocation)
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Triggered Reaction spell command requires a supported prepared Reaction spell.",
    );
  }
  if (!spellHasAvailableSpend(input.state, reactor, invocation)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Triggered Reaction spell no longer has its required runtime spell resource.",
    );
  }
  const preventedReason = preventedCastReason("Triggered Reaction spell", {
    state: input.state,
    actor: reactor,
    invocation,
  });
  if (preventedReason !== undefined) {
    return invalidResult(input.state, "staleSubject", preventedReason);
  }
  if (
    !triggeredReactionSpellTurnResourceAvailable(
      input.state,
      input.subject.reactorId,
      invocation,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "This turn has already expended a Spell Slot.",
    );
  }

  const spellCastReactionWindow = maybeOpenTriggeredReactionSpellCastInterrupt({
    state: input.state,
    subject: input.subject,
    frame,
    invocation,
    fills: input.fills,
    ...optionalProperty(
      "handledInterruptTrigger",
      input.handledInterruptTrigger,
    ),
  });
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  if (invocation.procedure === "saveGatedDamage") {
    /* v8 ignore next -- @preserve -- A character's save-gated Reaction spells are admitted only with a spell slot or a free cast. */
    if (!isPreparedSaveGatedDamageReaction(invocation)) {
      return invalidResult(
        input.state,
        "unsupportedActOption",
        "Triggered Reaction spell command requires a prepared Reaction spell.",
      );
    }
    const fillSet = spellFillSet(
      input.fills,
      invocation,
      input.subject.procedureRef,
      input.subject.actorId,
      input.state,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", fillSet.message);
    }
    /* v8 ignore stop -- @preserve */
    return spellProcedureExecutionFor(
      executionRegistry,
      invocation.procedure,
    ).resolve({
      input: { ...input, frame },
      actorId: input.subject.reactorId,
      invocation,
      fillSet,
    });
  }
  return resolveDirectTriggeredReactionSpellCommand(
    {
      ...input,
      frame,
      invocation,
    },
    executionRegistry,
  );
}

/** A casting that stands begins what its rule says, as values of the battle. */
function resolvePublishedReactionSpell(input: {
  readonly state: BattleState;
  readonly subject: { readonly reactorId: CombatantId };
  readonly fills: readonly BattleFill[];
  readonly frame: BattleInterruptCheckpoint;
  readonly invocation: DirectTriggeredReactionSpellExecution;
  readonly rules: RuleReactions;
}): BattleResolutionResult {
  const { state, frame, invocation } = input;
  const casterId = input.subject.reactorId;
  const answer = input.rules.answer(frame, casterId, invocation);
  if (answer === undefined || !fillsBelongToSpellCastHoles(input.fills))
    return invalidResult(
      state,
      answer === undefined ? "staleSubject" : "invalidFill",
      "The published rule of this Reaction spell does not take that answer here.",
    );
  return completeReactionSpellCast({
    effectedState: stateAfterRuleBegins(
      stateAfterSpellCastDeclared({ state, casterId, invocation }),
      answer,
      { casterId, sourceProcedureRef: invocation.sourceProcedureRef },
    ),
    errorState: state,
    casterId,
    invocation,
  });
}

type TriggeredReactionSpellExecution =
  | Extract<
      BattleSpellProcedureExecution,
      {
        readonly procedure:
          | "triggeredArmorDefense"
          | "fallingCreatureMitigationReaction"
          | "spellCastInterruptionReaction";
      }
    >
  | (Extract<
      BattleSpellProcedureExecution,
      { readonly procedure: "saveGatedDamage" }
    > & {
      readonly castingTime: { readonly kind: "reaction" };
    });

type DirectTriggeredReactionSpellExecution = Extract<
  TriggeredReactionSpellExecution,
  {
    readonly procedure:
      | "triggeredArmorDefense"
      | "fallingCreatureMitigationReaction"
      | "spellCastInterruptionReaction";
  }
>;

function maybeOpenTriggeredReactionSpellCastInterrupt(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "castTriggeredReactionSpell";
    }
  >;
  readonly frame: BattleInterruptCheckpoint;
  readonly invocation: TriggeredReactionSpellExecution;
  readonly fills: readonly BattleFill[];
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (input.handledInterruptTrigger === "spellCast") {
    return null;
  }
  const fillSet = spellFillSet(
    input.fills,
    input.invocation,
    input.subject.procedureRef,
    input.subject.actorId,
    input.state,
  );
  if (fillSet.tag === "invalid") {
    return null;
  }
  const targetIds = triggeredReactionSpellCastTargetIds({
    frame: input.frame,
    reactorId: input.subject.reactorId,
    invocation: input.invocation,
    fillSet,
  });
  return maybeOpenInterruptWindow(
    input.state,
    spellCastInterruptFrame({
      casterId: input.subject.reactorId,
      invocation: input.invocation,
      targetIds,
      reactionSpellTargetFacts: fillSet.reactionSpellTargetFacts,
      castingResource: { kind: "reaction" },
      continuation: {
        kind: "replay",
        subject: input.subject,
        fills: input.fills,
      },
    }),
    input.handledInterruptTrigger,
  );
}

function triggeredReactionSpellCastTargetIds(input: {
  readonly frame: BattleInterruptCheckpoint;
  readonly reactorId: CombatantId;
  readonly invocation: TriggeredReactionSpellExecution;
  readonly fillSet: Extract<
    ReturnType<typeof spellFillSet>,
    { readonly tag: "ok" }
  >;
}): readonly CombatantId[] {
  if (input.invocation.procedure === "triggeredArmorDefense") {
    return [input.reactorId];
  }
  /* v8 ignore next -- @preserve -- The selected Reaction choice was discovered from a matching after-damage frame. */
  if (
    input.invocation.procedure === "saveGatedDamage" &&
    input.frame.trigger === "afterDamage"
  ) {
    return [input.frame.damageSourceId];
  }
  if (
    input.invocation.procedure === "fallingCreatureMitigationReaction" &&
    input.fillSet.targetList !== undefined
  ) {
    return input.fillSet.targetList.targetIds;
  }
  if (
    input.invocation.procedure === "spellCastInterruptionReaction" &&
    input.frame.trigger === "spellCast"
  ) {
    return [input.frame.casterId];
  }
  return [];
}

function isPreparedSaveGatedDamageReaction(
  invocation: Extract<
    TriggeredReactionSpellExecution,
    { readonly procedure: "saveGatedDamage" }
  >,
): invocation is TriggeredReactionSaveGatedDamageExecution {
  return (
    invocation.access.tag === "prepared" &&
    (invocation.resource.tag === "spellSlot" ||
      invocation.resource.tag === "spellAccessFreeCast")
  );
}

const byDirectTriggeredReactionProcedure = Match.discriminator("procedure");

function resolveDirectTriggeredReactionSpellCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "castTriggeredReactionSpell";
      }
    >
  > & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
    readonly frame: BattleInterruptCheckpoint;
    readonly invocation: DirectTriggeredReactionSpellExecution;
    readonly rules?: RuleReactions;
  },
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const fillSet = spellFillSet(
    input.fills,
    input.invocation,
    input.subject.procedureRef,
    input.subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  const { invocation, rules, ...resolutionInput } = input;
  if (rules?.publishes(invocation) === true)
    return resolvePublishedReactionSpell({ ...input, rules });
  return Match.value(invocation).pipe(
    byDirectTriggeredReactionProcedure(
      "spellCastInterruptionReaction",
      (invocation) =>
        spellProcedureExecutionFor(
          executionRegistry,
          "spellCastInterruptionReaction",
        ).resolve({
          input: resolutionInput,
          actorId: input.subject.reactorId,
          invocation,
          fillSet,
        }),
    ),
    byDirectTriggeredReactionProcedure(
      "fallingCreatureMitigationReaction",
      (invocation) =>
        spellProcedureExecutionFor(
          executionRegistry,
          "fallingCreatureMitigationReaction",
        ).resolve({
          input: resolutionInput,
          actorId: input.subject.reactorId,
          invocation,
          fillSet,
        }),
    ),
    byDirectTriggeredReactionProcedure("triggeredArmorDefense", (invocation) =>
      spellProcedureExecutionFor(
        executionRegistry,
        "triggeredArmorDefense",
      ).resolve({
        input: resolutionInput,
        actorId: input.subject.reactorId,
        invocation,
        fillSet,
      }),
    ),
    Match.exhaustive,
  );
}

export function resolveTriggeredReactionSaveGatedDamage(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "castTriggeredReactionSpell";
      }
    >
  > & {
    readonly frame: BattleInterruptCheckpoint;
    readonly invocation: TriggeredReactionSaveGatedDamageExecution;
  },
  fillSet: Extract<ReturnType<typeof spellFillSet>, { readonly tag: "ok" }>,
): BattleResolutionResult {
  if (
    input.frame.trigger !== "afterDamage" ||
    input.frame.damagedId !== input.subject.reactorId ||
    !afterDamageRetaliationReactionSpellMatchesTrigger(
      input.invocation,
      input.frame,
      input.subject.reactorId,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "after-damage reaction save requires a matching after-damage Reaction trigger.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fillSet.targetId !== undefined ||
    fillSet.targetList !== undefined ||
    fillSet.attackRoll !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "after-damage reaction save targets the creature from the after-damage trigger.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowHole = afterDamageReactionSpellSaveHole(
    input.state,
    input.frame,
    input.subject.reactorId,
    input.invocation,
    spellFillSetTargetSelection(fillSet),
  );
  if (fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.state, input.subject, [savingThrowHole]);
  }
  const savingThrowValidation = resolveSavingThrowOutcomes({
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
    value: fillSet.savingThrowOutcomes,
    invocation: input.invocation,
    state: input.state,
    actorId: input.subject.reactorId,
    targetId: input.frame.damageSourceId,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowOutcome = savingThrowValidation.success.outcomes[0];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (savingThrowOutcome === undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "after-damage reaction save requires the damaging creature's Saving Throw outcome.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const saveDamageResult = saveGateDamageResultForOutcome(
    input.state,
    input.frame.damageSourceId,
    input.invocation,
    savingThrowOutcome.succeeded,
  );
  const curseRiders = spellCurseDamageRiders(
    input.state,
    input.subject.reactorId,
    input.frame.damageSourceId,
  );
  if (fillSet.damageRoll === undefined) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.state, input.subject, [
      saveGatedDamageRollHole(
        input.state.combatants.get(input.subject.reactorId),
        input.invocation,
        curseRiders,
      ),
    ]);
  }
  const damageResolution = saveGatedDamageRollResolution(
    input.state.combatants.get(input.subject.reactorId),
    input.invocation,
    fillSet.damageRoll,
    curseRiders,
  );
  if (damageResolution.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", damageResolution.message);
  }
  const target = input.state.combatants.get(input.frame.damageSourceId);
  /* v8 ignore start -- @preserve -- The public interrupt dispatcher proves every checkpoint actor is still present before admitting this reaction command. */
  if (target === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "after-damage reaction save target is no longer in the battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellDamageByType = spellDamageByTypeForTarget(
    input.state,
    damageResolution.invocation,
    damageResolution.ownRoll,
    "full",
  );
  const damageSource = input.state.combatants.get(input.subject.reactorId);
  const expectedSourcePenaltyHole =
    sourceDamageRollPenaltyRollHoleForDamageRoll(
      damageSource,
      spellDamageByType,
      fillSet.damageRoll.holeId,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      fillSet.sourceDamageRollPenaltyRolls,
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
    fillSet.sourceDamageRollPenaltyRolls,
    damageSource,
    spellDamageByType,
    fillSet.damageRoll.holeId,
  );
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    damageSource,
    spellDamageByType,
    fillSet.damageRoll.holeId,
    sourceDamageRollPenaltyRoll,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (sourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        sourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
      ...sourcePenalty.holes,
    ]);
  }
  const damageAmount = damageAmountByTypeAfterTargetAdjustments(
    input.state,
    target,
    damageByTypeWithCurseDamage(
      input.state,
      damageAmountByTypeAfterSaveDamageResult(
        sourcePenalty.damageByType,
        saveDamageResult,
      ),
      damageResolution.curseDamage,
    ),
  );
  const concentrationSave = concentrationSavingThrowHole(
    input.state,
    target,
    damageAmount,
  );
  const concentrationLifecycleHoles =
    damageLifecycleConcentrationSavingThrowHoles({
      state: input.state,
      target,
      damageAmount,
    });
  const concentrationLifecycleFills = fillsMatchingHoleIds(
    fillSet.concentrationSavingThrows,
    concentrationLifecycleHoles,
  );
  const concentrationFill =
    concentrationSave === null
      ? undefined
      : concentrationLifecycleFills.find(
          (fill) => fill.holeId === concentrationSave.holeId,
        );
  const concentrationSaveCheck =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state: input.state,
      target,
      damageAmount,
      fills: fillSet.concentrationSavingThrows,
    });
  if (concentrationSaveCheck.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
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
    state: input.state,
    damageSourceId: input.subject.reactorId,
    target,
    damageAmount,
  });
  const damageDispositionHoles =
    damageDispositionHole === null ? [] : [damageDispositionHole];
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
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
    return needsHolesResult(input.state, input.subject, [
      damageDispositionHole,
    ]);
  }
  const saveGatedConditionWithRepeatSaveCheck =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: input.state,
      target,
      damageAmount,
      fills: fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
        fillSet.damageRoll.holeId,
      ),
    });
  if (saveGatedConditionWithRepeatSaveCheck.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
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
  const saveGatedConditionWithRepeatLifecycleFills = fillsMatchingHoleIds(
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    saveGatedConditionWithRepeatSaveCheck.holes,
  );
  const damageDisposition = damageDispositionForTarget(
    damageDispositionHoles,
    fillSet.damageDispositions,
    input.frame.damageSourceId,
  );
  const castingState = stateAfterSpellCastDeclared({
    state: input.state,
    casterId: input.subject.reactorId,
    invocation: input.invocation,
  });
  const application = spellDamageApplication(
    castingState,
    input.frame.damageSourceId,
    damageResolution.invocation,
    damageResolution.ownRoll,
    false,
    {
      curseDamage: damageResolution.curseDamage,
      concentrationSavingThrow: concentrationFill,
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        concentrationLifecycleFills,
      saveDamageResult,
      damageDisposition,
      sourceDamageRollPenaltyRoll,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: saveGatedConditionWithRepeatLifecycleFills,
        occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          fillSet.damageRoll.holeId,
        ),
      },
      damageSourceId: input.subject.reactorId,
      spatialFacts: fillSet.targetSpatialFacts,
    },
  );
  const damage =
    application === undefined
      ? { tag: "ok" as const, state: castingState, damageResults: [] }
      : resolveDamageRelationshipSequence({
          state: castingState,
          items: [application],
          application: (_state, item) => item,
          damageEventHoleId: fillSet.damageRoll.holeId,
          fills: input.fills,
          scope: undefined,
        });
  if (damage.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, damage.holes);
  }
  if (damage.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", damage.message);
  }
  const paid = payForSaveGatedDamageReaction(damage.state, input);
  if (paid.tag === "invalid") {
    return paid;
  }
  const { reactionSpellTargetFacts } = input.frame;
  return openAfterDamageSequenceInterruptWindow({
    state: paid.state,
    subject: input.subject,
    events: damage.damageResults.map((damageResult) => ({
      damageSourceId: input.subject.reactorId,
      damagedId: damageResult.targetId,
      damageAmount: damageResult.amount,
      damageResult,
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: [...reactionSpellTargetFacts, ...fillSet.targetSpatialFacts],
        damagedId: damageResult.targetId,
        damageSourceId: input.subject.reactorId,
      }),
    })),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

/** Expends the slot or the free cast. */
function payForSaveGatedDamageReaction(
  state: BattleState,
  input: Parameters<typeof resolveTriggeredReactionSaveGatedDamage>[0],
): SpellCastResourceSpendResult {
  const { reactorId } = input.subject;
  const { resource } = input.invocation;
  return resource.tag === "spellAccessFreeCast"
    ? spendSpellAccessResource(
        state,
        reactorId,
        resource,
        input.invocation,
        input.state,
      )
    : expendReactionSpellSlot({
        effectedState: state,
        errorState: input.state,
        casterId: reactorId,
        slot: resource,
      });
}
