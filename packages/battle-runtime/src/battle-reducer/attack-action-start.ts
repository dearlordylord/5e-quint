import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";

import type { BattleTurnResources } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { isClassFeatureExtraAttackActionResource } from "./action-resource-kinds.ts";

/**
 * Whether the creature can still start an Attack action: it can attack, and
 * no Attack action of its own is under way.
 */
export function canOpenAttackAction(
  resources: BattleTurnResources,
  actorId: CombatantId,
): boolean {
  return (
    canSpendAction(resources, "attack") &&
    !resources.actionResources.some((resource) =>
      isClassFeatureExtraAttackActionResource(resource, actorId),
    )
  );
}
