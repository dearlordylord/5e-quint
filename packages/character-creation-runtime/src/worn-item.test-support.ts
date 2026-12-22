import { unitId } from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  resourceCount,
  type DamageType,
} from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";

import cloakInput from "../../surface/content/magic_item_cloak_of_protection.json";
import type { CharacterBuildOwnedItemInstance } from "./types.ts";

export const wornItemInstanceId = (instanceId: string) =>
  OwnedItemInstanceIdSchema.make(instanceId);

/**
 * One copy of a magic item that works while it is worn, with the damage type
 * the GM gave it if its record asks for one.
 */
export function ownedWornItem(
  instanceId: string,
  definitionId: string,
  damageType?: DamageType,
): CharacterBuildOwnedItemInstance {
  return {
    kind: "itemInstance",
    instanceId: wornItemInstanceId(instanceId),
    definitionId: unitId(definitionId),
    remaining: resourceCount(0),
    ...(damageType === undefined ? {} : { damageType }),
  };
}

export function attunedWornItem(instanceId: string) {
  return {
    kind: "itemInstance",
    instanceId: wornItemInstanceId(instanceId),
  } as const;
}

/** The Cloak of Protection's record with these parts put in place of its own. */
export function wornItemUnit(id: string, changes: object = {}) {
  return decodeUnitRecordSync({ ...cloakInput, id, name: id, ...changes });
}

export const wornItemBonus = (dice: number) => ({
  kind: "fixed_dice",
  dice,
  dieSize: 1,
  sign: "+",
});
