import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  LOADOUT_ARMOR_SLOT,
  LOADOUT_SHIELD_SLOT,
  LOADOUT_WEAPON_SLOT,
} from "./phase1-manifest.ts";
import type {
  CharacterAlignment,
  CharacterBuildLoadout,
  SelectableStandardLanguage,
  CreationChoiceOptionId,
  CreationHole,
  NonEmptyReadonlyArray,
  ProgressionCapabilities,
  LoadoutSource,
  UnitChoiceKey,
  UnitChoiceSource,
  UnitRef,
} from "./types.ts";
import {
  type CharacterProgression,
  type ClassUnitId,
} from "./character-progression-types.ts";
import type { UnitRecord } from "@dnd/surface/surface/types";
export type SupportedLoadoutChoice =
  | {
      readonly slot: typeof LOADOUT_ARMOR_SLOT;
      readonly unitId: UnitRecord["id"];
      readonly optionId: CreationChoiceOptionId;
      readonly label: string;
      readonly buildSlot: "armor";
    }
  | {
      readonly slot: typeof LOADOUT_SHIELD_SLOT;
      readonly unitId: UnitRecord["id"];
      readonly optionId: CreationChoiceOptionId;
      readonly label: string;
      readonly buildSlot: "shield";
    }
  | {
      readonly slot: typeof LOADOUT_WEAPON_SLOT;
      readonly unitId: UnitRecord["id"];
      readonly optionId: CreationChoiceOptionId;
      readonly label: string;
      readonly buildSlot: "weapon";
      readonly grip: NonNullable<CharacterBuildLoadout["weapon"]>["grip"];
    };
type SupportProfileUnitChoiceKey = Exclude<
  UnitChoiceKey,
  | typeof CLASS_EQUIPMENT_CHOICE_KEY
  | typeof BACKGROUND_EQUIPMENT_CHOICE_KEY
  | typeof EQUIPMENT_PURCHASE_CHOICE_KEY
>;
export type CharacterCreationSupportProfile = {
  readonly unitOptionIdsByChoiceKey: Partial<
    Record<SupportProfileUnitChoiceKey, readonly CreationChoiceOptionId[]>
  >;
  readonly backgroundUnitIds: readonly UnitRecord["id"][];
  readonly purchasableEquipmentUnitIds: readonly UnitRecord["id"][];
  readonly equipmentPurchaseChoiceCount: 3;
  readonly loadoutChoices: readonly SupportedLoadoutChoice[];
  readonly manifest: {
    readonly languages: readonly SelectableStandardLanguage[];
    readonly alignments: readonly CharacterAlignment[];
  };
  readonly progressionCapabilities: ProgressionCapabilities;
  readonly characterBuildResourceUnitIds: readonly UnitRecord["id"][];
};
export declare function fixedProgressionForClassPath(
  classPath: NonEmptyReadonlyArray<ClassUnitId>,
): CharacterProgression;
export declare function supportedCharacterProgressions(
  supportProfile: CharacterCreationSupportProfile,
): readonly CharacterProgression[];
export declare const CHARACTER_CREATION_SUPPORT_PROFILE: {
  readonly unitOptionIdsByChoiceKey: {
    readonly class_feature_feat_choice: readonly [
      ...CreationChoiceOptionId[],
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly class_subclass_choice: CreationChoiceOptionId[];
    readonly class_feature_ability_score_increase_choice: readonly CreationChoiceOptionId[];
    readonly class_feature_proficiency_choice: readonly CreationChoiceOptionId[];
    readonly class_skill_proficiency_choice: CreationChoiceOptionId[];
    readonly origin_feat_proficiency_choice: readonly CreationChoiceOptionId[];
    readonly species_trait_proficiency_choice: CreationChoiceOptionId[];
    readonly species_origin_feat_choice: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly species_origin_feat_proficiency_choice: readonly CreationChoiceOptionId[];
    readonly class_feature_language_choice: CreationChoiceOptionId[];
    readonly divine_order: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly primal_order: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly blessed_strikes: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly elemental_fury: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly elemental_affinity: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly paladin_fighting_style: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly ranger_fighting_style: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly attack_roll_defense_choice: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly hunters_prey: readonly [
      CreationChoiceOptionId,
      CreationChoiceOptionId,
    ];
    readonly class_tool_proficiency_choice: readonly CreationChoiceOptionId[];
    readonly bard_multiclass_skill_proficiency: CreationChoiceOptionId[];
    readonly bard_multiclass_musical_instrument_proficiency: CreationChoiceOptionId[];
    readonly ranger_multiclass_skill_proficiency: CreationChoiceOptionId[];
    readonly rogue_multiclass_skill_proficiency: CreationChoiceOptionId[];
    readonly eldritch_invocations: CreationChoiceOptionId[];
    readonly sorcerer_metamagic_options: CreationChoiceOptionId[];
    readonly weapon_mastery_options: readonly CreationChoiceOptionId[];
  };
  readonly backgroundUnitIds: readonly [
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
  ];
  readonly purchasableEquipmentUnitIds: readonly [
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
  ];
  readonly equipmentPurchaseChoiceCount: 3;
  readonly loadoutChoices: readonly [
    {
      readonly slot: "armor";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Worn";
      readonly buildSlot: "armor";
    },
    {
      readonly slot: "armor";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Worn";
      readonly buildSlot: "armor";
    },
    {
      readonly slot: "shield";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Wielded";
      readonly buildSlot: "shield";
    },
    {
      readonly slot: "weapon";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Wielded one-handed";
      readonly buildSlot: "weapon";
      readonly grip: "one_handed";
    },
    {
      readonly slot: "weapon";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Wielded one-handed";
      readonly buildSlot: "weapon";
      readonly grip: "one_handed";
    },
    {
      readonly slot: "weapon";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Wielded one-handed";
      readonly buildSlot: "weapon";
      readonly grip: "one_handed";
    },
    {
      readonly slot: "weapon";
      readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly optionId: CreationChoiceOptionId;
      readonly label: "Wielded one-handed";
      readonly buildSlot: "weapon";
      readonly grip: "one_handed";
    },
  ];
  readonly manifest: {
    readonly languages: (
      | "Common Sign Language"
      | "Draconic"
      | "Dwarvish"
      | "Elvish"
      | "Giant"
      | "Gnomish"
      | "Goblin"
      | "Halfling"
      | "Orc"
    )[];
    readonly alignments: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<CharacterAlignment>;
  };
  readonly progressionCapabilities: {
    readonly singleClassLevelFrontiers: readonly [
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
      {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly throughClassLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
      },
    ];
    readonly firstMulticlassLevelGains: readonly [
      ...{
        startingClassUnitId: string & import("effect/Brand").Brand<"UnitId">;
        gainedClassUnitId: string & import("effect/Brand").Brand<"UnitId">;
      }[],
      {
        readonly startingClassUnitId: string &
          import("effect/Brand").Brand<"UnitId">;
        readonly gainedClassUnitId: string &
          import("effect/Brand").Brand<"UnitId">;
      },
    ];
  };
  readonly characterBuildResourceUnitIds: readonly [
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
    string & import("effect/Brand").Brand<"UnitId">,
  ];
};
export declare function unsupportedHoleSelectionOptionId(
  hole: CreationHole,
  optionIds: readonly CreationChoiceOptionId[],
  supportProfile: CharacterCreationSupportProfile,
): CreationChoiceOptionId | undefined;
export declare function supportedHoleOptionIds(
  hole: CreationHole,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationChoiceOptionId[] | undefined;
export declare function supportedUnitOptionIds(
  choiceKey: SupportProfileUnitChoiceKey,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationChoiceOptionId[];
export declare function supportedHoleOptionIdSet(
  hole: CreationHole,
  supportProfile: CharacterCreationSupportProfile,
): ReadonlySet<CreationChoiceOptionId> | undefined;
export declare function supportedClassUnitIds(
  supportProfile: CharacterCreationSupportProfile,
): readonly UnitRecord["id"][];
export declare function supportedBackgroundUnitIds(
  supportProfile: CharacterCreationSupportProfile,
): readonly UnitRecord["id"][];
export declare function supportedSpeciesUnitIds(): readonly UnitRecord["id"][];
export declare function finalizableSpeciesUnitIds(): readonly UnitRecord["id"][];
export declare function speciesUnitIdsWithSupportedTraitChoices(): readonly UnitRecord["id"][];
export declare function supportedPurchasableEquipmentUnitIds(
  supportProfile: CharacterCreationSupportProfile,
): readonly UnitRecord["id"][];
export declare function supportedPurchasableEquipmentUnitIdsForClass(
  classUnitId: UnitRecord["id"],
  supportProfile: CharacterCreationSupportProfile,
): readonly UnitRecord["id"][];
export declare function supportedEquipmentPurchaseChoiceCount(
  supportProfile: CharacterCreationSupportProfile,
): number;
export declare function supportedLoadoutChoices(
  supportProfile: CharacterCreationSupportProfile,
): readonly SupportedLoadoutChoice[];
export declare function isSupportedProgression(
  progression: CharacterProgression,
  supportProfile: CharacterCreationSupportProfile,
): boolean;
/** Support concerns the acquired classes. Hit Point rules remain independent. */
export declare function isSupportedClassPath(
  classPath: NonEmptyReadonlyArray<ClassUnitId>,
  capabilities: ProgressionCapabilities,
): boolean;
export declare function supportsCharacterBuildResourceUnitId(
  unitId: UnitRecord["id"],
  supportProfile: CharacterCreationSupportProfile,
): boolean;
export declare function supportedLoadoutChoiceForSource(
  source: LoadoutSource,
  supportProfile: CharacterCreationSupportProfile,
): SupportedLoadoutChoice | undefined;
export declare function unitRefsForSupportedSelectedUnitChoice(
  source: UnitChoiceSource,
  options: readonly {
    readonly unitRef?: UnitRef;
  }[],
): readonly UnitRecord["id"][];
export {};
