// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
// The two ways a creature stops burning: its own action, and a table ruling that
// the fire was doused, submerged, or suffocated (ASSUMPTIONS A144).
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Result } from "effect";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleCreatureState,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
  ExtinguishFireBattleResolutionInput,
} from "../battle-state-execution.ts";
import { spendTurnAction } from "./battle-discovery.ts";
import { creatureIsBurning, creatureWithFireOut } from "./burning.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import { fireCanBeExtinguishedBy } from "./extinguish-fire-policy.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

export function resolveExtinguishFire(
  input: ExtinguishFireBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Extinguishing fire on yourself accepts no fills.",
    );
  }
  const actor = state.combatants.get(subject.actorId);
  const spent = spendTurnAction(state.currentTurnResources);
  if (
    actor === undefined ||
    !fireCanBeExtinguishedBy(state, actor) ||
    Result.isFailure(spent)
  ) {
    return invalidResult(
      state,
      "staleSubject",
      "Extinguishing fire on yourself is no longer available.",
    );
  }
  return resolvedResult(
    battleWithCreature(
      { ...state, currentTurnResources: spent.success },
      battleCreatureStateWithKnockOutPreservedConditions(
        creatureWithFireOut(actor),
        applyCondition(actor.standaloneConditions, "prone"),
      ),
    ),
  );
}

export function resolveEndBurningForEnvironment(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "endBurningForEnvironment";
      }
    >;
  },
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "A fire that goes out accepts no fills.",
    );
  }
  const target = state.combatants.get(subject.targetId);
  return target === undefined || !creatureIsBurning(target)
    ? invalidResult(state, "staleSubject", "The creature isn't burning.")
    : resolvedResult(battleWithCreature(state, creatureWithFireOut(target)));
}

function battleWithCreature(
  state: BattleState,
  creature: BattleCreatureState,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(creature.combatantId, creature),
  };
}
