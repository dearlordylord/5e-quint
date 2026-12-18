import { type CombatantConditionsBattle } from "./combatant-conditions.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";
export declare function combatantActiveDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null;
export declare function combatantHasUnendedDruidWildShapeEffect(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): boolean;
