import {
  type CharacterBattleSpellSlotState,
  type CharacterBattleInvocationFeature,
  type CharacterBattleClassLevelInit,
  type CharacterBattleWeaponMasterySelection,
  type CharacterBattleBookOfShadowsPresence,
  type CharacterUnarmedStrikeActionOption,
  type CharacterBattleLoadoutRef,
  type CharacterBattleCreatureInitWeaponAttack,
  type CharacterBattleCreatureInit,
  type CharacterBattleOtherOwnedWeaponInit,
  type BattleStateInitIssue,
} from "@dnd/battle-runtime/consumer-protocol";
import type { CharacterBuildProficiencies } from "@dnd/character-creation-runtime";
import {
  type CharacterBuildProjection,
  type CharacterBuildProjectionCause,
  type CharacterBuildProjectionIssue,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  type CharacterSheetDruidCircleLand,
  type CharacterSheetArmorClassBaseChoice,
  type CharacterSheetResourceExpenditure,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import {
  type ArmorClassBaseSource,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { type ReadonlyNonEmptyArray, type WeaponGrip } from "@dnd/shared/types";
import type { UnitRecord, WeaponProficiency } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import {
  type BattleSupportProfileIssue,
  type BattleWeaponDefinitionAdmissionIssue,
} from "./battle-support-profiles.ts";
import { Result } from "effect";
export type CharacterBattleRuntimeIssueMessage = (
  issue: BattleCreatureInitIssue | BattleStateInitIssue,
) => string;
type CharacterBattleBuildProjectionPhase =
  | "derivedState"
  | "hitPoints"
  | "proficiencies"
  | "classLevels"
  | "supportProfiles"
  | "resources"
  | "spellcasting"
  | "species"
  | "armorClass"
  | "equipment"
  | "druidWildShape"
  | "metamagic";
type CharacterBattleBuildProjectionReasonFor<
  Cause extends CharacterBuildProjectionCause = CharacterBuildProjectionCause,
> = Cause extends CharacterBuildProjectionCause
  ? {
      readonly kind: "characterBuildProjection";
      readonly phase: CharacterBattleBuildProjectionPhase;
      readonly cause: Cause["tag"];
    } & Omit<Cause, "tag" | "reason"> &
      (Cause extends {
        readonly reason: infer CauseReason;
      }
        ? {
            readonly causeReason: CauseReason;
          }
        : Record<never, never>)
  : never;
export type CharacterBattleInitIssueReason =
  | {
      readonly kind: "characterBuildProjection";
      readonly phase: CharacterBattleBuildProjectionPhase;
    }
  | CharacterBattleBuildProjectionReasonFor
  | {
      readonly kind: "characterBattleInput";
      readonly field: "initiative" | "hitPointMaximum" | "currentHp";
      readonly constraint:
        | "integer"
        | "positive"
        | "notAboveBuildMaximum"
        | "notAboveMaximum";
    }
  | {
      readonly kind: "characterBattleInitialConditions";
      readonly constraint:
        | "grappledNeedsInitialGrapple"
        | "exhaustionLevelBelowLethal";
    }
  | {
      readonly kind: "characterBattleInvariant";
      readonly invariant:
        | "characterOriginRequired"
        | "distinctResourceUnits"
        | "distinctFeatureUnits"
        | "distinctWeaponMasteries"
        | "loadoutMatchesArmorClass";
    }
  | {
      readonly kind: "characterBattleResourceProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleSupportProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleClassLevelsProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleSpellProjection";
      readonly issueIndex: number;
    };
type CharacterBattleInitIssueFactFor<
  Reason extends CharacterBattleInitIssueReason =
    CharacterBattleInitIssueReason,
> = Reason extends CharacterBattleInitIssueReason
  ? Omit<Reason, "kind"> & {
      readonly reason: Reason["kind"];
    }
  : never;
export type CharacterBattleInitIssueFact = CharacterBattleInitIssueFactFor;
export declare function characterBattleInitIssueFactFields(
  reason: CharacterBattleInitIssueReason,
): CharacterBattleInitIssueFact;
export declare function characterBattleInitIssueReasonFromFact(
  fact: CharacterBattleInitIssueFact,
): CharacterBattleInitIssueReason;
export type BattleCreatureInitLeafIssue = {
  readonly tag: "battleCreatureInitIssue";
  readonly message: string;
} & CharacterBattleInitIssueFact;
type CharacterBattleSpellAccessProjectionIssueBase = {
  readonly tag: "characterBattleSpellAccessProjectionIssue";
  readonly message: string;
};
export type CharacterBattleSpellAccessProjectionIssue =
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly accessIndex: number;
      readonly featUnitId: UnitRecord["id"];
      readonly cause:
        | "missingSourceUnit"
        | "unsupportedSourceUnit"
        | "missingSpellListSource";
    })
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly accessIndex: number;
      readonly featUnitId: UnitRecord["id"];
      readonly cause: "invalidSpellSelection";
      readonly issueIndex: number;
    })
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly issueIndex: number;
      readonly cause: "invalidBuildSpellAccess";
    });
export type BattleCreatureInitIssueLeaf =
  | BattleCreatureInitLeafIssue
  | CharacterBattleSpellAccessProjectionIssue
  | CharacterBattleWeaponDefinitionIssue;
export type CharacterBattleWeaponDefinitionIssue =
  BattleWeaponDefinitionAdmissionIssue;
export type BattleCreatureInitIssue =
  | BattleCreatureInitIssueLeaf
  | {
      readonly tag: "battleCreatureInitIssues";
      /** Presentation-only summary; the independently checkable facts remain in `issues`. */
      readonly message: string;
      readonly issues: readonly [
        BattleCreatureInitIssueLeaf,
        BattleCreatureInitIssueLeaf,
        ...BattleCreatureInitIssueLeaf[],
      ];
    };
export declare function battleCreatureInitIssue(
  message: string,
  reason?: CharacterBattleInitIssueReason,
): Result.Result<never, BattleCreatureInitLeafIssue>;
export declare function battleCreatureInitIssueFromCharacterBuildProjection(
  issue: CharacterBuildProjectionIssue,
  phase: CharacterBattleBuildProjectionPhase,
): BattleCreatureInitLeafIssue;
export declare function battleCreatureInitIssuesFromCharacterBuildProjection(
  issues: ReadonlyNonEmptyArray<CharacterBuildProjectionIssue>,
  phase: CharacterBattleBuildProjectionPhase,
): Result.Result<never, BattleCreatureInitIssue>;
export declare function battleCreatureInitIssues(
  first: BattleCreatureInitIssueLeaf,
  second: BattleCreatureInitIssueLeaf,
  ...rest: ReadonlyArray<BattleCreatureInitIssueLeaf>
): Result.Result<
  never,
  Extract<
    BattleCreatureInitIssue,
    {
      tag: "battleCreatureInitIssues";
    }
  >
>;
export declare function battleCreatureInitIssueFromLeaves(
  issues: ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf>,
): Result.Result<never, BattleCreatureInitIssue>;
export declare function battleSupportProfileIssueLeaves(
  issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue>,
): ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf>;
export declare function battleSupportProfileIssuesToBattleCreatureInitIssue(
  issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue>,
): Result.Result<never, BattleCreatureInitIssue>;
export declare function battleCreatureInitIssuesFromMessages(
  messages: readonly string[],
  reasonForIndex: (index: number) => CharacterBattleInitIssueReason,
): Result.Result<never, BattleCreatureInitIssue>;
export declare function battleCreatureInitIssueLeaves(
  issue: BattleCreatureInitIssue,
): ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf>;
export declare function battleCreatureInitIssueMessage(
  issue: BattleCreatureInitIssue,
): string;
export declare function characterArmorClassState(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly baseChoice?: CharacterSheetArmorClassBaseChoice;
}): Result.Result<ArmorClassState, BattleCreatureInitIssue>;
export declare function characterUnarmoredArmorClassBases(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly shieldedBaseChoice?: CharacterSheetArmorClassBaseChoice;
  readonly unshieldedBaseChoice?: CharacterSheetArmorClassBaseChoice;
}): Result.Result<
  {
    readonly shielded: Extract<
      ArmorClassBaseSource,
      {
        readonly kind: "ability_sum";
      }
    >;
    readonly unshielded: Extract<
      ArmorClassBaseSource,
      {
        readonly kind: "ability_sum";
      }
    >;
  },
  BattleCreatureInitIssue
>;
export type CharacterBattleWeaponAttackInitProjection = {
  readonly attack: CharacterBattleCreatureInitWeaponAttack | null;
  readonly offHandAttack: CharacterBattleCreatureInitWeaponAttack | undefined;
  readonly otherOwnedWeapons: readonly CharacterBattleOtherOwnedWeaponInit[];
};
export declare const CHARACTER_WEAPON_ATTACK_SLOTS: readonly [
  "main",
  "offHand",
];
type CharacterWeaponLoadoutRequest =
  | {
      readonly slot: "main";
      readonly itemId: CharacterEquipmentItemId;
      readonly grip: WeaponGrip;
    }
  | {
      readonly slot: "offHand";
      readonly itemId: CharacterEquipmentItemId;
    };
type CharacterBattleWeaponAttackInitProjectionInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
  readonly classLevels: readonly CharacterBattleClassLevelInit[];
  readonly pactBladeBondedWeaponItemId?: CharacterEquipmentItemId;
};
export declare function characterBattleWeaponAttackInitProjection(
  input: CharacterBattleWeaponAttackInitProjectionInput,
): Result.Result<
  CharacterBattleWeaponAttackInitProjection,
  BattleCreatureInitIssue
>;
export declare function characterWeaponProficiencies(
  proficiencies: CharacterBuildProficiencies,
): readonly WeaponProficiency[];
export declare function characterBattleWeaponAttackInitProjectionFromWeaponProficiencies(
  input: CharacterBattleWeaponAttackInitProjectionInput,
  weaponProficiencies: readonly WeaponProficiency[],
): Result.Result<
  CharacterBattleWeaponAttackInitProjection,
  BattleCreatureInitIssue
>;
export declare function characterBattleLoadoutFromBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBattleLoadoutRef, BattleCreatureInitLeafIssue>;
export declare function characterPactBladeBondedWeaponItemId(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly itemId:
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["weapon"]
      >["itemId"]
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
      >["itemId"]
    | undefined;
}): Result.Result<
  | NonNullable<
      CharacterBuildProjection["equipment"]["loadout"]["weapon"]
    >["itemId"]
  | NonNullable<
      CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
    >["itemId"]
  | undefined,
  BattleCreatureInitIssue
>;
type CharacterEquippedWeaponBattleBlocker = {
  readonly slot: CharacterWeaponLoadoutRequest["slot"];
  readonly itemId: CharacterEquipmentItemId;
  readonly weaponUnitId: UnitRecord["id"];
  readonly messages: readonly [string, ...string[]];
  readonly weaponDefinitionAdmittedOwnedAlternatives: readonly CharacterEquipmentItemId[];
};
export declare function characterBuildEquippedWeaponBattleBlockers(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterEquippedWeaponBattleBlocker[],
  BattleCreatureInitIssue
>;
export declare function characterBaseUnarmedStrikeActionOption(
  build: CharacterBuildProjection,
  unitLibrary?: UnitCatalog,
  classLevels?: readonly CharacterBattleClassLevelInit[],
): Result.Result<CharacterUnarmedStrikeActionOption, BattleCreatureInitIssue>;
export declare function characterInvocationFeatures(
  build: CharacterBuildProjection,
): readonly CharacterBattleInvocationFeature[];
export declare function characterSpellcasting(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly bookOfShadowsPresence?: CharacterBattleBookOfShadowsPresence;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand;
  readonly spellSlots?: readonly CharacterBattleSpellSlotState[];
  readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
}): Result.Result<
  NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
  BattleCreatureInitIssue
>;
/**
 * Whether a build casts spells in battle: through a class's Spellcasting, or
 * through spells a feat or species trait grants outside it.
 */
export declare function characterBattleBuildCastsSpells(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<boolean, BattleCreatureInitIssue>;
export declare function getRequiredUnit(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
): Result.Result<UnitRecord, BattleCreatureInitIssue>;
export {};
