import type { CharacterDevelopmentIssue } from "./character-development-types.ts";
import { Brand, Result } from "effect";
import {
  type CharacterClassLevel,
  type ClassName,
} from "@dnd/shared/game-facts";
import type { FeatRecord, UnitRecord } from "@dnd/surface/surface/types";
import {
  type CharacterProgressionLevelIssue,
  type ClassUnitId,
  type HigherLevelClassHitPointRule,
  type RolledHitDieResultAboveHitDie,
} from "./character-progression-types.ts";
import {
  type CharacterBuild,
  type CharacterBuildProjection,
  type CharacterBuildEldritchInvocationRepeatableChoice,
  type UnitChoiceKey,
  type CharacterBuildSpellcasting,
  type CharacterBuildSpellcastingSource,
  type CreationChoiceOptionId,
  type EldritchInvocationId,
  type SorcererMetamagicOptionId,
  type UnitCatalog,
} from "./types.ts";
import {
  type EldritchInvocationPrerequisite,
  type EldritchInvocationSelection,
} from "./eldritch-invocations.ts";
import { type ListPreparedReadableSpellcasting } from "./class-spellcasting.ts";
export type FighterClassUnitId = ClassUnitId &
  Brand.Brand<"FighterClassUnitId">;
export type WarlockClassUnitId = ClassUnitId &
  Brand.Brand<"WarlockClassUnitId">;
export type SorcererClassUnitId = ClassUnitId &
  Brand.Brand<"SorcererClassUnitId">;
export type FightingStyleFeatUnitId = UnitRecord["id"] &
  Brand.Brand<"FightingStyleFeatUnitId">;
export type FightingStyleCantripUnitId = UnitRecord["id"] &
  Brand.Brand<"FightingStyleCantripUnitId">;
export type WeaponMasteryFeatureUnitId = UnitRecord["id"] &
  Brand.Brand<"WeaponMasteryFeatureUnitId">;
export type WeaponMasteryWeaponUnitId = UnitRecord["id"] &
  Brand.Brand<"WeaponMasteryWeaponUnitId">;
export type CharacterBuildPlainClassLevelGain = {
  readonly tag: "classLevelGain";
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
};
export type CharacterBuildFighterFightingStyleReplacementLevelGain = {
  readonly tag: "fighterLevelGainWithFightingStyleReplacement";
  readonly classUnitId: FighterClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly replacement: {
    readonly selectedFeatUnitId: FightingStyleFeatUnitId;
  };
};
export type CharacterBuildFightingStyleCantripReplacementLevelGain = {
  readonly tag: "classLevelGainWithFightingStyleCantripReplacement";
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly replacement: {
    readonly replaceCantripId: FightingStyleCantripUnitId;
    readonly selectedCantripId: FightingStyleCantripUnitId;
  };
  readonly preparedSpellcasting: CharacterBuildListPreparedSpellcastingLevelGain;
};
export type CharacterBuildListPreparedSpellcastingOnlyLevelGain = {
  readonly tag: "classLevelGainWithListPreparedSpellcasting";
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly preparedSpellcasting: CharacterBuildListPreparedSpellcastingLevelGain;
};
export type CharacterBuildListPreparedSpellcastingLevelGain = {
  readonly gainedPreparedSpells: readonly UnitRecord["id"][];
  readonly preparedSpellReplacement?: {
    readonly replaceSpellId: UnitRecord["id"];
    readonly selectedSpellId: UnitRecord["id"];
  };
};
export type CharacterBuildWeaponMasteryOnlyLevelGain = {
  readonly tag: "classLevelGainWithWeaponMasterySelection";
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly weaponMastery: {
    readonly featureUnitId: WeaponMasteryFeatureUnitId;
    readonly selectedWeaponUnitIds: readonly WeaponMasteryWeaponUnitId[];
  };
};
export type CharacterBuildFighterWeaponMasteryAndFightingStyleReplacementLevelGain =
  {
    readonly tag: "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement";
    readonly classUnitId: FighterClassUnitId;
    readonly hitPointRule: HigherLevelClassHitPointRule;
    readonly weaponMastery: {
      readonly featureUnitId: WeaponMasteryFeatureUnitId;
      readonly selectedWeaponUnitIds: readonly WeaponMasteryWeaponUnitId[];
    };
    readonly fightingStyleReplacement: {
      readonly selectedFeatUnitId: FightingStyleFeatUnitId;
    };
  };
export type CharacterBuildWeaponMasteryLevelGain =
  | CharacterBuildWeaponMasteryOnlyLevelGain
  | CharacterBuildFighterWeaponMasteryAndFightingStyleReplacementLevelGain;
export type CharacterBuildWarlockPactMagicLevelGain = {
  readonly gainedCantrips: readonly UnitRecord["id"][];
  readonly cantripReplacement?: {
    readonly replaceCantripId: UnitRecord["id"];
    readonly selectedCantripId: UnitRecord["id"];
  };
  readonly gainedPreparedSpells: readonly UnitRecord["id"][];
  readonly preparedSpellReplacement?: {
    readonly replaceSpellId: UnitRecord["id"];
    readonly selectedSpellId: UnitRecord["id"];
  };
};
export type CharacterBuildSorcererMetamagicLevelGain = {
  readonly tag: "sorcererLevelGain";
  readonly classUnitId: SorcererClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly preparedSpellcasting?: CharacterBuildListPreparedSpellcastingLevelGain;
  readonly metamagic: {
    readonly gainedOptions: readonly SorcererMetamagicOptionId[];
    readonly replacement?: {
      readonly replaceOptionId: SorcererMetamagicOptionId;
      readonly selectedOptionId: SorcererMetamagicOptionId;
    };
  };
};
export type CharacterBuildWarlockLevelGain = {
  readonly tag: "warlockLevelGain";
  readonly classUnitId: WarlockClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly pactMagic: CharacterBuildWarlockPactMagicLevelGain;
  readonly eldritchInvocations: {
    readonly gainedInvocations: readonly EldritchInvocationSelection[];
    readonly replacement?: {
      readonly replaceInvocation: EldritchInvocationSelection;
      readonly selectedInvocation: EldritchInvocationSelection;
    };
  };
};
export type CharacterBuildWarlockEldritchInvocationSelectionInput =
  | {
      readonly kind: "nonRepeatable";
      readonly invocationId: string | EldritchInvocationId;
    }
  | {
      readonly kind: "repeatable";
      readonly invocationId: string | EldritchInvocationId;
      readonly repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice;
    };
export type CharacterBuildClassLevelGain = (
  | CharacterBuildPlainClassLevelGain
  | CharacterBuildListPreparedSpellcastingOnlyLevelGain
  | CharacterBuildFighterFightingStyleReplacementLevelGain
  | CharacterBuildFightingStyleCantripReplacementLevelGain
  | CharacterBuildWeaponMasteryLevelGain
  | CharacterBuildSorcererMetamagicLevelGain
  | CharacterBuildWarlockLevelGain
) & {
  readonly gainedChoices?: readonly [
    CharacterBuildChoiceGain,
    ...CharacterBuildChoiceGain[],
  ];
};
export type CharacterBuildChoiceGain =
  | CharacterBuildFeatChoiceGain
  | {
      readonly kind: "unitChoice";
      readonly featureUnitId: UnitRecord["id"];
      readonly choiceKey: UnitChoiceKey;
      readonly optionIds: readonly CreationChoiceOptionId[];
    }
  | {
      readonly kind: "preparedSpellAccess";
      readonly featureUnitId: UnitRecord["id"];
      readonly spellIds: readonly UnitRecord["id"][];
    };
export type CharacterBuildFeatChoiceGain = {
  readonly kind: "feat";
  readonly featureUnitId: UnitRecord["id"];
  readonly grantLevel: CharacterClassLevel;
  readonly selectedFeatUnitId: UnitRecord["id"];
  readonly abilityScoreIncreaseOptionId?: CreationChoiceOptionId;
};
export declare const CHARACTER_BUILD_CLASS_LEVEL_GAIN_TAGS: readonly [
  "classLevelGain",
  "classLevelGainWithListPreparedSpellcasting",
  "fighterLevelGainWithFightingStyleReplacement",
  "classLevelGainWithFightingStyleCantripReplacement",
  "classLevelGainWithWeaponMasterySelection",
  "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
  "sorcererLevelGain",
  "warlockLevelGain",
];
export type CharacterBuildAdvancementIssue =
  | {
      readonly code: "listPreparedSpellReplacementRequiresLongRest";
      readonly message: string;
    }
  | {
      readonly code: "invalidPreparationReplay";
      readonly cause: CharacterDevelopmentIssue;
      readonly message: string;
    }
  | {
      readonly code: "invalidFeatChoiceGains";
      readonly message: string;
    }
  | ({
      readonly code: "rolledHitDieResultAboveHitDie";
      readonly message: string;
    } & RolledHitDieResultAboveHitDie)
  | {
      readonly code: "invalidWizardSpellcastingGains";
      readonly message: string;
    }
  | {
      readonly code: "invalidPreparedSpellAccessGain";
      readonly message: string;
    }
  | {
      readonly code: "invalidClassLevelChoices";
      readonly message: string;
    }
  | {
      readonly code: "unknownUnitId";
      readonly unitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "nonClassUnit";
      readonly unitId: UnitRecord["id"];
      readonly unitKind: UnitRecord["kind"];
      readonly message: string;
    }
  | {
      readonly code: "nonFighterClassLevelGain";
      readonly classUnitId: UnitRecord["id"];
      readonly className?: ClassName;
      readonly message: string;
    }
  | {
      readonly code: "nonWarlockClassLevelGain";
      readonly classUnitId: UnitRecord["id"];
      readonly className?: ClassName;
      readonly message: string;
    }
  | {
      readonly code: "nonSorcererClassLevelGain";
      readonly classUnitId: UnitRecord["id"];
      readonly className?: ClassName;
      readonly message: string;
    }
  | {
      readonly code: "nonFightingStyleFeat";
      readonly unitId: UnitRecord["id"];
      readonly unitKind?: UnitRecord["kind"];
      readonly featCategory?: FeatRecord["category"];
      readonly message: string;
    }
  | {
      readonly code: "missingFightingStyleFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousFightingStyleFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitIds: readonly UnitRecord["id"][];
      readonly message: string;
    }
  | {
      readonly code: "invalidFightingStyleReplacement";
      readonly selectedFeatUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingSelectedFightingStyle";
      readonly featureUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousSelectedFightingStyle";
      readonly featureUnitId: UnitRecord["id"];
      readonly count: number;
      readonly message: string;
    }
  | {
      readonly code: "sameFightingStyleReplacement";
      readonly selectedFeatUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingFightingStyleCantripFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousFightingStyleCantripFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitIds: readonly UnitRecord["id"][];
      readonly message: string;
    }
  | {
      readonly code: "missingFightingStyleCantripSpellcastingSource";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidFightingStyleCantripSelectionCount";
      readonly featureUnitId: UnitRecord["id"];
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidFightingStyleCantripReplacement";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingFightingStyleCantripReplacement";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "sameFightingStyleCantripReplacement";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "duplicateFightingStyleCantripSelection";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingListPreparedSpellcasting";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidListPreparedSpellSelectionCount";
      readonly classLevel: number;
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidListPreparedSpellGainCount";
      readonly classLevel: number;
      readonly expectedGains: number;
      readonly actualGains: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidListPreparedSpellChoice";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingListPreparedSpellReplacement";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "sameListPreparedSpellReplacement";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "duplicateListPreparedSpellSelection";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "nonWeaponMasteryFeature";
      readonly unitId: UnitRecord["id"];
      readonly unitKind?: UnitRecord["kind"];
      readonly message: string;
    }
  | {
      readonly code: "nonWeaponMasteryWeapon";
      readonly unitId: UnitRecord["id"];
      readonly unitKind?: UnitRecord["kind"];
      readonly message: string;
    }
  | {
      readonly code: "missingWeaponMasteryFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousWeaponMasteryFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitIds: readonly UnitRecord["id"][];
      readonly message: string;
    }
  | {
      readonly code: "weaponMasteryFeatureClassMismatch";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidWeaponMasterySelectionCount";
      readonly classLevel: number;
      readonly featureUnitId: UnitRecord["id"];
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "duplicateWeaponMasterySelection";
      readonly featureUnitId: UnitRecord["id"];
      readonly weaponUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidWeaponMasterySelection";
      readonly featureUnitId: UnitRecord["id"];
      readonly weaponUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingExistingWeaponMasterySelection";
      readonly featureUnitId: UnitRecord["id"];
      readonly weaponUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingEldritchInvocationFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousEldritchInvocationFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitIds: readonly UnitRecord["id"][];
      readonly message: string;
    }
  | {
      readonly code: "unknownEldritchInvocation";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "invalidEldritchInvocationSelectionCount";
      readonly warlockLevel: number;
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidEldritchInvocationGainCount";
      readonly warlockLevel: number;
      readonly expectedGains: number;
      readonly actualGains: number;
      readonly message: string;
    }
  | {
      readonly code: "missingSelectedEldritchInvocation";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "ambiguousSelectedEldritchInvocation";
      readonly invocationId: EldritchInvocationId;
      readonly count: number;
      readonly message: string;
    }
  | {
      readonly code: "sameEldritchInvocationReplacement";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "missingRepeatableEldritchInvocationChoice";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "invalidRepeatableEldritchInvocationChoice";
      readonly invocationId: EldritchInvocationId;
      readonly repeatableChoice?: CharacterBuildEldritchInvocationRepeatableChoice;
      readonly message: string;
    }
  | {
      readonly code: "lockedEldritchInvocationReplacement";
      readonly replaceInvocationId: EldritchInvocationId;
      readonly dependentInvocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "duplicateEldritchInvocationSelection";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "missingWarlockPactMagicSpellcasting";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicCantripSelectionCount";
      readonly warlockLevel: number;
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicCantripGainCount";
      readonly warlockLevel: number;
      readonly expectedGains: number;
      readonly actualGains: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicPreparedSpellSelectionCount";
      readonly warlockLevel: number;
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicPreparedSpellGainCount";
      readonly warlockLevel: number;
      readonly expectedGains: number;
      readonly actualGains: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicSlotProjection";
      readonly warlockLevel: number;
      readonly expectedCount: number;
      readonly expectedSlotLevel: number;
      readonly actualCount?: number;
      readonly actualSlotLevel?: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicCantripChoice";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "invalidWarlockPactMagicPreparedSpellChoice";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingWarlockPactMagicCantripReplacement";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingWarlockPactMagicPreparedSpellReplacement";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "sameWarlockPactMagicCantripReplacement";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "sameWarlockPactMagicPreparedSpellReplacement";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "missingSorcererMetamagicFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "ambiguousSorcererMetamagicFeatureChoice";
      readonly classUnitId: UnitRecord["id"];
      readonly featureUnitIds: readonly UnitRecord["id"][];
      readonly message: string;
    }
  | {
      readonly code: "unknownSorcererMetamagicOption";
      readonly optionId: string;
      readonly message: string;
    }
  | {
      readonly code: "invalidSorcererMetamagicOption";
      readonly optionId: SorcererMetamagicOptionId;
      readonly message: string;
    }
  | {
      readonly code: "invalidSorcererMetamagicSelectionCount";
      readonly sorcererLevel: number;
      readonly expectedCount: number;
      readonly actualCount: number;
      readonly message: string;
    }
  | {
      readonly code: "unsupportedSorcererPreparedSpellcastingGain";
      readonly sorcererLevel: number;
      readonly message: string;
    }
  | {
      readonly code: "invalidSorcererMetamagicGainCount";
      readonly sorcererLevel: number;
      readonly expectedGains: number;
      readonly actualGains: number;
      readonly message: string;
    }
  | {
      readonly code: "missingSelectedSorcererMetamagicOption";
      readonly optionId: SorcererMetamagicOptionId;
      readonly message: string;
    }
  | {
      readonly code: "sameSorcererMetamagicReplacement";
      readonly optionId: SorcererMetamagicOptionId;
      readonly message: string;
    }
  | {
      readonly code: "duplicateSorcererMetamagicOption";
      readonly optionId: SorcererMetamagicOptionId;
      readonly message: string;
    }
  | {
      readonly code: "duplicateWarlockPactMagicCantrip";
      readonly cantripId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "duplicateWarlockPactMagicPreparedSpell";
      readonly spellId: UnitRecord["id"];
      readonly message: string;
    }
  | {
      readonly code: "unmetEldritchInvocationPrerequisite";
      readonly invocationId: EldritchInvocationId;
      readonly prerequisite: EldritchInvocationPrerequisite;
      readonly message: string;
    }
  | {
      readonly code: "invalidCharacterProgressionLevel";
      readonly issue: CharacterProgressionLevelIssue;
      readonly message: string;
    };
export declare function fighterClassUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
}): Result.Result<FighterClassUnitId, CharacterBuildAdvancementIssue>;
export declare function warlockClassUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
}): Result.Result<WarlockClassUnitId, CharacterBuildAdvancementIssue>;
export declare function sorcererClassUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
}): Result.Result<SorcererClassUnitId, CharacterBuildAdvancementIssue>;
export declare function fightingStyleFeatUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly unitId: UnitRecord["id"];
}): Result.Result<FightingStyleFeatUnitId, CharacterBuildAdvancementIssue>;
export declare function fightingStyleCantripUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly unitId: UnitRecord["id"];
}): Result.Result<FightingStyleCantripUnitId, CharacterBuildAdvancementIssue>;
export declare function weaponMasteryFeatureUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly unitId: UnitRecord["id"];
}): Result.Result<WeaponMasteryFeatureUnitId, CharacterBuildAdvancementIssue>;
export declare function weaponMasteryWeaponUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly unitId: UnitRecord["id"];
}): Result.Result<WeaponMasteryWeaponUnitId, CharacterBuildAdvancementIssue>;
export declare function weaponMasteryLevelGain(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly featureUnitId: UnitRecord["id"];
  readonly selectedWeaponUnitIds: readonly UnitRecord["id"][];
  readonly fightingStyleReplacement?: {
    readonly selectedFeatUnitId: UnitRecord["id"];
  };
}): Result.Result<
  CharacterBuildWeaponMasteryLevelGain,
  CharacterBuildAdvancementIssue
>;
export declare function fighterLevelGainWithFightingStyleReplacement(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly selectedFeatUnitId: UnitRecord["id"];
}): Result.Result<
  CharacterBuildFighterFightingStyleReplacementLevelGain,
  CharacterBuildAdvancementIssue
>;
export declare function classLevelGainWithFightingStyleCantripReplacement(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly replaceCantripId: UnitRecord["id"];
  readonly selectedCantripId: UnitRecord["id"];
  readonly preparedSpellcasting: CharacterBuildListPreparedSpellcastingLevelGain;
}): Result.Result<
  CharacterBuildFightingStyleCantripReplacementLevelGain,
  CharacterBuildAdvancementIssue
>;
export declare function warlockLevelGain(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly pactMagic?: CharacterBuildWarlockPactMagicLevelGain;
  readonly gainedInvocations: readonly CharacterBuildWarlockEldritchInvocationSelectionInput[];
  readonly replacement?: {
    readonly replaceInvocation: CharacterBuildWarlockEldritchInvocationSelectionInput;
    readonly selectedInvocation: CharacterBuildWarlockEldritchInvocationSelectionInput;
  };
}): Result.Result<
  CharacterBuildWarlockLevelGain,
  CharacterBuildAdvancementIssue
>;
export declare function sorcererLevelGain(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly preparedSpellcasting?: CharacterBuildListPreparedSpellcastingLevelGain;
  readonly gainedOptions: readonly (string | SorcererMetamagicOptionId)[];
  readonly replacement?: {
    readonly replaceOptionId: string | SorcererMetamagicOptionId;
    readonly selectedOptionId: string | SorcererMetamagicOptionId;
  };
}): Result.Result<
  CharacterBuildSorcererMetamagicLevelGain,
  CharacterBuildAdvancementIssue
>;
type CharacterBuildLevelGainInput<
  LevelGain extends CharacterBuildClassLevelGain = CharacterBuildClassLevelGain,
> = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: LevelGain;
};
export declare function preparationSourceForLevelGain(
  input: CharacterBuildLevelGainInput,
):
  | ({
      readonly spellcasting: CharacterBuildSpellcasting;
      readonly source: CharacterBuildSpellcastingSource;
      readonly eligible: ReadonlySet<UnitRecord["id"]>;
    } & (
      | {
          readonly kind: "shortRest";
        }
      | {
          readonly kind: "longRest";
          readonly replacementCount: Extract<
            ListPreparedReadableSpellcasting["preparedAccess"]["changeOn"],
            {
              readonly kind: "long_rest";
            }
          >["replacementCount"];
          readonly preparedCount: number;
          readonly alwaysPrepared: ReadonlySet<UnitRecord["id"]>;
        }
    ))
  | undefined;
export declare function applyCharacterBuildClassLevel(
  input: CharacterBuildLevelGainInput,
): Result.Result<CharacterBuildProjection, CharacterBuildAdvancementIssue>;
export type CharacterBuildFightingStyleReplacementRouteSubject =
  "selectedReference";
export type CharacterBuildFightingStyleReplacementRouteOwner = "characterBuild";
export type CharacterBuildFightingStyleReplacementRouteFill = "choiceSet";
export type CharacterBuildFightingStyleReplacementRouteEvent = {
  readonly kind: "applyCreationFillBatch";
  readonly subject: CharacterBuildFightingStyleReplacementRouteSubject;
  readonly fills: readonly [CharacterBuildFightingStyleReplacementRouteFill];
  readonly holes: readonly [];
  readonly owner: CharacterBuildFightingStyleReplacementRouteOwner;
};
export type CharacterBuildFightingStyleReplacementRoute<RouteEvent> = {
  readonly build: CharacterBuild;
  readonly route: readonly (
    | RouteEvent
    | CharacterBuildFightingStyleReplacementRouteEvent
  )[];
};
export type CharacterBuildWarlockLevelGainRouteSubject = "selectedReference";
export type CharacterBuildWarlockLevelGainRouteFill = "choiceSet";
export type CharacterBuildWarlockLevelGainAcceptedRouteOwner = "characterBuild";
export type CharacterBuildWarlockLevelGainRejectedRouteOwner =
  "creationSupportProfileAdmission";
export type CharacterBuildWarlockLevelGainAcceptedRouteEvent = {
  readonly kind: "applyCreationFillBatch";
  readonly subject: CharacterBuildWarlockLevelGainRouteSubject;
  readonly fills: readonly [CharacterBuildWarlockLevelGainRouteFill];
  readonly holes: readonly [];
  readonly owner: CharacterBuildWarlockLevelGainAcceptedRouteOwner;
};
export type CharacterBuildWarlockLevelGainRejectedRouteEvent = {
  readonly kind: "applyCreationFillBatch";
  readonly subject: CharacterBuildWarlockLevelGainRouteSubject;
  readonly fills: readonly [CharacterBuildWarlockLevelGainRouteFill];
  readonly holes: readonly ["unitChoice"];
  readonly owner: CharacterBuildWarlockLevelGainRejectedRouteOwner;
};
export type CharacterBuildWarlockLevelGainRoute<RouteEvent> =
  | {
      readonly tag: "accepted";
      readonly build: CharacterBuild;
      readonly route: readonly (
        | RouteEvent
        | CharacterBuildWarlockLevelGainAcceptedRouteEvent
      )[];
    }
  | {
      readonly tag: "rejected";
      readonly build: CharacterBuild;
      readonly issue: CharacterBuildWarlockInvocationRouteRejectionIssue;
      readonly route: readonly (
        | RouteEvent
        | CharacterBuildWarlockLevelGainRejectedRouteEvent
      )[];
    };
export type CharacterBuildWarlockInvocationRouteRejectionIssue = Extract<
  CharacterBuildAdvancementIssue,
  {
    readonly code:
      | "lockedEldritchInvocationReplacement"
      | "duplicateEldritchInvocationSelection"
      | "unmetEldritchInvocationPrerequisite";
  }
>;
export {};
