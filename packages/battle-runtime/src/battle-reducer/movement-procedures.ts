// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard unit-feature.spell-damage-roll-ability-modifier spell.invocation-jump-movement-replacement unit-feature.acrobatic-movement unit-feature.creature-space-movement-permission
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND BATTLE.SPELL.JUMP_MOVEMENT_REPLACEMENT_LIFECYCLE BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.ORDINARY_CREATURE_SPACE_TABLE_ROUTE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE

import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import {
  frightenedSourceApproachIssue,
  type FrightenedRouteLimit,
} from "./frightened-approach.ts";
import {
  HeldByHost,
  type MoveDamageAnswer,
  type MoveDamageCallee,
  type MoveDamageHost,
  type MoveDamageRequest,
  MoveDamageRoute,
} from "../move-damage-deployment.ts";
import type { AppliedNonHitDamage } from "../non-hit-damage.ts";
import { optionalProperty } from "../optional-property.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import {
  canSpendMovement,
  markMovementSpentForMovementActionBonusActionExclusion,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  applyCondition,
  removeCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  damageAmount as toDamageAmount,
  MovementFeet,
  movementFeet,
} from "@dnd/shared/types";
import { Match } from "effect";
import {
  attackExecutionSelectionForOption,
  attackExecutionSelectionKey,
  type BoundSupportedAttackActionOption,
} from "../battle-action-options.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleAfterDamageEvent,
  BattleInterruptedProcedure,
  BattleAcrobaticMovementFact,
  BattleAreaDifficultTerrainMovementFact,
  BattleAreaDifficultTerrainSource,
  BattleBrutalStrikeForcefulBlowMovementFact,
  BattleCompelledApproachMovementFact,
  BattleCompelledFleeMovementFact,
  BattleCreatureSpaceTraversalMovementFact,
  BattleCreatureState,
  BattleDamageResult,
  BattleDirectedMoveMovementFact,
  BattleFill,
  BattleFixedCostMovementReplacementFact,
  BattleHole,
  BattleHoleId,
  BattleMovementFillValue,
  BattleMovementFillValueCommon,
  BattleOpportunityAttackThreat,
  BattleOpportunityAttackThreatReport,
  BattleResolutionInput,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleResolvedMovement,
  BattleMovementBeforeAfterDamage,
  BattleMovementCompletion,
  BattleMovementHole,
  BattleMovementHurt,
  BattleMovementLeg,
  BattleMovementOutcome,
  BattleAreaMovementDistanceDamageRollHole,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import {
  type BattleInterruptAttackExecutionSelection,
  type BattleRuntimeCommand,
  type BattleSubject,
} from "../battle-subjects.ts";
import {
  CombatantId,
  type BattleEffectExecutionRef,
  type BattleLineDirectionId,
} from "../identity.ts";
import {
  attackActionOptionsForActor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  walkedMovementCostFeet,
  walkNextMovementLeg,
} from "./battle-movement.ts";
import {
  maybeOpenInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import { anotherWayHole, flightSourceId } from "./another-way.ts";
import { MOVEMENT_HOLE_ID } from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import {
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import {
  resolveSaveGatedConditionDamageRepeatSave,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import {
  damageLifecycleConcentrationAnswers,
  type DamageConcentrationAnswers,
} from "./damage-lifecycle-answers.ts";
import { checkSharedDamageDispositions } from "./shared-damage-disposition.ts";
import { rolledDiceFillForHole } from "./fill-hole-protocol.ts";
import { finishBonusActionHealingMovement } from "./self-bonus-action-healing.ts";
import { openOpportunityAttackWindow } from "./opportunity-attack-window.ts";
import { opportunityAttackThreatsForReports } from "./opportunity-attack-reactors.ts";
import { validateControlledVerticalSuspensionMovementFact } from "./controlled-vertical-suspension.ts";
import { stateWithLaterSpellDamageRollAbilityModifierUses } from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  laterSpellDamage,
  laterSpellDamageReductionStep,
  type LaterSpellDamageRoll,
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  type LoweredDamageTaken,
  spellDamageReductionRolls,
} from "./later-spell-damage.ts";
import {
  boundAreaMovementDistanceDamageEffect,
  type BoundAreaMovementDistanceDamageEffect,
} from "./persistent-spell-area-binding.ts";
import { maxFixedCostMovementReplacementDistanceFeet } from "./fixed-cost-movement-replacement.ts";
import {
  boundFixedCostMovementReplacementEffect,
  type BoundFixedCostMovementReplacementEffect,
} from "./spell-modifier-binding.ts";
import {
  activeStepOfTheWindCarry,
  fixedCostMovementReplacementHole,
  movementHole,
  withCarriedCreature,
} from "./movement-holes.ts";
import {
  acrobaticMovementPaths,
  acrobaticMovementProfileForCombatant,
  creatureSpaceMovementPermissionProfileForCombatant,
  mayCrossCreatureSpace,
} from "./movement-fact-requests.ts";
import {
  battleMovementPathCostFeet,
  battleMovementPathDragsGrappledCreature,
  battleMovementPathIsCrawled,
  carriedMovementPathCost,
  pathBetweenFeet,
  pathCostNowFeet,
  pathFootAtAreaFoot,
  plainStepMovementActivity,
  priceBattleMovementPath,
  type BattleMovementPathCost,
} from "./movement-path.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
  interruptAttackExecutionSelectionMatchesOption,
  representedMovementSpeedKinds,
} from "./movement-speed.ts";
import { dropProneAvailable } from "./drop-prone-policy.ts";
import { resolveDetachFromCreature } from "./detach-monster.ts";
import { grappleMovementEscape } from "./grapple-movement-escape.ts";
import { standFromProneCostFeet } from "./stand-from-prone-policy.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { applyPreparedSlotSpellDamageWithResult } from "./spells-damage-fills.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import { attackTargetIsLegal } from "./attack-spatial.ts";

const MOVEMENT_PROCEDURE_COMMANDS = [
  "move",
  "fixedCostMovementReplacement",
  "standFromProne",
  "detachFromCreature",
  "dropProne",
  "escapeGrappleWithMovement",
] as const satisfies ReadonlyArray<BattleRuntimeCommand>;

type MovementProcedureSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof MOVEMENT_PROCEDURE_COMMANDS)[number];
  }
>;

export function isMovementProcedureSubject(
  subject: BattleSubject,
): subject is MovementProcedureSubject {
  return (
    subject.tag === "runtimeCommand" &&
    MOVEMENT_PROCEDURE_COMMANDS.some((command) => command === subject.command)
  );
}

export function resolveMovementProcedure(
  input: Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "general" }
  > & {
    readonly subject: MovementProcedureSubject;
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
    readonly moveDamageRoute: MoveDamageRoute;
  },
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.when({ command: "move" }, (subject) =>
      resolveMoveCommand({ ...input, subject }),
    ),
    Match.when({ command: "fixedCostMovementReplacement" }, (subject) =>
      resolveFixedCostMovementReplacementCommand({ ...input, subject }),
    ),
    Match.when({ command: "standFromProne" }, (subject) =>
      resolveStandFromProneCommand({ ...input, subject }),
    ),
    Match.when({ command: "detachFromCreature" }, (subject) =>
      resolveDetachFromCreature({ ...input, subject }),
    ),
    Match.when({ command: "dropProne" }, (subject) =>
      resolveDropProneCommand({ ...input, subject }),
    ),
    Match.when({ command: "escapeGrappleWithMovement" }, (subject) =>
      resolveEscapeGrappleWithMovement({ ...input, subject }),
    ),
    Match.exhaustive,
  );
}

type DeclaredMoveInput = Extract<
  AdmittedBattleResolutionInput,
  { readonly admissionKind: "general" }
> & {
  readonly subject: Extract<
    MovementProcedureSubject,
    { readonly command: "move" }
  >;
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  readonly moveDamageRoute: MoveDamageRoute;
};

function resolveMoveCommand(input: DeclaredMoveInput): BattleResolutionResult {
  if (!canSpendMovement(input.state.currentTurnResources)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Movement is no longer available for the current actor.",
    );
  }
  if (input.fills.length === 0) {
    return needsHolesResult(input.state, input.subject, [
      withCarriedCreature(
        input.state,
        movementHole(
          input.state,
          input.subject.actorId,
          input.battleObserverSenses,
        ),
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills[0]?.kind !== "movement") {
    return invalidResult(
      input.state,
      "invalidFill",
      "Move requires a Movement fill first.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.filter((candidate) => candidate.kind === "movement").length !==
    1
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Move requires exactly one Movement fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const fill = input.fills[0];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fill.holeId !== MOVEMENT_HOLE_ID) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movement fill does not match the requested hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movement = parseBattleMovement(
    input.state,
    input.subject.actorId,
    fill,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movement.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", movement.message);
  }
  /* v8 ignore stop -- @preserve */
  return resolveDeclaredMove(input, movement.movement, fill);
}

function resolveDeclaredMove(
  input: DeclaredMoveInput,
  movement: BattleResolvedMovement,
  path: Extract<BattleFill, { readonly kind: "movement" }>,
): BattleResolutionResult {
  // Asked before any Reaction to the path and any cost of it.
  if (
    input.moveDamageRoute.selected !== undefined &&
    !selectedMoveDamageCovers(movement, path)
  )
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "This path is refused: the selected Move damage implementation cannot take all of its damage.",
    );
  const reactionWindow = openOpportunityAttackWindow({
    state: input.state,
    windowState: input.state,
    movement,
    continuation: {
      kind: "movement",
      subject: input.subject,
      movement,
    },
    battleObserverSenses: input.battleObserverSenses,
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
  if (reactionWindow !== null) return reactionWindow;
  return resolveMoveAfterMovement({
    state: input.state,
    subject: input.subject,
    movement,
    remainingFills: input.fills.slice(1),
    moveDamageRoute: input.moveDamageRoute,
  });
}

type FixedCostMovementReplacementEffect =
  BoundFixedCostMovementReplacementEffect;

function resolveFixedCostMovementReplacementCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "fixedCostMovementReplacement";
      }
    >
  >,
): BattleResolutionResult {
  const effect = fixedCostMovementReplacementEffectForSubject(
    input.state,
    input.subject,
  );
  if (effect === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "distance-multiplier effect movement replacement is not available.",
    );
  }
  if (input.fills.length === 0) {
    return needsHolesResult(input.state, input.subject, [
      fixedCostMovementReplacementHole(
        input.state,
        movementHole(
          input.state,
          input.subject.actorId,
          input.battleObserverSenses,
        ),
        effect,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills[0]?.kind !== "movement") {
    return invalidResult(
      input.state,
      "invalidFill",
      "distance-multiplier effect movement replacement requires a Movement fill first.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.filter((candidate) => candidate.kind === "movement").length !==
    1
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "distance-multiplier effect movement replacement requires exactly one Movement fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const fill = input.fills[0];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fill.holeId !== MOVEMENT_HOLE_ID) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Movement fill does not match the requested distance-multiplier effect movement replacement hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movement = parseBattleMovement(
    input.state,
    input.subject.actorId,
    fill,
    { kind: "fixedCostMovementReplacement", effect },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movement.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", movement.message);
  }
  /* v8 ignore stop -- @preserve */

  const reactionWindow = openOpportunityAttackWindow({
    state: input.state,
    windowState: markFixedCostMovementReplacementUsed(
      input.state,
      input.subject.actorId,
      effect,
    ),
    movement: movement.movement,
    continuation: {
      kind: "movement",
      subject: input.subject,
      movement: movement.movement,
    },
    battleObserverSenses: input.battleObserverSenses,
    handledInterruptTrigger: undefined,
  });
  if (reactionWindow !== null) return reactionWindow;
  return resolveMoveAfterMovement({
    before: input.state,
    state: markFixedCostMovementReplacementUsed(
      input.state,
      input.subject.actorId,
      effect,
    ),
    subject: input.subject,
    movement: movement.movement,
    remainingFills: input.fills.slice(1),
    moveDamageRoute: MoveDamageRoute.native,
  });
}

function fixedCostMovementReplacementEffectForSubject(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "fixedCostMovementReplacement";
    }
  >,
): FixedCostMovementReplacementEffect | null {
  const actor = state.combatants.get(subject.actorId);
  /* v8 ignore start -- @preserve -- Discovery creates the replacement subject from this actor's active effect. */
  if (actor === undefined) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const effect = actor.activeEffects.find(
    (candidate) =>
      candidate.kind === "fixedCostMovementReplacement" &&
      spellActiveEffectExecutionRef(candidate) === subject.effectRef &&
      !candidate.usedThisTurn,
  );
  return effect?.kind === "fixedCostMovementReplacement"
    ? (boundFixedCostMovementReplacementEffect(state, effect) ?? null)
    : null;
}

function markFixedCostMovementReplacementUsed(
  state: BattleState,
  actorId: CombatantId,
  consumedEffect: FixedCostMovementReplacementEffect,
): BattleState {
  return stateWithFixedCostMovementReplacementUse(
    state,
    actorId,
    spellActiveEffectExecutionRef(consumedEffect),
    true,
  );
}

function stateWithFixedCostMovementReplacementUse(
  state: BattleState,
  actorId: CombatantId,
  effectRef: ReturnType<typeof spellActiveEffectExecutionRef>,
  usedThisTurn: boolean,
): BattleState {
  const actor = state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- The subject is admitted from the same combatant map that supplied the consumed Jump effect. */
  if (actor === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  const activeEffects = actor.activeEffects.map((effect) =>
    effect.kind === "fixedCostMovementReplacement" &&
    spellActiveEffectExecutionRef(effect) === effectRef
      ? { ...effect, usedThisTurn }
      : effect,
  );
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...actor,
      activeEffects,
    }),
  };
}

/**
 * The battle where a Reaction canceled the declared movement: the creature
 * stays and spends none of it (ASSUMPTIONS A160). A canceled jump of the Jump
 * spell isn't the one that the turn allows.
 */
export function stateAfterCanceledMovement(
  state: BattleState,
  subject: BattleSubject,
): BattleState {
  return subject.tag === "runtimeCommand" &&
    subject.command === "fixedCostMovementReplacement"
    ? stateWithFixedCostMovementReplacementUse(
        state,
        subject.actorId,
        subject.effectRef,
        false,
      )
    : state;
}

function resolveStandFromProneCommand(
  input: BattleResolutionInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Stand from Prone accepts no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.state.combatants.get(input.subject.actorId);
  const cost = standFromProneCostFeet(input.state, input.subject.actorId);
  if (
    actor === undefined ||
    cost === null ||
    !canSpendMovement(input.state.currentTurnResources)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Stand from Prone is no longer available.",
    );
  }
  const nextActor = {
    ...battleCreatureStateWithKnockOutPreservedConditions(
      actor,
      removeCondition(actor.standaloneConditions, "prone"),
    ),
    movementSpentFeet: movementFeet(Number(actor.movementSpentFeet) + cost),
  };
  const nextState = {
    ...input.state,
    currentTurnResources:
      markMovementSpentForMovementActionBonusActionExclusion(
        input.state.currentTurnResources,
      ),
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      nextActor,
    ),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveDropProneCommand(
  input: BattleResolutionInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Drop Prone accepts no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.state.combatants.get(input.subject.actorId);
  if (actor === undefined || !dropProneAvailable(input.state, actor)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Drop Prone is no longer available.",
    );
  }
  const nextState = {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      battleCreatureStateWithKnockOutPreservedConditions(
        actor,
        applyCondition(actor.standaloneConditions, "prone"),
      ),
    ),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveEscapeGrappleWithMovement(
  input: BattleResolutionInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Escaping a grapple with movement accepts no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { actorId } = input.subject;
  const actor = input.state.combatants.get(actorId);
  const escape = grappleMovementEscape(input.state, actorId);
  if (actor === undefined || escape === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Escaping a grapple with movement is no longer available.",
    );
  }
  const nextState = {
    ...escape.state,
    currentTurnResources:
      markMovementSpentForMovementActionBonusActionExclusion(
        escape.state.currentTurnResources,
      ),
    combatants: new Map(escape.state.combatants).set(actorId, {
      ...actor,
      movementSpentFeet: movementFeet(
        Number(actor.movementSpentFeet) + Number(escape.costFeet),
      ),
    }),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

type BattleMovementParseMode =
  | { readonly kind: "turnMovement" }
  | {
      readonly kind: "budgetedMovement";
      readonly movementBudgetFeet: MovementFeet;
      readonly spendsTurnMovement: boolean;
      readonly frightenedLimit?: FrightenedRouteLimit;
    }
  | {
      readonly kind: "rollOfBarrier";
      readonly movementBudgetFeet: MovementFeet;
    }
  | {
      readonly kind: "fixedCostMovementReplacement";
      readonly effect: FixedCostMovementReplacementEffect;
    }
  | {
      readonly kind: "compelledApproach" | "compelledFlee";
      readonly frightenedLimit: FrightenedRouteLimit;
    }
  | {
      readonly kind: "directedMove";
      readonly directionId: BattleLineDirectionId;
    }
  | {
      readonly kind: "brutalStrikeForcefulBlow";
      readonly targetId: CombatantId;
      readonly movementBudgetFeet: MovementFeet;
    };

export function parseBattleMovement(
  state: BattleState,
  moverId: CombatantId,
  fill: Extract<BattleFill, { readonly kind: "movement" }>,
  mode: BattleMovementParseMode = { kind: "turnMovement" },
):
  | { readonly tag: "ok"; readonly movement: BattleResolvedMovement }
  | { readonly tag: "invalid"; readonly message: string } {
  const movementBudgetFeet =
    "movementBudgetFeet" in mode
      ? mode.movementBudgetFeet
      : battleMovementBudgetForActor(state, moverId, fill.value.speedKind)
          .remainingFeet;
  const mover = state.combatants.get(moverId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    mover === undefined ||
    !representedMovementSpeedKinds(state, mover).includes(fill.value.speedKind)
  ) {
    return {
      tag: "invalid",
      message: "Movement speed kind is not represented for this combatant.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!combatantCanMoveWithBudget(state, moverId, movementBudgetFeet)) {
    return { tag: "invalid", message: "Current combatant cannot move." };
  }
  /* v8 ignore stop -- @preserve */
  const pathCost =
    mode.kind === "rollOfBarrier"
      ? carriedMovementPathCost(fill.value.path)
      : priceBattleMovementPath(state, mover, fill.value);
  if (pathCost.tag === "invalid") {
    return { tag: "invalid", message: pathCost.message };
  }
  const dragIssue = grappleDragMovementCombinationIssue(fill.value);
  /* v8 ignore start -- @preserve -- Contradictory movement fill: the table adapter cannot combine Grapple drag with a spell-owned Jump replacement or a ControlledVerticalSuspension altitude change. */
  if (dragIssue !== null) {
    return { tag: "invalid", message: dragIssue };
  }
  /* v8 ignore stop -- @preserve */
  const acrobaticMovementValidation = validateAcrobaticMovementFact(
    state,
    mover,
    fill.value.acrobaticMovement,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (acrobaticMovementValidation !== null) {
    return {
      tag: "invalid",
      message: acrobaticMovementValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const creatureSpaceTraversalValidation =
    validateCreatureSpaceTraversalMovementFact(
      state,
      mover,
      fill.value.creatureSpaceTraversal,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (creatureSpaceTraversalValidation !== null) {
    return {
      tag: "invalid",
      message: creatureSpaceTraversalValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const fixedCostMovementReplacement = validateFixedCostMovementReplacementFact(
    state,
    moverId,
    fill.value.fixedCostMovementReplacement,
    mode,
    pathCost,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fixedCostMovementReplacement.tag === "invalid") {
    return {
      tag: "invalid",
      message: fixedCostMovementReplacement.message,
    };
  }
  /* v8 ignore stop -- @preserve */
  const controlledVerticalSuspensionMovementValidation =
    validateControlledVerticalSuspensionMovementFact({
      state,
      combatant: mover,
      fact: fill.value.controlledVerticalSuspensionMovement,
      path: fill.value.path,
      pathCost,
      ordinaryTurnMovement: isOrdinaryTurnMovement(mode),
    });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (controlledVerticalSuspensionMovementValidation !== null) {
    return {
      tag: "invalid",
      message: controlledVerticalSuspensionMovementValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const compelledApproachValidation = validateCompelledApproachMovementFact(
    fill.value.compelledApproach,
    mode.kind === "compelledApproach",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (compelledApproachValidation !== null) {
    return {
      tag: "invalid",
      message: compelledApproachValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const compelledRouteValidation = validateCompelledRouteMovementFacts(
    fill.value,
    mode,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (compelledRouteValidation !== null) {
    return {
      tag: "invalid",
      message: compelledRouteValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const brutalStrikeForcefulBlowValidation =
    validateBrutalStrikeForcefulBlowMovementFact(
      fill.value.brutalStrikeForcefulBlow,
      mode,
    );
  /* v8 ignore start -- @preserve -- Malformed Brutal Strike fill: the table-owned straight-toward-target fact must match the selected attack target. */
  if (brutalStrikeForcefulBlowValidation !== null) {
    return {
      tag: "invalid",
      message: brutalStrikeForcefulBlowValidation,
    };
  }
  /* v8 ignore stop -- @preserve */
  const movementCostFeet = fixedCostMovementReplacement.costFeet;
  const routeIssue = movementRouteIssue(
    state,
    moverId,
    mode,
    fill.value,
    pathCost.distanceFeet,
  );
  if (routeIssue !== null) return { tag: "invalid", message: routeIssue };

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Number(movementCostFeet) > Number(movementBudgetFeet)) {
    return {
      tag: "invalid",
      message: "Movement cost exceeds the combatant's remaining Movement.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const threats = movementOpportunityThreats(
    state,
    moverId,
    fill.value.provokedOpportunityAttacks,
  );
  if (threats.tag === "invalid") return threats;
  return {
    tag: "ok",
    movement: {
      moverId,
      ...optionalProperty(
        "carriedCreaturePlacement",
        fill.value.carriedCreaturePlacement,
      ),
      speedKind: fill.value.speedKind,
      movementCostFeet,
      answeredHoleIds: [],
      legs: movementLegs(state, mover, fill.value, mode, movementCostFeet),
      ...(battleMovementPathIsCrawled(fill.value.path)
        ? { crawled: true as const }
        : {}),
      provokedOpportunityAttacks: threats.threats,
      spendsTurnMovement: movementSpendsTurnMovement(mode),
      ...optionalProperty("acrobaticMovement", fill.value.acrobaticMovement),
      ...optionalProperty(
        "areaDifficultTerrain",
        fill.value.areaDifficultTerrain,
      ),
      ...optionalProperty(
        "directionalPersistentAreaMovement",
        fill.value.directionalPersistentAreaMovement,
      ),
      ...optionalProperty(
        "creatureSpaceTraversal",
        fill.value.creatureSpaceTraversal,
      ),
      ...optionalProperty(
        "fixedCostMovementReplacement",
        fill.value.fixedCostMovementReplacement,
      ),
      ...optionalProperty(
        "controlledVerticalSuspensionMovement",
        fill.value.controlledVerticalSuspensionMovement,
      ),
    },
  };
}

function isOrdinaryTurnMovement(mode: BattleMovementParseMode): boolean {
  return (
    mode.kind === "turnMovement" ||
    (mode.kind === "budgetedMovement" && mode.spendsTurnMovement)
  );
}

function movementSpendsTurnMovement(mode: BattleMovementParseMode): boolean {
  return mode.kind === "budgetedMovement"
    ? mode.spendsTurnMovement
    : mode.kind !== "brutalStrikeForcefulBlow" && mode.kind !== "rollOfBarrier";
}

/**
 * The path cut after each 5 feet for which an area hurts the mover, and after
 * each for which one hurts the creature that it takes along.
 *
 * SRD 5.2.1 spells.md, "Spike Growth": "it takes 2d4 Piercing damage for every 5
 * feet it travels." The table says how far the path goes in each area, and not
 * where: its feet count from the first ones in an area's Difficult Terrain, area
 * by area in the table's order. The creature taken along travels beside the
 * mover, so its first 5 feet in an area go with the mover's first, and any that
 * the mover has none for come at the end.
 */
function movementLegs(
  state: BattleState,
  mover: BattleCreatureState,
  value: BattleMovementFillValue,
  mode: BattleMovementParseMode,
  movementCostFeet: MovementFeet,
): readonly BattleMovementLeg[] {
  const moverHurts = hurtsForEvery5Feet(
    state,
    mover.combatantId,
    value.areaDifficultTerrain?.sources ?? [],
  );
  const carriedHurts = hurtsForEvery5Feet(
    state,
    value.carriedCreaturePlacement?.combatantId ?? mover.combatantId,
    carriedCreatureCrossedAreas(value),
  ).map(({ hurt }) => hurt);
  // The Jump spell's jump costs its 10 feet however far it goes, and a barrier
  // carries whom it encloses: neither pays for each foot.
  const paidAtOnce =
    mode.kind === "fixedCostMovementReplacement" ||
    mode.kind === "rollOfBarrier";
  const stops = [
    ...moverHurts.map(({ hurt, areaFoot }, index) => ({
      foot: pathFootAtAreaFoot(value.path, areaFoot),
      hurts: [hurt, ...carriedHurts.slice(index, index + 1)],
    })),
    {
      foot: Number.POSITIVE_INFINITY,
      hurts: carriedHurts.slice(moverHurts.length),
    },
  ];
  return stops.flatMap(({ foot, hurts }, index) => {
    const path = paidAtOnce
      ? []
      : pathBetweenFeet(value.path, stops[index - 1]?.foot ?? 0, foot);
    const costFeet = paidAtOnce
      ? movementFeet(index === 0 ? Number(movementCostFeet) : 0)
      : pathCostNowFeet(state, mover, value, path, "difficult");
    return Number(costFeet) > 0 || hurts.length > 0
      ? [{ costFeet, path, hurts }]
      : [];
  });
}

/** Every damage that these areas deal to a creature that goes this far in them. */
function hurtsForEvery5Feet(
  state: BattleState,
  targetId: CombatantId,
  sources: BattleAreaDifficultTerrainMovementFact["sources"],
): readonly { readonly hurt: BattleMovementHurt; readonly areaFoot: number }[] {
  let areaFeetBefore = 0;
  return sources.flatMap((source) => {
    if (source.kind !== "areaMovementDistanceDamage") return [];
    const effect = areaMovementDistanceDamageEffectFor(state, source);
    if (effect === undefined) return [];
    const startsAt = areaFeetBefore;
    areaFeetBefore += Number(source.damageDistanceFeet);
    const everyFeet = Number(effect.damagePerFeet);
    return Array.from(
      { length: Math.floor(Number(source.damageDistanceFeet) / everyFeet) },
      (_, index) => ({
        areaFoot: startsAt + (index + 1) * everyFeet,
        hurt: {
          targetId,
          effectRef: source.effectRef,
          travelledFeet: movementFeet((index + 1) * everyFeet),
        },
      }),
    );
  });
}

/** Why the table's route is one the mover can't take, or carry another on. */
function movementRouteIssue(
  state: BattleState,
  moverId: CombatantId,
  mode: BattleMovementParseMode,
  value: BattleMovementFillValue,
  distanceFeet: MovementFeet,
): string | null {
  return (
    movementFrightenedIssue(state, moverId, mode, value) ??
    carriedCreaturePlacementIssue(state, moverId, mode, value, distanceFeet)
  );
}

function movementFrightenedIssue(
  state: BattleState,
  moverId: CombatantId,
  mode: BattleMovementParseMode,
  value: BattleMovementFillValueCommon,
): string | null {
  const limit: FrightenedRouteLimit = ("frightenedLimit" in mode
    ? mode.frightenedLimit
    : undefined) ?? { kind: "check" };
  return limit.kind === "answered"
    ? null
    : frightenedSourceApproachIssue({
        state,
        moverId,
        facts: value.frightenedSourceApproaches,
        fleesFromId: limit.fleesFromId,
      });
}

/** The table's reports as threats, each checked against the battle. */
function movementOpportunityThreats(
  state: BattleState,
  moverId: CombatantId,
  reports: readonly BattleOpportunityAttackThreatReport[],
): ReturnType<typeof validateMovementOpportunityThreats> {
  const reported = opportunityAttackThreatsForReports(state, moverId, reports);
  return reported.tag === "invalid"
    ? reported
    : validateMovementOpportunityThreats(state, moverId, reported.threats);
}

function validateMovementOpportunityThreats(
  state: BattleState,
  moverId: CombatantId,
  threats: readonly BattleOpportunityAttackThreat[],
):
  | {
      readonly tag: "ok";
      readonly threats: readonly BattleOpportunityAttackThreat[];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const seen = new Set<string>();
  for (const threat of threats) {
    const reactorId = threat.reactorId;
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (reactorId === moverId) {
      return {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threat cannot name the mover as reactor.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!state.combatants.has(reactorId)) {
      return {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threat references an unknown combatant.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const attack = attackActionOptionsForActor(state, reactorId).find(
      (option) =>
        interruptAttackExecutionSelectionMatchesOption(threat, option),
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (attack === undefined) {
      return {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threat references an unknown attack option.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    const attackIssue = opportunityAttackThreatAttackIssue(
      state,
      moverId,
      reactorId,
      threat,
      attack,
    );
    if (attackIssue !== null) {
      return {
        tag: "invalid",
        message: attackIssue,
      };
    }
    /* v8 ignore stop -- @preserve */
    const threatKey = opportunityAttackThreatIdentityKey(reactorId, threat);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (seen.has(threatKey)) {
      return {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threats repeat an attack: name each reach of a creature that the route leaves once.",
      };
    }
    /* v8 ignore stop -- @preserve */
    seen.add(threatKey);
  }
  return { tag: "ok", threats };
}

function carriedCreaturePlacementIssue(
  state: BattleState,
  moverId: CombatantId,
  mode: BattleMovementParseMode,
  fill: BattleMovementFillValue,
  distanceFeet: MovementFeet,
): string | null {
  const placement = fill.carriedCreaturePlacement;
  const carry =
    distanceFeet > 0 ? activeStepOfTheWindCarry(state, moverId) : undefined;
  if (carry === undefined) {
    return placement === undefined
      ? null
      : "Movement has no active carried creature placement.";
  }
  if (mode.kind !== "turnMovement" || !ordinaryCarryRoute(fill))
    return "This Movement route does not admit a carried creature placement.";
  if (!placementMatchesCarry(placement, carry))
    return "Movement requires the active carried creature's destination and area crossing evidence.";
  return placement.areaCrossing === "none"
    ? null
    : carriedCreatureCrossingIssue(
        state,
        placement.areaCrossing.sources,
        distanceFeet,
      );
}

function placementMatchesCarry(
  placement: BattleMovementFillValue["carriedCreaturePlacement"],
  carry: NonNullable<ReturnType<typeof activeStepOfTheWindCarry>>,
): placement is NonNullable<
  BattleMovementFillValue["carriedCreaturePlacement"]
> {
  return (
    placement?.combatantId === carry.carriedCreatureId &&
    placement.sourceProcedureRef === carry.sourceProcedureRef
  );
}

function ordinaryCarryRoute(
  movement: Pick<
    BattleResolvedMovement,
    | "fixedCostMovementReplacement"
    | "controlledVerticalSuspensionMovement"
    | "acrobaticMovement"
  >,
): boolean {
  return (
    movement.fixedCostMovementReplacement === undefined &&
    movement.controlledVerticalSuspensionMovement === undefined &&
    movement.acrobaticMovement?.paths.includes("alongVerticalSurface") !== true
  );
}

function carriedCreatureCrossingIssue(
  state: BattleState,
  sources: readonly Extract<
    BattleAreaDifficultTerrainSource,
    {
      readonly kind: "areaMovementDistanceDamage";
    }
  >[],
  distanceFeet: MovementFeet,
): string | null {
  const seen = new Set<BattleEffectExecutionRef>();
  for (const source of sources) {
    if (
      source.damageDistanceFeet <= 0 ||
      source.damageDistanceFeet > distanceFeet ||
      seen.has(source.effectRef) ||
      areaMovementDistanceDamageEffectFor(state, source) === undefined
    )
      return "Carried creature crossing requires a distinct live area and distance within this Move.";
    seen.add(source.effectRef);
  }
  return null;
}

function opportunityAttackThreatAttackIssue(
  state: BattleState,
  moverId: CombatantId,
  reactorId: CombatantId,
  threat: BattleOpportunityAttackThreat,
  attack: BoundSupportedAttackActionOption,
): string | null {
  if (attackTargetConstraint(attack).kind !== "meleeReach") {
    return "Movement Opportunity Attack threat must name a melee attack option.";
  }
  const distanceFact: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "attackTargetDistance" }
  > = {
    kind: "attackTargetDistance",
    actorId: reactorId,
    targetId: moverId,
    ...attackExecutionSelectionForOption(attack),
    distanceFeet: threat.distanceFeet,
    ...optionalProperty("cover", threat.cover),
  };
  return attackTargetIsLegal(state, reactorId, moverId, attack, [distanceFact])
    ? null
    : "Movement Opportunity Attack threat distance is outside the selected attack's reach, or the mover has Total Cover from the reactor.";
}

function opportunityAttackThreatIdentityKey(
  reactorId: CombatantId,
  selection: BattleInterruptAttackExecutionSelection,
): string {
  return JSON.stringify([reactorId, attackExecutionSelectionKey(selection)]);
}

type AreaMovementDistanceDamageEffect = BoundAreaMovementDistanceDamageEffect;

type AreaMovementDistanceDamageRequest = {
  readonly targetId: CombatantId;
  readonly effect: AreaMovementDistanceDamageEffect;
  /** The feet that this damage is for, as far as the creature is in the area. */
  readonly travelledFeet: MovementFeet;
  /** The questions that the movement has asked and that are answered. */
  readonly answeredHoleIds: readonly BattleHoleId[];
};

function areaMovementDistanceDamageEffectFor(
  state: BattleState,
  source: Extract<
    BattleAreaDifficultTerrainSource,
    { readonly kind: "areaMovementDistanceDamage" }
  >,
): AreaMovementDistanceDamageEffect | undefined {
  const combatant = state.combatants.get(source.sourceCombatantId);
  const effect = combatant?.activeEffects.find(
    (candidate) => candidate.effectRef === source.effectRef,
  );
  return effect?.kind === "areaMovementDistanceDamage" &&
    effect.sourceCombatantId === source.sourceCombatantId &&
    effect.sourceProcedureRef === source.sourceProcedureRef &&
    effect.areaId === source.areaId
    ? boundAreaMovementDistanceDamageEffect(state, effect)
    : undefined;
}

/** What the area deals now, or nothing once it is over. */
function areaMovementDistanceDamageRequest(
  state: BattleState,
  movement: BattleResolvedMovement,
  { targetId, effectRef, travelledFeet }: BattleMovementHurt,
): AreaMovementDistanceDamageRequest | undefined {
  const sources =
    targetId === movement.moverId
      ? movement.areaDifficultTerrain?.sources
      : carriedCreatureCrossedAreas(movement);
  const source = sources?.find(
    (candidate) => candidate.effectRef === effectRef,
  );
  if (source?.kind !== "areaMovementDistanceDamage") return undefined;
  const effect = areaMovementDistanceDamageEffectFor(state, source);
  return (
    effect && {
      targetId,
      effect,
      travelledFeet,
      answeredHoleIds: movement.answeredHoleIds,
    }
  );
}

/** The damaging areas that the creature taken along is carried through. */
function carriedCreatureCrossedAreas({
  carriedCreaturePlacement,
}: Pick<
  BattleResolvedMovement,
  "carriedCreaturePlacement"
>): BattleAreaDifficultTerrainMovementFact["sources"] {
  const crossing = carriedCreaturePlacement?.areaCrossing ?? "none";
  return crossing === "none" ? [] : crossing.sources;
}

function areaMovementDistanceDamageRoll(
  request: AreaMovementDistanceDamageRequest,
): LaterSpellDamageRoll {
  return {
    source: request.effect,
    damage: request.effect.damage,
    targetIds: [request.targetId],
  };
}

function areaMovementDistanceDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  request: AreaMovementDistanceDamageRequest,
): BattleAreaMovementDistanceDamageRollHole {
  const feet = `battle:area-movement-distance-damage-movement-damage:${targetId}:${request.effect.effectRef}:${request.travelledFeet}`;
  // Another way of one flight counts its feet in the area from the start again.
  const ways = request.answeredHoleIds.filter(
    (answered) => answered === feet || answered.startsWith(`${feet}:way:`),
  ).length;
  const key = ways === 0 ? feet : `${feet}:way:${ways + 1}`;
  return laterSpellDamageRollHole<BattleAreaMovementDistanceDamageRollHole>(
    state,
    areaMovementDistanceDamageRoll(request),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: "Movement damage",
      areaMovementDistanceDamage: {
        targetId,
        effectRef: request.effect.effectRef,
        sourceProcedureRef: request.effect.sourceProcedureRef,
        sourceCombatantId: request.effect.sourceCombatantId,
        areaId: request.effect.areaId,
        distanceFeet: movementFeet(Number(request.effect.damagePerFeet)),
        damage: request.effect.damage,
      },
      critical: false,
    },
  );
}

function validateAreaMovementDistanceDamageRoll(
  state: BattleState,
  request: AreaMovementDistanceDamageRequest,
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  hole: BattleAreaMovementDistanceDamageRollHole,
): string | null {
  /* v8 ignore start -- @preserve -- The selected Movement damage hole is the only hole admitted for this fill. */
  if (fill.holeId !== hole.holeId) {
    return "area movement-distance damage movement damage must use the selected damage hole.";
  }
  /* v8 ignore stop -- @preserve */
  return laterSpellDamageRollIssue(
    state,
    areaMovementDistanceDamageRoll(request),
    fill,
  );
}

function areaMovementDistanceDamage(
  state: BattleState,
  target: BattleCreatureState,
  request: AreaMovementDistanceDamageRequest,
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  reductionRolls: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[],
): LoweredDamageTaken {
  return laterSpellDamage({
    state,
    target,
    damageRoll: areaMovementDistanceDamageRoll(request),
    fill,
    reductionRolls,
  });
}

/**
 * Why a move's area damage dice are wrong, or the die of the creature's
 * Resistance spell to ask before the damage (spells.md:4632). When the die is
 * answered, it is given back to use up.
 */
function checkAreaMovementDistanceDamage(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly nextState: BattleState;
  readonly target: BattleCreatureState;
  readonly request: AreaMovementDistanceDamageRequest;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly damageHole: BattleAreaMovementDistanceDamageRollHole;
  readonly unconsumedFills: readonly BattleFill[];
}):
  | {
      readonly tag: "result";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" | "needsHoles" }
      >;
    }
  | {
      readonly tag: "ok";
      readonly reductionRolls: readonly Extract<
        BattleFill,
        { readonly kind: "rolledDice" }
      >[];
    } {
  const issue = validateAreaMovementDistanceDamageRoll(
    input.nextState,
    input.request,
    input.damageFill,
    input.damageHole,
  );
  if (issue !== null)
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", issue),
    };
  const step = laterSpellDamageReductionStep({
    state: input.nextState,
    target: input.target,
    damageRoll: areaMovementDistanceDamageRoll(input.request),
    fill: input.damageFill,
    fills: input.unconsumedFills,
  });
  if (step.tag === "needsHole")
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [step.hole]),
    };
  if (step.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", step.issue),
    };
  const answered = new Set(step.holes.map((hole) => hole.holeId));
  return {
    tag: "ok",
    reductionRolls: spellDamageReductionRolls(input.unconsumedFills)
      .filter((fill) => answered.has(fill.holeId))
      .slice(0, 1),
  };
}

/** The first fill for each hole that no earlier damage has consumed. */
function unconsumedMovementFills<Fill extends BattleFill>(
  fills: readonly Fill[],
  consumedFills: ReadonlySet<BattleFill>,
): readonly Fill[] {
  const unconsumed = fills.filter((fill) => !consumedFills.has(fill));
  return unconsumed.filter(
    ({ holeId }, index) =>
      unconsumed.findIndex((fill) => fill.holeId === holeId) === index,
  );
}

/** The fills that no damage has used. One given twice is left over once. */
function fillsLeftOver(
  fills: readonly BattleFill[],
  consumedFills: ReadonlySet<BattleFill>,
): readonly BattleFill[] {
  const used = new Set(consumedFills);
  return fills.filter((fill) => !used.delete(fill));
}

type MovementDamage = {
  /** The battle to give back with a question, as it was before the answers. */
  readonly state: BattleState;
  /** The battle that the damage falls on. */
  readonly damagedState: BattleState;
  readonly subject: BattleSubject;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageHoleId: BattleHoleId;
  /** The fills that this move's damage has used, which each damage adds to. */
  readonly consumedFills: Set<BattleFill>;
};

type MovementDamagePending = Extract<
  BattleResolutionResult,
  { readonly tag: "invalid" | "needsHoles" }
>;

/** The saves that one damage of the move repeats against lasting conditions. */
function movementDamageRepeatSave(
  {
    state,
    damagedState,
    subject,
    target,
    damageAmount,
    damageHoleId,
    consumedFills,
  }: MovementDamage,
  extraFills: readonly BattleFill[],
):
  | {
      readonly tag: "answered";
      readonly context: Extract<
        ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
        { readonly tag: "ok" }
      >["context"];
    }
  | MovementDamagePending {
  const saves = resolveSaveGatedConditionDamageRepeatSave({
    state: damagedState,
    target,
    damageAmount,
    fills: extraFills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome" && !consumedFills.has(fill),
    ),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: damageHoleId,
      targetId: target.combatantId,
    }),
  });
  if (saves.tag === "invalid")
    return invalidResult(state, "invalidFill", saves.message);
  if (saves.tag === "needsHoles")
    return needsHolesResult(state, subject, saves.missingHoles);
  for (const fill of saves.context.fills) consumedFills.add(fill);
  return { tag: "answered", context: saves.context };
}

/**
 * A question of one damage of the movement. Each 5 feet can ask it again, so it
 * is named after the damage that it belongs to.
 */
function movementDamageHoleKey(
  hole: Pick<BattleHole, "holeId">,
  damageHoleId: BattleHoleId,
) {
  const key = `${hole.holeId}:${damageHoleId}`;
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

/** The Concentration saves that one damage of the move asks for. */
function movementDamageConcentration(
  {
    state,
    damagedState,
    subject,
    target,
    damageAmount,
    damageHoleId,
    consumedFills,
  }: MovementDamage,
  concentrationFills: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[],
):
  | { readonly tag: "answered"; readonly answers: DamageConcentrationAnswers }
  | MovementDamagePending {
  const fills = unconsumedMovementFills(concentrationFills, consumedFills);
  const concentration = damageLifecycleConcentrationAnswers({
    state: damagedState,
    target,
    damageAmount,
    fills,
    holeOf: (hole) => ({
      ...hole,
      ...movementDamageHoleKey(hole, damageHoleId),
    }),
  });
  /* v8 ignore start -- @preserve -- Internal invariant: unconsumedMovementFills keeps one fill for each hole. */
  if (concentration.tag === "duplicateFill") {
    return invalidResult(
      state,
      "invalidFill",
      "Move received duplicate Concentration fills for movement damage.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (concentration.tag === "needsHoles") {
    return needsHolesResult(state, subject, concentration.holes);
  }
  for (const fill of fills) {
    if (concentration.holeIds.includes(fill.holeId)) consumedFills.add(fill);
  }
  return { tag: "answered", answers: concentration.answers };
}

function movementDamageDispositionHole(
  damage: Parameters<typeof zeroHitPointReplacementDispositionHole>[0],
  damageHoleId: BattleHoleId,
) {
  const hole = zeroHitPointReplacementDispositionHole(damage);
  return hole && { ...hole, ...movementDamageHoleKey(hole, damageHoleId) };
}

/** What the mover, and whoever shares the damage, choose for a drop to 0. */
function movementDamageDispositions(
  {
    state,
    damagedState,
    subject,
    target,
    damageAmount,
    damageHoleId,
    consumedFills,
  }: MovementDamage,
  damageSourceId: CombatantId,
  dispositionFills: readonly Extract<
    BattleFill,
    { readonly kind: "attackDamageDisposition" }
  >[],
):
  | {
      readonly tag: "answered";
      readonly answers: Pick<
        BattleHitPointDamageApplication,
        "damageDisposition" | "sharedDamageDispositions"
      >;
    }
  | MovementDamagePending {
  const hole = movementDamageDispositionHole(
    {
      state: damagedState,
      damageSourceId,
      target,
      damageAmount,
    },
    damageHoleId,
  );
  const holes = hole === null ? [] : [hole];
  const fills = unconsumedMovementFills(dispositionFills, consumedFills).filter(
    ({ holeId }) => holeId === hole?.holeId,
  );
  const issue = damageDispositionFillsValidation({ holes, fills });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (issue !== null) return invalidResult(state, "invalidFill", issue);
  /* v8 ignore stop -- @preserve */
  if (hole !== null && fills.length === 0) {
    return needsHolesResult(state, subject, [hole]);
  }
  const shared = checkSharedDamageDispositions({
    state: damagedState,
    target,
    damageAmount,
    damageEventHoleId: damageHoleId,
    fills: dispositionFills,
  });
  if (shared.tag === "invalid") {
    return invalidResult(state, "invalidFill", shared.message);
  }
  if (shared.tag === "needsHoles") {
    return needsHolesResult(state, subject, shared.holes);
  }
  for (const fill of [...fills, ...shared.fills]) consumedFills.add(fill);
  return {
    tag: "answered",
    answers: {
      damageDisposition: damageDispositionForTarget(
        holes,
        fills,
        target.combatantId,
      ),
      sharedDamageDispositions: shared.dispositions,
    },
  };
}

type MovementEffectsInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly movement: BattleResolvedMovement;
  readonly extraFills: readonly BattleFill[];
};

type AppliedMovementDamage = ReturnType<
  typeof applyPreparedSlotSpellDamageWithResult
>;

/** Damage whose every answer is in, not applied yet. */
type PreparedMovementDamage = {
  readonly state: BattleState;
  readonly request: MoveDamageRequest;
  readonly apply: () => AppliedMovementDamage;
};

/** Where a movement is, with the damage that its last leg still owes. */
type MovementPosition = {
  readonly state: BattleState;
  readonly movement: BattleResolvedMovement;
  readonly owedHurts: readonly BattleMovementHurt[];
};

/** How far a movement gets without a question: to its next damage, or its end. */
type MovementProgress = MovementPosition &
  (
    | { readonly tag: "damage"; readonly damage: PreparedMovementDamage }
    | { readonly tag: "over" }
  );

function walkToNextDamage(
  input: MovementEffectsInput,
  from: MovementPosition,
  consumedFills: Set<BattleFill>,
): MovementProgress | MovementDamagePending {
  let position = from;
  for (;;) {
    const { state, movement } = position;
    const [hurt, ...owedHurts] = position.owedHurts;
    if (hurt === undefined) {
      const walked = walkNextMovementLeg(state, movement);
      if (walked === null) return { tag: "over", ...position };
      position = {
        state: walked.state,
        movement: walked.movement,
        owedHurts: walked.hurts,
      };
      continue;
    }
    position = { state, movement, owedHurts };
    const request = areaMovementDistanceDamageRequest(state, movement, hurt);
    const target = state.combatants.get(hurt.targetId);
    if (request === undefined || target === undefined) continue;
    const answered = answeredMovementDamage(input, {
      nextState: state,
      target,
      request,
      consumedFills,
    });
    return answered.tag === "answered"
      ? { tag: "damage", ...position, damage: answered.damage }
      : answered;
  }
}

/** One damage of the movement with all its answers, or the next question. */
function answeredMovementDamage(
  input: MovementEffectsInput,
  {
    nextState,
    target,
    request,
    consumedFills,
  }: {
    readonly nextState: BattleState;
    readonly target: BattleCreatureState;
    readonly request: AreaMovementDistanceDamageRequest;
    readonly consumedFills: Set<BattleFill>;
  },
):
  | { readonly tag: "answered"; readonly damage: PreparedMovementDamage }
  | MovementDamagePending {
  const { state, subject, extraFills } = input;
  const damageHole = areaMovementDistanceDamageRollHole(
    nextState,
    request.targetId,
    request,
  );
  const damageFill = rolledDiceFillForHole(
    extraFills.filter(
      (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
        fill.kind === "rolledDice" && !consumedFills.has(fill),
    ),
    damageHole,
  );
  if (damageFill === undefined) {
    return needsHolesResult(state, subject, [damageHole]);
  }
  consumedFills.add(damageFill);
  const checked = checkAreaMovementDistanceDamage({
    state,
    subject,
    nextState,
    target,
    request,
    damageFill,
    damageHole,
    unconsumedFills: extraFills.filter((fill) => !consumedFills.has(fill)),
  });
  if (checked.tag === "result") return checked.result;
  checked.reductionRolls.forEach((fill) => consumedFills.add(fill));

  const damage = areaMovementDistanceDamage(
    nextState,
    target,
    request,
    damageFill,
    checked.reductionRolls,
  );
  const movementDamage = {
    state,
    damagedState: nextState,
    subject,
    target,
    damageAmount: damage.damageAmount,
    damageHoleId: damageHole.holeId,
    consumedFills,
  };
  const repeatSave = movementDamageRepeatSave(movementDamage, extraFills);
  if (repeatSave.tag !== "answered") return repeatSave;
  const concentration = movementDamageConcentration(
    movementDamage,
    extraFills.filter(
      (
        fill,
      ): fill is Extract<
        BattleFill,
        { readonly kind: "concentrationSavingThrow" }
      > => fill.kind === "concentrationSavingThrow",
    ),
  );
  if (concentration.tag !== "answered") return concentration;
  const damageSourceId = request.effect.sourceCombatantId;
  const dispositions = movementDamageDispositions(
    movementDamage,
    damageSourceId,
    extraFills.filter(
      (
        fill,
      ): fill is Extract<
        BattleFill,
        { readonly kind: "attackDamageDisposition" }
      > => fill.kind === "attackDamageDisposition",
    ),
  );
  if (dispositions.tag !== "answered") return dispositions;
  return {
    tag: "answered",
    damage: preparedMovementDamage({
      state: nextState,
      request,
      damage,
      damageFill,
      context: {
        damageSourceId,
        ...concentration.answers,
        ...dispositions.answers,
        saveGatedConditionDamageRepeatSave: repeatSave.context,
        spatialFacts: [],
      },
    }),
  };
}

function preparedMovementDamage(input: {
  readonly state: BattleState;
  readonly request: AreaMovementDistanceDamageRequest;
  readonly damage: LoweredDamageTaken;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly context: Parameters<
    typeof applyPreparedSlotSpellDamageWithResult
  >[3];
}): PreparedMovementDamage {
  const { state, request, damage, context, damageFill } = input;
  const { targetId } = request;
  return {
    state,
    request: {
      sourceId: request.effect.sourceCombatantId,
      targetId,
      amount: toDamageAmount(damage.damageAmount),
    },
    apply() {
      const applied = applyPreparedSlotSpellDamageWithResult(
        state,
        targetId,
        damage,
        context,
      );
      return {
        ...applied,
        state: stateWithLaterSpellDamageRollAbilityModifierUses(
          applied.state,
          request.effect,
          damageFill,
        ),
      };
    },
  };
}

/**
 * A second fill for a question of the movement's damage still belongs to that
 * damage, even though its kind is shared with other procedures.
 */
function repeatedFillIssue(
  state: BattleState,
  remainingFills: readonly BattleFill[],
  consumedFills: ReadonlySet<BattleFill>,
) {
  const consumedHoleIds = new Set(
    [...consumedFills].map((fill) => fill.holeId),
  );
  return remainingFills.some((fill) => consumedHoleIds.has(fill.holeId))
    ? invalidResult(
        state,
        "invalidFill",
        "Move received a fill that does not match a pending area movement-distance damage movement damage hole.",
      )
    : undefined;
}

type Walk = Extract<
  BattleInterruptedProcedure,
  { readonly kind: "movement" }
>["movement"];

type MoveAfterMovement = {
  readonly state: BattleState;
  /** The battle to give back with a question, when the walk's step has changed it. */
  readonly before?: BattleState;
  readonly subject: BattleSubject;
  readonly movement: Walk;
  readonly remainingFills: readonly BattleFill[];
  /** For the Opportunity Attacks at another way of the same flight. */
  readonly battleObserverSenses?: BattleObserverSenses | undefined;
};

/** A walk that is over: made to its end, or cut short with legs still to walk. */
export type EndedWalk = {
  readonly before: BattleState;
  readonly state: BattleState;
  readonly movement: BattleResolvedMovement;
  readonly completion: BattleMovementCompletion | undefined;
  readonly remainingFills: readonly BattleFill[];
};

/** What the step that the walk belongs to still does once the walk is over. */
export type AfterWalk = (walk: EndedWalk) => BattleResolutionResult;

/**
 * Makes a movement from where it is: walks to its next damage, deals it, lets a
 * Reaction answer it, and goes on. SRD 5.2.1 playing-the-game.md, "Reactions": a
 * Reaction "takes place immediately after its trigger", so before the next feet.
 */
export function resolveMoveAfterMovement({
  moveDamageRoute,
  before,
  afterWalk,
  ...started
}: MoveAfterMovement & {
  readonly moveDamageRoute: MoveDamageRoute;
  readonly afterWalk?: AfterWalk | undefined;
}): BattleResolutionResult {
  const callee = moveDamageRoute.selected?.callee;
  const move = { ...started, state: before ?? started.state };
  const { walk, completion } = walkAndItsCompletion(move.movement);
  const finish =
    afterWalk ?? endWithTheWalk(move.subject, move.battleObserverSenses);
  const input = { ...move, movement: walk, extraFills: move.remainingFills };
  const consumedFills = new Set<BattleFill>();
  const withAnswers = (movement: BattleResolvedMovement) => ({
    ...movement,
    answeredHoleIds: [
      ...walk.answeredHoleIds,
      ...[...consumedFills].map(({ holeId: answered }) => answered),
    ],
  });
  const goOnFrom = (
    position: MovementPosition,
    calleeHasActed: boolean,
  ): BattleResolutionResult => {
    const progress = walkToNextDamage(input, position, consumedFills);
    if (progress.tag === "needsHoles" || progress.tag === "invalid")
      return progress;
    const { movement, owedHurts } = progress;
    const remainingFills = fillsLeftOver(move.remainingFills, consumedFills);
    if (progress.tag === "over")
      return (
        repeatedFillIssue(move.state, remainingFills, consumedFills) ??
        finish({
          before: move.state,
          state: progress.state,
          movement: withAnswers(movement),
          completion,
          remainingFills,
        })
      );
    const respond = ({
      state,
      damageResult,
    }: AppliedMovementDamage): BattleResolutionResult => {
      const damaged = { state, movement: withAnswers(movement), owedHurts };
      return (
        openMoveDamageResponse(
          { ...move, movement: walk, remainingFills },
          damaged,
          damageResult,
          completion,
          afterWalk !== undefined || completion?.kind === "afterDamageSequence",
        ) ?? goOnFrom(damaged, true)
      );
    };
    if (callee === undefined) return respond(progress.damage.apply());
    // A Move is admitted with one damage at most. Losing another one would be silent.
    if (calleeHasActed) return refusedMoveDamage(move.state);
    return (
      remainingMoveFillIssue(move.state, remainingFills) ??
      settlePreparedMoveDamage(move.state, progress.damage, callee, respond)
    );
  };
  return goOnFrom(
    { state: started.state, movement: walk, owedHurts: [] },
    false,
  );
}

function walkAndItsCompletion(movement: Walk): {
  readonly walk: BattleResolvedMovement;
  readonly completion: BattleMovementCompletion | undefined;
} {
  if (!("completion" in movement))
    return { walk: movement, completion: undefined };
  const { completion, ...walk } = movement;
  return { walk, completion };
}

function walkWithCompletion(
  walk: BattleResolvedMovement,
  completion: BattleMovementCompletion | undefined,
): Walk {
  if (completion === undefined) return walk;
  return Match.value(completion).pipe(
    Match.discriminatorsExhaustive("kind")({
      afterDamageSequence: (kept) => ({ ...walk, completion: kept }),
      bonusActionHealingMovement: (kept) => ({ ...walk, completion: kept }),
      compelledApproach: (kept) => ({ ...walk, completion: kept }),
    }),
  );
}

type FlightAfterDamage = EndedWalk & {
  readonly completion: BattleMovementBeforeAfterDamage["completion"];
};

/** The Reactions to the damage that came before the flight, now that it is over. */
function answersToDamageBefore(
  subject: BattleSubject,
  { before, completion, ...walk }: FlightAfterDamage,
): BattleResolutionResult {
  const { kind: _afterTheWalk, ...damageBefore } = completion;
  const walked = settledMoveResult({ state: before, movementEffects: walk });
  return walked.tag !== "resolved"
    ? walked
    : openAfterDamageSequenceInterruptWindow({
        ...damageBefore,
        state: walked.state,
        subject,
        ...optionalProperty("completedMovement", walked.movements?.[0]),
        handledInterruptTrigger: undefined,
      });
}

/**
 * Goes on with a flight that a spell compels, once a way of it is over. A
 * creature that was stopped on the way is asked for another one if it can still
 * move (ASSUMPTIONS A160, A190).
 */
function goOnFleeing(
  subject: BattleSubject,
  battleObserverSenses: BattleObserverSenses | undefined,
  flight: FlightAfterDamage,
): BattleResolutionResult {
  const { before, state, movement, completion } = flight;
  const fleesFromId = flightSourceId(subject);
  const hole =
    movement.legs.length === 0
      ? null
      : anotherWayHole(state, movement, fleesFromId, battleObserverSenses);
  if (hole === null) return answersToDamageBefore(subject, flight);
  const way = flight.remainingFills.find((fill) => fill.holeId === hole.holeId);
  const remainingFills = flight.remainingFills.filter((fill) => fill !== way);
  if (way === undefined)
    return (
      remainingMoveFillIssue(before, remainingFills) ??
      needsHolesResult(before, subject, [hole])
    );
  if (way.kind === "notTaken")
    return answersToDamageBefore(subject, { ...flight, remainingFills });
  const chosen = anotherWayOfFlight(state, movement, hole, way, fleesFromId);
  if (chosen.tag === "invalid")
    return invalidResult(before, "invalidFill", chosen.message);
  return startAnotherWay({
    before,
    state,
    subject,
    movement: { ...chosen.movement, completion },
    remainingFills,
    battleObserverSenses,
  });
}

/** The Opportunity Attacks that the way provokes, and then its first feet. */
function startAnotherWay(
  move: MoveAfterMovement & {
    readonly before: BattleState;
    readonly movement: BattleMovementBeforeAfterDamage;
  },
): BattleResolutionResult {
  const { before, state, subject, movement } = move;
  const window = openOpportunityAttackWindow({
    state: before,
    windowState: state,
    movement,
    continuation: { kind: "movement", subject, movement },
    battleObserverSenses: move.battleObserverSenses,
    handledInterruptTrigger: undefined,
  });
  return window === null
    ? resolveMoveAfterMovement({
        ...move,
        moveDamageRoute: MoveDamageRoute.native,
      })
    : (remainingMoveFillIssue(before, move.remainingFills) ?? window);
}

/** The chosen way, with the feet of the flight before it as walked already. */
function anotherWayOfFlight(
  state: BattleState,
  before: BattleResolvedMovement,
  hole: BattleMovementHole,
  way: BattleFill,
  fleesFromId: CombatantId,
): ReturnType<typeof parseBattleMovement> {
  /* v8 ignore start -- @preserve -- Malformed resolution input: only a movement answers the question for another way. */
  if (way.kind !== "movement")
    return { tag: "invalid", message: "Another way needs a Movement fill." };
  /* v8 ignore stop -- @preserve */
  const parsed = parseBattleMovement(state, before.moverId, way, {
    kind: "budgetedMovement",
    movementBudgetFeet:
      hole.speedKinds.find(({ kind }) => kind === way.value.speedKind)
        ?.movementBudgetFeet ?? movementFeet(0),
    spendsTurnMovement: false,
    frightenedLimit: { kind: "check", fleesFromId },
  });
  return parsed.tag === "invalid"
    ? parsed
    : {
        tag: "ok",
        movement: {
          ...parsed.movement,
          movementCostFeet: movementFeet(
            Number(parsed.movement.movementCostFeet) +
              Number(walkedMovementCostFeet(before)),
          ),
          answeredHoleIds: [...before.answeredHoleIds, hole.holeId],
        },
      };
}

/** The end of a step that is over with its walk and what the walk itself kept. */
const endWithTheWalk =
  (
    subject: BattleSubject,
    battleObserverSenses: BattleObserverSenses | undefined,
  ): AfterWalk =>
  ({ before, state, movement, completion, remainingFills }) => {
    if (completion?.kind === "afterDamageSequence")
      return goOnFleeing(subject, battleObserverSenses, {
        before,
        state,
        movement,
        completion,
        remainingFills,
      });
    const walked = settledMoveResult({
      state: before,
      movementEffects: { state, movement, remainingFills },
    });
    if (
      walked.tag !== "resolved" ||
      completion === undefined ||
      completion.kind === "compelledApproach"
    )
      return walked;
    const healed = finishBonusActionHealingMovement(
      walked.state,
      subject,
      completion,
    );
    return healed.tag === "resolved"
      ? { ...healed, ...optionalProperty("movements", walked.movements) }
      : healed;
  };

/** The end of a walk whose rest a Reaction on the way left impossible. */
export function resolveMoveCutShort({
  afterWalk,
  state,
  subject,
  movement,
  battleObserverSenses,
}: Omit<MoveAfterMovement, "remainingFills" | "before"> & {
  readonly afterWalk: AfterWalk | undefined;
}): BattleResolutionResult {
  const { walk, completion } = walkAndItsCompletion(movement);
  return (afterWalk ?? endWithTheWalk(subject, battleObserverSenses))({
    before: state,
    state,
    movement: walk,
    completion,
    remainingFills: [],
  });
}

/**
 * Whether the paused walk itself asks for its next answer. A question that keeps
 * its own place in the battle, like one at the end of the turn, does not.
 */
export function asksOfPausedWalk(
  result: BattleResolutionResult,
): result is Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> & {
  readonly frontier: { readonly kind: "holes" };
} {
  return (
    result.tag === "needsHoles" &&
    result.frontier.kind === "holes" &&
    result.checkpointBoundary === undefined
  );
}

/**
 * Whether a selected implementation can take all the damage that this path
 * deals: none, or one damage of a mover that takes no other creature along. A
 * creature dragged through a hazard travels there too, so by SRD 5.2.1 spells.md
 * "Spike Growth" it owes damage of its own, which the movement does not carry.
 */
function selectedMoveDamageCovers(
  movement: BattleResolvedMovement,
  path: Extract<BattleFill, { readonly kind: "movement" }>,
): boolean {
  const damages = movement.legs.flatMap(({ hurts }) => hurts).length;
  return (
    damages === 0 ||
    (damages === 1 &&
      movement.carriedCreaturePlacement === undefined &&
      !battleMovementPathDragsGrappledCreature(path.value))
  );
}

function refusedMoveDamage(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "The prepared Move damage application was refused.",
  );
}

type AppliedMoveDamage = AppliedNonHitDamage<
  CombatantId,
  BattleDamageResult["amount"],
  BattleState
>;

/**
 * Gives the damage to the callee, which gets stand-ins for the state and the
 * result. The host keeps the real ones, so nothing that the callee writes into
 * its own can reach the battle, and only an answer made here from the damage
 * applied here counts.
 */
function settlePreparedMoveDamage(
  initial: BattleState,
  prepared: PreparedMovementDamage,
  callee: MoveDamageCallee,
  /** Goes on with the Move once the damage and any Reaction to it are over. */
  respond: (applied: AppliedMovementDamage) => BattleResolutionResult,
): BattleResolutionResult {
  const heldState = new HeldByHost("state");
  const results = new Map<MoveDamageAnswer, BattleResolutionResult>();
  let asked = false;
  let applied: AppliedMoveDamage | undefined;
  const finish =
    (
      complete: (own: AppliedMoveDamage) => BattleResolutionResult,
    ): MoveDamageHost["respondToDamage"] =>
    ({ state, receipt }) => {
      const answer = new HeldByHost("result");
      if (
        applied !== undefined &&
        state === heldState &&
        sameMoveDamageReceipt(receipt, applied.receipt)
      )
        results.set(answer, complete(applied));
      return answer;
    };
  const answer = callee(
    { ...prepared.request },
    {
      applyOnce(request) {
        if (asked) return undefined;
        asked = true;
        applied = appliedMoveDamage(prepared, request);
        return applied && { state: heldState, receipt: { ...applied.receipt } };
      },
      withoutResponse: finish(({ state }) =>
        respond({ state, damageResult: undefined }),
      ),
      respondToDamage: finish(({ state, receipt }) =>
        respond({ state, damageResult: receipt }),
      ),
    },
  );
  return (
    (answer.tag === "resolved" ? results.get(answer.result) : undefined) ??
    refusedMoveDamage(initial)
  );
}

function appliedMoveDamage(
  prepared: PreparedMovementDamage,
  request: MoveDamageRequest,
): AppliedMoveDamage | undefined {
  if (!sameMoveDamageRequest(request, prepared.request)) return undefined;
  const { sourceId } = prepared.request;
  const { state, damageResult } = prepared.apply();
  return damageResult?.sourceId === sourceId
    ? { state, receipt: { ...damageResult, sourceId } }
    : undefined;
}

function sameMoveDamageRequest(
  one: MoveDamageRequest,
  other: MoveDamageRequest,
): boolean {
  return (
    one.sourceId === other.sourceId &&
    one.targetId === other.targetId &&
    one.amount === other.amount
  );
}

function sameMoveDamageReceipt(
  one: AppliedMoveDamage["receipt"],
  other: AppliedMoveDamage["receipt"],
): boolean {
  return sameMoveDamageRequest(one, other) && one.hpLoss === other.hpLoss;
}

function remainingMoveFillIssue(
  state: BattleState,
  fills: readonly BattleFill[],
) {
  return fills.length === 0
    ? undefined
    : invalidResult(
        state,
        "invalidFill",
        "Move only accepts Movement, area movement-distance damage damage, Concentration, and damage disposition fills.",
      );
}

/**
 * The Reaction window of one damage of the movement, or undefined when
 * nobody can react. The rest of the walk waits behind the window.
 */
function openMoveDamageResponse(
  { state: initial, subject, remainingFills }: MoveAfterMovement,
  position: MovementPosition,
  damageResult: BattleDamageResult | undefined,
  completion: BattleMovementCompletion | undefined,
  /** Whether the walk's step still has something to do once the walk is over. */
  stepGoesOn: boolean,
): BattleResolutionResult | undefined {
  const event = singleSourcedMovementDamageEvent(damageResult);
  if (event === undefined) return undefined;
  const { state } = position;
  const movement = movementWithOwedHurts(position);
  const window =
    movement.legs.length === 0 && !stepGoesOn
      ? openLastMoveDamageWindow(subject, state, movement, event, completion)
      : maybeOpenInterruptWindow(
          state,
          {
            trigger: "afterDamage",
            ...event,
            continuation: {
              kind: "movement",
              subject,
              movement: walkWithCompletion(movement, completion),
            },
          },
          undefined,
        );
  return window === null
    ? undefined
    : (remainingMoveFillIssue(initial, remainingFills) ?? window);
}

/** The window of the walk's last damage tells the table of the whole walk. */
function openLastMoveDamageWindow(
  subject: BattleSubject,
  state: BattleState,
  movement: BattleResolvedMovement,
  event: BattleAfterDamageEvent,
  completion: BattleMovementCompletion | undefined,
): BattleResolutionResult {
  const [completedMovement] = settledMoveOutcomes(state, movement) ?? [];
  return openAfterDamageSequenceInterruptWindow({
    state,
    subject,
    ...optionalProperty("completedMovement", completedMovement),
    ...(completion?.kind === "bonusActionHealingMovement"
      ? { completion }
      : {}),
    events: [event],
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

/**
 * The movement with the damage that its last feet still owe as a first leg that
 * is already travelled: a creature taken along is hurt by the mover's feet.
 */
function movementWithOwedHurts({
  movement,
  owedHurts,
}: MovementPosition): BattleResolvedMovement {
  return owedHurts.length === 0
    ? movement
    : {
        ...movement,
        legs: [
          {
            costFeet: movementFeet(0),
            path: [],
            hurts: owedHurts,
          },
          ...movement.legs,
        ],
      };
}

function singleSourcedMovementDamageEvent(
  damage: BattleDamageResult | undefined,
) {
  return damage?.sourceId === undefined || damage.amount <= 0
    ? undefined
    : {
        damageSourceId: damage.sourceId,
        damagedId: damage.targetId,
        damageAmount: damage.amount,
        damageResult: damage,
        reactionSpellTargetFacts: [],
      };
}

/**
 * The resolved result of a move whose movement effects have settled, with no
 * other fills left to answer.
 */
export function settledMoveResult(input: {
  readonly state: BattleState;
  readonly movementEffects: Pick<
    EndedWalk,
    "state" | "remainingFills" | "movement"
  >;
}): BattleResolutionResult {
  const { movementEffects } = input;
  /* v8 ignore start @preserve -- Malformed resolution input. */
  const issue = remainingMoveFillIssue(
    input.state,
    movementEffects.remainingFills,
  );
  if (issue) return issue;
  /* v8 ignore stop @preserve */
  return {
    tag: "resolved",
    state: movementEffects.state,
    snapshot: snapshotBattle(movementEffects.state),
    ...optionalProperty(
      "movements",
      settledMoveOutcomes(movementEffects.state, movementEffects.movement),
    ),
  };
}

/**
 * What the table is told of a movement, as far as it was made: nothing when the
 * creature stayed. The facts of the path are left out of a movement that was cut
 * short, since the table gave them for all of it.
 */
export function settledMoveOutcomes(
  state: BattleState,
  movement: BattleResolvedMovement,
): readonly [BattleMovementOutcome] | undefined {
  const { moverId } = movement;
  const walkedCostFeet = walkedMovementCostFeet(movement);
  if (walkedCostFeet <= 0) return undefined;
  if (movement.legs.length > 0)
    return [
      {
        moverId,
        speedKind: movement.speedKind,
        movementCostFeet: walkedCostFeet,
        ...optionalProperty("crawled", movement.crawled),
        provokedOpportunityAttacks: movement.provokedOpportunityAttacks,
        spendsTurnMovement: movement.spendsTurnMovement,
      },
    ];
  const {
    carriedCreaturePlacement,
    legs: _legs,
    answeredHoleIds: _answered,
    directionalPersistentAreaMovement: _pricesThePathOnly,
    ...outcome
  } = movement;
  // SRD 5.2.1 classes.md, Heightened Focus: the carried creature moves with
  // the Monk and does not provoke Opportunity Attacks from that movement.
  return [
    carriedCreaturePlacement === undefined ||
    !movement.spendsTurnMovement ||
    moverId !== currentActorId(state) ||
    !ordinaryCarryRoute(movement)
      ? outcome
      : {
          ...outcome,
          carriedCreature: {
            ...carriedCreaturePlacement,
            provokesOpportunityAttacks: false,
          },
        },
  ];
}

const ACROBATIC_MOVEMENT_REPEATED_PATH_MESSAGE =
  "Acrobatic Movement path witness repeats a traversal path.";

const ACROBATIC_MOVEMENT_MISSING_PROFILE_MESSAGE =
  "Acrobatic Movement requires a selected Acrobatic Movement support profile.";

const ACROBATIC_MOVEMENT_EQUIPMENT_MESSAGE =
  "Acrobatic Movement requires the mover to be unarmored and not wielding a Shield.";

const ACROBATIC_MOVEMENT_TURN_MESSAGE =
  "Acrobatic Movement can be used only on the mover's turn.";

function validateAcrobaticMovementFact(
  state: BattleState,
  mover: BattleCreatureState,
  fact: BattleAcrobaticMovementFact | undefined,
): string | null {
  if (fact === undefined) {
    return null;
  }
  if (acrobaticMovementProfileForCombatant(mover) === null) {
    return ACROBATIC_MOVEMENT_MISSING_PROFILE_MESSAGE;
  }
  /* v8 ignore start -- @preserve -- Defensive internal guard: movement dispatch admits only the current actor before the typed movement fill reaches this parser. */
  if (currentActorId(state) !== mover.combatantId) {
    return ACROBATIC_MOVEMENT_TURN_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  const paths = acrobaticMovementPaths(state, mover);
  if (fact.paths.some((path) => !paths.includes(path))) {
    return ACROBATIC_MOVEMENT_EQUIPMENT_MESSAGE;
  }
  const seenPaths = new Set<string>();
  for (const path of fact.paths) {
    if (seenPaths.has(path)) {
      return ACROBATIC_MOVEMENT_REPEATED_PATH_MESSAGE;
    }
    seenPaths.add(path);
  }
  return null;
}

const CREATURE_SPACE_TRAVERSAL_MISSING_PERMISSION_MESSAGE =
  "Creature-space traversal requires an Incapacitated occupant or a selected occupied-creature-space movement permission profile.";

const CREATURE_SPACE_TRAVERSAL_SELF_OCCUPANT_MESSAGE =
  "Creature-space traversal cannot name the mover as the occupied creature.";

const CREATURE_SPACE_TRAVERSAL_REPEATED_OCCUPANT_MESSAGE =
  "Creature-space traversal movement fact repeats an occupied creature.";

const CREATURE_SPACE_TRAVERSAL_UNKNOWN_OCCUPANT_MESSAGE =
  "Creature-space traversal references an unknown occupied creature.";

const CREATURE_SPACE_TRAVERSAL_TERMINAL_OCCUPANT_MESSAGE =
  "Creature-space traversal cannot classify a terminal zero-Hit-Point combatant as an occupied creature.";

const CREATURE_SPACE_TRAVERSAL_SAME_SIZE_MESSAGE =
  "Creature-space traversal requires each occupied creature to be larger than the mover.";

const CREATURE_SPACE_TRAVERSAL_OCCUPIED_STOP_MESSAGE =
  "Creature-space traversal cannot end in an occupied creature space.";

const CREATURE_SPACE_TRAVERSAL_VALIDATION_MESSAGES = new Set<string>([
  CREATURE_SPACE_TRAVERSAL_MISSING_PERMISSION_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_SELF_OCCUPANT_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_REPEATED_OCCUPANT_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_UNKNOWN_OCCUPANT_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_TERMINAL_OCCUPANT_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_SAME_SIZE_MESSAGE,
  CREATURE_SPACE_TRAVERSAL_OCCUPIED_STOP_MESSAGE,
]);

export function isCreatureSpaceTraversalMovementFactValidationMessage(
  message: string,
): boolean {
  return CREATURE_SPACE_TRAVERSAL_VALIDATION_MESSAGES.has(message);
}

function validateCreatureSpaceTraversalMovementFact(
  state: BattleState,
  mover: BattleCreatureState,
  fact: BattleCreatureSpaceTraversalMovementFact | undefined,
): string | null {
  if (fact === undefined) {
    return null;
  }
  const largerCreatureSpacePermission =
    creatureSpaceMovementPermissionProfileForCombatant(mover) !== null;
  /* v8 ignore start -- @preserve -- Defensive boundary for direct parser callers that bypass BattleFillSchema. */
  if (!Array.isArray(fact.occupiedSpaces) || fact.occupiedSpaces.length === 0) {
    return CREATURE_SPACE_TRAVERSAL_MISSING_PERMISSION_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  const seenOccupants = new Set<CombatantId>();
  for (const occupiedSpace of fact.occupiedSpaces) {
    const occupantIssue = creatureSpaceTraversalOccupantIssue(
      state,
      mover,
      occupiedSpace.occupantId,
      seenOccupants,
      largerCreatureSpacePermission,
    );
    if (occupantIssue !== null) return occupantIssue;
    seenOccupants.add(occupiedSpace.occupantId);
  }
  // "The target can enter and occupy the space of another creature" (Gaseous
  // Form).
  return creatureIsMistCloud(mover)
    ? null
    : creatureSpaceTraversalDestinationIssue(fact);
}

function creatureSpaceTraversalOccupantIssue(
  state: BattleState,
  mover: BattleCreatureState,
  occupantId: CombatantId,
  seenOccupants: ReadonlySet<CombatantId>,
  largerCreatureSpacePermission: boolean,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed traversal witness: the table adapter lists other creatures whose spaces the mover crosses, never the mover itself. */
  if (occupantId === mover.combatantId) {
    return CREATURE_SPACE_TRAVERSAL_SELF_OCCUPANT_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed traversal witness: the table adapter emits each occupied creature once, so this rejects only a caller-mutated duplicate. */
  if (seenOccupants.has(occupantId)) {
    return CREATURE_SPACE_TRAVERSAL_REPEATED_OCCUPANT_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  const occupant = state.combatants.get(occupantId);
  /* v8 ignore start -- @preserve -- Malformed traversal witness: occupied-space selection is drawn from this battle, so this rejects only a caller-mutated foreign identity. */
  if (occupant === undefined) {
    return CREATURE_SPACE_TRAVERSAL_UNKNOWN_OCCUPANT_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  if (zeroHpLifecycleIsTerminal(occupant)) {
    return CREATURE_SPACE_TRAVERSAL_TERMINAL_OCCUPANT_MESSAGE;
  }
  return creatureSpaceTraversalPermissionIssue(
    state,
    mover,
    occupant,
    largerCreatureSpacePermission,
  );
}

function creatureSpaceTraversalPermissionIssue(
  state: BattleState,
  mover: BattleCreatureState,
  occupant: BattleCreatureState,
  largerCreatureSpacePermission: boolean,
): string | null {
  if (mayCrossCreatureSpace(state, mover, occupant)) return null;
  /* v8 ignore start -- @preserve -- Malformed creature-space traversal fill: ordinary movers may cross only Incapacitated occupants; the exceptional profile separately admits larger creatures. */
  if (!largerCreatureSpacePermission) {
    return CREATURE_SPACE_TRAVERSAL_MISSING_PERMISSION_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore next -- @preserve -- Malformed traversal witness: the admitted exceptional table fact includes only creature spaces larger than the mover. */
  return CREATURE_SPACE_TRAVERSAL_SAME_SIZE_MESSAGE;
}

function creatureSpaceTraversalDestinationIssue(
  fact: BattleCreatureSpaceTraversalMovementFact,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed traversal destination: the table adapter cannot select a position already named as occupied while labeling it unoccupied. */
  if (
    fact.destination.kind === "unoccupiedSpace" &&
    fact.occupiedSpaces.some(
      (occupiedSpace) =>
        occupiedSpace.positionId === fact.destination.positionId,
    )
  ) {
    return CREATURE_SPACE_TRAVERSAL_OCCUPIED_STOP_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed traversal destination: creature-space traversal may pass through occupied spaces but the table adapter must select an unoccupied destination. */
  if (fact.destination.kind === "occupiedCreatureSpace") {
    return CREATURE_SPACE_TRAVERSAL_OCCUPIED_STOP_MESSAGE;
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

const PRONE_FIXED_COST_MOVEMENT_REPLACEMENT_MESSAGE =
  "A Prone creature can only crawl or right itself, so it can't use a distance-multiplier effect movement replacement.";

type FixedCostMovementReplacementCostResult =
  | { readonly tag: "ok"; readonly costFeet: MovementFeet }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * The move's cost. An ordinary move spends its priced path. A
 * distance-multiplier effect's jump spends the spell's fixed Movement cost
 * instead: SRD 5.2.1 Jump lets the target "jump up to 30 feet by spending 10
 * feet of movement", so the path's crawling, climbing, swimming and table
 * Difficult Terrain extras don't apply. Under ASSUMPTIONS.md A62, cited spell
 * areas also leave this fixed cost unchanged; their other effects still apply.
 * Landing in Difficult Terrain requires the landing's Acrobatics check.
 * A Prone creature can't jump: its only movement options are to crawl or to
 * right itself (Rules Glossary "Prone").
 */
function validateFixedCostMovementReplacementFact(
  state: BattleState,
  moverId: CombatantId,
  fact: BattleFixedCostMovementReplacementFact | undefined,
  mode: BattleMovementParseMode,
  pathCost: BattleMovementPathCost,
): FixedCostMovementReplacementCostResult {
  if (mode.kind !== "fixedCostMovementReplacement") {
    /* v8 ignore start -- @preserve -- Malformed movement fill: discovery does not request Jump facts for ordinary movement, so this rejects only caller-supplied cross-procedure data. */
    return fact === undefined
      ? { tag: "ok", costFeet: battleMovementPathCostFeet(pathCost) }
      : {
          tag: "invalid",
          message:
            "distance-multiplier effect movement replacement facts cannot be supplied for ordinary Movement.",
        };
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed Jump fill: discovery requests landing facts whenever the active spell replacement is selected. */
  if (fact === undefined) {
    return {
      tag: "invalid",
      message:
        "distance-multiplier effect movement replacement requires caller-supplied landing facts.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const mover = state.combatants.get(moverId);
  if (
    mover !== undefined &&
    plainStepMovementActivity(state, mover) === "crawling"
  ) {
    return {
      tag: "invalid",
      message: PRONE_FIXED_COST_MOVEMENT_REPLACEMENT_MESSAGE,
    };
  }
  const effect = mode.effect;
  /* v8 ignore start -- @preserve -- Malformed Jump distance: the table adapter constrains the selected landing to the active spell's computed maximum. */
  if (
    Number(pathCost.distanceFeet) >
    Number(maxFixedCostMovementReplacementDistanceFeet(state, moverId, effect))
  ) {
    return {
      tag: "invalid",
      message:
        "distance-multiplier effect movement replacement distance exceeds the active maximum.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    // A Jump spends its fixed movement whatever the path crosses
    // (ASSUMPTIONS.md A62).
    costFeet: effect.movementCostFeet,
  };
}

function grappleDragMovementCombinationIssue(
  value: BattleMovementFillValue,
): string | null {
  if (!battleMovementPathDragsGrappledCreature(value)) {
    return null;
  }
  if (value.fixedCostMovementReplacement !== undefined) {
    return "Grapple drag movement cannot be combined with distance-multiplier effect movement replacement.";
  }
  if (
    value.controlledVerticalSuspensionMovement?.altitudeChange !== undefined
  ) {
    return "Grapple drag movement cannot be combined with ControlledVerticalSuspension altitude-change movement.";
  }
  return null;
}

function validateCompelledApproachMovementFact(
  fact: BattleCompelledApproachMovementFact | undefined,
  required: boolean,
): string | null {
  if (!required) {
    /* v8 ignore start -- @preserve -- Malformed Command fill: discovery does not request Approach route facts for ordinary movement. */
    return fact === undefined
      ? null
      : "Compelled approach route facts cannot be supplied for ordinary Movement.";
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed Command fill: discovery requests the table-owned Approach route whenever that command movement is pending. */
  if (fact === undefined) {
    return "Compelled approach requires caller-supplied route facts.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function validateCompelledFleeMovementFact(
  fact: BattleCompelledFleeMovementFact | undefined,
  required: boolean,
): string | null {
  if (!required) {
    /* v8 ignore start -- @preserve -- Malformed Command fill: discovery does not request Flee route facts for ordinary movement. */
    return fact === undefined
      ? null
      : "Compelled flee route facts cannot be supplied for ordinary Movement.";
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed Command fill: discovery requests the table-owned Flee route whenever that command movement is pending. */
  if (fact === undefined) {
    return "Compelled flee requires caller-supplied route facts.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

/** The route facts of the moves a creature is compelled to make. */
function validateCompelledRouteMovementFacts(
  value: BattleMovementFillValue,
  mode: BattleMovementParseMode,
): string | null {
  return (
    validateCompelledFleeMovementFact(
      value.compelledFlee,
      mode.kind === "compelledFlee",
    ) ?? validateDirectedMoveMovementFact(value.directedMove, mode)
  );
}

function validateDirectedMoveMovementFact(
  fact: BattleDirectedMoveMovementFact | undefined,
  mode: BattleMovementParseMode,
): string | null {
  if (mode.kind !== "directedMove") {
    return fact === undefined
      ? null
      : "Directed movement route facts cannot be supplied for other Movement.";
  }
  return fact?.directionId === mode.directionId
    ? null
    : "A directed move requires the table's route in the designated direction.";
}

function validateBrutalStrikeForcefulBlowMovementFact(
  fact: BattleBrutalStrikeForcefulBlowMovementFact | undefined,
  mode: BattleMovementParseMode,
): string | null {
  if (mode.kind !== "brutalStrikeForcefulBlow") {
    /* v8 ignore start -- @preserve -- Malformed Brutal Strike fill: discovery requests this spatial fact only for Forceful Blow follow-up movement. */
    return fact === undefined
      ? null
      : "Brutal Strike Forceful Blow spatial facts cannot be supplied for ordinary Movement.";
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed Brutal Strike fill: the table adapter must attest that the path runs straight toward the pushed target. */
  if (fact === undefined) {
    return "Brutal Strike Forceful Blow requires caller-supplied straight-toward-target facts.";
  }
  if (fact.targetId !== mode.targetId) {
    return "Brutal Strike Forceful Blow movement must be straight toward the attack target.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}
