import {
  applyOwnedItemDawnRecharge,
  discoverOwnedItemDawnRecharge,
  type CharacterBuildOwnedItemInstance,
  type CheckedDawnOccurrence,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  type FilledHoleValue,
  type RuntimeHole,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import type { CharacterSheet, SheetBuildHistory } from "./sheet-types.ts";
export type { CheckedDawnOccurrence } from "@dnd/character-creation-runtime/consumer-protocol";
export type CharacterSheetOwnedItemDawnRechargeInput<
  History extends SheetBuildHistory,
> = {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
  readonly occurrence: CheckedDawnOccurrence;
};
type DawnRechargeRoll = Result.Result.Success<
  ReturnType<typeof discoverOwnedItemDawnRecharge>
>;
export type CharacterSheetOwnedItemDawnRechargeHole = Extract<
  RuntimeHole,
  {
    readonly kind: "rolledDice";
  }
> & {
  readonly expr: DawnRechargeRoll["expr"];
};
export type CharacterSheetOwnedItemDawnRechargeIssue =
  | Result.Result.Failure<ReturnType<typeof applyOwnedItemDawnRecharge>>
  | {
      readonly tag: "invalidOwnedItemDawnRechargeFill";
      readonly expectedHoleId: RuntimeHole["holeId"];
    };
export declare function discoverCharacterSheetOwnedItemDawnRecharge<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetOwnedItemDawnRechargeInput<History>,
): Result.Result<
  {
    poolId: string & import("effect/Brand").Brand<"ItemChargePoolId">;
    hole: CharacterSheetOwnedItemDawnRechargeHole;
  },
  | {
      readonly tag: "invalidOwnedItemDawnOccurrence";
    }
  | {
      readonly tag:
        | "ownedItemInstanceMissing"
        | "ownedItemDawnRechargeUnsupported";
      readonly instanceId: string &
        import("effect/Brand").Brand<"OwnedItemInstanceId">;
    }
  | {
      readonly tag: "ownedItemDawnOccurrenceConsumed";
      readonly instanceId: string &
        import("effect/Brand").Brand<"OwnedItemInstanceId">;
      readonly occurrenceId: import("@dnd/character-creation-runtime").DawnOccurrenceId;
    }
  | (
      | {
          readonly tag: "duplicateOwnedItemInstance";
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
        }
      | {
          readonly tag: "ownedItemBalanceAboveCap";
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
          readonly remaining: number;
          readonly cap: number;
        }
      | {
          readonly tag: "ownedConsumableUnavailable";
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
        }
      | {
          readonly tag: "ownedItemDawnHistoryIncompatible";
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
          readonly poolId: string &
            import("effect/Brand").Brand<"ItemChargePoolId">;
        }
      | ({
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
          readonly definitionId: CharacterBuildOwnedItemInstance["definitionId"];
        } & (
          | {
              readonly tag: "ownedItemDefinitionMissing";
            }
          | {
              readonly tag: "ownedItemDefinitionUnsupported";
            }
        ))
    )
>;
export declare function applyCharacterSheetOwnedItemDawnRecharge<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetOwnedItemDawnRechargeInput<History> & {
    readonly fill?: FilledHoleValue;
  },
): Result.Result<
  CharacterSheet<History>,
  CharacterSheetOwnedItemDawnRechargeIssue
>;
