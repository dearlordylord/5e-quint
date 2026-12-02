import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import { combatantConditions } from "../active-effect/condition-ledger.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";

export function combatantActiveDruidWildShape(
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null {
  if (
    combatant === undefined ||
    combatant.origin.kind !== "character" ||
    !combatantHasUnendedDruidWildShapeEffect(combatant)
  ) {
    return null;
  }
  for (const effect of combatant.activeEffects) {
    if (effect.kind !== "druidWildShapeForm") continue;
    const admission = combatant.origin.druidWildShapeAvailableForms?.find(
      (candidate) => candidate.execution.scopeRef === effect.formScopeRef,
    );
    if (admission !== undefined) {
      return { effect, admission };
    }
  }
  return null;
}

export function combatantHasUnendedDruidWildShapeEffect(
  combatant: BattleCreatureState,
): boolean {
  return (
    combatant.activeEffects?.some(
      (effect) => effect.kind === "druidWildShapeForm",
    ) === true &&
    Number(combatant.hp) > 0 &&
    !isIncapacitated(combatantConditions(combatant)) &&
    (combatant.zeroHpLifecycle === undefined ||
      !zeroHpLifecycleIsTerminal(combatant))
  );
}
