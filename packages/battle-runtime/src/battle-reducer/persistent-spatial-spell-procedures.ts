// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-grease-ground-hazard spell.invocation-web-restraint-hazard spell.invocation-sleet-storm-area-hazard spell.invocation-insect-plague-area-hazard spell.invocation-cloudkill-area-hazard spell.invocation-gust-of-wind-line spell.invocation-flaming-sphere-hazard-ram spell.invocation-moonbeam-movable-zone
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GREASE_GROUND_HAZARD_LIFECYCLE BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.GUST_OF_WIND_LINE_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE

import { battleAfterAreaPushes } from "./mounted-combat.ts";
import {
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
  MAGIC_SUPPRESSION_MAGICAL_EFFECT_INTERDICTION_MESSAGE,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import { participantTakesNoTurns } from "./turn-order-advance.ts";
import {
  savingThrowTargetModifiers,
  type SavingThrowContext,
} from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { Result, Match } from "effect";
import {
  canSpendBonusAction,
  spendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleRuntimeCommand,
  BattlePersistentAreaSaveCompositeTrigger as BattlePersistentAreaSaveCompositeMembershipTrigger,
  BattleStationaryPersistentAreaSaveDamageTrigger as BattleStationaryPersistentAreaSaveDamageMembershipTrigger,
  BattleEnemyPersistentAreaSaveDamageTrigger as BattleEnemyPersistentAreaSaveDamageMembershipTrigger,
  BattleTranslatingPersistentAreaSaveDamageTrigger as BattleTranslatingPersistentAreaSaveDamageMembershipTrigger,
  BattleSubject,
} from "../battle-subjects.ts";
import {
  type BattleAreaId,
  type BattleEffectExecutionRef,
  type BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleCollisionRepositionPersistentAreaSaveDamageRollHole,
  BattlePersistentAreaSaveDamageRamMovementHole,
  BattleCollisionRepositionPersistentAreaSaveDamageTrigger,
  BattlePersistentAreaSaveConditionSavingThrowOutcomeHole,
  BattleHole,
  BattleOrdinaryHole,
  BattleOrdinaryNeedsHolesResult,
  BattleDirectedRepositionPersistentAreaSaveDamageRollHole,
  BattleDirectedRepositionPersistentAreaSaveDamageTrigger,
  BattleResolutionInput,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleSavingThrowOutcome,
  BattleSavingThrowOutcomeValue,
  BattleSpellAreaChoice,
  BattlePersistentAreaSaveCompositeSavingThrowOutcomeHole,
  BattlePersistentAreaSaveCompositeTrigger,
  BattleState,
} from "../battle-state-execution.ts";
import {
  breakBattleConcentration,
  damageLifecycleConcentrationSavingThrowHoles,
  resolveSaveGatedConditionDamageRepeatSave,
  type SaveGatedConditionDamageRepeatSaveContext,
} from "./damage-apply.ts";
import {
  rolledDiceFillForHole,
  savingThrowOutcomeFillForHole,
  everyFillUsesHoleId,
  fillsBelongToDeclaredHoles,
} from "./fill-hole-protocol.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";
import { resolveCasterMovedPackReposition } from "./caster-move-reposition.ts";
import {
  movableZoneDistanceIssue,
  repositionMovementFillIssue,
} from "./reposition-movement-fill.ts";
import {
  casterMovedPersistentAreaReport,
  originAttachedPersistentAreaReport,
  resolvePersistentAreaReport,
  spatialManifestationReport,
  stationaryPersistentAreaReport,
  translatingPersistentAreaReport,
} from "./persistent-area-save-damage.ts";
import { validateDirectionalPersistentAreaAreaPushFacts } from "./directional-area-push-facts.ts";
import { revertShapeShiftedCombatantToTrueForm } from "./shape-shifting.ts";
import {
  isEndTurnFillKind,
  resolveDelegatedEndTurnCommand,
  resolveStagedDelegatedEndTurnCommand,
} from "./turn-boundary-lifecycle.ts";
import {
  damageLifecycleConcentrationAnswers,
  type DamageConcentrationAnswers,
} from "./damage-lifecycle-answers.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import { damageAfterHalfDamageSave } from "./save-damage-result.ts";
import { applyPreparedSlotSpellDamage } from "./spells-damage-fills.ts";
import {
  applyPersistentAreaSaveConditionProneToTarget,
  applyPersistentAreaSaveCompositeFailedSaveEffect,
  applyPoisonedWithoutActionsEffect,
  applyAreaRestraintUntilEscape,
  markPersistentAreaSaveCompositeSavedThisTurn,
  markMovablePersistentAreaSavedThisTurn,
  addMovablePersistentAreaShapeShiftSuppression,
  removeMovablePersistentAreaShapeShiftSuppression,
  replaceDirectionalPersistentAreaDirection,
  markPersistentAreaSaveConditionEscapeSavedThisTurn,
  removePersistentAreaSaveConditionEscapeRestrainedCondition,
} from "./spells-active-effects.ts";
import {
  persistentAreaSaveConditionSavingThrowOutcomeHole,
  ramMovablePersistentAreaRamMovementHole,
  ramMovablePersistentAreaRepositionMovementHole,
  ramMovablePersistentAreaSavingThrowOutcomeHole,
  ramMovablePersistentAreaTriggerLabel,
  directionalPersistentAreaDirectionChoiceHole,
  directionalPersistentAreaSavingThrowOutcomeHole,
  movablePersistentAreaRepositionMovementHole,
  movablePersistentAreaSavingThrowOutcomeHole,
  movablePersistentAreaTriggerLabel,
  persistentAreaSaveConditionEscapeSavingThrowOutcomeHole,
  type RamMovablePersistentAreaEffect,
  type PersistentAreaSaveConditionEffect,
  type DirectionalPersistentAreaEffect,
  type MovablePersistentAreaEffect,
  type PersistentAreaSaveConditionEscapeEffect,
} from "./persistent-spatial-spell-discovery.ts";
import { isSpellDamageReductionRollFill } from "./damage-helpers.ts";
import { stateWithLaterSpellDamageRollAbilityModifierUses } from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  laterSpellDamage,
  laterSpellDamageReductionStep,
  type LaterSpellDamageReductionStep,
  type LaterSpellDamageRoll,
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  type LoweredDamageTaken,
  spellDamageReductionRolls,
} from "./later-spell-damage.ts";
import {
  boundDirectionalPersistentAreaEffect,
  boundPersistentAreaSaveCompositeEffect,
  boundPersistentAreaSaveConditionEffect,
  boundPersistentAreaSaveConditionEscapeEffect,
  type BoundPersistentAreaSaveCompositeEffect,
} from "./persistent-spell-area-binding.ts";
import { boundPersistentAreaSaveDamageEffectForArea } from "./persistent-area-save-damage-binding.ts";

export type PersistentAreaSaveCompositeEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "persistentAreaSaveComposite" }
>;

type ResolvedPersistentAreaSaveCompositeEffect =
  BoundPersistentAreaSaveCompositeEffect;

const PERSISTENT_SPATIAL_SPELL_PROCEDURE_COMMANDS = [
  "persistentAreaSaveConditionSave",
  "persistentAreaSaveConditionEscapeSave",
  "persistentAreaSaveCompositeSave",
  "persistentAreaSaveDamageSave",
  "endPersistentAreaSaveConditionEscapeForDeparture",
  "endPersistentAreaSaveConditionEscapeForAreaRemoval",
  "directionalPersistentAreaSave",
  "directionalPersistentAreaDirectionChange",
  "movableZoneSave",
  "movableZoneReposition",
  "movableZoneRam",
  "persistentAreaSaveDamageExit",
] as const satisfies ReadonlyArray<BattleRuntimeCommand>;

type PersistentSpatialSpellProcedureCommand =
  (typeof PERSISTENT_SPATIAL_SPELL_PROCEDURE_COMMANDS)[number];

type PersistentSpatialReplayRoute = {
  readonly handledSaveFailedOccurrence?: Extract<
    BattleHandledInterruptOccurrence,
    { readonly trigger: "saveFailed" }
  >;
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
};

type PersistentSpatialSpellProcedureSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: PersistentSpatialSpellProcedureCommand;
  }
>;

type MovableZoneSaveSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "movableZoneSave";
  }
>;

type RamMovablePersistentAreaSaveSubject = Extract<
  MovableZoneSaveSubject,
  { readonly trigger: "endsTurnWithinFiveFeetOfSphere" }
>;

type MovablePersistentAreaSaveSubject = Extract<
  MovableZoneSaveSubject,
  { readonly trigger: BattleDirectedRepositionPersistentAreaSaveDamageTrigger }
>;

type PersistentSpatialSaveFailedReplaySubject = Extract<
  PersistentSpatialSpellProcedureSubject,
  {
    readonly command:
      | "persistentAreaSaveConditionSave"
      | "persistentAreaSaveConditionEscapeSave"
      | "persistentAreaSaveCompositeSave"
      | "directionalPersistentAreaSave"
      | "movableZoneSave"
      | "movableZoneRam";
  }
>;

function persistentSpatialReplayEffectRef(
  subject: PersistentSpatialSaveFailedReplaySubject,
): BattleEffectExecutionRef {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      persistentAreaSaveConditionSave: ({ effectRef }) => effectRef,
      persistentAreaSaveConditionEscapeSave: ({ effectRef }) => effectRef,
      persistentAreaSaveCompositeSave: ({ areaMembershipTrigger }) =>
        areaMembershipTrigger.effectRef,
      directionalPersistentAreaSave: ({ effectRef }) => effectRef,
      movableZoneSave: ({ effectRef }) => effectRef,
      movableZoneRam: ({ effectRef }) => effectRef,
    }),
  );
}

/** Whether the Reactions to this failed save are over, and its procedure goes on. */
function saveFailureHandled(
  handled: PersistentSpatialReplayRoute["handledSaveFailedOccurrence"],
  failure: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly effectRef: BattleEffectExecutionRef;
  },
): boolean {
  return (
    handled?.targetId === failure.targetId &&
    handled.sourceProcedureRef === failure.sourceProcedureRef &&
    handled.effectRef === failure.effectRef
  );
}

function maybeOpenPersistentSpatialSaveFailedReplayInterrupt(input: {
  readonly state: BattleState;
  readonly outcome: BattleSavingThrowOutcome;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly replaySubject: PersistentSpatialSaveFailedReplaySubject;
  readonly replayFills: readonly BattleFill[];
  readonly handledSaveFailedOccurrence:
    | Extract<
        BattleHandledInterruptOccurrence,
        { readonly trigger: "saveFailed" }
      >
    | undefined;
  readonly replayParentPosition:
    | BattleStartTurnOccurrenceSequenceCheckpoint
    | undefined;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (input.outcome.succeeded) {
    return null;
  }
  const effectRef = persistentSpatialReplayEffectRef(input.replaySubject);
  const handledThisOccurrence = saveFailureHandled(
    input.handledSaveFailedOccurrence,
    {
      targetId: input.outcome.targetId,
      sourceProcedureRef: input.sourceProcedureRef,
      effectRef,
    },
  );
  return maybeOpenInterruptWindow(
    input.state,
    {
      trigger: "saveFailed",
      targetId: input.outcome.targetId,
      sourceProcedureRef: input.sourceProcedureRef,
      effectRef,
      continuation: {
        kind: "replay",
        subject: input.replaySubject,
        fills: input.replayFills,
        ...(input.replayParentPosition === undefined
          ? {}
          : { parentPosition: input.replayParentPosition }),
      },
    },
    handledThisOccurrence ? "saveFailed" : undefined,
  );
}

export function isPersistentSpatialSpellProcedureSubject(
  subject: BattleSubject,
): subject is PersistentSpatialSpellProcedureSubject {
  return (
    subject.tag === "runtimeCommand" &&
    PERSISTENT_SPATIAL_SPELL_PROCEDURE_COMMANDS.some(
      (command) => command === subject.command,
    )
  );
}

export function isPersistentAreaSubjectAllowedOutsideCurrentActorTurn(
  subject: BattleSubject,
): boolean {
  if (subject.tag !== "runtimeCommand") return false;
  if (subject.command === "persistentAreaSaveDamageSave") {
    return Match.value(subject.areaMembershipTrigger.kind).pipe(
      Match.when("appearsInArea", () => true),
      Match.when("areaMovesIntoSpace", () => true),
      Match.when("firstEntryOnTurn", () => true),
      Match.when("turnEndInArea", () => false),
      Match.when("enemyFirstEntryOnTurn", () => true),
      Match.when("enemyTurnStartInArea", () => false),
      Match.exhaustive,
    );
  }
  if (subject.command === "persistentAreaSaveCompositeSave") {
    return subject.areaMembershipTrigger.kind === "firstEntryOnTurn";
  }
  return (
    subject.command === "persistentAreaSaveConditionEscapeSave" &&
    subject.trigger === "entersArea"
  );
}

export function resolvePersistentSpatialSpellProcedureCommand(
  input: BattleResolutionInputForSubject<PersistentSpatialSpellProcedureSubject> &
    PersistentSpatialReplayRoute,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.when({ command: "persistentAreaSaveConditionSave" }, (subject) =>
      resolvePersistentAreaSaveConditionSaveCommand({
        ...input,
        subject,
      }),
    ),
    Match.when(
      { command: "persistentAreaSaveConditionEscapeSave" },
      (subject) =>
        resolvePersistentAreaSaveConditionEscapeSaveCommand({
          ...input,
          subject,
        }),
    ),
    Match.when({ command: "persistentAreaSaveCompositeSave" }, (subject) =>
      resolvePersistentAreaSaveCompositeSaveCommand({ ...input, subject }),
    ),
    Match.when({ command: "persistentAreaSaveDamageSave" }, (subject) =>
      resolvePersistentAreaSaveDamageCommand({ ...input, subject }),
    ),
    Match.when(
      { command: "endPersistentAreaSaveConditionEscapeForDeparture" },
      (subject) =>
        resolvePersistentAreaSaveConditionEscapeRestrainedNoLongerInAreaCommand(
          {
            ...input,
            subject,
          },
        ),
    ),
    Match.when(
      { command: "endPersistentAreaSaveConditionEscapeForAreaRemoval" },
      (subject) =>
        resolvePersistentAreaSaveConditionEscapeAreaRemovedCommand({
          ...input,
          subject,
        }),
    ),
    Match.when({ command: "directionalPersistentAreaSave" }, (subject) =>
      resolveDirectionalPersistentAreaSaveCommand({ ...input, subject }),
    ),
    Match.when(
      { command: "directionalPersistentAreaDirectionChange" },
      (subject) =>
        resolveDirectionalPersistentAreaDirectionChangeCommand({
          ...input,
          subject,
        }),
    ),
    Match.when({ command: "movableZoneSave" }, (subject) => {
      if (subject.trigger === "endsTurnWithinFiveFeetOfSphere") {
        return resolveRamMovablePersistentAreaSaveCommand({
          ...input,
          subject,
        });
      }
      return resolveMovablePersistentAreaSaveCommand({
        ...input,
        subject,
      });
    }),
    Match.when({ command: "movableZoneReposition" }, (subject) => {
      const ramMovablePersistentArea = ramMovablePersistentAreaEffectFor(
        input.state,
        subject,
      );
      if (ramMovablePersistentArea !== undefined) {
        return resolveRamMovablePersistentAreaRepositionCommand({
          ...input,
          subject,
        });
      }
      const bound = boundPersistentAreaSaveDamageEffectForArea(
        input.state,
        subject.effectRef,
        subject.areaId,
      );
      if (bound?.kind === "casterMoveReposition") {
        return resolveCasterMovedPackReposition({ ...input, subject });
      }
      return resolveMovablePersistentAreaRepositionCommand({
        ...input,
        subject,
      });
    }),
    Match.when({ command: "movableZoneRam" }, (subject) =>
      resolveRamMovablePersistentAreaRamCommand({ ...input, subject }),
    ),
    Match.when({ command: "persistentAreaSaveDamageExit" }, (subject) =>
      resolveMovablePersistentAreaCylinderExitCommand({ ...input, subject }),
    ),
    Match.exhaustive,
  );
}

function persistentAreaSaveConditionEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveConditionSave";
    }
  >,
): PersistentAreaSaveConditionEffect | undefined {
  const effect = activeEffectForArea(
    state,
    subject.effectRef,
    subject.areaId,
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveCondition" }
    > => effect.kind === "persistentAreaSaveCondition",
  );
  return effect === undefined
    ? undefined
    : boundPersistentAreaSaveConditionEffect(state, effect);
}

function activeEffectForArea<
  TEffect extends BattleActiveEffect & { readonly areaId: BattleAreaId },
>(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  areaId: BattleAreaId,
  isExpectedEffect: (effect: BattleActiveEffect) => effect is TEffect,
): TEffect | undefined {
  for (const combatant of state.combatants.values()) {
    const effect = combatant.activeEffects.find(
      (candidate): candidate is TEffect =>
        candidate.effectRef === effectRef &&
        isExpectedEffect(candidate) &&
        candidate.areaId === areaId,
    );
    if (effect !== undefined) return effect;
  }
  return undefined;
}

function persistentAreaSaveConditionSavingThrowOutcomeFor(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: BattlePersistentAreaSaveConditionSavingThrowOutcomeHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return fills.find((fill) => fill.holeId === hole.holeId);
}

function validatePersistentAreaSaveConditionSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a PersistentAreaSaveCondition entry save is single-target and cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "PersistentAreaSaveCondition ground-hazard Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "PersistentAreaSaveCondition ground-hazard Saving Throw outcome must match the triggering target.";
  /* v8 ignore stop -- @preserve */
}

function resolvePersistentAreaSaveConditionSaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveConditionSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  if (input.subject.trigger === "endsTurnInArea") {
    return resolvePersistentAreaSaveConditionEndTurnSaveCommand(input);
  }
  return resolvePersistentAreaSaveConditionEntrySaveCommand(input);
}

function resolvePersistentAreaSaveConditionEntrySaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveConditionSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed fill set: the discovered PersistentAreaSaveCondition hazard subject exposes at most its one Saving Throw outcome hole. */
  if (
    input.fills.some((fill) => fill.kind !== "savingThrowOutcome") ||
    input.fills.length > 1
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveCondition ground-hazard save accepts exactly one Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = persistentAreaSaveConditionEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "PersistentAreaSaveCondition ground-hazard save is no longer available.",
    );
  }
  const hole = persistentAreaSaveConditionSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const savingThrowFill = persistentAreaSaveConditionSavingThrowOutcomeFor(
    input.fills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome",
    ),
    hole,
  );
  if (savingThrowFill === undefined) {
    return needsHolesResult(input.state, input.subject, [hole]);
  }
  const validation = validatePersistentAreaSaveConditionSavingThrowOutcome(
    savingThrowFill.value,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: the PersistentAreaSaveCondition save outcome must answer the discovered single-target hole for the triggering actor. */
  if (validation !== null) {
    return invalidResult(input.state, "invalidFill", validation);
  }
  /* v8 ignore stop -- @preserve */
  const outcome = savingThrowOutcomesThatStand(savingThrowFill.value)
    .outcomes[0]!;
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.state,
      outcome,
      sourceProcedureRef: effect.sourceProcedureRef,
      replaySubject: input.subject,
      replayFills: input.fills,
      handledSaveFailedOccurrence: input.handledSaveFailedOccurrence,
      replayParentPosition: input.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  const nextState = outcome.succeeded
    ? input.state
    : applyPersistentAreaSaveConditionProneToTarget(
        input.state,
        input.subject.actorId,
      );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function persistentAreaSaveConditionEscapeEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command:
        | "persistentAreaSaveConditionEscapeSave"
        | "endPersistentAreaSaveConditionEscapeForDeparture"
        | "endPersistentAreaSaveConditionEscapeForAreaRemoval";
    }
  >,
): PersistentAreaSaveConditionEscapeEffect | undefined {
  const effect = activeEffectForArea(
    state,
    subject.effectRef,
    subject.areaId,
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveConditionEscape" }
    > => effect.kind === "persistentAreaSaveConditionEscape",
  );
  return effect === undefined
    ? undefined
    : boundPersistentAreaSaveConditionEscapeEffect(state, effect);
}

function validatePersistentAreaSaveConditionEscapeSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a PersistentAreaSaveConditionEscape restraint save is single-target and cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "PersistentAreaSaveConditionEscape Restraint Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "PersistentAreaSaveConditionEscape Restraint Saving Throw outcome must match the triggering target.";
  /* v8 ignore stop -- @preserve */
}

function isSingleSavingThrowFillSet(fills: readonly BattleFill[]): boolean {
  return (
    fills.length <= 1 &&
    fills.every((fill) => fill.kind === "savingThrowOutcome")
  );
}

function applyPersistentAreaSaveConditionEscapeOutcome(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly effect: PersistentAreaSaveConditionEscapeEffect;
  readonly succeeded: boolean;
}): BattleState {
  if (input.succeeded) return input.state;
  return applyAreaRestraintUntilEscape(
    input.state,
    input.targetId,
    input.effect,
  );
}

function resolvePersistentAreaSaveConditionEscapeOutcome(input: {
  readonly resolution: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveConditionEscapeSave";
      }
    >;
  } & PersistentSpatialReplayRoute;
  readonly effect: PersistentAreaSaveConditionEscapeEffect;
  readonly outcome: BattleSavingThrowOutcome;
}): BattleResolutionResult {
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.resolution.state,
      outcome: input.outcome,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      replaySubject: input.resolution.subject,
      replayFills: input.resolution.fills,
      handledSaveFailedOccurrence: input.resolution.handledSaveFailedOccurrence,
      replayParentPosition: input.resolution.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  const marked = markPersistentAreaSaveConditionEscapeSavedThisTurn(
    input.resolution.state,
    input.resolution.subject.actorId,
    input.effect,
  );
  const nextState = applyPersistentAreaSaveConditionEscapeOutcome({
    state: marked,
    targetId: input.resolution.subject.actorId,
    effect: input.effect,
    succeeded: input.outcome.succeeded,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolvePersistentAreaSaveConditionEscapeSaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveConditionEscapeSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed fill set: the discovered PersistentAreaSaveConditionEscape restraint subject exposes at most its one Saving Throw outcome hole. */
  if (!isSingleSavingThrowFillSet(input.fills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape Restraint save accepts exactly one Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = persistentAreaSaveConditionEscapeEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "PersistentAreaSaveConditionEscape Restraint save is no longer available.",
    );
  }
  const notDue = reportedAreaSaveNotDueReason(
    input,
    effect,
    input.subject.trigger,
  );
  if (notDue !== null) {
    return invalidResult(input.state, "staleSubject", notDue);
  }
  const hole = persistentAreaSaveConditionEscapeSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const [savingThrowFill] = input.fills;
  if (savingThrowFill === undefined) {
    return needsHolesResult(input.state, input.subject, [hole]);
  }
  /* v8 ignore start -- @preserve -- Internal protocol invariant: the fill-kind gate above leaves only a Saving Throw outcome when the optional first fill is present. */
  if (savingThrowFill.kind !== "savingThrowOutcome") {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape Restraint save requires a Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill: the supplied Saving Throw outcome must answer the exact hole derived from this PersistentAreaSaveConditionEscape restraint subject. */
  if (savingThrowFill.holeId !== hole.holeId) {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape Restraint save requires the matching Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const validation =
    validatePersistentAreaSaveConditionEscapeSavingThrowOutcome(
      savingThrowFill.value,
      input.subject.actorId,
    );
  /* v8 ignore start -- @preserve -- Malformed fill: the PersistentAreaSaveConditionEscape save outcome must answer the discovered single-target hole for the triggering actor. */
  if (validation !== null) {
    return invalidResult(input.state, "invalidFill", validation);
  }
  /* v8 ignore stop -- @preserve */
  return resolvePersistentAreaSaveConditionEscapeOutcome({
    resolution: input,
    effect,
    outcome: savingThrowOutcomesThatStand(savingThrowFill.value).outcomes[0]!,
  });
}

function persistentAreaSaveCompositeEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveCompositeSave";
    }
  >,
): ResolvedPersistentAreaSaveCompositeEffect | undefined {
  const effect = activeEffectForArea(
    state,
    subject.areaMembershipTrigger.effectRef,
    subject.areaMembershipTrigger.areaId,
    (effect): effect is PersistentAreaSaveCompositeEffect =>
      effect.kind === "persistentAreaSaveComposite",
  );
  return effect === undefined
    ? undefined
    : boundPersistentAreaSaveCompositeEffect(state, effect);
}

const byPersistentAreaSaveCompositeAreaMembershipTriggerKind =
  Match.discriminator("kind");

function persistentAreaSaveCompositeTriggerFromMembershipFact(
  trigger: BattlePersistentAreaSaveCompositeMembershipTrigger,
): BattlePersistentAreaSaveCompositeTrigger {
  return Match.value(trigger).pipe(
    byPersistentAreaSaveCompositeAreaMembershipTriggerKind(
      "firstEntryOnTurn",
      () => "entersArea" as const,
    ),
    byPersistentAreaSaveCompositeAreaMembershipTriggerKind(
      "turnStartInArea",
      () => "startsTurnInArea" as const,
    ),
    Match.exhaustive,
  );
}

export function persistentAreaSaveCompositeSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: ResolvedPersistentAreaSaveCompositeEffect,
  trigger: BattlePersistentAreaSaveCompositeTrigger,
): BattlePersistentAreaSaveCompositeSavingThrowOutcomeHole {
  const key = `battle:persistent-area-save-composite-area-hazard-save:${effect.effectRef}:${trigger}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${trigger === "entersArea" ? "Entry" : "Start-turn"} ${effect.save.ability.toUpperCase()} save`,
    persistentAreaSaveComposite: {
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ability: effect.save.ability,
    dc: saveDcForQuestion(state, effect, effect.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      persistentAreaSaveCompositeSavingThrowContext(effect),
      [targetId],
    ),
  };
}

function persistentAreaSaveCompositeSavingThrowContext({
  hazard,
  save: { ability },
}: ResolvedPersistentAreaSaveCompositeEffect): SavingThrowContext {
  return Match.value(hazard).pipe(
    Match.when({ kind: "proneAndConcentrationLoss" }, () => ({
      ability,
      against: SPELL_MAGICAL_EFFECT_SOURCE,
      avoidsConditions: ["prone"] as const,
    })),
    Match.when({ kind: "poisonedWithoutActions" }, () => ({
      ability,
      against: SPELL_MAGICAL_EFFECT_SOURCE,
      avoidsConditions: ["poisoned"] as const,
    })),
    Match.exhaustive,
  );
}

function validatePersistentAreaSaveCompositeSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a persistent-area save-composite membership save is single-target and cannot carry area geometry or an outcome for a different combatant. */
  if ("area" in value) {
    return "persistent-area save-composite Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "persistent-area save-composite Saving Throw outcome must match the triggering target.";
  /* v8 ignore stop -- @preserve */
}

function applyPersistentAreaSaveCompositeOutcome(input: {
  readonly state: BattleState;
  readonly effect: ResolvedPersistentAreaSaveCompositeEffect;
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
}): BattleState {
  return input.succeeded
    ? input.state
    : Match.value(input.effect.hazard).pipe(
        Match.when({ kind: "proneAndConcentrationLoss" }, () =>
          applyPersistentAreaSaveCompositeFailedSaveEffect(
            input.state,
            input.targetId,
          ),
        ),
        Match.when({ kind: "poisonedWithoutActions" }, () =>
          applyPoisonedWithoutActionsEffect(input),
        ),
        Match.exhaustive,
      );
}

function resolvePersistentAreaSaveCompositeOutcome(input: {
  readonly resolution: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveCompositeSave";
      }
    >;
  } & PersistentSpatialReplayRoute;
  readonly effect: ResolvedPersistentAreaSaveCompositeEffect;
  readonly outcome: BattleSavingThrowOutcome;
}): BattleResolutionResult {
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.resolution.state,
      outcome: input.outcome,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      replaySubject: input.resolution.subject,
      replayFills: input.resolution.fills,
      handledSaveFailedOccurrence: input.resolution.handledSaveFailedOccurrence,
      replayParentPosition: input.resolution.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  const marked = markPersistentAreaSaveCompositeSavedThisTurn(
    input.resolution.state,
    input.resolution.subject.actorId,
    input.effect,
  );
  const nextState = applyPersistentAreaSaveCompositeOutcome({
    state: marked,
    effect: input.effect,
    targetId: input.resolution.subject.actorId,
    succeeded: input.outcome.succeeded,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function persistentAreaTurnStartNotDueReason(
  state: BattleState,
  effect: Pick<PersistentAreaSaveConditionEscapeEffect, "castOn">,
  actorId: CombatantId,
): string | null {
  const current = currentTurnAnchor(state);
  if (actorId !== current.actorId) {
    return "Only the creature whose turn it is can report starting its turn in the area.";
  }
  return effect.castOn.actorId === current.actorId &&
    effect.castOn.round === current.round
    ? "This area appeared after the current turn began, so no turn has started in it yet. Report this at the start of a later turn there."
    : null;
}

export function persistentAreaEntryOrStartSaveNotDueReason(
  state: BattleState,
  effect:
    | PersistentAreaSaveConditionEscapeEffect
    | ResolvedPersistentAreaSaveCompositeEffect,
  actorId: CombatantId,
  trigger: BattlePersistentAreaSaveCompositeTrigger,
): string | null {
  if (participantTakesNoTurns(state, actorId)) {
    return "An area asks no save of a creature that is dead or gone to another plane.";
  }
  if (
    magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
      state,
      source: SPELL_MAGICAL_EFFECT_SOURCE,
      targetIds: [actorId],
    })
  ) {
    return MAGIC_SUPPRESSION_MAGICAL_EFFECT_INTERDICTION_MESSAGE;
  }
  if (effect.savedThisTurn.includes(actorId)) {
    return effect.kind === "persistentAreaSaveComposite"
      ? "persistent-area save-composite save was already resolved for this target this turn."
      : "PersistentAreaSaveConditionEscape Restraint save was already resolved for this target this turn.";
  }
  if (trigger === "startsTurnInArea") {
    return persistentAreaTurnStartNotDueReason(state, effect, actorId);
  }
  if (
    effect.kind === "persistentAreaSaveComposite" &&
    effect.hazard.kind === "poisonedWithoutActions"
  ) {
    return "This area asks for a save only from a creature that starts its turn there.";
  }
  return null;
}

/**
 * Why the reported save isn't due. Once the save has failed that is settled:
 * its effects follow, whatever a Reaction to the failure did to the creature
 * (ASSUMPTIONS.md A190).
 */
function reportedAreaSaveNotDueReason(
  input: {
    readonly state: BattleState;
    readonly subject: { readonly actorId: CombatantId };
  } & PersistentSpatialReplayRoute,
  effect:
    | PersistentAreaSaveConditionEscapeEffect
    | ResolvedPersistentAreaSaveCompositeEffect,
  trigger: BattlePersistentAreaSaveCompositeTrigger,
): string | null {
  const { actorId } = input.subject;
  return saveFailureHandled(input.handledSaveFailedOccurrence, {
    targetId: actorId,
    sourceProcedureRef: effect.sourceProcedureRef,
    effectRef: effect.effectRef,
  })
    ? null
    : persistentAreaEntryOrStartSaveNotDueReason(
        input.state,
        effect,
        actorId,
        trigger,
      );
}

/** The save the report asks for, or null when it isn't open. */
export function persistentAreaSaveCompositeReportHole(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly command: "persistentAreaSaveCompositeSave" }
  >,
): BattlePersistentAreaSaveCompositeSavingThrowOutcomeHole | null {
  const effect = persistentAreaSaveCompositeEffectFor(state, subject);
  if (effect === undefined) return null;
  const { actorId, areaMembershipTrigger } = subject;
  const trigger = persistentAreaSaveCompositeTriggerFromMembershipFact(
    areaMembershipTrigger,
  );
  return persistentAreaEntryOrStartSaveNotDueReason(
    state,
    effect,
    actorId,
    trigger,
  ) === null
    ? persistentAreaSaveCompositeSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        trigger,
      )
    : null;
}

function resolvePersistentAreaSaveCompositeSaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveCompositeSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed fill set: the discovered persistent-area save-composite subject exposes at most its one Saving Throw outcome hole. */
  if (!isSingleSavingThrowFillSet(input.fills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "persistent-area save-composite save accepts exactly one Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = persistentAreaSaveCompositeEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "persistent-area save-composite save is no longer available.",
    );
  }
  const trigger = persistentAreaSaveCompositeTriggerFromMembershipFact(
    input.subject.areaMembershipTrigger,
  );
  const notDue = reportedAreaSaveNotDueReason(input, effect, trigger);
  if (notDue !== null) {
    return invalidResult(input.state, "staleSubject", notDue);
  }
  const hole = persistentAreaSaveCompositeSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    trigger,
  );
  const [savingThrowFill] = input.fills;
  if (savingThrowFill === undefined) {
    return needsHolesResult(input.state, input.subject, [hole]);
  }
  /* v8 ignore start -- @preserve -- Internal protocol invariant: the fill-kind gate above leaves only a Saving Throw outcome when the optional first fill is present. */
  if (savingThrowFill.kind !== "savingThrowOutcome") {
    return invalidResult(
      input.state,
      "invalidFill",
      "persistent-area save-composite save requires a Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill: the supplied Saving Throw outcome must answer the exact hole derived from this persistent-area save-composite subject. */
  if (savingThrowFill.holeId !== hole.holeId) {
    return invalidResult(
      input.state,
      "invalidFill",
      "persistent-area save-composite save requires the matching Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const validation = validatePersistentAreaSaveCompositeSavingThrowOutcome(
    savingThrowFill.value,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: the persistent-area save-composite save outcome must answer the discovered single-target hole for the triggering actor. */
  if (validation !== null) {
    return invalidResult(input.state, "invalidFill", validation);
  }
  /* v8 ignore stop -- @preserve */
  return resolvePersistentAreaSaveCompositeOutcome({
    resolution: input,
    effect,
    outcome: savingThrowOutcomesThatStand(savingThrowFill.value).outcomes[0]!,
  });
}

type PersistentAreaSaveDamageSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "persistentAreaSaveDamageSave";
  }
>;

function persistentAreaSaveDamageLifecycleFor(
  state: BattleState,
  subject: PersistentAreaSaveDamageSubject,
):
  | "stationary"
  | "sourceTurnTranslation"
  | "originAttached"
  | "casterMoveReposition"
  | "spatialManifestation"
  | undefined {
  const binding = boundPersistentAreaSaveDamageEffectForArea(
    state,
    subject.areaMembershipTrigger.effectRef,
    subject.areaMembershipTrigger.areaId,
  );
  return binding === undefined ||
    binding.kind === "collisionReposition" ||
    binding.kind === "directedReposition"
    ? undefined
    : binding.kind;
}

function resolvePersistentAreaSaveDamageCommand(
  input: BattleResolutionInput & {
    readonly subject: PersistentAreaSaveDamageSubject;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  const lifecycle = persistentAreaSaveDamageLifecycleFor(
    input.state,
    input.subject,
  );
  const trigger = input.subject.areaMembershipTrigger;
  const staleSubject = (message: string): BattleResolutionResult =>
    invalidResult(input.state, "staleSubject", message);
  const stationary = (
    areaMembershipTrigger: BattleStationaryPersistentAreaSaveDamageMembershipTrigger,
  ): BattleResolutionResult => {
    const { casterSightFacts, ...subject } = input.subject;
    return casterSightFacts === undefined
      ? resolvePersistentAreaReport(
          stationaryPersistentAreaReport({
            ...input,
            subject: { ...subject, areaMembershipTrigger },
          }),
        )
      : staleSubject(
          "Caster sight facts apply only to an Emanation whose save targets the caster must see.",
        );
  };
  const enemyOnly = (): BattleResolutionResult =>
    staleSubject(
      "This persistent area affects any creature: report the creature's entry or turn, not an enemy's.",
    );
  const translating = (
    areaMembershipTrigger: BattleTranslatingPersistentAreaSaveDamageMembershipTrigger,
  ): BattleResolutionResult =>
    resolvePersistentAreaReport(
      translatingPersistentAreaReport({
        ...input,
        subject: { ...input.subject, areaMembershipTrigger },
      }),
    );
  type MovingAreaTrigger = Exclude<
    BattleTranslatingPersistentAreaSaveDamageMembershipTrigger,
    { readonly kind: "appearsInArea" }
  >;
  const originAttached = (
    areaMembershipTrigger: MovingAreaTrigger,
  ): BattleResolutionResult =>
    resolvePersistentAreaReport(
      originAttachedPersistentAreaReport({
        ...input,
        subject: { ...input.subject, areaMembershipTrigger },
      }),
    );
  const casterMoveReposition = (
    areaMembershipTrigger: MovingAreaTrigger,
  ): BattleResolutionResult =>
    resolvePersistentAreaReport(
      casterMovedPersistentAreaReport({
        ...input,
        subject: { ...input.subject, areaMembershipTrigger },
      }),
    );

  const spatialManifestation = (
    areaMembershipTrigger: BattleEnemyPersistentAreaSaveDamageMembershipTrigger,
  ): BattleResolutionResult => {
    const { casterSightFacts: _unused, ...subject } = input.subject;
    return resolvePersistentAreaReport(
      spatialManifestationReport({
        ...input,
        subject: { ...subject, areaMembershipTrigger },
      }),
    );
  };

  return Match.value(lifecycle).pipe(
    Match.when(undefined, () =>
      staleSubject("Persistent-area save damage is no longer available."),
    ),
    Match.when("stationary", () =>
      Match.value(trigger).pipe(
        Match.when({ kind: "appearsInArea" }, stationary),
        Match.when({ kind: "firstEntryOnTurn" }, stationary),
        Match.when({ kind: "turnEndInArea" }, stationary),
        Match.when({ kind: "areaMovesIntoSpace" }, () =>
          staleSubject(
            "Stationary persistent-area save damage cannot replay an area-movement occurrence.",
          ),
        ),
        Match.when({ kind: "enemyFirstEntryOnTurn" }, enemyOnly),
        Match.when({ kind: "enemyTurnStartInArea" }, enemyOnly),
        Match.exhaustive,
      ),
    ),
    Match.when("sourceTurnTranslation", () =>
      Match.value(trigger).pipe(
        Match.when({ kind: "appearsInArea" }, translating),
        Match.when({ kind: "firstEntryOnTurn" }, translating),
        Match.when({ kind: "turnEndInArea" }, translating),
        Match.when({ kind: "areaMovesIntoSpace" }, () =>
          staleSubject(
            "Source-turn translating area movement saves resolve only through the source's start-turn boundary.",
          ),
        ),
        Match.when({ kind: "enemyFirstEntryOnTurn" }, enemyOnly),
        Match.when({ kind: "enemyTurnStartInArea" }, enemyOnly),
        Match.exhaustive,
      ),
    ),
    // An Emanation attached to its caster gives no save when it appears
    // (ASSUMPTIONS A99); it moves with the caster at any time.
    Match.when("originAttached", () =>
      Match.value(trigger).pipe(
        Match.when({ kind: "appearsInArea" }, () =>
          staleSubject(
            "An origin-attached persistent area gives no save when it appears.",
          ),
        ),
        Match.when({ kind: "areaMovesIntoSpace" }, originAttached),
        Match.when({ kind: "firstEntryOnTurn" }, originAttached),
        Match.when({ kind: "turnEndInArea" }, originAttached),
        Match.when({ kind: "enemyFirstEntryOnTurn" }, enemyOnly),
        Match.when({ kind: "enemyTurnStartInArea" }, enemyOnly),
        Match.exhaustive,
      ),
    ),
    // A pack its caster moves gives no save when it appears (ASSUMPTIONS
    // A150).
    Match.when("casterMoveReposition", () =>
      Match.value(trigger).pipe(
        Match.when({ kind: "appearsInArea" }, () =>
          staleSubject(
            "A pack its caster moves gives no save when it appears.",
          ),
        ),
        Match.when({ kind: "areaMovesIntoSpace" }, casterMoveReposition),
        Match.when({ kind: "firstEntryOnTurn" }, casterMoveReposition),
        Match.when({ kind: "turnEndInArea" }, casterMoveReposition),
        Match.when({ kind: "enemyFirstEntryOnTurn" }, enemyOnly),
        Match.when({ kind: "enemyTurnStartInArea" }, enemyOnly),
        Match.exhaustive,
      ),
    ),
    // A manifestation gives no save when it appears, and only its caster's
    // enemies save against it (ASSUMPTIONS A146).
    Match.when("spatialManifestation", () =>
      Match.value(trigger).pipe(
        Match.when({ kind: "enemyFirstEntryOnTurn" }, spatialManifestation),
        Match.when({ kind: "enemyTurnStartInArea" }, spatialManifestation),
        Match.whenOr(
          { kind: "appearsInArea" },
          { kind: "areaMovesIntoSpace" },
          { kind: "firstEntryOnTurn" },
          { kind: "turnEndInArea" },
          () =>
            staleSubject(
              "This persistent area affects its caster's enemies alone, when one enters it for the first time on a turn or starts its turn there.",
            ),
        ),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

function resolvePersistentAreaSaveConditionEscapeRestrainedNoLongerInAreaCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "endPersistentAreaSaveConditionEscapeForDeparture";
      }
    >;
  },
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed fill set: PersistentAreaSaveConditionEscape no-longer-in-area cleanup is a discovered no-input transition and exposes no holes. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape no-longer-in-area cleanup uses no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = persistentAreaSaveConditionEscapeEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "PersistentAreaSaveConditionEscape Restraint cleanup is no longer available.",
    );
  }
  const nextState = removePersistentAreaSaveConditionEscapeRestrainedCondition({
    sourceAreaEffectRef: effect.effectRef,
    state: input.state,
    targetId: input.subject.actorId,
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
  });
  return nextState === input.state
    ? invalidResult(
        input.state,
        "staleSubject",
        "PersistentAreaSaveConditionEscape Restraint cleanup is no longer available.",
      )
    : {
        tag: "resolved",
        state: nextState,
        snapshot: snapshotBattle(nextState),
      };
}

function resolvePersistentAreaSaveConditionEscapeAreaRemovedCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "endPersistentAreaSaveConditionEscapeForAreaRemoval";
      }
    >;
  },
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed fill set: PersistentAreaSaveConditionEscape area removal is a discovered no-input transition and exposes no holes. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape area removal uses no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = persistentAreaSaveConditionEscapeEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "PersistentAreaSaveConditionEscape area is no longer active.",
    );
  }
  const nextState = breakBattleConcentration(
    input.state,
    effect.sourceCombatantId,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function directionalPersistentAreaEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command:
        | "directionalPersistentAreaSave"
        | "directionalPersistentAreaDirectionChange";
    }
  >,
): DirectionalPersistentAreaEffect | undefined {
  const effect = activeEffectForArea(
    state,
    subject.effectRef,
    subject.areaId,
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "directionalPersistentArea" }
    > =>
      effect.kind === "directionalPersistentArea" &&
      effect.directionId === subject.directionId,
  );
  return effect === undefined
    ? undefined
    : boundDirectionalPersistentAreaEffect(state, effect);
}

function validateDirectionalPersistentAreaSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
  effect: DirectionalPersistentAreaEffect,
): string | null {
  if (!("area" in value)) {
    /* v8 ignore next -- @preserve -- directional persistent area discovery always supplies the active Line area; this rejects only a caller-mutated missing-area witness. */
    return "directional persistent area Line Saving Throw outcome requires Line area facts.";
  }
  const area: BattleSpellAreaChoice = value.area;
  if (
    area.kind !== "directionalPersistentAreaArea" ||
    area.areaId !== effect.areaId ||
    area.directionId !== effect.directionId ||
    area.originAnchorId !== effect.sourceCombatantId
  ) {
    /* v8 ignore next -- @preserve -- directional persistent area discovery binds this area to the active Line; this rejects only a caller-mutated geometry or source identity. */
    return "directional persistent area Line Saving Throw outcome must match the active Line area.";
  }
  if (
    area.affectedTargetIds.length !== 1 ||
    area.affectedTargetIds[0] !== targetId ||
    value.outcomes.length !== 1 ||
    value.outcomes[0]?.targetId !== targetId
  ) {
    /* v8 ignore next -- @preserve -- directional persistent area discovery selects the ending-turn target exactly once; this rejects only a caller-mutated target or outcome cardinality. */
    return "directional persistent area Line Saving Throw outcome must match the ending-turn target.";
  }
  return validateDirectionalPersistentAreaAreaPushFacts({
    area,
    failedTargetIds:
      savingThrowOutcomesThatStand(value).outcomes[0]?.succeeded === true
        ? []
        : [targetId],
    pushDistanceFeet: effect.pushDistanceFeet,
  });
}

function resolveDirectionalPersistentAreaSaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "directionalPersistentAreaSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  const effect = directionalPersistentAreaEffectFor(input.state, input.subject);
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "directional persistent area Line save is no longer available.",
    );
  }
  const hole = directionalPersistentAreaSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const matchingGustFills = input.fills.filter(
    (fill) => fill.holeId === hole.holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (matchingGustFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn in directional persistent area received duplicate directional persistent area Saving Throw outcome fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const [matchingGustFill] = matchingGustFills;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    matchingGustFill !== undefined &&
    matchingGustFill.kind !== "savingThrowOutcome"
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn in directional persistent area requires a directional persistent area Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const endTurnSubject = {
    tag: "runtimeCommand" as const,
    actorId: input.subject.actorId,
    command: "endTurn" as const,
  };
  const endTurnFills = input.fills.filter(
    (fill) => fill.holeId !== hole.holeId,
  );
  if (matchingGustFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.state,
      subject: input.subject,
      hole,
    });
  }
  const validation = validateDirectionalPersistentAreaSavingThrowOutcome(
    matchingGustFill.value,
    input.subject.actorId,
    effect,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation !== null) {
    return invalidResult(input.state, "invalidFill", validation);
  }
  /* v8 ignore stop -- @preserve */
  const outcome = savingThrowOutcomesThatStand(matchingGustFill.value)
    .outcomes[0]!;
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.state,
      outcome,
      sourceProcedureRef: effect.sourceProcedureRef,
      replaySubject: input.subject,
      replayFills: input.fills,
      handledSaveFailedOccurrence: input.handledSaveFailedOccurrence,
      replayParentPosition: input.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  // The push comes first: it can take a rider off its mount, which then has its
  // own turn next.
  return resolveStagedDelegatedEndTurnCommand(input, {
    state: battleAfterFailedSavePushes(input.state, matchingGustFill.value),
    subject: endTurnSubject,
    fills: endTurnFills,
  });
}

function battleAfterFailedSavePushes(
  state: BattleState,
  value: BattleSavingThrowOutcomeValue,
): BattleState {
  return "area" in value ? battleAfterAreaPushes(state, value.area) : state;
}

function resolveDirectionalPersistentAreaDirectionChangeCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "directionalPersistentAreaDirectionChange";
      }
    >
  >,
): BattleResolutionResult {
  const effect = directionalPersistentAreaEffectFor(input.state, input.subject);
  const actor = input.state.combatants.get(input.subject.actorId);
  if (
    effect === undefined ||
    input.subject.actorId !== effect.sourceCombatantId ||
    input.subject.actorId !== currentActorId(input.state) ||
    (effect.castTurn.actorId === input.subject.actorId &&
      effect.castTurn.round === input.state.initiative.round) ||
    !combatantCanTakeActions(input.state, actor)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "directional persistent area Line direction change is no longer available.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.some(
      (fill) => fill.kind !== "directionalPersistentAreaDirectionChoice",
    )
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "directional persistent area Line direction change accepts only direction-choice fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const hole = directionalPersistentAreaDirectionChoiceHole(effect);
  const directionFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "directionalPersistentAreaDirectionChoice" }
    > => fill.kind === "directionalPersistentAreaDirectionChoice",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!everyFillUsesHoleId(directionFills, hole.holeId)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "directional persistent area Line direction change received a fill for an unrelated hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (directionFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "directional persistent area Line direction change received duplicate fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const directionFill = directionFills[0];
  if (directionFill === undefined) {
    return needsHolesResult(input.state, input.subject, [hole]);
  }
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    /* v8 ignore next -- @preserve -- Defensive internal guard: the availability check above and this spend read the same turn resources, with no intervening state transition. */
    return invalidResult(
      input.state,
      "staleSubject",
      "directional persistent area Line direction change requires an available Bonus Action.",
    );
  }
  const nextState = replaceDirectionalPersistentAreaDirection({
    state: {
      ...input.state,
      currentTurnResources: spent.success,
    },
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
    effectRef: effect.effectRef,
    areaId: effect.areaId,
    directionId: directionFill.value.directionId,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function ramMovablePersistentAreaEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command:
        | "movableZoneSave"
        | "movableZoneReposition"
        | "movableZoneRam";
    }
  >,
): RamMovablePersistentAreaEffect | undefined {
  const binding = boundPersistentAreaSaveDamageEffectForArea(
    state,
    subject.effectRef,
    subject.areaId,
  );
  return binding?.kind === "collisionReposition"
    ? {
        ...binding.effect,
        lifecycle: binding.facts.lifecycle,
        save: { ability: binding.facts.ability, dc: binding.facts.dc },
        ramMaxMoveFeet: binding.facts.ramMaxMoveFeet,
        damage: binding.facts.damage,
      }
    : undefined;
}

function movableZoneRepositionIsAvailable(
  state: BattleState,
  actorId: CombatantId,
  effect: { readonly sourceCombatantId: CombatantId } | undefined,
): effect is { readonly sourceCombatantId: CombatantId } {
  return (
    effect !== undefined &&
    actorId === effect.sourceCombatantId &&
    actorId === currentActorId(state)
  );
}

/** A moving area's damage roll against one creature. */
function spatialAreaDamageRoll(
  effect: RamMovablePersistentAreaEffect | MovablePersistentAreaEffect,
  targetId: CombatantId,
): LaterSpellDamageRoll {
  return { source: effect, damage: effect.damage, targetIds: [targetId] };
}

type SpatialAreaDamage = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect | MovablePersistentAreaEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly saveSucceeded: boolean;
};

/** A moved area's damage roll, halved on a save. */
function spatialAreaLaterDamage(input: SpatialAreaDamage) {
  return {
    state: input.state,
    target: input.target,
    damageRoll: spatialAreaDamageRoll(input.effect, input.target.combatantId),
    fill: input.damageFill,
    afterSave: (rolledDamage: number) =>
      damageAfterHalfDamageSave({
        state: input.state,
        target: input.target,
        ability: input.effect.save.ability,
        savingThrowSucceeded: input.saveSucceeded,
        rolledDamage,
      }),
  };
}

/**
 * The damage a moved area deals the creature: less the die of its Resistance
 * spell, when one of the answers is that die.
 */
function spatialAreaAdjustedDamage(
  input: SpatialAreaDamage & { readonly fills: readonly BattleFill[] },
): LoweredDamageTaken {
  return laterSpellDamage({
    ...spatialAreaLaterDamage(input),
    reductionRolls: spellDamageReductionRolls(input.fills),
  });
}

/**
 * Why a moved area's damage dice are wrong, or the die of the creature's
 * Resistance spell to ask before the damage (spells.md:4632). When the die is
 * answered, its question is given back. When no End Turn takes the other
 * answers, a die that no question asked for is refused.
 */
function checkSpatialAreaDamage(
  resolution: {
    readonly subject: BattleSubject;
    readonly fills: readonly BattleFill[];
  },
  damage: SpatialAreaDamage,
  refusesOtherDice: boolean,
):
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ok";
      readonly reductionHoleIds: ReadonlySet<BattleHole["holeId"]>;
    } {
  const later = spatialAreaLaterDamage(damage);
  const issue = laterSpellDamageRollIssue(
    damage.state,
    later.damageRoll,
    damage.damageFill,
  );
  if (issue !== null)
    return {
      tag: "result",
      result: invalidResult(damage.state, "invalidFill", issue),
    };
  const step = laterSpellDamageReductionStep({
    ...later,
    fills: resolution.fills,
  });
  if (step.tag === "needsHole")
    return {
      tag: "result",
      result: needsSpatialProcedureHole({
        state: damage.state,
        subject: resolution.subject,
        hole: step.hole,
      }),
    };
  if (step.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(damage.state, "invalidFill", step.issue),
    };
  const reductionHoleIds = new Set(step.holes.map((hole) => hole.holeId));
  return refusesOtherDice &&
    spellDamageReductionRolls(resolution.fills).some(
      (die) => !reductionHoleIds.has(die.holeId),
    )
    ? {
        tag: "result",
        result: invalidResult(
          damage.state,
          "invalidFill",
          "Movable zone save received a fill for an unrelated hole.",
        ),
      }
    : { tag: "ok", reductionHoleIds };
}

function ramMovablePersistentAreaDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: RamMovablePersistentAreaEffect,
  trigger: BattleCollisionRepositionPersistentAreaSaveDamageTrigger,
): BattleCollisionRepositionPersistentAreaSaveDamageRollHole {
  const key = `battle:ram-movable-persistent-area-damage:${targetId}:${effect.effectRef}:${trigger}`;
  return laterSpellDamageRollHole<BattleCollisionRepositionPersistentAreaSaveDamageRollHole>(
    state,
    spatialAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${ramMovablePersistentAreaTriggerLabel(trigger)} damage`,
      movableZone: {
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function validateRamMovablePersistentAreaSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a ram-movable persistent area ram save hole is single-target and cannot carry area geometry. */
  if ("area" in value) {
    return "Movable zone saving throw outcome must not include area facts.";
  }
  /* v8 ignore stop -- @preserve */
  if (value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId) {
    return null;
  }
  /* v8 ignore next -- @preserve -- Malformed fill: the discovered ram-movable persistent area ram save hole names exactly its triggering target. */
  return "Movable zone saving throw outcome must match the triggering target.";
}

function applyRamMovablePersistentAreaDamage(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly saveSucceeded: boolean;
  readonly fills: readonly BattleFill[];
  readonly concentration: DamageConcentrationAnswers;
  readonly damageRepeatSave: Extract<
    SaveGatedConditionDamageRepeatSaveContext,
    { readonly kind: "repeatSave" }
  >;
}): BattleState {
  const damaged = applyPreparedSlotSpellDamage(
    input.state,
    input.target.combatantId,
    spatialAreaAdjustedDamage(input),
    {
      saveGatedConditionDamageRepeatSave: input.damageRepeatSave,
      damageSourceId: input.effect.sourceCombatantId,
      ...input.concentration,
      spatialFacts: [],
    },
  );
  return stateWithLaterSpellDamageRollAbilityModifierUses(
    damaged,
    input.effect,
    input.damageFill,
  );
}

type RamMovablePersistentAreaSaveInput = BattleResolutionInput & {
  readonly subject: RamMovablePersistentAreaSaveSubject;
} & PersistentSpatialReplayRoute;

function ramMovablePersistentAreaSaveFillKindsAreValid(
  fills: readonly BattleFill[],
): boolean {
  return fills.every(
    (fill) =>
      fill.kind === "savingThrowOutcome" ||
      fill.kind === "rolledDice" ||
      fill.kind === "concentrationSavingThrow" ||
      isEndTurnFillKind(fill.kind),
  );
}

function hasDuplicateRamMovablePersistentAreaSaveFills(
  saveFills: readonly BattleFill[],
  damageFills: readonly BattleFill[],
): boolean {
  return saveFills.length > 1 || damageFills.length > 1;
}

type PersistentAreaConcentrationResolution =
  | { readonly tag: "ok"; readonly answers: DamageConcentrationAnswers }
  | { readonly tag: "resolution"; readonly result: BattleResolutionResult };

function resolvePersistentAreaConcentration(input: {
  readonly resolution: BattleResolutionInput;
  readonly target: BattleCreatureState;
  readonly adjustedDamage: number;
  readonly duplicateMessage: string;
}): PersistentAreaConcentrationResolution {
  const { state, subject, fills } = input.resolution;
  const concentration = damageLifecycleConcentrationAnswers({
    state,
    target: input.target,
    damageAmount: input.adjustedDamage,
    fills,
  });
  if (concentration.tag === "ok") return concentration;
  return {
    tag: "resolution",
    result:
      concentration.tag === "duplicateFill"
        ? invalidResult(state, "invalidFill", input.duplicateMessage)
        : needsSpatialProcedureHole({
            state,
            subject,
            hole: concentration.holes[0],
          }),
  };
}

/** The holes that damage to this creature could ask Concentration saves with. */
function persistentAreaConcentrationHoleIds(
  state: BattleState,
  target: BattleCreatureState,
): ReadonlySet<BattleHole["holeId"]> {
  return new Set(
    damageLifecycleConcentrationSavingThrowHoles({
      state,
      target,
      damageAmount: 1,
    }).map(({ holeId }) => holeId),
  );
}

function resolveRamMovablePersistentAreaSaveDamage(input: {
  readonly resolution: RamMovablePersistentAreaSaveInput;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly target: BattleCreatureState;
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly candidateEndTurnFills: readonly BattleFill[];
}): BattleResolutionResult {
  const damageFill = rolledDiceFillForHole(input.damageFills, input.damageHole);
  if (damageFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.resolution.state,
      subject: input.resolution.subject,
      hole: input.damageHole,
    });
  }
  const damage = {
    state: input.resolution.state,
    target: input.target,
    effect: input.effect,
    damageFill,
    saveSucceeded: input.saveOutcome.succeeded,
  };
  const checked = checkSpatialAreaDamage(input.resolution, damage, false);
  if (checked.tag === "result") return checked.result;
  const { damageAmount: adjustedDamage } = spatialAreaAdjustedDamage({
    ...damage,
    fills: input.resolution.fills,
  });
  const concentration = resolvePersistentAreaConcentration({
    resolution: input.resolution,
    target: input.target,
    adjustedDamage,
    duplicateMessage:
      "Movable zone end-within-5-feet save received duplicate sphere fills.",
  });
  if (concentration.tag === "resolution") return concentration.result;
  const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state: input.resolution.state,
    target: input.target,
    damageAmount: adjustedDamage,
    fills: input.resolution.fills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome",
    ),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: input.damageHole.holeId,
      targetId: input.target.combatantId,
    }),
  });
  if (damageRepeatSave.tag === "invalid") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      damageRepeatSave.message,
    );
  }
  if (damageRepeatSave.tag === "needsHoles") {
    return needsHolesResult(
      input.resolution.state,
      input.resolution.subject,
      damageRepeatSave.missingHoles,
    );
  }
  const repeatSaveHoleIds = new Set([
    ...damageRepeatSave.holes.map((hole) => hole.holeId),
    ...checked.reductionHoleIds,
  ]);
  const damaged = applyRamMovablePersistentAreaDamage({
    ...damage,
    fills: input.resolution.fills,
    concentration: concentration.answers,
    damageRepeatSave: damageRepeatSave.context,
  });
  return resolveStagedDelegatedEndTurnCommand(input.resolution, {
    state: damaged,
    subject: {
      tag: "runtimeCommand",
      actorId: input.resolution.subject.actorId,
      command: "endTurn",
    },
    fills: input.candidateEndTurnFills.filter(
      (fill) => !repeatSaveHoleIds.has(fill.holeId),
    ),
  });
}

function resolveRamMovablePersistentAreaSaveAfterSavingThrow(input: {
  readonly resolution: RamMovablePersistentAreaSaveInput;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly target: BattleCreatureState;
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly candidateEndTurnFills: readonly BattleFill[];
}): BattleResolutionResult {
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.resolution.state,
      outcome: input.saveOutcome,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      replaySubject: input.resolution.subject,
      replayFills: input.resolution.fills,
      handledSaveFailedOccurrence: input.resolution.handledSaveFailedOccurrence,
      replayParentPosition: input.resolution.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  return resolveRamMovablePersistentAreaSaveDamage(input);
}

function resolveRamMovablePersistentAreaSaveCommand(
  input: RamMovablePersistentAreaSaveInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!ramMovablePersistentAreaSaveFillKindsAreValid(input.fills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone save accepts only save, damage, Concentration, and delegated End Turn fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = ramMovablePersistentAreaEffectFor(input.state, input.subject);
  const target = input.state.combatants.get(input.subject.actorId);
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone save is no longer available.",
    );
  }
  /* v8 ignore start -- @preserve -- Spatial-procedure invariant: a ram-movable persistent area save subject is routed here only after its target combatant has been found in the current state. */
  if (target === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone save target is no longer available.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const saveHole = ramMovablePersistentAreaSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const damageHole = ramMovablePersistentAreaDamageRollHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const saveFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" && fill.holeId === saveHole.holeId,
  );
  const damageFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && fill.holeId === damageHole.holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (hasDuplicateRamMovablePersistentAreaSaveFills(saveFills, damageFills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone end-within-5-feet save received duplicate sphere fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const concentrationHoleIds = persistentAreaConcentrationHoleIds(
    input.state,
    target,
  );
  const candidateEndTurnFills = input.fills.filter(
    (fill) =>
      fill.holeId !== saveHole.holeId &&
      fill.holeId !== damageHole.holeId &&
      !concentrationHoleIds.has(fill.holeId),
  );
  const saveFill = savingThrowOutcomeFillForHole(saveFills, saveHole);
  if (saveFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.state,
      subject: input.subject,
      hole: saveHole,
    });
  }
  const saveValidation = validateRamMovablePersistentAreaSavingThrowOutcome(
    saveFill.value,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (saveValidation !== null) {
    return invalidResult(input.state, "invalidFill", saveValidation);
  }
  /* v8 ignore stop -- @preserve */
  const saveOutcome = savingThrowOutcomesThatStand(saveFill.value).outcomes[0]!;
  return resolveRamMovablePersistentAreaSaveAfterSavingThrow({
    resolution: input,
    target,
    effect,
    damageHole,
    damageFills,
    saveOutcome,
    candidateEndTurnFills,
  });
}

function resolveRamMovablePersistentAreaRepositionCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "movableZoneReposition";
      }
    >;
  },
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.some((fill) => fill.kind !== "movableZoneRepositionMovement")
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition accepts only movement fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = ramMovablePersistentAreaEffectFor(input.state, input.subject);
  if (
    !movableZoneRepositionIsAvailable(
      input.state,
      input.subject.actorId,
      effect,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone reposition is no longer available.",
    );
  }
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone reposition requires an available Bonus Action.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movementHole = ramMovablePersistentAreaRepositionMovementHole(effect);
  const movementFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "movableZoneRepositionMovement" }
    > => fill.kind === "movableZoneRepositionMovement",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!everyFillUsesHoleId(movementFills, movementHole.holeId)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition received a fill for an unrelated hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movementFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition received duplicate sphere fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movementFill = movementFills[0];
  if (movementFill === undefined) {
    return needsHolesResult(input.state, input.subject, [movementHole]);
  }
  const movementValidation = repositionMovementFillIssue(
    movementFill,
    movementHole,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movementValidation !== null) {
    return invalidResult(input.state, "invalidFill", movementValidation);
  }
  /* v8 ignore stop -- @preserve */
  const nextState = {
    ...input.state,
    currentTurnResources: spent.success,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

type RamMovablePersistentAreaRamInput = BattleResolutionInput & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneRam";
    }
  >;
} & PersistentSpatialReplayRoute;

function ramMovablePersistentAreaRamFillKindsAreValid(
  fills: readonly BattleFill[],
): boolean {
  return fills.every(
    (fill) =>
      fill.kind === "savingThrowOutcome" ||
      fill.kind === "rolledDice" ||
      fill.kind === "movableZoneRamMovement" ||
      fill.kind === "concentrationSavingThrow",
  );
}

function ramMovablePersistentAreaRamContextFor(
  input: RamMovablePersistentAreaRamInput,
):
  | {
      readonly effect: RamMovablePersistentAreaEffect;
      readonly target: BattleCreatureState;
    }
  | undefined {
  const effect = ramMovablePersistentAreaEffectFor(input.state, input.subject);
  const target = input.state.combatants.get(input.subject.targetId);
  return effect !== undefined &&
    target !== undefined &&
    input.subject.actorId === effect.sourceCombatantId &&
    input.subject.actorId === currentActorId(input.state)
    ? { effect, target }
    : undefined;
}

function ramMovablePersistentAreaRamFillCollectionIsValid(input: {
  readonly movementFills: readonly BattleFill[];
  readonly saveFills: readonly BattleFill[];
  readonly damageFills: readonly BattleFill[];
  readonly movementHoleId: BattleHole["holeId"];
  readonly damageHoleId: BattleHole["holeId"];
}): "valid" | "unrelated" | "duplicate" {
  if (!everyFillUsesHoleId(input.movementFills, input.movementHoleId)) {
    return "unrelated";
  }
  if (!everyFillUsesHoleId(input.damageFills, input.damageHoleId)) {
    return "unrelated";
  }
  if (input.movementFills.length > 1) return "duplicate";
  if (input.saveFills.length > 1) return "duplicate";
  if (input.damageFills.length > 1) return "duplicate";
  return "valid";
}

type RamMovablePersistentAreaDamagePreparation =
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "prepared";
      readonly damageFill:
        | Extract<BattleFill, { readonly kind: "rolledDice" }>
        | undefined;
      /** The die of the creature's Resistance spell (spells.md:4632). */
      readonly reduction: LaterSpellDamageReductionStep;
      /** Absent until the damage is rolled. */
      readonly concentration?: Exclude<
        ReturnType<typeof damageLifecycleConcentrationAnswers>,
        { readonly tag: "duplicateFill" }
      >;
    };

function ramMovablePersistentAreaDamageAbsentFillSetIsValid(input: {
  readonly concentrationFillCount: number;
  readonly hasAdditionalSavingThrowFill: boolean;
}): boolean {
  return (
    input.concentrationFillCount === 0 && !input.hasAdditionalSavingThrowFill
  );
}

function prepareRamMovablePersistentAreaDamage(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly concentrationFills: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly hasAdditionalSavingThrowFill: boolean;
  readonly fills: readonly BattleFill[];
}): RamMovablePersistentAreaDamagePreparation {
  const damageFill = rolledDiceFillForHole(input.damageFills, input.damageHole);
  if (damageFill === undefined) {
    return !ramMovablePersistentAreaDamageAbsentFillSetIsValid({
      concentrationFillCount: input.concentrationFills.length,
      hasAdditionalSavingThrowFill: input.hasAdditionalSavingThrowFill,
    })
      ? {
          tag: "invalid",
          message: "Movable zone ram received a fill for an unrelated hole.",
        }
      : {
          tag: "prepared",
          damageFill: undefined,
          reduction: { tag: "none", holes: [] },
        };
  }
  const validation = laterSpellDamageRollIssue(
    input.state,
    spatialAreaDamageRoll(input.effect, input.target.combatantId),
    damageFill,
  );
  if (validation !== null) return { tag: "invalid", message: validation };
  const damage = {
    state: input.state,
    target: input.target,
    effect: input.effect,
    damageFill,
    saveSucceeded: input.saveOutcome.succeeded,
    fills: input.fills,
  };
  const reduction = ramMovablePersistentAreaReduction(damage);
  if (reduction.tag === "invalid") return reduction;
  const concentration = damageLifecycleConcentrationAnswers({
    state: input.state,
    target: input.target,
    damageAmount: spatialAreaAdjustedDamage(damage).damageAmount,
    fills: input.concentrationFills,
  });
  if (concentration.tag === "duplicateFill") {
    return {
      tag: "invalid",
      message: "Movable zone ram received duplicate sphere fills.",
    };
  }
  return fillsBelongToDeclaredHoles(
    input.concentrationFills,
    concentration.holeIds,
  )
    ? { tag: "prepared", damageFill, reduction: reduction.step, concentration }
    : {
        tag: "invalid",
        message: "Movable zone ram received a fill for an unrelated hole.",
      };
}

/**
 * The die of the creature's Resistance spell against a ram (spells.md:4632). A
 * die sent when none is asked is refused.
 */
function ramMovablePersistentAreaReduction(
  damage: SpatialAreaDamage & { readonly fills: readonly BattleFill[] },
):
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "ok"; readonly step: LaterSpellDamageReductionStep } {
  const step = laterSpellDamageReductionStep({
    ...spatialAreaLaterDamage(damage),
    fills: damage.fills,
  });
  if (step.tag === "invalid") return { tag: "invalid", message: step.issue };
  const asked = step.tag === "answered" ? step.holes[0].holeId : undefined;
  return step.tag !== "needsHole" &&
    spellDamageReductionRolls(damage.fills).some((die) => die.holeId !== asked)
    ? {
        tag: "invalid",
        message: "Movable zone ram received a fill for an unrelated hole.",
      }
    : { tag: "ok", step };
}

function resolvePreparedRamMovablePersistentAreaDamage(input: {
  readonly resolution: RamMovablePersistentAreaRamInput;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly saveHoleId: BattleHole["holeId"];
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly concentration: DamageConcentrationAnswers;
  readonly saveOutcome: BattleSavingThrowOutcome;
}): BattleResolutionResult {
  const damage = {
    state: input.resolution.state,
    target: input.target,
    effect: input.effect,
    damageFill: input.damageFill,
    saveSucceeded: input.saveOutcome.succeeded,
    fills: input.resolution.fills,
  };
  const { damageAmount: adjustedDamage } = spatialAreaAdjustedDamage(damage);
  const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state: input.resolution.state,
    target: input.target,
    damageAmount: adjustedDamage,
    fills: input.resolution.fills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome",
    ),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: input.damageHole.holeId,
      targetId: input.target.combatantId,
    }),
  });
  if (damageRepeatSave.tag === "invalid") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      damageRepeatSave.message,
    );
  }
  if (damageRepeatSave.tag === "needsHoles") {
    return needsHolesResult(
      input.resolution.state,
      input.resolution.subject,
      damageRepeatSave.missingHoles,
    );
  }
  const acceptedRepeatSaveHoleIds = new Set(
    damageRepeatSave.holes.map((hole) => hole.holeId),
  );
  if (
    input.resolution.fills.some(
      (fill) =>
        fill.kind === "savingThrowOutcome" &&
        fill.holeId !== input.saveHoleId &&
        !acceptedRepeatSaveHoleIds.has(fill.holeId),
    )
  ) {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      "Movable zone ram received a repeat save fill for an unrelated damage occurrence.",
    );
  }
  const damaged = applyRamMovablePersistentAreaDamage({
    ...damage,
    concentration: input.concentration,
    damageRepeatSave: damageRepeatSave.context,
  });
  const spent = spendActivationResource(damaged.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.resolution.state,
      "staleSubject",
      "Movable zone ram requires an available Bonus Action.",
    );
  }
  const nextState = { ...damaged, currentTurnResources: spent.success };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveRamMovablePersistentAreaRamAfterSavingThrow(input: {
  readonly resolution: RamMovablePersistentAreaRamInput;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly saveHoleId: BattleHole["holeId"];
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly damagePreparation: RamMovablePersistentAreaDamagePreparation;
}): BattleResolutionResult {
  if (input.damagePreparation.tag === "invalid") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      input.damagePreparation.message,
    );
  }
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.resolution.state,
      outcome: input.saveOutcome,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      replaySubject: input.resolution.subject,
      replayFills: input.resolution.fills,
      handledSaveFailedOccurrence: input.resolution.handledSaveFailedOccurrence,
      replayParentPosition: input.resolution.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  const { damageFill, concentration, reduction } = input.damagePreparation;
  if (damageFill === undefined || concentration === undefined) {
    return needsHolesResult(input.resolution.state, input.resolution.subject, [
      input.damageHole,
    ]);
  }
  if (reduction.tag === "needsHole") {
    return needsHolesResult(input.resolution.state, input.resolution.subject, [
      reduction.hole,
    ]);
  }
  if (concentration.tag === "needsHoles") {
    return needsHolesResult(
      input.resolution.state,
      input.resolution.subject,
      concentration.holes,
    );
  }
  return resolvePreparedRamMovablePersistentAreaDamage({
    resolution: input.resolution,
    target: input.target,
    effect: input.effect,
    saveHoleId: input.saveHoleId,
    damageHole: input.damageHole,
    damageFill,
    concentration: concentration.answers,
    saveOutcome: input.saveOutcome,
  });
}

function resolveRamMovablePersistentAreaMovementAndSave(input: {
  readonly resolution: RamMovablePersistentAreaRamInput;
  readonly target: BattleCreatureState;
  readonly effect: RamMovablePersistentAreaEffect;
  readonly movementHole: BattlePersistentAreaSaveDamageRamMovementHole;
  readonly saveHole: ReturnType<
    typeof ramMovablePersistentAreaSavingThrowOutcomeHole
  >;
  readonly damageHole: BattleCollisionRepositionPersistentAreaSaveDamageRollHole;
  readonly movementFills: readonly Extract<
    BattleFill,
    { readonly kind: "movableZoneRamMovement" }
  >[];
  readonly saveFills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly concentrationFills: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
}): BattleResolutionResult {
  const collection = ramMovablePersistentAreaRamFillCollectionIsValid({
    movementFills: input.movementFills,
    saveFills: input.saveFills,
    damageFills: input.damageFills,
    movementHoleId: input.movementHole.holeId,
    damageHoleId: input.damageHole.holeId,
  });
  if (collection === "unrelated") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      "Movable zone ram received a fill for an unrelated hole.",
    );
  }
  if (collection === "duplicate") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      "Movable zone ram received duplicate sphere fills.",
    );
  }
  const movementFill = input.movementFills[0];
  if (movementFill === undefined) {
    return needsHolesResult(input.resolution.state, input.resolution.subject, [
      input.movementHole,
    ]);
  }
  const movementValidation = movableZoneDistanceIssue({
    movement: "ram",
    moveFeet: Number(movementFill.value.moveFeet),
    maxMoveFeet: Number(input.movementHole.movableZone.maxMoveFeet),
  });
  if (movementValidation !== null) {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      movementValidation,
    );
  }
  const saveFill = savingThrowOutcomeFillForHole(
    input.saveFills,
    input.saveHole,
  );
  if (saveFill === undefined) {
    return needsHolesResult(input.resolution.state, input.resolution.subject, [
      input.saveHole,
    ]);
  }
  const saveValidation = validateRamMovablePersistentAreaSavingThrowOutcome(
    saveFill.value,
    input.resolution.subject.targetId,
  );
  if (saveValidation !== null) {
    return invalidResult(input.resolution.state, "invalidFill", saveValidation);
  }
  const saveOutcome = savingThrowOutcomesThatStand(saveFill.value).outcomes[0]!;
  return resolveRamMovablePersistentAreaRamAfterSavingThrow({
    resolution: input.resolution,
    target: input.target,
    effect: input.effect,
    saveHoleId: input.saveHole.holeId,
    damageHole: input.damageHole,
    saveOutcome,
    damagePreparation: prepareRamMovablePersistentAreaDamage({
      state: input.resolution.state,
      target: input.target,
      effect: input.effect,
      damageHole: input.damageHole,
      damageFills: input.damageFills,
      concentrationFills: input.concentrationFills,
      hasAdditionalSavingThrowFill: input.resolution.fills.some(
        (fill) =>
          fill.kind === "savingThrowOutcome" &&
          fill.holeId !== input.saveHole.holeId,
      ),
      saveOutcome,
      fills: input.resolution.fills,
    }),
  });
}

function resolveRamMovablePersistentAreaRamCommand(
  input: RamMovablePersistentAreaRamInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!ramMovablePersistentAreaRamFillKindsAreValid(input.fills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone ram accepts only movement, save, damage, and Concentration fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const context = ramMovablePersistentAreaRamContextFor(input);
  if (context === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone ram is no longer available.",
    );
  }
  const { effect, target } = context;
  if (!canSpendBonusAction(input.state.currentTurnResources)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone ram requires an available Bonus Action.",
    );
  }
  const saveHole = ramMovablePersistentAreaSavingThrowOutcomeHole(
    input.state,
    input.subject.targetId,
    effect,
    input.subject.trigger,
  );
  const movementHole = ramMovablePersistentAreaRamMovementHole(
    input.subject.targetId,
    effect,
  );
  const damageHole = ramMovablePersistentAreaDamageRollHole(
    input.state,
    input.subject.targetId,
    effect,
    input.subject.trigger,
  );
  const movementFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "movableZoneRamMovement" }
    > => fill.kind === "movableZoneRamMovement",
  );
  const saveFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" && fill.holeId === saveHole.holeId,
  );
  const damageFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && !isSpellDamageReductionRollFill(fill),
  );
  const concentrationFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    > => fill.kind === "concentrationSavingThrow",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  return resolveRamMovablePersistentAreaMovementAndSave({
    resolution: input,
    target,
    effect,
    movementHole,
    saveHole,
    damageHole,
    movementFills,
    saveFills,
    damageFills,
    concentrationFills,
  });
}

function movablePersistentAreaEffectFor(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command:
        | "movableZoneSave"
        | "movableZoneReposition"
        | "persistentAreaSaveDamageExit";
    }
  >,
): MovablePersistentAreaEffect | undefined {
  const binding = boundPersistentAreaSaveDamageEffectForArea(
    state,
    subject.effectRef,
    subject.areaId,
  );
  return binding?.kind === "directedReposition"
    ? {
        ...binding.effect,
        lifecycle: binding.facts.lifecycle,
        save: { ability: binding.facts.ability, dc: binding.facts.dc },
        repositionMaxMoveFeet: binding.facts.repositionMaxMoveFeet,
        damage: binding.facts.damage,
      }
    : undefined;
}

function movablePersistentAreaDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaEffect,
  trigger: BattleDirectedRepositionPersistentAreaSaveDamageTrigger,
): BattleDirectedRepositionPersistentAreaSaveDamageRollHole {
  const key = `battle:movablePersistentArea-damage:${targetId}:${effect.effectRef}:${trigger}`;
  return laterSpellDamageRollHole<BattleDirectedRepositionPersistentAreaSaveDamageRollHole>(
    state,
    spatialAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${movablePersistentAreaTriggerLabel(trigger)} damage`,
      movableZone: {
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function validateMovablePersistentAreaSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed fill: a MovablePersistentArea membership save hole is single-target and cannot carry area geometry. */
  if ("area" in value) {
    return "Movable zone saving throw outcome must not include area facts.";
  }
  /* v8 ignore stop -- @preserve */
  if (value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId) {
    return null;
  }
  /* v8 ignore next -- @preserve -- Malformed fill: the discovered MovablePersistentArea save hole names exactly its triggering target. */
  return "Movable zone saving throw outcome must match the triggering target.";
}

function applyMovablePersistentAreaDamage(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: MovablePersistentAreaEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly saveSucceeded: boolean;
  readonly fills: readonly BattleFill[];
  readonly concentration: DamageConcentrationAnswers;
  readonly damageRepeatSave: Extract<
    SaveGatedConditionDamageRepeatSaveContext,
    { readonly kind: "repeatSave" }
  >;
}): BattleState {
  const damaged = applyPreparedSlotSpellDamage(
    input.state,
    input.target.combatantId,
    spatialAreaAdjustedDamage(input),
    {
      saveGatedConditionDamageRepeatSave: input.damageRepeatSave,
      damageSourceId: input.effect.sourceCombatantId,
      ...input.concentration,
      spatialFacts: [],
    },
  );
  return stateWithLaterSpellDamageRollAbilityModifierUses(
    damaged,
    input.effect,
    input.damageFill,
  );
}

function applyMovablePersistentAreaShapeShiftRider(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly effect: MovablePersistentAreaEffect;
  readonly saveSucceeded: boolean;
}): BattleState {
  if (input.saveSucceeded) {
    return input.state;
  }
  const reversion = revertShapeShiftedCombatantToTrueForm({
    state: input.state,
    combatantId: input.targetId,
  });
  if (reversion.tag !== "reverted") {
    return reversion.state;
  }
  return addMovablePersistentAreaShapeShiftSuppression(
    reversion.state,
    input.targetId,
    input.effect,
  );
}

type MovablePersistentAreaSaveInput = BattleResolutionInput & {
  readonly subject: MovablePersistentAreaSaveSubject;
} & PersistentSpatialReplayRoute;

function movablePersistentAreaSaveContextFor(
  input: MovablePersistentAreaSaveInput,
):
  | {
      readonly effect: MovablePersistentAreaEffect;
      readonly target: BattleCreatureState;
    }
  | undefined {
  const effect = movablePersistentAreaEffectFor(input.state, input.subject);
  const target = input.state.combatants.get(input.subject.actorId);
  return effect === undefined || target === undefined
    ? undefined
    : { effect, target };
}

function movablePersistentAreaSaveFillKindsAreValid(
  fills: readonly BattleFill[],
  isEndTurn: boolean,
): boolean {
  return fills.every(
    (fill) =>
      fill.kind === "savingThrowOutcome" ||
      fill.kind === "rolledDice" ||
      fill.kind === "concentrationSavingThrow" ||
      (isEndTurn && isEndTurnFillKind(fill.kind)),
  );
}

function resolveAlreadySavedMovablePersistentArea(input: {
  readonly resolution: MovablePersistentAreaSaveInput;
  readonly isEndTurn: boolean;
  readonly effect: MovablePersistentAreaEffect;
}): BattleResolutionResult | null {
  if (!input.effect.savedThisTurn.includes(input.resolution.subject.actorId)) {
    return null;
  }
  if (input.isEndTurn) {
    return resolveDelegatedEndTurnCommand(input.resolution, {
      state: input.resolution.state,
      subject: {
        tag: "runtimeCommand",
        actorId: input.resolution.subject.actorId,
        command: "endTurn",
      },
      fills: input.resolution.fills,
    });
  }
  return {
    tag: "resolved",
    state: input.resolution.state,
    snapshot: snapshotBattle(input.resolution.state),
  };
}

function movablePersistentAreaCandidateEndTurnFills(input: {
  readonly fills: readonly BattleFill[];
  readonly isEndTurn: boolean;
  readonly saveHoleId: BattleHole["holeId"];
  readonly damageHoleId: BattleHole["holeId"];
  readonly concentrationHoleIds: ReadonlySet<BattleHole["holeId"]>;
}): readonly BattleFill[] {
  if (!input.isEndTurn) return [];
  return input.fills.filter(
    (fill) =>
      fill.holeId !== input.saveHoleId &&
      fill.holeId !== input.damageHoleId &&
      !input.concentrationHoleIds.has(fill.holeId),
  );
}

function hasUnrelatedMovablePersistentAreaRepeatSaveFill(input: {
  readonly fills: readonly BattleFill[];
  readonly isEndTurn: boolean;
  readonly saveHoleId: BattleHole["holeId"];
  readonly repeatSaveHoleIds: ReadonlySet<BattleHole["holeId"]>;
}): boolean {
  if (input.isEndTurn) return false;
  return input.fills.some(
    (fill) =>
      fill.kind === "savingThrowOutcome" &&
      fill.holeId !== input.saveHoleId &&
      !input.repeatSaveHoleIds.has(fill.holeId),
  );
}

function finishMovablePersistentAreaSave(input: {
  readonly resolution: MovablePersistentAreaSaveInput;
  readonly effect: MovablePersistentAreaEffect;
  readonly target: BattleCreatureState;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly concentration: DamageConcentrationAnswers;
  readonly damageRepeatSave: Extract<
    ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
    { readonly tag: "ok" }
  >;
  readonly isEndTurn: boolean;
  readonly endTurnFills: readonly BattleFill[];
}): BattleResolutionResult {
  const afterDamage = applyMovablePersistentAreaDamage({
    state: input.resolution.state,
    target: input.target,
    effect: input.effect,
    damageFill: input.damageFill,
    saveSucceeded: input.saveOutcome.succeeded,
    fills: input.resolution.fills,
    concentration: input.concentration,
    damageRepeatSave: input.damageRepeatSave.context,
  });
  const afterShapeShiftRider = applyMovablePersistentAreaShapeShiftRider({
    state: afterDamage,
    targetId: input.resolution.subject.actorId,
    effect: input.effect,
    saveSucceeded: input.saveOutcome.succeeded,
  });
  const afterMark = markMovablePersistentAreaSavedThisTurn(
    afterShapeShiftRider,
    input.resolution.subject.actorId,
    input.effect,
  );
  if (input.isEndTurn) {
    return resolveStagedDelegatedEndTurnCommand(input.resolution, {
      state: afterMark,
      subject: {
        tag: "runtimeCommand",
        actorId: input.resolution.subject.actorId,
        command: "endTurn",
      },
      fills: input.endTurnFills,
    });
  }
  return {
    tag: "resolved",
    state: afterMark,
    snapshot: snapshotBattle(afterMark),
  };
}

function resolveMovablePersistentAreaSaveDamage(input: {
  readonly resolution: MovablePersistentAreaSaveInput;
  readonly effect: MovablePersistentAreaEffect;
  readonly target: BattleCreatureState;
  readonly damageHole: BattleDirectedRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly saveHoleId: BattleHole["holeId"];
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly isEndTurn: boolean;
  readonly candidateEndTurnFills: readonly BattleFill[];
}): BattleResolutionResult {
  const damageFill = rolledDiceFillForHole(input.damageFills, input.damageHole);
  if (damageFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.resolution.state,
      subject: input.resolution.subject,
      hole: input.damageHole,
    });
  }
  const checked = checkSpatialAreaDamage(
    input.resolution,
    {
      state: input.resolution.state,
      target: input.target,
      effect: input.effect,
      damageFill,
      saveSucceeded: input.saveOutcome.succeeded,
    },
    !input.isEndTurn,
  );
  if (checked.tag === "result") return checked.result;
  const { damageAmount: adjustedDamage } = spatialAreaAdjustedDamage({
    state: input.resolution.state,
    target: input.target,
    effect: input.effect,
    damageFill,
    saveSucceeded: input.saveOutcome.succeeded,
    fills: input.resolution.fills,
  });
  const concentration = resolvePersistentAreaConcentration({
    resolution: input.resolution,
    target: input.target,
    adjustedDamage,
    duplicateMessage:
      "Movable zone save received duplicate concentration save fills.",
  });
  if (concentration.tag === "resolution") return concentration.result;
  const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state: input.resolution.state,
    target: input.target,
    damageAmount: adjustedDamage,
    fills: input.resolution.fills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome",
    ),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: input.damageHole.holeId,
      targetId: input.target.combatantId,
    }),
  });
  if (damageRepeatSave.tag === "invalid") {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      damageRepeatSave.message,
    );
  }
  if (damageRepeatSave.tag === "needsHoles") {
    return needsHolesResult(
      input.resolution.state,
      input.resolution.subject,
      damageRepeatSave.missingHoles,
    );
  }
  const repeatSaveHoleIds = new Set(
    damageRepeatSave.holes.map((hole) => hole.holeId),
  );
  if (
    hasUnrelatedMovablePersistentAreaRepeatSaveFill({
      fills: input.resolution.fills,
      isEndTurn: input.isEndTurn,
      saveHoleId: input.saveHoleId,
      repeatSaveHoleIds,
    })
  ) {
    return invalidResult(
      input.resolution.state,
      "invalidFill",
      "Movable zone save received a repeat save fill for an unrelated damage occurrence.",
    );
  }
  return finishMovablePersistentAreaSave({
    ...input,
    damageFill,
    concentration: concentration.answers,
    damageRepeatSave,
    endTurnFills: input.candidateEndTurnFills.filter(
      (fill) =>
        !repeatSaveHoleIds.has(fill.holeId) &&
        !checked.reductionHoleIds.has(fill.holeId),
    ),
  });
}

function resolveMovablePersistentAreaAfterSave(input: {
  readonly resolution: MovablePersistentAreaSaveInput;
  readonly effect: MovablePersistentAreaEffect;
  readonly target: BattleCreatureState;
  readonly damageHole: BattleDirectedRepositionPersistentAreaSaveDamageRollHole;
  readonly damageFills: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly saveHoleId: BattleHole["holeId"];
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly isEndTurn: boolean;
  readonly candidateEndTurnFills: readonly BattleFill[];
}): BattleResolutionResult {
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.resolution.state,
      outcome: input.saveOutcome,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      replaySubject: input.resolution.subject,
      replayFills: input.resolution.fills,
      handledSaveFailedOccurrence: input.resolution.handledSaveFailedOccurrence,
      replayParentPosition: input.resolution.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  return resolveMovablePersistentAreaSaveDamage(input);
}

function resolveMovablePersistentAreaSaveCommand(
  input: MovablePersistentAreaSaveInput,
): BattleResolutionResult {
  const isEndTurn = input.subject.trigger === "endsTurnInArea";
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!movablePersistentAreaSaveFillKindsAreValid(input.fills, isEndTurn)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone save accepts only its save, damage, Concentration, and applicable delegated End Turn fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const context = movablePersistentAreaSaveContextFor(input);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the spatial-procedure boundary rejects an absent movable-zone target before routing this subject here. */
  if (context === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone save is no longer available.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { effect, target } = context;
  const alreadySaved = resolveAlreadySavedMovablePersistentArea({
    resolution: input,
    isEndTurn,
    effect,
  });
  if (alreadySaved !== null) return alreadySaved;
  const saveHole = movablePersistentAreaSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const damageHole = movablePersistentAreaDamageRollHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const saveFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" && fill.holeId === saveHole.holeId,
  );
  const damageFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && fill.holeId === damageHole.holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (hasDuplicateRamMovablePersistentAreaSaveFills(saveFills, damageFills)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone save received duplicate fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const candidateEndTurnFills = movablePersistentAreaCandidateEndTurnFills({
    fills: input.fills,
    isEndTurn,
    saveHoleId: saveHole.holeId,
    damageHoleId: damageHole.holeId,
    concentrationHoleIds: persistentAreaConcentrationHoleIds(
      input.state,
      target,
    ),
  });
  const saveFill = savingThrowOutcomeFillForHole(saveFills, saveHole);
  if (saveFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.state,
      subject: input.subject,
      hole: saveHole,
    });
  }
  const saveValidation = validateMovablePersistentAreaSavingThrowOutcome(
    saveFill.value,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (saveValidation !== null) {
    return invalidResult(input.state, "invalidFill", saveValidation);
  }
  /* v8 ignore stop -- @preserve */
  return resolveMovablePersistentAreaAfterSave({
    resolution: input,
    effect,
    target,
    damageHole,
    damageFills,
    saveHoleId: saveHole.holeId,
    saveOutcome: savingThrowOutcomesThatStand(saveFill.value).outcomes[0]!,
    isEndTurn,
    candidateEndTurnFills,
  });
}

function resolveMovablePersistentAreaCylinderExitCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveDamageExit";
      }
    >;
  },
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "MovablePersistentArea Cylinder exit cleanup uses no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = movablePersistentAreaEffectFor(input.state, input.subject);
  if (
    effect === undefined ||
    !effect.shapeShiftSuppressed.includes(input.subject.actorId)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "MovablePersistentArea shape-shift suppression is no longer active.",
    );
  }
  const nextState = removeMovablePersistentAreaShapeShiftSuppression(
    input.state,
    input.subject.actorId,
    effect,
  );
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveMovablePersistentAreaRepositionCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "movableZoneReposition";
      }
    >;
  },
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.some((fill) => fill.kind !== "movableZoneRepositionMovement")
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition accepts only movement fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effect = movablePersistentAreaEffectFor(input.state, input.subject);
  if (
    !movableZoneRepositionIsAvailable(
      input.state,
      input.subject.actorId,
      effect,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone reposition is no longer available.",
    );
  }
  const movementHole = movablePersistentAreaRepositionMovementHole(effect);
  const movementFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "movableZoneRepositionMovement" }
    > => fill.kind === "movableZoneRepositionMovement",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!everyFillUsesHoleId(movementFills, movementHole.holeId)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition received a fill for an unrelated hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movementFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movable zone reposition received duplicate fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movementFill = movementFills[0];
  if (movementFill === undefined) {
    return needsHolesResult(input.state, input.subject, [movementHole]);
  }
  const movementValidation = repositionMovementFillIssue(
    movementFill,
    movementHole,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movementValidation !== null) {
    return invalidResult(input.state, "invalidFill", movementValidation);
  }
  /* v8 ignore stop -- @preserve */
  const spendResult = spendAction(input.state.currentTurnResources, "magic");
  if (Result.isFailure(spendResult)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movable zone reposition requires an available Magic action.",
    );
  }
  const nextState = {
    ...input.state,
    currentTurnResources: spendResult.success,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function needsSpatialProcedureHole<
  const Subject extends BattleSubject,
  const Hole extends BattleOrdinaryHole,
>(input: {
  readonly state: BattleState;
  readonly subject: Subject;
  readonly hole: Hole;
}): BattleOrdinaryNeedsHolesResult<readonly [Hole], Subject> {
  return needsHolesResult(input.state, input.subject, [input.hole]);
}

function resolvePersistentAreaSaveConditionEndTurnSaveCommand(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveConditionSave";
      }
    >;
  } & PersistentSpatialReplayRoute,
): BattleResolutionResult {
  const effect = persistentAreaSaveConditionEffectFor(
    input.state,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "PersistentAreaSaveCondition ground-hazard save is no longer available.",
    );
  }
  const hole = persistentAreaSaveConditionSavingThrowOutcomeHole(
    input.state,
    input.subject.actorId,
    effect,
    input.subject.trigger,
  );
  const matchingPersistentAreaSaveConditionFills = input.fills.filter(
    (fill) => fill.holeId === hole.holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: the end-turn PersistentAreaSaveCondition save hole can be answered only once. */
  if (matchingPersistentAreaSaveConditionFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn in PersistentAreaSaveCondition received duplicate PersistentAreaSaveCondition Saving Throw outcome fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const [matchingPersistentAreaSaveConditionFill] =
    matchingPersistentAreaSaveConditionFills;
  /* v8 ignore start -- @preserve -- Malformed fill: the value answering the PersistentAreaSaveCondition save hole must be a Saving Throw outcome. */
  if (
    matchingPersistentAreaSaveConditionFill !== undefined &&
    matchingPersistentAreaSaveConditionFill.kind !== "savingThrowOutcome"
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "End Turn in PersistentAreaSaveCondition requires a PersistentAreaSaveCondition Saving Throw outcome fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const endTurnSubject = {
    tag: "runtimeCommand" as const,
    actorId: input.subject.actorId,
    command: "endTurn" as const,
  };
  const endTurnFills = input.fills.filter(
    (fill) => fill.holeId !== hole.holeId,
  );
  if (matchingPersistentAreaSaveConditionFill === undefined) {
    return needsSpatialProcedureHole({
      state: input.state,
      subject: input.subject,
      hole,
    });
  }
  const validation = validatePersistentAreaSaveConditionSavingThrowOutcome(
    matchingPersistentAreaSaveConditionFill.value,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: the end-turn PersistentAreaSaveCondition save outcome must answer the discovered single-target hole for the ending actor. */
  if (validation !== null) {
    return invalidResult(input.state, "invalidFill", validation);
  }
  /* v8 ignore stop -- @preserve */
  const outcome = savingThrowOutcomesThatStand(
    matchingPersistentAreaSaveConditionFill.value,
  ).outcomes[0]!;
  const saveFailedReactionWindow =
    maybeOpenPersistentSpatialSaveFailedReplayInterrupt({
      state: input.state,
      outcome,
      sourceProcedureRef: effect.sourceProcedureRef,
      replaySubject: input.subject,
      replayFills: input.fills,
      handledSaveFailedOccurrence: input.handledSaveFailedOccurrence,
      replayParentPosition: input.replayParentPosition,
    });
  if (saveFailedReactionWindow !== null) {
    return saveFailedReactionWindow;
  }
  const nextState = outcome.succeeded
    ? input.state
    : applyPersistentAreaSaveConditionProneToTarget(
        input.state,
        input.subject.actorId,
      );
  return resolveDelegatedEndTurnCommand(input, {
    state: nextState,
    subject: endTurnSubject,
    fills: endTurnFills,
  });
}
