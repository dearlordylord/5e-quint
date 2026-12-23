import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  ConditionActiveEffectEndingBy,
} from "../active-effect/types.ts";
import type { BattleHole, BattleState } from "../battle-state-execution.ts";
import {
  battleReducerRouteHoles,
  discoverBattleActsRoute,
  nonEmptyRouteEvents,
  resolveBattleSubjectRoute,
  resolveBattleSubjectWithoutFillRoute,
} from "./reducer-route-builders.ts";
import type {
  BattleReducerRouteEvents,
  BattleReducerRouteHole,
} from "./reducer-route-protocol.ts";
import {
  combatantsActiveEffectsChanged,
  combatantsConcentrationChanged,
  combatantsConditionsChanged,
} from "./reducer-route-state-query.ts";

export function repeatSaveConditionEffectSettledRoutes(
  before: BattleState,
  after: BattleState,
  includesStagedConditionRepeatSave: boolean,
): BattleReducerRouteEvents | undefined {
  const activeEffectsChanged = includesStagedConditionRepeatSave
    ? hitPointBudgetConditionRepeatSaveEffectCount(before) !==
      hitPointBudgetConditionRepeatSaveEffectCount(after)
    : combatantsActiveEffectsChanged(before, after);
  return nonEmptyRouteEvents([
    ...(includesStagedConditionRepeatSave ||
    combatantsConditionsChanged(before, after)
      ? [
          resolveBattleSubjectRoute(
            "repeatSaveConditionEffect" as const,
            "savingThrowOutcome" as const,
            [],
            "battleConditionLifecycle" as const,
          ),
        ]
      : []),
    ...(activeEffectsChanged
      ? [
          resolveBattleSubjectWithoutFillRoute(
            "repeatSaveConditionEffect" as const,
            [],
            "battleActiveEffect" as const,
          ),
        ]
      : []),
    ...(combatantsConcentrationChanged(before, after)
      ? [
          resolveBattleSubjectWithoutFillRoute(
            "repeatSaveConditionEffect" as const,
            [],
            "battleConcentration" as const,
          ),
        ]
      : []),
  ]);
}

export function repeatSaveConditionEffectDiscoveredRoutes(
  frontierHoles: readonly BattleHole[],
): BattleReducerRouteEvents | undefined {
  const holes = repeatSaveConditionEffectRouteHoles(frontierHoles);
  return holes.length === 0
    ? undefined
    : [
        discoverBattleActsRoute(
          "repeatSaveConditionEffect",
          holes,
          "battleTurnBoundary",
        ),
      ];
}

function repeatSaveConditionEffectRouteHoles(
  holes: readonly BattleHole[],
): readonly BattleReducerRouteHole[] {
  return battleReducerRouteHoles(holes.filter(isRepeatSaveConditionEffectHole));
}

export function isRepeatSaveConditionEffectHole(hole: BattleHole): boolean {
  return (
    "stagedConditionRepeatSave" in hole ||
    "conditionEndTurnSave" in hole ||
    "conditionDirectedMoveSave" in hole ||
    "saveGatedConditionRepeatSave" in hole
  );
}

export function hitPointBudgetConditionRepeatSaveEffectCount(
  state: BattleState,
): number {
  return [...state.combatants.values()].reduce(
    (count, combatant) =>
      count +
      combatant.activeEffects.filter(
        (effect) =>
          isAdjacentShakeEndedConditionEffect(effect) ||
          isConditionActiveEffectEndingBy(effect, "followUpSave"),
      ).length,
    0,
  );
}

/** A condition effect a shake from within 5 feet ends (Sleep's shape). */
export function isAdjacentShakeEndedConditionEffect(
  effect: BattleActiveEffect,
): effect is BattleActiveEffect & ConditionActiveEffectEndingBy<"shake"> {
  return (
    isConditionActiveEffectEndingBy(effect, "shake") &&
    effect.end.shakerReach === "within5Feet"
  );
}
