// Which of a turn's actions pays for an attack.
import type {
  ActionEconomyState,
  RuntimeActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  actionResourceAllows,
  canSpendAction,
  spendActionResourceAtIndex,
} from "@dnd/shared-algebras/action-economy-algebra";
import * as Result from "effect/Result";

export function compatibleAttackActionResource(
  resources: readonly RuntimeActionResource[],
): { readonly resource: RuntimeActionResource; readonly index: number } | null {
  const compatible = resources
    .map((resource, index) => ({ resource, index }))
    .filter(({ resource }) => actionResourceAllows(resource, "attack"));
  const extraAttack = compatible.find(
    ({ resource }) => resource.source === "classFeatureExtraAttack",
  );
  if (extraAttack !== undefined) return extraAttack;
  const restricted = compatible.find(
    ({ resource }) => resource.source !== "turn",
  );
  return restricted ?? compatible[0] ?? null;
}

export function spendAttackActionResource<T extends ActionEconomyState>(
  state: T,
): Result.Result<
  { readonly state: T; readonly spentResource: RuntimeActionResource },
  "no action resource available"
> {
  if (!canSpendAction(state, "attack")) {
    return Result.fail("no action resource available");
  }
  const actionResource = compatibleAttackActionResource(state.actionResources);
  if (actionResource === null) {
    return Result.fail("no action resource available");
  }
  return Result.succeed({
    state: spendActionResourceAtIndex(state, actionResource.index),
    spentResource: actionResource.resource,
  });
}
