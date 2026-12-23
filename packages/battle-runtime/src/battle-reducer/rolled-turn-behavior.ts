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
  BattleRolledTurnBehavior,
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
  return behaviors.reduce<RolledTurnBehaviorRow>(
    (reached, row) => (row.fromRoll <= roll ? row : reached),
    behaviors[0],
  );
}

/** The direction for a face of the direction die. */
export function rolledTurnDirection(
  { directions }: RolledDirectionTable,
  roll: number,
): RolledTurnDirection {
  return directions.find((_, index) => index + 1 === roll) ?? directions[0];
}

/** What the current actor's roll makes it do, while the effect is still on it. */
export function currentRolledTurnBehavior(
  state: BattleState,
): BattleRolledTurnBehavior | null {
  const rolled = state.currentTurnResources.rolledTurnBehavior;
  const actor = state.combatants.get(currentActorId(state));
  return rolled !== null &&
    actor?.activeEffects.some(({ effectRef }) => effectRef === rolled.effectRef)
    ? rolled
    : null;
}

function rolledTurnBehaviorKindFor(
  state: BattleState,
  combatantId: CombatantId,
): RolledTurnBehavior["kind"] | null {
  return combatantId === currentActorId(state)
    ? (currentRolledTurnBehavior(state)?.behavior.kind ?? null)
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
  return withBonusActionsBarred(
    resources,
    actor?.activeEffects.some(({ kind }) => kind === "rolledTurnBehavior") ??
      false,
  );
}

export function battleStateWithRolledTurnBehavior(
  state: BattleState,
  rolledTurnBehavior: BattleRolledTurnBehavior,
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
