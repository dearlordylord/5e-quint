import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import { combatantConditionsUnderImmunities } from "../active-effect/condition-ledger.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { emanationAuraConditionImmunities } from "./emanation-aura-membership.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";

export function combatantActiveDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null {
  if (
    combatant === undefined ||
    combatant.origin.kind !== "character" ||
    !combatantHasUnendedDruidWildShapeEffect(state, combatant)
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

/**
 * Whether the combatant's Wild Shape form lasts. A worn magic item's Immunity
 * is left out: which items the form wears is read from the form, and no worn
 * item's Immunity bears on Incapacitated (`WORN_ITEM_IMMUNE_CONDITIONS`), nor
 * does a condition a grapple gives.
 */
export function combatantHasUnendedDruidWildShapeEffect(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): boolean {
  return (
    combatant.activeEffects?.some(
      (effect) => effect.kind === "druidWildShapeForm",
    ) === true &&
    Number(combatant.hp) > 0 &&
    !isIncapacitated(
      combatantConditionsUnderImmunities(
        combatant,
        emanationAuraConditionImmunities(state, combatant.combatantId),
        [],
      ),
    ) &&
    (combatant.zeroHpLifecycle === undefined ||
      !zeroHpLifecycleIsTerminal(combatant))
  );
}
