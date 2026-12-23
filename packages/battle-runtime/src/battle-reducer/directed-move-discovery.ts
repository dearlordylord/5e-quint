// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-directed-movement
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECTED_MOVEMENT

// Movement a caster directs with a Bonus Action (SRD 5.2.1 Spells,
// Compulsion): what the caster can designate, and the move a Charmed creature
// still owes on its turn.

import {
  canSpendBonusAction,
  canSpendMovement,
} from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import type {
  ConditionActiveEffectEndingBy,
  DesignatedDirectedMove,
} from "../active-effect/types.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleActiveEffect,
  BattleConditionDirectedMoveSavingThrowOutcomeHole,
  BattleDirectedMoveDirectionChoiceHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { combatantCanTakeActions } from "./creature-state-leaves.ts";
import { movementHole } from "./movement-holes.ts";
import {
  combatantCanMoveInState,
  movementHoleHasRemainingBudget,
} from "./movement-speed.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";

export type DirectedMoveSaveEffect = BattleActiveEffect &
  ConditionActiveEffectEndingBy<"directedMoveSave">;

/** A directed-movement condition whose creature has a move to make. */
export type DesignatedDirectedMoveEffect = {
  readonly effect: DirectedMoveSaveEffect;
  readonly designatedMove: DesignatedDirectedMove;
};

type DirectedMoveTarget = {
  readonly targetId: CombatantId;
  readonly effect: DirectedMoveSaveEffect;
};

/** The creatures whose movement this caster's spell lets it direct. */
export function directedMoveTargetsOf(
  state: BattleState,
  casterId: CombatantId,
): readonly DirectedMoveTarget[] {
  return [...state.combatants].flatMap(([targetId, target]) =>
    target.activeEffects.flatMap((effect) =>
      isConditionActiveEffectEndingBy(effect, "directedMoveSave") &&
      effect.sourceCombatantId === casterId
        ? [{ targetId, effect }]
        : [],
    ),
  );
}

export function directedMoveDirectionChoiceHole(
  casterId: CombatantId,
  targets: readonly [DirectedMoveTarget, ...DirectedMoveTarget[]],
): BattleDirectedMoveDirectionChoiceHole {
  const [first, ...rest] = targets;
  const key = [
    "battle:directed-move-direction",
    casterId,
    first.effect.sourceProcedureRef,
  ]
    .map(String)
    .join(":");
  return {
    kind: "directedMoveDirectionChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Direction the Charmed targets move in",
    sourceCombatantId: casterId,
    sourceProcedureRef: first.effect.sourceProcedureRef,
    targetIds: [first.targetId, ...rest.map(({ targetId }) => targetId)],
    requiresTableSpatialFact: true,
  };
}

/** The Bonus Action that directs every creature the spell still Charms. */
export function designateDirectedMoveHole(
  state: BattleState,
  casterId: CombatantId,
): BattleDirectedMoveDirectionChoiceHole | null {
  const [first, ...rest] = directedMoveTargetsOf(state, casterId);
  return first === undefined ||
    !canSpendBonusAction(state.currentTurnResources) ||
    !combatantCanTakeActions(state, state.combatants.get(casterId))
    ? null
    : directedMoveDirectionChoiceHole(casterId, [first, ...rest]);
}

export function designateDirectedMoveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const hole = designateDirectedMoveHole(state, actorId);
  return hole === null
    ? []
    : [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "designateDirectedMove",
          },
          initialHoles: [hole],
        },
      ];
}

/**
 * The directed moves this creature was given for its current turn and hasn't
 * made, while it is still Charmed.
 */
export function designatedDirectedMovesThisTurn(
  state: BattleState,
  actorId: CombatantId,
): readonly DesignatedDirectedMoveEffect[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    !hasCondition(combatantConditions(state, actor), "charmed")
  ) {
    return [];
  }
  return actor.activeEffects.flatMap((effect) => {
    if (!isConditionActiveEffectEndingBy(effect, "directedMoveSave")) return [];
    const { designatedMove } = effect.end;
    return designatedMove !== null &&
      designatedMove.onTurn.combatantId === actorId &&
      designatedMove.onTurn.round === state.initiative.round
      ? [{ effect, designatedMove }]
      : [];
  });
}

/** The directed moves that bind now: the creature has movement to make them. */
function pendingDirectedMoves(
  state: BattleState,
  actorId: CombatantId,
): readonly DesignatedDirectedMoveEffect[] {
  return combatantCanMoveInState(state, actorId) &&
    canSpendMovement(state.currentTurnResources) &&
    movementHoleHasRemainingBudget(movementHole(state, actorId))
    ? designatedDirectedMovesThisTurn(state, actorId)
    : [];
}

/**
 * The turn's options once its creature owes a directed move: the move joins
 * them, and any other way to spend its movement or end its turn waits for it.
 */
export function actsWithPendingDirectedMove(
  state: BattleState,
  actorId: CombatantId,
  acts: readonly BattleActDiscoveryCandidate[],
): readonly BattleActDiscoveryCandidate[] {
  const pending = pendingDirectedMoves(state, actorId);
  return pending.length === 0
    ? acts
    : [
        ...acts.filter(
          ({ subject }) => !waitsForDirectedMove(subject, actorId),
        ),
        ...pending.map(({ effect, designatedMove }) => ({
          subject: {
            tag: "runtimeCommand" as const,
            actorId,
            command: "executeDirectedMove" as const,
            effectRef: effect.effectRef,
            directionId: designatedMove.directionId,
          },
          initialHoles: [movementHole(state, actorId)],
        })),
      ];
}

/** Why this subject must wait for a directed move, or null if it needn't. */
export function pendingDirectedMoveObligationIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const actorId = battleSubjectActorId(subject);
  return state.currentTurnStart === "started" &&
    currentInterruptCheckpoint(state) === null &&
    waitsForDirectedMove(subject, actorId) &&
    pendingDirectedMoves(state, actorId).length > 0
    ? "A creature directed to move must make that move before it moves in another way or ends its turn."
    : null;
}

const COMMANDS_WAITING_FOR_DIRECTED_MOVE = [
  "move",
  "fixedCostMovementReplacement",
  "endTurn",
] as const;

// Saves that a persistent area asks for as the turn ends, which end the turn.
const TURN_ENDING_AREA_SAVE_TRIGGERS = [
  "endsTurnInArea",
  "endsTurnInLine",
  "endsTurnWithinFiveFeetOfSphere",
] as const;

function waitsForDirectedMove(
  subject: BattleSubject,
  actorId: CombatantId,
): boolean {
  if (subject.tag !== "runtimeCommand" || subject.actorId !== actorId) {
    return false;
  }
  return (
    COMMANDS_WAITING_FOR_DIRECTED_MOVE.some(
      (command) => command === subject.command,
    ) ||
    ("trigger" in subject &&
      TURN_ENDING_AREA_SAVE_TRIGGERS.some(
        (trigger) => trigger === subject.trigger,
      ))
  );
}

/** The save a creature makes after moving the way it was directed. */
export function conditionDirectedMoveSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: DirectedMoveSaveEffect,
): BattleConditionDirectedMoveSavingThrowOutcomeHole {
  const { save, heightenedSpellTargetDisadvantage } = effect.end;
  const key = [
    "battle:condition-directed-move-save",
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
    label: `${effect.conditions.join(" and ")} save after directed movement`,
    conditionDirectedMoveSave: {
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      conditions: effect.conditions,
      save,
    },
    ability: save.ability,
    dc: save.dc,
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: save.ability,
        avoidsConditions: effect.conditions,
        procedureSources: {
          rollModes:
            heightenedSpellTargetDisadvantage === null
              ? []
              : [{ targetId, rollMode: "disadvantage" }],
          automaticSuccessTargetIds: [],
          bonuses: [],
        },
      },
      [targetId],
    ),
  };
}
