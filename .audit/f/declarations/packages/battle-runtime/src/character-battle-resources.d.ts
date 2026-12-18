import {
  AbilityModifier,
  ResourceCount,
  SpellSlotLevel,
  type ProficiencyBonus,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Brand, Result } from "effect";
import type {
  ClassFeatureRecord,
  ClassName,
  DruidCircleLandChoice,
  SpeciesTraitSpellGrantSelection,
  SpellRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { type PactOfTheChainSpawnedCompanionFormEligibility } from "@dnd/surface/surface/find-familiar-forms";
import {
  type ClassFeaturePreparedSpellFreeCastGrants,
  type NumericSpellFreeCastGrant,
} from "@dnd/surface/surface/types";
import {
  type CharacterBattleClassLevel,
  type CharacterBattleClassLevels,
} from "./character-class-level.ts";
export {
  parseCharacterBattleClassLevels,
  type CharacterBattleClassLevelsIssue,
} from "./character-class-level.ts";
import {
  type BattleUnitSupportProfile,
  type BattleUnitSupportProfileIssue,
  type BattleUnitSupportSource,
  type SupportedUnitFeatureFacts,
} from "./unit-feature-support.ts";
import {
  type SpawnedCompanionLifecycleIssue,
  type SpawnedCompanionLifecycleMechanicsFacts,
} from "./battle-reducer/spell-procedure-profiles/spawned-companion-lifecycle-admission.ts";
import {
  type BattleCharacterExecutionScopeRef,
  type BattleResourcePoolExecutionRef,
  type BattleSpellAccessExecutionRef,
} from "./identity.ts";
import { type PersistentArmorEffectAdmission } from "./procedure-admission/persistent-armor-effect-facts.ts";
import type { PersistentArmorEffectMechanicsIssue } from "./battle-reducer/spell-procedure-profiles/persistent-armor-effect.ts";
import {
  type AdmittedResourceFeature,
  type ResourceFeatureAdmission,
  type UnboundResourceFeatureProcedure,
} from "./procedure-admission/resource-feature-admission.ts";
import {
  type CharacterBattleActivationAlternateCost,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleMetamagicState,
  type CharacterBattleResourceExecutionFacts,
  type CharacterBattleResourceState,
} from "./character-battle-resource-execution.ts";
import type { BattleSpellAdmissionSource } from "./battle-state-execution.ts";
export {
  characterBattleResourceIsPointPool,
  characterBattleResourceIsUnlimited,
  characterBattleResourceIsUseCount,
  characterBattleResourceUsage,
  spendCharacterPointPoolResource,
  spendCharacterResourceUse,
  type CharacterBattlePointPoolSpendIssue,
  type CharacterBattlePointPoolResourceState,
  type CharacterBattleActivationAlternateCost,
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleMetamagicState,
  type CharacterBattleResourceExecutionFacts,
  type CharacterBattleResourceState,
  type CharacterBattleUseCountResourceState,
  type CharacterBattleUseCountResourceStateBase,
} from "./character-battle-resource-execution.ts";
export { SORCERER_METAMAGIC_EFFECT_KINDS as CHARACTER_BATTLE_METAMAGIC_EFFECT_KINDS } from "@dnd/surface/surface/schema";
export type CharacterBattleUseCountResourceInit = {
  readonly unit: UnitRecord;
  readonly spellAccessFreeCast?: never;
  readonly usesRemaining?: number;
  readonly capAbilityModifier?: AbilityModifier;
  readonly pointsRemaining?: never;
};
export type CharacterBattlePointPoolResourceInit = {
  readonly unit: UnitRecord;
  readonly spellAccessFreeCast?: never;
  readonly pointsRemaining?: number;
  readonly usesRemaining?: never;
  readonly capAbilityModifier?: never;
};
export type CharacterBattleSpellAccessFreeCastResourceInit = {
  readonly unit: UnitRecord;
  readonly spellAccessFreeCast: {
    readonly spellId: SpellRecord["id"];
    readonly count: number;
  };
  readonly usesRemaining: number;
  readonly pointsRemaining?: never;
  readonly capAbilityModifier?: never;
};
export type CharacterBattleResourceInit =
  | CharacterBattleUseCountResourceInit
  | CharacterBattlePointPoolResourceInit
  | CharacterBattleSpellAccessFreeCastResourceInit;
type ProjectedCharacterBattleResourceInitData = {
  readonly tag: "projectedCharacterBattleResource";
  readonly init: Exclude<
    CharacterBattleResourceInit,
    CharacterBattleSpellAccessFreeCastResourceInit
  >;
  readonly procedure: UnboundResourceFeatureProcedure;
};
export type ProjectedCharacterBattleResourceInit =
  ProjectedCharacterBattleResourceInitData &
    Brand.Brand<"ProjectedCharacterBattleResourceInit">;
export type CharacterBattleResourceFeatureProjection =
  | {
      readonly tag: "projected";
      readonly input: ProjectedCharacterBattleResourceInit;
    }
  | {
      readonly tag: "sourceMismatch";
      readonly message: string;
    };
export declare function projectCharacterBattleResourceFeature(
  init: Exclude<
    CharacterBattleResourceInit,
    CharacterBattleSpellAccessFreeCastResourceInit
  >,
  feature: AdmittedResourceFeature,
): CharacterBattleResourceFeatureProjection;
export type CharacterBattleResourceAdmissionInput =
  | CharacterBattleResourceInit
  | ProjectedCharacterBattleResourceInit;
type CharacterBattleResourceStateDraft<State = CharacterBattleResourceState> =
  State extends CharacterBattleResourceState
    ? Omit<State, "resourcePoolRef">
    : never;
declare class AdmittedCharacterBattleResourceInit {
  #private;
  constructor(
    state: CharacterBattleResourceStateDraft,
    ownership: Omit<CharacterBattleResourceOwnership, "resourcePoolRef">,
  );
  get ownership(): Omit<CharacterBattleResourceOwnership, "resourcePoolRef">;
  bind(
    resourcePoolRef: BattleResourcePoolExecutionRef,
  ): CharacterBattleResourceState;
}
export type { AdmittedCharacterBattleResourceInit };
export declare function admitCharacterBattleResourceInit(
  input: CharacterBattleResourceAdmissionInput,
  classLevels: CharacterBattleClassLevels,
): Result.Result<AdmittedCharacterBattleResourceInit, string>;
export type CharacterBattleFeatureInit = SupportedUnitFeatureFacts & {
  readonly unit: UnitRecord;
};
export type CharacterBattleResourceProcedureAdmission =
  | {
      readonly tag: "resourceWithoutProcedure";
      readonly resource: CharacterBattleResourceInit;
    }
  | {
      readonly tag: "resourceFeatureProcedure";
      readonly resource: ProjectedCharacterBattleResourceInit;
    }
  | {
      readonly tag: "unitFeatureProcedure";
      readonly resource: CharacterBattleResourceInit;
      readonly facts: SupportedUnitFeatureFacts;
    };
export declare function admitCharacterBattleResourceProcedures(
  resources: readonly CharacterBattleResourceInit[],
  classLevels: CharacterBattleClassLevels,
  unitRefs: readonly {
    readonly unit: BattleUnitSupportSource;
    readonly supportProfiles: readonly BattleUnitSupportProfile[];
  }[],
): Result.Result<
  readonly CharacterBattleResourceProcedureAdmission[],
  ReadonlyNonEmptyArray<BattleUnitSupportProfileIssue>
>;
type SorcererMetamagicMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  {
    readonly family: "metamagic_options";
  }
>;
/** An activation alternate cost, named by the feature and point pool Units. */
export type CharacterBattleActivationAlternateCostInit = {
  readonly featureUnitId: UnitRecord["id"];
  readonly pointResourceUnitId: UnitRecord["id"];
  readonly points: ResourceCount;
};
export type CharacterBattleMetamagicInit = {
  readonly sorceryPointResourceUnitId: UnitRecord["id"];
  readonly spellUseLimit: SorcererMetamagicMechanics["spellUseLimit"]["kind"];
  readonly knownOptions: readonly CharacterBattleMetamagicOptionFact[];
};
export type CompanionReactionInvocationMode = {
  readonly action: "magicAction";
  readonly resource: "noSpellSlot";
};
export declare const PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE: {
  readonly action: "magicAction";
  readonly resource: "noSpellSlot";
};
/**
 * Composition-owned authored provenance for a mechanical battle resource.
 * This value is deliberately not part of BattleState or its snapshots.
 */
export type CharacterBattleResourceOwnership = {
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  readonly unit: UnitRecord;
  readonly purpose:
    | {
        readonly tag: "unitResource";
      }
    | {
        readonly tag: "spellAccessFreeCast";
        readonly spellId: SpellRecord["id"];
      };
};
export type CharacterBattleResourceAdmission = {
  readonly states: readonly CharacterBattleResourceState[];
  readonly ownership: readonly CharacterBattleResourceOwnership[];
};
export declare function admitCharacterBattleResources(
  inits: readonly AdmittedCharacterBattleResourceInit[],
  scopeRef: BattleCharacterExecutionScopeRef,
): CharacterBattleResourceAdmission;
export declare function characterBattleResourceInitFromAdmissionInput(
  input: CharacterBattleResourceAdmissionInput,
): CharacterBattleResourceInit;
export type CharacterBattleSpellSlotInit = {
  readonly spellLevel: number;
  readonly count: number;
};
export type CharacterBattleSpellSlotExpenditureInit = {
  readonly spellLevel: number;
  readonly expended: number;
};
export type CharacterBattleFeaturePreparedSpellInit = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly spell: SpellRecord;
};
export type CharacterBattleDruidCircleLandSpellInit = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly land: DruidCircleLandChoice;
  readonly spells: readonly SpellRecord[];
};
export type CharacterBattleSpellListFact = {
  readonly className: ClassName;
  readonly cantrips: readonly UnitRecord["id"][];
  readonly leveled: readonly {
    readonly spellId: UnitRecord["id"];
    readonly spellLevel: number;
  }[];
};
/**
 * Spells a character casts through a feat or a species trait rather than a
 * class's Spellcasting feature.
 */
export type CharacterBattleSpellAccessInit =
  | CharacterBattleFeatSpellAccessInit
  | CharacterBattleSpeciesTraitSpellAccessInit;
/**
 * Magic Initiate's two cantrips and level 1 spell (SRD 5.2.1 feats.md).
 */
export type CharacterBattleFeatSpellAccessInit = {
  readonly source: {
    readonly tag: "feat";
    readonly sourceUnit: Extract<
      UnitRecord,
      {
        readonly kind: "feat";
      }
    >;
    readonly spellList: CharacterBattleSpellListFact;
  };
  readonly spellcastingAbilityModifier: number;
  readonly cantrips: readonly [SpellRecord, SpellRecord];
  readonly levelOneSpell: SpellRecord;
};
/**
 * The cantrips a species trait teaches and the spells it keeps prepared, cast
 * with the ability chosen for the trait (SRD 5.2.1 character-origins.md:
 * Elven Lineage, Fiendish Legacy, Gnomish Lineage and Otherworldly Presence).
 * Each prepared spell has its own free-cast resource and can also be cast
 * with any Spell Slots the character has.
 */
export type CharacterBattleSpeciesTraitSpellAccessInit = {
  readonly source: {
    readonly tag: "speciesTrait";
    readonly sourceUnit: Extract<
      UnitRecord,
      {
        readonly kind: "species_trait";
      }
    >;
    readonly grantSelection: CharacterBattleSpeciesTraitSpellGrantSelection;
  };
  readonly spellcastingAbilityModifier: number;
  readonly cantrips: readonly SpellRecord[];
  readonly alwaysPreparedSpells: readonly SpellRecord[];
};
/**
 * Which of a species trait's spells the character has, as the Character
 * Build's species trait Spell Access selected it.
 */
export type CharacterBattleSpeciesTraitSpellGrantSelection =
  SpeciesTraitSpellGrantSelection;
export type CharacterBattleSpellbookRitualSpellAccessInit = {
  readonly tag: "spellbookRitual";
  readonly spell: SpellRecord;
  readonly featureUnitId: UnitRecord["id"];
};
export type CharacterBattleInvocationSpellAccessInit = {
  readonly tag: "armorOfShadowsMageArmor" | "pactOfTheChainSpawnedCompanion";
  readonly spell: SpellRecord;
};
export type CharacterBattleBookOfShadowsSpellAccessInit = {
  readonly tag: "bookOfShadows";
  readonly bookPresence: CharacterBattleBookOfShadowsPresence;
  readonly cantrips: readonly [SpellRecord, SpellRecord, SpellRecord];
  readonly ritualSpells: readonly [SpellRecord, SpellRecord];
  readonly spellcastingFocus: "book_of_shadows";
};
export type CharacterBattleBookOfShadowsPresence =
  | {
      readonly tag: "onPerson";
    }
  | {
      readonly tag: "notOnPerson";
    };
export type CharacterBattleInvocationSpellAccessState =
  | {
      readonly tag: "armorOfShadowsMageArmor";
      readonly admission: PersistentArmorEffectAdmission;
    }
  | {
      readonly tag: "pactOfTheChainSpawnedCompanion";
      readonly invocationMode: typeof PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE;
      readonly mechanics: Omit<
        SpawnedCompanionLifecycleMechanicsFacts,
        "eligibleForms"
      > & {
        readonly eligibleForms: PactOfTheChainSpawnedCompanionFormEligibility;
      };
    };
export type CharacterBattleInvocationSpellAccessIssue =
  | {
      readonly tag: "armorOfShadowsSpellNotRepresented";
      readonly accessIndex: number;
      readonly message: "Armor of Shadows Spell Access must grant Mage Armor.";
    }
  | {
      readonly tag: "armorOfShadowsMechanicsUnsupported";
      readonly accessIndex: number;
      readonly issue: PersistentArmorEffectMechanicsIssue;
    }
  | {
      readonly tag: "spawnedCompanionSpellNotRepresented";
      readonly accessIndex: number;
      readonly message: "Pact of the Chain Spell Access must grant Find Familiar.";
    }
  | {
      readonly tag: "spawnedCompanionMechanicsUnsupported";
      readonly accessIndex: number;
      readonly issue: SpawnedCompanionLifecycleIssue;
    };
export declare function characterBattleInvocationSpellAccessIssueMessage(
  accessIssue: CharacterBattleInvocationSpellAccessIssue,
): string;
type CharacterBattleInvocationSpellAccessParseResult =
  | {
      readonly tag: "parsed";
      readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessState[];
    }
  | {
      readonly tag: "issues";
      readonly issues: ReadonlyNonEmptyArray<CharacterBattleInvocationSpellAccessIssue>;
    };
export type CharacterBattleSpellcastingStateInit = Omit<
  CharacterBattleSpellcastingInit,
  | "bookOfShadowsSpellAccesses"
  | "invocationSpellAccesses"
  | "spellbookRitualSpellAccesses"
> & {
  readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
  readonly bookOfShadowsSpellAccesses: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessState[];
};
export type CharacterBattleSpellSlotState = {
  readonly spellLevel: SpellSlotLevel;
  readonly count: ResourceCount;
  readonly expended: ResourceCount;
};
export type CharacterBattleAdmittedSpell = {
  readonly spell: SpellRecord;
  readonly castingSource:
    | {
        readonly tag: "classSpellcasting";
        readonly className: ClassName;
        readonly abilityModifier: AbilityModifier;
      }
    | {
        readonly tag: "spellAccess";
        readonly spellAccessRef: BattleSpellAccessExecutionRef;
        readonly abilityModifier: AbilityModifier;
      };
  readonly spellAccessFreeCastResourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
};
type CharacterBattleSpellcastingInitBase = {
  readonly proficiencyBonus: ProficiencyBonus;
  readonly canCastSpells: boolean;
  readonly cantrips: readonly SpellRecord[];
  readonly preparedSpells: readonly SpellRecord[];
  readonly featurePreparedSpells: readonly CharacterBattleFeaturePreparedSpellInit[];
  readonly druidCircleLandSpells?: CharacterBattleDruidCircleLandSpellInit;
  readonly spellAccesses: readonly CharacterBattleSpellAccessInit[];
  readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
  readonly bookOfShadowsSpellAccesses?: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessInit[];
  readonly spellSlots: readonly CharacterBattleSpellSlotInit[];
  readonly spellSlotExpenditures?: readonly CharacterBattleSpellSlotExpenditureInit[];
};
export type CharacterBattleSpellcastingInit =
  CharacterBattleSpellcastingInitBase & {
    readonly spellcastingSource:
      | {
          readonly tag: "classSpellcasting";
          readonly className: ClassName;
          readonly abilityModifier: number;
        }
      | {
          readonly tag: "spellAccessOnly";
        };
  };
export type CharacterBattleSpellcastingState = Omit<
  CharacterBattleSpellcastingInit,
  | "spellcastingSource"
  | "cantrips"
  | "preparedSpells"
  | "featurePreparedSpells"
  | "druidCircleLandSpells"
  | "spellAccesses"
  | "spellbookRitualSpellAccesses"
  | "bookOfShadowsSpellAccesses"
  | "invocationSpellAccesses"
  | "spellSlots"
  | "spellSlotExpenditures"
> & {
  readonly spellcastingSource:
    | {
        readonly tag: "classSpellcasting";
        readonly className: ClassName;
        readonly abilityModifier: AbilityModifier;
      }
    | {
        readonly tag: "spellAccessOnly";
      };
  readonly cantrips: readonly CharacterBattleAdmittedSpell[];
  readonly preparedSpells: readonly CharacterBattleAdmittedSpell[];
  readonly spellAccesses: readonly CharacterBattleAdmittedSpell[];
  readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
  readonly bookOfShadowsSpellAccesses: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessState[];
  readonly spellSlots: readonly CharacterBattleSpellSlotState[];
};
export type { CharacterBattleSpellcastingExecutionState } from "./character-battle-resource-execution.ts";
export declare function characterSpellcastingExecutionState(
  state: CharacterBattleSpellcastingState,
): import("./character-battle-resource-execution.ts").CharacterBattleSpellcastingExecutionState;
export declare function effectiveCharacterBattleCantrips(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses" | "cantrips" | "spellcastingSource"
  >,
): readonly CharacterBattleAdmittedSpell[];
export declare function effectiveCharacterBattlePreparedSpells(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses" | "preparedSpells" | "spellcastingSource"
  >,
): readonly CharacterBattleAdmittedSpell[];
export declare function admittedSpellToAdmissionSource(
  admitted: CharacterBattleAdmittedSpell,
): BattleSpellAdmissionSource & {
  readonly castingSource: import("./procedure-execution/spell-rule-facts.ts").CharacterSpellCastingSource;
};
export declare function spellRecordToAdmissionSource(
  spell: SpellRecord,
  castingSource: CharacterBattleAdmittedSpell["castingSource"],
): BattleSpellAdmissionSource & {
  readonly castingSource: import("./procedure-execution/spell-rule-facts.ts").CharacterSpellCastingSource;
};
export declare function characterBattleSpellbookRitualSpellAccessInitIssue(
  spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[],
): string | null;
export declare function parseCharacterBattleInvocationSpellAccesses(
  invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessInit[],
): CharacterBattleInvocationSpellAccessParseResult;
export declare function characterResourceState(
  admission: AdmittedCharacterBattleResourceInit,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): CharacterBattleResourceState;
export declare function characterBattleResourceMaxUses(input: {
  readonly unit: UnitRecord;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined;
export declare function characterBattleResourceMaxUsesForExecutionFacts(input: {
  readonly unit: UnitRecord;
  readonly resource: CharacterBattleResourceExecutionFacts;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined;
export declare function characterBattleResourceMaxPoints(input: {
  readonly unit: UnitRecord;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined;
export declare function characterBattleResourceMaxPointsForExecutionFacts(input: {
  readonly unit: UnitRecord;
  readonly resource: CharacterBattleResourceExecutionFacts;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined;
export declare function characterBattleMetamagicInitIssue(input: {
  readonly metamagic: CharacterBattleMetamagicInit | undefined;
  readonly resources: readonly CharacterBattleResourceInit[];
}): string | null;
/** Why the activation alternate costs don't fit the character's resources, if they don't. */
export declare function characterBattleActivationAlternateCostInitIssue(input: {
  readonly costs: readonly CharacterBattleActivationAlternateCostInit[];
  readonly resources: readonly CharacterBattleResourceInit[];
}): string | null;
/** The activation alternate costs, with their resources' pool references. */
export declare function characterBattleActivationAlternateCosts(
  costs: readonly CharacterBattleActivationAlternateCostInit[] | undefined,
  ownership: readonly CharacterBattleResourceOwnership[],
): ReadonlyNonEmptyArray<CharacterBattleActivationAlternateCost> | undefined;
export declare function characterBattleMetamagicState(
  metamagic: CharacterBattleMetamagicInit | undefined,
  resources: readonly CharacterBattleResourceState[],
  ownership: readonly CharacterBattleResourceOwnership[],
): CharacterBattleMetamagicState | undefined;
export declare function characterBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts;
export type CharacterBattleResourceUnitAdmission =
  | ResourceFeatureAdmission
  | {
      readonly tag: "battleResource";
      readonly executionFacts: CharacterBattleResourceExecutionFacts;
    };
export declare function admitCharacterBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceUnitAdmission;
export declare function characterBattleResourceSupportedForUnit(
  unit: UnitRecord,
): boolean;
export declare function unitIsSupportedClassFeatureSpellFreeCastResource(
  unit: UnitRecord,
): boolean;
type CharacterBattleClassFeatureSpellFreeCastGrants = Omit<
  ClassFeaturePreparedSpellFreeCastGrants,
  "freeCastGrant"
> & {
  readonly freeCastGrant: NumericSpellFreeCastGrant;
};
export declare function classFeatureSpellFreeCastGrantsForUnit(
  unit: UnitRecord,
): CharacterBattleClassFeatureSpellFreeCastGrants | null;
export declare function classFeatureSpellFreeCastGrantsForResource(
  resource: CharacterBattleResourceOwnership,
): CharacterBattleClassFeatureSpellFreeCastGrants | null;
export declare function characterResourceIsSpellAccessFreeCastForSpell(
  resource: CharacterBattleResourceOwnership,
  spellId: SpellRecord["id"],
): boolean;
export declare function characterSpellcastingStateInitIssue(
  input: CharacterBattleSpellcastingInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
): string | null;
export declare function characterSpellcastingState(
  input: CharacterBattleSpellcastingStateInit,
  classLevels: readonly CharacterBattleClassLevel[],
  resources: readonly CharacterBattleResourceState[],
  resourceOwnership: readonly CharacterBattleResourceOwnership[],
  scopeRef: BattleCharacterExecutionScopeRef,
): CharacterBattleSpellcastingState;
