import { type DamageType } from "@dnd/shared/types";
import type { BattleObjectId } from "../identity.ts";
import type {
  BattleObjectDamageDisposition,
  BattleObjectDamageOutcome,
} from "../battle-state-execution.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
export type BattleObjectDamageComponentInput = Readonly<{
  readonly damageType: DamageType;
  readonly amount: number;
}>;
export type BattleObjectDamageComponentsResult =
  | Readonly<{
      readonly tag: "components";
      readonly components: ReadonlyNonEmptyArray<BattleObjectDamageComponentInput>;
    }>
  | Readonly<{
      readonly tag: "emptyDamageByType";
    }>;
export declare function objectDamageComponentsFromMap(
  damageByType: ReadonlyMap<DamageType, number>,
): BattleObjectDamageComponentsResult;
export declare function objectDamageOutcomeFromComponents(input: {
  readonly objectId: BattleObjectId;
  readonly components: ReadonlyNonEmptyArray<BattleObjectDamageComponentInput>;
  readonly disposition: BattleObjectDamageDisposition;
}): BattleObjectDamageOutcome;
