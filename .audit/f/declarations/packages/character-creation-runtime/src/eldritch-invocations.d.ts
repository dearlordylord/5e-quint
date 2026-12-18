import { type UnitRecord } from "@dnd/surface/surface/types";
import {
  type CharacterBuildEldritchInvocationRepeatableChoice,
  type CharacterBuildEldritchInvocationSelection,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type EldritchInvocationId,
  type UnitCatalog,
} from "./types.ts";
export type EldritchInvocationPrerequisite =
  | {
      readonly kind: "minimumWarlockLevel";
      readonly level: number;
    }
  | {
      readonly kind: "knownWarlockCantrip";
      readonly cantrip: "deals_damage" | "attack_roll_damage";
    }
  | {
      readonly kind: "knownInvocation";
      readonly invocationId: EldritchInvocationId;
    };
export type EldritchInvocationOption = {
  readonly invocationId: EldritchInvocationId;
  readonly optionId: CreationChoiceOptionId;
  readonly label: string;
  readonly prerequisites: readonly EldritchInvocationPrerequisite[];
  readonly repeatability:
    | {
        readonly kind: "once";
      }
    | {
        readonly kind: "repeatable";
        readonly choice: EldritchInvocationRepeatableChoiceRule;
      };
};
export type EldritchInvocationRepeatableChoiceRule =
  | {
      readonly kind: "knownWarlockCantrip";
      readonly cantrip: "deals_damage" | "attack_roll_damage";
      readonly minimumRangeFeet?: number;
    }
  | {
      readonly kind: "originFeat";
    };
export type EldritchInvocationSelection =
  CharacterBuildEldritchInvocationSelection;
export declare const ARMOR_OF_SHADOWS_INVOCATION_OPTION: {
  readonly invocationId: EldritchInvocationId;
  readonly optionId: CreationChoiceOptionId;
  readonly label: string;
  readonly prerequisites: readonly EldritchInvocationPrerequisite[];
  readonly repeatability:
    | {
        readonly kind: "once";
      }
    | {
        readonly kind: "repeatable";
        readonly choice: EldritchInvocationRepeatableChoiceRule;
      };
  readonly slotFreeSelfCastSpellId: string &
    import("effect/Brand").Brand<"UnitId">;
};
export declare const SRD_ELDRITCH_INVOCATION_OPTIONS: readonly [
  EldritchInvocationOption,
  {
    readonly invocationId: EldritchInvocationId;
    readonly optionId: CreationChoiceOptionId;
    readonly label: string;
    readonly prerequisites: readonly EldritchInvocationPrerequisite[];
    readonly repeatability:
      | {
          readonly kind: "once";
        }
      | {
          readonly kind: "repeatable";
          readonly choice: EldritchInvocationRepeatableChoiceRule;
        };
    readonly slotFreeSelfCastSpellId: string &
      import("effect/Brand").Brand<"UnitId">;
  },
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
  EldritchInvocationOption,
];
export declare const LEVEL_ONE_ELDRITCH_INVOCATION_OPTIONS: (
  | EldritchInvocationOption
  | {
      readonly invocationId: EldritchInvocationId;
      readonly optionId: CreationChoiceOptionId;
      readonly label: string;
      readonly prerequisites: readonly EldritchInvocationPrerequisite[];
      readonly repeatability:
        | {
            readonly kind: "once";
          }
        | {
            readonly kind: "repeatable";
            readonly choice: EldritchInvocationRepeatableChoiceRule;
          };
      readonly slotFreeSelfCastSpellId: string &
        import("effect/Brand").Brand<"UnitId">;
    }
)[];
export declare function levelOneEldritchInvocationChoiceOptions(): readonly CreationChoiceOption[];
export declare function eldritchInvocationIdForOptionId(
  optionId: CreationChoiceOptionId,
): EldritchInvocationId | undefined;
export declare function eldritchInvocationOptionForInvocationId(
  invocationId: EldritchInvocationId,
): EldritchInvocationOption | undefined;
export declare function isRepeatableEldritchInvocation(
  invocationId: EldritchInvocationId,
): boolean;
export declare function eldritchInvocationRepeatableChoiceSatisfiesRule(input: {
  readonly unitLibrary: UnitCatalog;
  readonly choiceRule: EldritchInvocationRepeatableChoiceRule;
  readonly repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice;
}): boolean;
export declare function knownWarlockCantripSatisfiesEldritchInvocationRule(input: {
  readonly unitLibrary: UnitCatalog;
  readonly cantripId: UnitRecord["id"];
  readonly cantrip: Extract<
    EldritchInvocationPrerequisite,
    {
      readonly kind: "knownWarlockCantrip";
    }
  >["cantrip"];
  readonly minimumRangeFeet?: number;
}): boolean;
export declare function selectedEldritchInvocationFeatures(input: {
  readonly selectedFromUnitId: UnitRecord["id"];
  readonly optionIds: readonly CreationChoiceOptionId[];
}): readonly {
  readonly kind: "selectedEldritchInvocation";
  readonly selectedFromUnitId: UnitRecord["id"];
  readonly selection: Extract<
    CharacterBuildEldritchInvocationSelection,
    {
      readonly kind: "nonRepeatable";
    }
  >;
}[];
