// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-confusion
//
// The creatures whose behavior a spell has them roll for, and what the current
// actor's roll makes it do. RAW: .references/srd-5.2.1/spells.md, "Confusion":
// "that target can't take Bonus Actions or Reactions and must roll 1d10 at the
// start of each of its turns to determine its behavior for that turn".
import { withBonusActionsBarred } from "@dnd/shared-algebras/action-economy-algebra";
import { Match } from "effect";

import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type {
  RolledDirectionTable,
  RolledTurnBehavior,
  RolledTurnBehaviorRow,
  RolledTurnBehaviorTable,
  RolledTurnDirection,
} from "../procedure-execution/rolled-turn-behavior.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  boundRolledTurnBehaviorEffect,
  type BoundRolledTurnBehaviorEffect,
} from "./spell-modifier-binding.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";

/** Every casting on the creature, oldest first. Each has its own save to end. */
export function rolledTurnBehaviorEffects(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): readonly BoundRolledTurnBehaviorEffect[] {
  return (combatant?.activeEffects ?? []).flatMap((effect) => {
    const bound =
      effect.kind === "rolledTurnBehavior"
        ? boundRolledTurnBehaviorEffect(state, effect)
        : undefined;
    return bound === undefined ? [] : [bound];
  });
}

/**
 * The casting the creature rolls for. Castings of one spell are equally
 * potent, so the most recent applies (SRD 5.2.1 "Combining Spell Effects").
 */
export function applyingRolledTurnBehaviorEffect(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): BoundRolledTurnBehaviorEffect | undefined {
  return rolledTurnBehaviorEffects(state, combatant).at(-1);
}

/** The table row a roll lands on: the last one that starts at or below it. */
export function rolledTurnBehaviorRow(
  { behaviors }: RolledTurnBehaviorTable,
  roll: number,
): RolledTurnBehaviorRow {
  const row = behaviors.filter(({ fromRoll }) => fromRoll <= roll).at(-1);
  /* v8 ignore next -- @preserve -- The die is checked before its row is looked up, and the table starts at 1. */
  if (row === undefined) throw new Error("Expected a row for the roll.");
  return row;
}

/** The direction for a face of the direction die. */
export function rolledTurnDirection(
  { directions }: RolledDirectionTable,
  roll: number,
): RolledTurnDirection {
  const direction = directions[roll - 1];
  /* v8 ignore next -- @preserve -- The die is checked before its direction is looked up, and every face has one. */
  if (direction === undefined) throw new Error("Expected a rolled direction.");
  return direction;
}

/**
 * What the current actor's roll makes it do. The roll is for the whole turn, so
 * it stands until the last casting on the creature ends.
 */
export function currentRolledTurnBehavior(
  state: BattleState,
): RolledTurnBehavior | null {
  return hasRolledTurnBehaviorEffect(
    state.combatants.get(currentActorId(state)),
  )
    ? state.currentTurnResources.rolledTurnBehavior
    : null;
}

function hasRolledTurnBehaviorEffect(
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatant?.activeEffects.some(
      ({ kind }) => kind === "rolledTurnBehavior",
    ) ?? false
  );
}

function rolledTurnBehaviorKindFor(
  state: BattleState,
  combatantId: CombatantId,
): RolledTurnBehavior["kind"] | null {
  return combatantId === currentActorId(state)
    ? (currentRolledTurnBehavior(state)?.kind ?? null)
    : null;
}

/** Whether the creature's roll has it make no move on its current turn. */
export function rolledTurnBehaviorForbidsMovement(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  const kind = rolledTurnBehaviorKindFor(state, combatantId);
  return (
    kind === "noMovementOrAction" ||
    kind === "oneMeleeAttackAgainstRandomCreature"
  );
}

/** Whether the creature's roll allows it one melee attack, on a creature. */
export function rolledTurnBehaviorAllowsOnlyOneMeleeAttack(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  return (
    rolledTurnBehaviorKindFor(state, combatantId) ===
    "oneMeleeAttackAgainstRandomCreature"
  );
}

/** Whether the creature's roll leaves it free to make this Attack action attack. */
export function rolledTurnBehaviorAllowsAttackOption(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean {
  return (
    !rolledTurnBehaviorAllowsOnlyOneMeleeAttack(state, attackerId) ||
    attackTargetConstraint(attack).kind === "meleeReach"
  );
}

/** A creature that rolls for its behavior can't take Bonus Actions. */
export function rolledTurnBehaviorTurnResources(
  resources: BattleTurnResources,
  actor: BattleCreatureState | undefined,
): BattleTurnResources {
  return withBonusActionsBarred(resources, hasRolledTurnBehaviorEffect(actor));
}

export function battleStateWithRolledTurnBehavior(
  state: BattleState,
  rolledTurnBehavior: RolledTurnBehavior,
): BattleState {
  return {
    ...state,
    currentTurnResources: { ...state.currentTurnResources, rolledTurnBehavior },
  };
}

export function rolledTurnBehaviorLabel(behavior: RolledTurnBehavior): string {
  return Match.value(behavior).pipe(
    Match.when(
      { kind: "moveInRolledDirection" },
      ({ direction }) => `use all its movement to move ${direction}`,
    ),
    Match.when(
      { kind: "noMovementOrAction" },
      () => "neither move nor take an action",
    ),
    Match.when(
      { kind: "oneMeleeAttackAgainstRandomCreature" },
      () =>
        "not move, and take the Attack action to make one melee attack against a random creature within reach",
    ),
    Match.when({ kind: "creatureChooses" }, () => "choose what to do"),
    Match.exhaustive,
  );
}
