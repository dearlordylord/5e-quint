import type { CharacterBuildEquipmentIssue } from "./character-build-equipment.ts";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type {
  CharacterBuildAdvancementIssue,
  CharacterBuildClassLevelGain,
} from "./character-build-advancement.ts";
import type {
  CharacterCreationDecisionsSchema,
  CharacterPreparedSpellSelectionsSchema,
  StoredCharacterBuildSchema,
  StoredCharacterDevelopmentSchema,
} from "./character-development-schema.ts";
import type { CharacterClassLevel } from "@dnd/shared/game-facts";
import type { ClassUnitNameIssue } from "./character-progression-algebra.ts";
import type {
  CreationHoleSource,
  CreationFinalizationIssue,
  NonEmptyReadonlyArray,
} from "./types.ts";
export type CharacterCreationDecisions =
  typeof CharacterCreationDecisionsSchema.Type;
export type CharacterCreationChoiceDecision =
  CharacterCreationDecisions["choices"][number];
type MasteryLevelGain = Extract<
  CharacterBuildClassLevelGain,
  {
    readonly weaponMastery: unknown;
  }
>;
export type AcceptedCharacterLevelGain = (
  | {
      readonly gain: MasteryLevelGain;
      readonly masteredWeaponIdsBeforeGain: readonly UnitRecord["id"][];
    }
  | {
      readonly gain: Exclude<CharacterBuildClassLevelGain, MasteryLevelGain>;
      readonly masteredWeaponIdsBeforeGain?: never;
    }
) & {
  readonly preparedSpellIdsBeforeGain?: readonly UnitRecord["id"][];
};
export type CharacterDevelopment = {
  readonly creation: CharacterCreationDecisions;
  readonly levelGains: readonly AcceptedCharacterLevelGain[];
};
export type CharacterPreparedSpellSelection =
  (typeof CharacterPreparedSpellSelectionsSchema.Type)[number];
export type StoredCharacterDevelopment =
  typeof StoredCharacterDevelopmentSchema.Type;
export type StoredCharacterBuild = typeof StoredCharacterBuildSchema.Type;
export type CharacterMutableFeatureSelection =
  StoredCharacterBuild["mutableFeatureSelections"][number];
export type RetainedCharacterEquipment = StoredCharacterBuild["equipment"];
export type CharacterClassLevelGainInputIssue =
  | ClassUnitNameIssue
  | CharacterBuildAdvancementIssue;
export type CharacterPreparationIssue = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly message: string;
};
export type CharacterCreationDecisionIssue =
  | {
      readonly tag: "invalidCreation";
      readonly issues: NonEmptyReadonlyArray<CreationFinalizationIssue>;
    }
  | {
      readonly tag: "invalidCreationChoices";
      readonly choices: NonEmptyReadonlyArray<CharacterCreationChoiceDecision>;
    }
  | {
      readonly tag: "missingCreationChoices";
      readonly sources: NonEmptyReadonlyArray<CreationHoleSource>;
    };
export type CharacterDevelopmentIssue =
  | CharacterCreationDecisionIssue
  | {
      readonly tag: "invalidLevelGain";
      readonly characterLevel: CharacterClassLevel;
      readonly cause: CharacterClassLevelGainInputIssue;
    }
  | {
      readonly tag: "invalidLevelGainPreparation";
      readonly characterLevel: CharacterClassLevel;
      readonly cause: CharacterPreparationIssue;
    }
  | {
      readonly tag: "invalidRetainedPreparation";
      readonly cause: CharacterPreparationIssue;
    }
  | {
      readonly tag: "invalidRetainedEquipment";
      readonly causes: NonEmptyReadonlyArray<CharacterBuildEquipmentIssue>;
    }
  | {
      readonly tag: "invalidRetainedFeatureSelection";
      readonly cause: import("./mutable-class-choices.ts").MutableClassChoiceIssue;
    }
  | {
      readonly tag: "invalidLevelGainMastery";
      readonly characterLevel: CharacterClassLevel;
      readonly cause: import("./mutable-class-choices.ts").MutableClassChoiceIssue;
    }
  | {
      readonly tag: "unexpectedLevelGainMasteryCheckpoint";
      readonly characterLevel: CharacterClassLevel;
    }
  | {
      readonly tag: "levelGainBeyondMaximum";
      readonly gainIndex: number;
    };
export {};
