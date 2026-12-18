import type {
  Ability,
  ArmorTrainingCategory,
  BackgroundAbilityScoreIncrease,
  BackgroundRecord,
  BackgroundToolProficiency,
  ClassFeatureGrant,
  ClassRecord,
  ClassSpellcastingCreation,
  FeatRecord,
  MagicInitiateMechanics,
  NonWizardClassRecord,
  OrcSpeciesRecord,
  PrimaryAbilityExpression,
  SpeciesRecord,
  SubclassRecord,
  StartingEquipmentChoice,
  UnitRecord,
  WizardClassRecord,
  WizardSpellcastingCreation,
  WeaponProficiency,
  Skill,
  ProficiencyGrant,
  ToolProficiencyGrant,
} from "./types.ts";
export type SurfaceReadIssueCode = "unsupportedUnitKind";
export type SurfaceReadIssue = {
  readonly code: SurfaceReadIssueCode;
  readonly message: string;
  readonly unitId?: UnitRecord["id"];
};
export type UnitReaderResult<T> =
  | {
      readonly tag: "readable";
      readonly value: T;
    }
  | {
      readonly tag: "unreadable";
      readonly issues: readonly [SurfaceReadIssue, ...SurfaceReadIssue[]];
    };
type CommonClassCreationFacts<TClassRecord extends ClassRecord> = {
  readonly recordId: TClassRecord["id"];
  readonly className: TClassRecord["className"];
  readonly primaryAbilities: PrimaryAbilityExpression;
  readonly hitPointDie: TClassRecord["hitPointDie"];
  readonly savingThrowProficiencies: readonly Ability[];
  readonly skillProficiencyChoice: {
    readonly choose: number;
    readonly options: readonly Skill[];
  };
  readonly weaponProficiencies: readonly WeaponProficiency[];
  readonly toolProficiencies: ToolProficiencyGrant;
  readonly armorTraining: readonly ArmorTrainingCategory[];
  readonly startingEquipment: readonly StartingEquipmentChoice[];
  readonly featureGrants: readonly ClassFeatureGrant[];
  readonly multiclassProficiencies: ProficiencyGrant;
  readonly subclassChoices: readonly {
    readonly level: number;
    readonly options: readonly UnitRecord["id"][];
  }[];
};
export type WizardClassCreationFacts =
  CommonClassCreationFacts<WizardClassRecord> & {
    readonly spellcasting: WizardSpellcastingCreation;
  };
export type NonWizardSpellcastingClassCreationFacts =
  CommonClassCreationFacts<NonWizardClassRecord> & {
    readonly spellcasting: ClassSpellcastingCreation;
  };
export type NonSpellcastingClassCreationFacts =
  CommonClassCreationFacts<NonWizardClassRecord> & {
    readonly spellcasting?: never;
  };
export type NonWizardClassCreationFacts =
  | NonWizardSpellcastingClassCreationFacts
  | NonSpellcastingClassCreationFacts;
export type ClassCreationFacts =
  | WizardClassCreationFacts
  | NonWizardClassCreationFacts;
export type BackgroundCreationFacts = {
  readonly recordId: BackgroundRecord["id"];
  readonly abilityScoreIncrease: BackgroundAbilityScoreIncrease;
  readonly originFeatId: UnitRecord["id"];
  readonly skillProficiencies: readonly Skill[];
  readonly toolProficiency: BackgroundToolProficiency;
  readonly startingEquipment: readonly StartingEquipmentChoice[];
};
export type SubclassCreationFacts = {
  readonly recordId: SubclassRecord["id"];
  readonly className: SubclassRecord["className"];
  readonly featureGrants: SubclassRecord["featureGrants"];
};
export declare const MAGIC_INITIATE_SELECTED_CANTRIPS: {
  readonly count: 2;
  readonly spellLevel: 0;
};
export declare const MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL: {
  readonly access: readonly [
    "always_prepared",
    "one_free_cast_per_long_rest",
    "spell_slot_cast",
  ];
  readonly count: 1;
  readonly spellLevel: 1;
};
export declare const MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS: readonly [
  "int",
  "wis",
  "cha",
];
export type MagicInitiateSpellAccessSourceFacts = {
  readonly recordId: FeatRecord["id"];
  readonly spellList: MagicInitiateMechanics["spellList"];
  readonly selectedCantrips: typeof MAGIC_INITIATE_SELECTED_CANTRIPS;
  readonly selectedLevelOneSpell: typeof MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL;
  readonly spellcastingAbilityOptions: typeof MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS;
};
type CommonSpeciesCreationFacts = {
  readonly recordId: SpeciesRecord["id"];
  readonly species: SpeciesRecord["species"];
  readonly creatureType: SpeciesRecord["creatureType"];
  readonly size: SpeciesRecord["size"];
  readonly speed: SpeciesRecord["speed"];
  readonly traits: SpeciesRecord["traits"];
};
export type DragonbornSpeciesCreationFacts = CommonSpeciesCreationFacts & {
  readonly recordId: Extract<
    SpeciesRecord,
    {
      readonly species: "dragonborn";
    }
  >["id"];
  readonly species: "dragonborn";
  readonly draconicAncestry: Extract<
    SpeciesRecord,
    {
      readonly species: "dragonborn";
    }
  >["draconicAncestry"];
};
export type NonDragonbornSpeciesCreationFacts = CommonSpeciesCreationFacts & {
  readonly species: Exclude<SpeciesRecord["species"], "dragonborn">;
};
export type SpeciesCreationFacts =
  | DragonbornSpeciesCreationFacts
  | NonDragonbornSpeciesCreationFacts;
export type OrcSpeciesCreationFacts = SpeciesCreationFacts & {
  readonly recordId: OrcSpeciesRecord["id"];
  readonly species: OrcSpeciesRecord["species"];
  readonly creatureType: OrcSpeciesRecord["creatureType"];
  readonly size: OrcSpeciesRecord["size"];
  readonly speed: OrcSpeciesRecord["speed"];
  readonly traits: OrcSpeciesRecord["traits"];
};
export declare function readClassCreationFacts(
  unit: UnitRecord,
): UnitReaderResult<ClassCreationFacts>;
export declare function classCreationFacts(
  unit: ClassRecord,
): ClassCreationFacts;
export declare function readBackgroundCreationFacts(
  unit: UnitRecord,
): UnitReaderResult<BackgroundCreationFacts>;
export declare function backgroundCreationFacts(
  unit: BackgroundRecord,
): BackgroundCreationFacts;
export declare function readSubclassCreationFacts(
  unit: UnitRecord,
): UnitReaderResult<SubclassCreationFacts>;
export declare function subclassCreationFacts(
  unit: SubclassRecord,
): SubclassCreationFacts;
export declare function readMagicInitiateSpellAccessSourceFacts(
  unit: UnitRecord,
): UnitReaderResult<MagicInitiateSpellAccessSourceFacts>;
export declare function readSpeciesCreationFacts(
  unit: UnitRecord,
): UnitReaderResult<SpeciesCreationFacts>;
export declare function speciesCreationFacts(
  unit: SpeciesRecord,
): SpeciesCreationFacts;
export declare function readOrcSpeciesCreationFacts(
  unit: UnitRecord,
): UnitReaderResult<OrcSpeciesCreationFacts>;
export {};
