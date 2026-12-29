import type {
  Ability,
  AuthoredUnitFacts,
  AuthoredUnitFactsOf,
  ArmorTrainingCategory,
  BackgroundAbilityScoreIncrease,
  BackgroundRecord,
  BackgroundToolProficiency,
  ClassFeatureGrant,
  ClassRecord,
  ClassSpellcastingCreation,
  FeatRecord,
  MagicInitiateMechanics,
  OrcSpeciesRecord,
  PrimaryAbilityExpression,
  SpeciesRecord,
  SubclassRecord,
  StartingEquipmentChoice,
  UnitRecord,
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
  | { readonly tag: "readable"; readonly value: T }
  | {
      readonly tag: "unreadable";
      readonly issues: readonly [SurfaceReadIssue, ...SurfaceReadIssue[]];
    };

type CommonClassCreationFacts<
  TClassRecord extends AuthoredUnitFactsOf<"class">,
> = {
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

export type WizardClassCreationFacts = CommonClassCreationFacts<
  Extract<AuthoredUnitFactsOf<"class">, { className: "wizard" }>
> & {
  readonly spellcasting: WizardSpellcastingCreation;
};

export type NonWizardSpellcastingClassCreationFacts = CommonClassCreationFacts<
  Exclude<AuthoredUnitFactsOf<"class">, { className: "wizard" }>
> & {
  readonly spellcasting: ClassSpellcastingCreation;
};

export type NonSpellcastingClassCreationFacts = CommonClassCreationFacts<
  Exclude<AuthoredUnitFactsOf<"class">, { className: "wizard" }>
> & {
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

export const MAGIC_INITIATE_SELECTED_CANTRIPS = {
  count: 2,
  spellLevel: 0,
} as const;

export const MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL = {
  access: ["always_prepared", "one_free_cast_per_long_rest", "spell_slot_cast"],
  count: 1,
  spellLevel: 1,
} as const;

export const MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS = [
  "int",
  "wis",
  "cha",
] as const satisfies ReadonlyArray<Ability>;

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
    { readonly species: "dragonborn" }
  >["id"];
  readonly species: "dragonborn";
  readonly draconicAncestry: Extract<
    SpeciesRecord,
    { readonly species: "dragonborn" }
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

export function readClassCreationFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<ClassCreationFacts> {
  if (unit.kind !== "class") {
    return unsupportedKind(unit, "class");
  }

  return { tag: "readable", value: classCreationFacts(unit) };
}

export function classCreationFacts(
  unit: AuthoredUnitFactsOf<"class">,
): ClassCreationFacts {
  if (isWizardSpellcastingClassRecord(unit)) {
    return {
      ...readCommonClassCreationFacts(unit),
      spellcasting: unit.spellcasting,
    };
  }

  if ("spellcasting" in unit && unit.spellcasting !== undefined) {
    return {
      ...readCommonClassCreationFacts(unit),
      spellcasting: unit.spellcasting,
    };
  }

  return readCommonClassCreationFacts(unit);
}

function isWizardSpellcastingClassRecord(
  unit: AuthoredUnitFactsOf<"class">,
): unit is Extract<AuthoredUnitFactsOf<"class">, { className: "wizard" }> {
  return (
    "spellcasting" in unit &&
    unit.spellcasting?.kind === "wizard_spellcasting_creation"
  );
}

function readCommonClassCreationFacts<
  TClassRecord extends AuthoredUnitFactsOf<"class">,
>(unit: TClassRecord): CommonClassCreationFacts<TClassRecord> {
  return {
    recordId: unit.id,
    className: unit.className,
    primaryAbilities: unit.primaryAbilities,
    hitPointDie: unit.hitPointDie,
    savingThrowProficiencies: unit.savingThrowProficiencies,
    skillProficiencyChoice: unit.skillProficiencyChoice,
    weaponProficiencies: unit.weaponProficiencies,
    toolProficiencies: unit.toolProficiencies,
    armorTraining:
      unit.armorTraining.kind === "trained"
        ? unit.armorTraining.categories
        : [],
    startingEquipment: unit.startingEquipment,
    featureGrants: unit.featureGrants,
    multiclassProficiencies: unit.multiclassProficiencies,
    subclassChoices: unit.subclassChoices,
  };
}

export function readBackgroundCreationFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<BackgroundCreationFacts> {
  if (unit.kind !== "background") {
    return unsupportedKind(unit, "background");
  }

  return {
    tag: "readable",
    value: backgroundCreationFacts(unit),
  };
}

export function backgroundCreationFacts(
  unit: AuthoredUnitFactsOf<"background">,
): BackgroundCreationFacts {
  return {
    recordId: unit.id,
    abilityScoreIncrease: unit.abilityScoreIncrease,
    originFeatId: unit.originFeatId,
    skillProficiencies: unit.skillProficiencies,
    toolProficiency: unit.toolProficiency,
    startingEquipment: unit.startingEquipment,
  };
}

export function readSubclassCreationFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<SubclassCreationFacts> {
  if (unit.kind !== "subclass") {
    return unsupportedKind(unit, "subclass");
  }

  return {
    tag: "readable",
    value: subclassCreationFacts(unit),
  };
}

export function subclassCreationFacts(
  unit: AuthoredUnitFactsOf<"subclass">,
): SubclassCreationFacts {
  return {
    recordId: unit.id,
    className: unit.className,
    featureGrants: unit.featureGrants,
  };
}

export function readMagicInitiateSpellAccessSourceFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<MagicInitiateSpellAccessSourceFacts> {
  if (unit.kind !== "feat" || unit.mechanics.family !== "magic_initiate") {
    return {
      tag: "unreadable",
      issues: [
        {
          code: "unsupportedUnitKind",
          message: `Expected magic_initiate feat record, received ${unit.kind}.`,
          unitId: unit.id,
        },
      ],
    };
  }

  return {
    tag: "readable",
    value: {
      recordId: unit.id,
      spellList: unit.mechanics.spellList,
      selectedCantrips: MAGIC_INITIATE_SELECTED_CANTRIPS,
      selectedLevelOneSpell: MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL,
      spellcastingAbilityOptions: MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS,
    },
  };
}

export function readSpeciesCreationFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<SpeciesCreationFacts> {
  if (unit.kind !== "species") {
    return unsupportedKind(unit, "species");
  }

  return {
    tag: "readable",
    value: speciesCreationFacts(unit),
  };
}

export function speciesCreationFacts(
  unit: AuthoredUnitFactsOf<"species">,
): SpeciesCreationFacts {
  if ("draconicAncestry" in unit) {
    return {
      recordId: unit.id,
      species: unit.species,
      creatureType: unit.creatureType,
      size: unit.size,
      speed: unit.speed,
      traits: unit.traits,
      draconicAncestry: unit.draconicAncestry,
    };
  }

  return {
    recordId: unit.id,
    species: unit.species,
    creatureType: unit.creatureType,
    size: unit.size,
    speed: unit.speed,
    traits: unit.traits,
  };
}

export function readOrcSpeciesCreationFacts(
  unit: AuthoredUnitFacts,
): UnitReaderResult<OrcSpeciesCreationFacts> {
  if (unit.kind !== "species" || unit.species !== "orc") {
    return unsupportedKind(unit, "species");
  }

  return {
    tag: "readable",
    value: readOrcSpeciesRecord(unit),
  };
}

function readOrcSpeciesRecord(
  unit: Extract<AuthoredUnitFactsOf<"species">, { species: "orc" }>,
): OrcSpeciesCreationFacts {
  return {
    recordId: unit.id,
    species: unit.species,
    creatureType: unit.creatureType,
    size: unit.size,
    speed: unit.speed,
    traits: unit.traits,
  };
}

function unsupportedKind(
  unit: AuthoredUnitFacts,
  expectedKind:
    | ClassRecord["kind"]
    | SubclassRecord["kind"]
    | BackgroundRecord["kind"]
    | SpeciesRecord["kind"],
): UnitReaderResult<never> {
  return {
    tag: "unreadable",
    issues: [
      {
        code: "unsupportedUnitKind",
        message: `Expected ${expectedKind} record, received ${unit.kind}.`,
        unitId: unit.id,
      },
    ],
  };
}
