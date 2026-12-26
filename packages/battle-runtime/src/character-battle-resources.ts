// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.activation-alternate-cost unit-feature.spell-slot-feature-use-exchange
import {
  AbilityModifier,
  NonNegativeInteger,
  ResourceCount,
  SpellSlotLevel,
  abilityModifier,
  characterLevel,
  proficiencyBonusForCharacterLevel,
  resourceCount,
  spellSlotLevel,
  type SpellSlotPool,
  type ProficiencyBonus,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { spellAdmissionIdentity } from "./procedure-execution/spell-combining-key.ts";
import { chosenFeaturePreparedSpellIssue } from "./chosen-feature-prepared-spells.ts";
import { Brand, Match, Option, Result } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING BATTLE.FEATURE.ACTIVATION_ALTERNATE_COST BATTLE.FEATURE.SPELL_SLOT_FOR_FEATURE_USE_EXCHANGE
// UNIT-PROFILE-COVERAGE: runtime-owner battle.spell-access-source-scoped-casting
import { zeroHitPointReplacementUnitProfile } from "@dnd/shared-algebras/zero-hit-point-replacement-algebra";
import type {
  ActivationResource,
  ClassFeatureRecord,
  ClassName,
  DruidCircleLandChoice,
  PointPoolResource,
  SpeciesTraitSpellGrantSelection,
  SpeciesTraitSpellGrant,
  SpellRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  PACT_OF_THE_CHAIN_SPECIAL_FORM_REFS,
  type PactOfTheChainSpawnedCompanionFormEligibility,
} from "@dnd/surface/surface/find-familiar-forms";
import {
  numericSpellFreeCastCap,
  circleLandPreparedSpellIds,
  classFeaturePreparedSpellIds,
  unitOwnsCircleSpellRecovery,
  speciesLineageOptionSpellGrants,
  speciesTraitSpellGrants,
  spellHasTopLevelRitualTag,
  classFeaturePreparedSpellFreeCastGrants,
  type ClassFeaturePreparedSpellFreeCastGrants,
  type NumericSpellFreeCastGrant,
} from "@dnd/surface/surface/types";
import {
  type CharacterBattleClassLevel,
  type CharacterBattleClassLevels,
  characterBattleLevel,
} from "./character-class-level.ts";
export {
  parseCharacterBattleClassLevels,
  type CharacterBattleClassLevelsIssue,
} from "./character-class-level.ts";
import { findCharacterClassLevel } from "./character-class-level.ts";
import {
  battleBardicInspirationGrantSupportForUnit,
  battleReactionRollOrDamageReductionSupportForUnit,
  bonusActionDashTemporaryHitPointsProfileForUnit,
  d20TestFeatureDieOwnUseResource,
  speciesTraitHasOngoingFeatureMechanics,
  requireCharacterClassLevel,
  parseSupportedUnitFeatureProfile,
  unitHasAttackActionAreaSaveDamageReplacementResourceShape,
  touchHealingPoolProfileForUnit,
  type BattleUnitSupportProfile,
  type BattleUnitSupportProfileSourceFacts,
  type BattleUnitSupportProfileIssue,
  type BattleUnitSupportSource,
  type SupportedUnitFeatureFacts,
  type SupportedUnitFeatureProfile,
} from "./unit-feature-support.ts";
import {
  admitSpawnedCompanionLifecycleMechanics,
  type SpawnedCompanionLifecycleIssue,
  type SpawnedCompanionLifecycleMechanicsFacts,
} from "./battle-reducer/spell-procedure-profiles/spawned-companion-lifecycle-admission.ts";
import {
  battleResourcePoolExecutionRef,
  battleSpellAccessExecutionRef,
  type BattleCharacterExecutionScopeRef,
  type BattleResourcePoolExecutionRef,
} from "./identity.ts";
import {
  inspectPersistentArmorEffectSpell,
  type PersistentArmorEffectAdmission,
} from "./procedure-admission/persistent-armor-effect-facts.ts";
import type { PersistentArmorEffectMechanicsIssue } from "./battle-reducer/spell-procedure-profiles/persistent-armor-effect.ts";
import {
  admitResourceFeature,
  resourceFeatureExecutionFacts,
  type AdmittedResourceFeature,
  type ResourceFeatureAdmission,
  type UnboundResourceFeatureProcedure,
} from "./procedure-admission/resource-feature-admission.ts";
import {
  classSpellcastingFor,
  classSpellcastingSource,
  type CharacterBattleActivationAlternateCost,
  type CharacterBattleActivationResource,
  type CharacterBattleClassSpellcasting,
  type CharacterBattleSpellSlotForFeatureUseExchange,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleMetamagicState,
  type CharacterBattlePointCountResource,
  type CharacterBattleResourceExecutionFacts,
  type CharacterBattleResourceState,
  type LimitedUseCountActivationResource,
  type SupportedChargePoolResource,
  type SupportedPointPoolResource,
  type UnlimitedActivationResource,
  characterBattleResourceCountsPoints,
} from "./character-battle-resource-execution.ts";
import type { BattleSpellAdmissionSource } from "./battle-state-execution.ts";
import {
  heldItemCastOptions,
  heldItemPrintedCastingFacts,
  heldItemSpellAccessEntries,
  withoutSpellComponents,
  type CharacterBattleHeldItemSpellAccessInit,
  type HeldItemCastOption,
} from "./held-item-spell-access.ts";
import type { ItemChargeSpellCasting } from "@dnd/surface/surface/schema";
import type { CharacterSpellCastingSource } from "./procedure-execution/spell-rule-facts.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { readMagicInitiateSpellAccessSourceFacts } from "@dnd/surface/surface/character-creation-readers";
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
  type CharacterBattleSpellSlotForFeatureUseExchange,
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleMetamagicState,
  type CharacterBattleResourceExecutionFacts,
  type CharacterBattleResourceState,
  type CharacterBattleUseCountResourceState,
  type CharacterBattleUseCountResourceStateBase,
} from "./character-battle-resource-execution.ts";

// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.attack-action-area-save-damage-replacement unit-feature.magic-action-healing-pool
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.metamagic-battle-resource-bridge unit-feature.failed-saving-throw-reroll unit-feature.paladin-sacred-weapon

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

const ProjectedCharacterBattleResourceInit =
  Brand.nominal<ProjectedCharacterBattleResourceInit>();

export type CharacterBattleResourceFeatureProjection =
  | {
      readonly tag: "projected";
      readonly input: ProjectedCharacterBattleResourceInit;
    }
  | {
      readonly tag: "sourceMismatch";
      readonly message: string;
    };

export function projectCharacterBattleResourceFeature(
  init: Exclude<
    CharacterBattleResourceInit,
    CharacterBattleSpellAccessFreeCastResourceInit
  >,
  feature: AdmittedResourceFeature,
): CharacterBattleResourceFeatureProjection {
  if (init.unit.id !== feature.sourceUnitId) {
    return {
      tag: "sourceMismatch",
      message: `Character battle resource feature source does not match its resource Unit: ${feature.sourceUnitId} != ${init.unit.id}.`,
    };
  }
  return {
    tag: "projected",
    input: ProjectedCharacterBattleResourceInit({
      tag: "projectedCharacterBattleResource",
      init,
      procedure: feature.procedure,
    }),
  };
}

export type CharacterBattleResourceAdmissionInput =
  | CharacterBattleResourceInit
  | ProjectedCharacterBattleResourceInit;

type CharacterBattleResourceStateDraft<State = CharacterBattleResourceState> =
  State extends CharacterBattleResourceState
    ? Omit<State, "resourcePoolRef">
    : never;

class AdmittedCharacterBattleResourceInit {
  readonly #state: CharacterBattleResourceStateDraft;
  readonly #ownership: Omit<
    CharacterBattleResourceOwnership,
    "resourcePoolRef"
  >;

  constructor(
    state: CharacterBattleResourceStateDraft,
    ownership: Omit<CharacterBattleResourceOwnership, "resourcePoolRef">,
  ) {
    this.#state = state;
    this.#ownership = ownership;
  }

  get ownership(): Omit<CharacterBattleResourceOwnership, "resourcePoolRef"> {
    return this.#ownership;
  }

  bind(
    resourcePoolRef: BattleResourcePoolExecutionRef,
  ): CharacterBattleResourceState {
    return { ...this.#state, resourcePoolRef };
  }
}

export type { AdmittedCharacterBattleResourceInit };

export function admitCharacterBattleResourceInit(
  input: CharacterBattleResourceAdmissionInput,
  classLevels: CharacterBattleClassLevels,
): Result.Result<AdmittedCharacterBattleResourceInit, string> {
  const init = characterBattleResourceInitFromAdmissionInput(input);
  const resource = characterBattleResourceExecutionFactsOrNull(input);
  if (resource === null) {
    return Result.fail(
      "Character battle resources must be supported resource Units.",
    );
  }
  const resourceLevel = admitCharacterBattleResourceLevel(
    init,
    classLevels,
    resource,
  );
  const issue =
    init.spellAccessFreeCast === undefined
      ? characterBattleResourceStateInitIssue(init, resourceLevel, resource)
      : spellAccessFreeCastResourceInitIssue(init);
  if (issue !== null) return Result.fail(issue);
  if (Result.isFailure(resourceLevel))
    return Result.fail(resourceLevel.failure);
  return Result.succeed(
    new AdmittedCharacterBattleResourceInit(
      characterResourceStateDraft(
        init,
        resourceLevel.success,
        structuredClone(resource),
      ),
      {
        unit: init.unit,
        purpose:
          init.spellAccessFreeCast === undefined
            ? { tag: "unitResource" }
            : {
                tag: "spellAccessFreeCast",
                spellId: init.spellAccessFreeCast.spellId,
              },
      },
    ),
  );
}

function characterBattleResourceExecutionFactsOrNull(
  input: CharacterBattleResourceAdmissionInput,
): CharacterBattleResourceExecutionFacts | null {
  if ("tag" in input) {
    return resourceFeatureExecutionFacts(input.procedure);
  }
  if (input.spellAccessFreeCast !== undefined) {
    return {
      kind: "use_count",
      cap: { kind: "fixed", uses: input.spellAccessFreeCast.count },
    };
  }
  return characterBattleResourceForUnitOrNull(input.unit);
}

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

export function admitCharacterBattleResourceProcedures(
  resources: readonly CharacterBattleResourceInit[],
  classLevels: CharacterBattleClassLevels,
  unitRefs: readonly {
    readonly unit: BattleUnitSupportSource;
    readonly supportProfiles: readonly BattleUnitSupportProfile[];
  }[],
): Result.Result<
  readonly CharacterBattleResourceProcedureAdmission[],
  ReadonlyNonEmptyArray<BattleUnitSupportProfileIssue>
> {
  const admissions: CharacterBattleResourceProcedureAdmission[] = [];
  const issues: BattleUnitSupportProfileIssue[] = [];
  for (const resource of resources) {
    if (resource.spellAccessFreeCast !== undefined) {
      admissions.push({ tag: "resourceWithoutProcedure", resource });
      continue;
    }
    Match.value(admitResourceFeature(resource.unit)).pipe(
      Match.discriminatorsExhaustive("tag")({
        notBattleOwned: () => {
          const selectedSourceFacts = selectedResourceProcedureSourceFacts(
            resource,
            unitRefs,
          );
          if (Result.isFailure(selectedSourceFacts)) {
            issues.push(selectedSourceFacts.failure);
            return;
          }
          const profile = parseSupportedUnitFeatureProfile(
            resource.unit,
            classLevels,
            selectedSourceFacts.success,
          );
          admissions.push(
            profile === null
              ? { tag: "resourceWithoutProcedure", resource }
              : {
                  tag: "unitFeatureProcedure",
                  resource,
                  facts: supportedUnitFeatureFacts(profile),
                },
          );
        },
        admitted: (feature) => {
          const projection = projectCharacterBattleResourceFeature(
            resource,
            feature,
          );
          Match.value(projection).pipe(
            Match.discriminatorsExhaustive("tag")({
              projected: ({ input }) =>
                admissions.push({
                  tag: "resourceFeatureProcedure",
                  resource: input,
                }),
              sourceMismatch: ({ message }) =>
                issues.push({
                  tag: "battleUnitSupportProfileIssue",
                  message,
                }),
            }),
          );
        },
        rejected: ({ issues: admissionIssues }) =>
          issues.push(
            ...admissionIssues.map(({ message }) => ({
              tag: "battleUnitSupportProfileIssue" as const,
              message,
            })),
          ),
      }),
    );
  }
  const [firstIssue, ...remainingIssues] = issues;
  return firstIssue === undefined
    ? Result.succeed(admissions)
    : Result.fail([firstIssue, ...remainingIssues]);
}

function supportedUnitFeatureFacts(
  profile: SupportedUnitFeatureProfile,
): SupportedUnitFeatureFacts {
  const { unit: _unit, ...facts } = profile;
  return facts;
}

function selectedResourceProcedureSourceFacts(
  resource: CharacterBattleResourceInit,
  unitRefs: readonly {
    readonly unit: BattleUnitSupportSource;
    readonly supportProfiles: readonly BattleUnitSupportProfile[];
  }[],
): Result.Result<
  BattleUnitSupportProfileSourceFacts | undefined,
  BattleUnitSupportProfileIssue
> {
  const selectedDamageTypes = [
    ...new Set(
      unitRefs.flatMap((unitRef) =>
        unitRef.unit.id === resource.unit.id
          ? unitRef.supportProfiles.flatMap((profile) => {
              if (
                typeof profile !== "object" ||
                profile.kind !== "attackActionAreaSaveDamageReplacement"
              ) {
                return [];
              }
              const damageType = profile.breath.damage.damageType;
              return damageType.kind === "draconicAncestry"
                ? [damageType.value]
                : [];
            })
          : [],
      ),
    ),
  ].sort();
  const [selectedDamageType, conflictingDamageType] = selectedDamageTypes;
  if (selectedDamageType === undefined) return Result.succeed(undefined);
  return conflictingDamageType === undefined
    ? Result.succeed({ draconicAncestryDamageType: selectedDamageType })
    : Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message: `Resource Unit ${resource.unit.id} has conflicting selected Draconic Ancestry damage types: ${selectedDamageTypes.join(", ")}.`,
      });
}

type SorcererMetamagicMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  { readonly family: "metamagic_options" }
>;
/** An activation alternate cost, named by the feature and point pool Units. */
export type CharacterBattleActivationAlternateCostInit = {
  readonly featureUnitId: UnitRecord["id"];
  readonly pointResourceUnitId: UnitRecord["id"];
  readonly points: ResourceCount;
};
/**
 * A no-action exchange the character can make once on each of its own turns:
 * while a limited use-count resource, named by its Unit, has no uses left,
 * spend one Spell Slot to give the character one use of it.
 */
export type CharacterBattleSpellSlotForFeatureUseExchangeInit = {
  readonly resourceUnitId: UnitRecord["id"];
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
export const PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE = {
  action: "magicAction",
  resource: "noSpellSlot",
} as const satisfies CompanionReactionInvocationMode;
/**
 * Composition-owned authored provenance for a mechanical battle resource.
 * This value is deliberately not part of BattleState or its snapshots.
 */
export type CharacterBattleResourceOwnership = {
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  readonly unit: UnitRecord;
  readonly purpose:
    | { readonly tag: "unitResource" }
    | {
        readonly tag: "spellAccessFreeCast";
        readonly spellId: SpellRecord["id"];
      };
};

export type CharacterBattleResourceAdmission = {
  readonly states: readonly CharacterBattleResourceState[];
  readonly ownership: readonly CharacterBattleResourceOwnership[];
};

export function admitCharacterBattleResources(
  inits: readonly AdmittedCharacterBattleResourceInit[],
  scopeRef: BattleCharacterExecutionScopeRef,
): CharacterBattleResourceAdmission {
  const admitted = inits.map((admission, ordinal) => {
    const resourcePoolRef = battleResourcePoolExecutionRef(
      scopeRef,
      NonNegativeInteger(ordinal),
    );
    return {
      state: characterResourceState(admission, resourcePoolRef),
      ownership: { resourcePoolRef, ...admission.ownership },
    };
  });
  return {
    states: admitted.map(({ state }) => state),
    ownership: admitted.map(({ ownership }) => ownership),
  };
}

export function characterBattleResourceInitFromAdmissionInput(
  input: CharacterBattleResourceAdmissionInput,
): CharacterBattleResourceInit {
  return "tag" in input ? input.init : input;
}

export type CharacterBattleSpellSlotInit = {
  /** `spellcasting` when absent. */
  readonly slotPool?: SpellSlotPool;
  readonly spellLevel: number;
  readonly count: number;
};

export type CharacterBattleSpellSlotExpenditureInit = {
  /** `spellcasting` when absent. */
  readonly slotPool?: SpellSlotPool;
  readonly spellLevel: number;
  readonly expended: number;
};

export type CharacterBattleFeaturePreparedSpellInit =
  | {
      readonly sourceUnitId: UnitRecord["id"];
      readonly spell: SpellRecord;
    }
  | {
      readonly sourceUnitId: UnitRecord["id"];
      readonly chosen: {
        readonly spellIds: readonly [UnitRecord["id"], UnitRecord["id"]];
        readonly spellLists: readonly CharacterBattleSpellListFact[];
      };
      readonly spells: readonly SpellRecord[];
    };

/** A feature-prepared spell traced to the class whose feature prepares it. */
export type CharacterBattleFeaturePreparedSpell = {
  readonly className: ClassName;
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
 * Spells a character casts through a feat, a species trait or an item in hand
 * rather than a class's Spellcasting feature.
 */
export type CharacterBattleSpellAccessInit =
  | CharacterBattleFeatSpellAccessInit
  | CharacterBattleHeldItemSpellAccessInit
  | CharacterBattleSpeciesTraitSpellAccessInit;

export function isHeldItemSpellAccessInit(
  access: CharacterBattleSpellAccessInit,
): access is CharacterBattleHeldItemSpellAccessInit {
  return access.source.tag === "heldItem";
}

/**
 * Magic Initiate's two cantrips and level 1 spell (SRD 5.2.1 feats.md).
 */
export type CharacterBattleFeatSpellAccessInit = {
  readonly source: {
    readonly tag: "feat";
    readonly sourceUnit: Extract<UnitRecord, { readonly kind: "feat" }>;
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
      { readonly kind: "species_trait" }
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
  | { readonly tag: "onPerson" }
  | { readonly tag: "notOnPerson" };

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

export function characterBattleInvocationSpellAccessIssueMessage(
  accessIssue: CharacterBattleInvocationSpellAccessIssue,
): string {
  return Match.value(accessIssue).pipe(
    Match.discriminatorsExhaustive("tag")({
      armorOfShadowsSpellNotRepresented: ({ message }) => message,
      armorOfShadowsMechanicsUnsupported: ({ issue }) => issue.message,
      spawnedCompanionSpellNotRepresented: ({ message }) => message,
      spawnedCompanionMechanicsUnsupported: ({ issue }) => issue.message,
    }),
  );
}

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
  | "featurePreparedSpells"
  | "invocationSpellAccesses"
  | "spellbookRitualSpellAccesses"
> & {
  readonly featurePreparedSpells: readonly CharacterBattleFeaturePreparedSpell[];
  readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
  readonly bookOfShadowsSpellAccesses: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessState[];
};

export type CharacterBattleSpellSlotState = {
  readonly slotPool: SpellSlotPool;
  readonly spellLevel: SpellSlotLevel;
  readonly count: ResourceCount;
  readonly expended: ResourceCount;
};

export type CharacterBattleAdmittedSpell = {
  readonly spell: SpellRecord;
  readonly castingSource: CharacterSpellCastingSource;
  readonly spellAccessFreeCastResourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
  /** Present when an item in hand casts the spell, and only for its charges. */
  readonly heldItemCastOptions?: readonly HeldItemCastOption[];
};

/** A class that gives the character spells, its ability, and its spells. */
export type CharacterBattleClassSpellcastingInit = {
  readonly className: ClassName;
  readonly abilityModifier: number;
  readonly cantrips: readonly SpellRecord[];
  readonly preparedSpells: readonly SpellRecord[];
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
          /**
           * A multiclass character's other spellcasting classes. The init's own
           * `cantrips` and `preparedSpells` are `className`'s.
           */
          readonly otherClasses?: readonly CharacterBattleClassSpellcastingInit[];
        }
      | { readonly tag: "spellAccessOnly" };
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
  readonly classSpellcastings: readonly CharacterBattleClassSpellcasting[];
  readonly cantrips: readonly CharacterBattleAdmittedSpell[];
  readonly preparedSpells: readonly CharacterBattleAdmittedSpell[];
  readonly spellAccesses: readonly CharacterBattleAdmittedSpell[];
  readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
  readonly bookOfShadowsSpellAccesses: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessState[];
  readonly spellSlots: readonly CharacterBattleSpellSlotState[];
};

export type { CharacterBattleSpellcastingExecutionState } from "./character-battle-resource-execution.ts";

export function characterSpellcastingExecutionState(
  state: CharacterBattleSpellcastingState,
): import("./character-battle-resource-execution.ts").CharacterBattleSpellcastingExecutionState {
  const pactOfTheChainSpawnedCompanion = state.invocationSpellAccesses.find(
    (access) => access.tag === "pactOfTheChainSpawnedCompanion",
  );
  return {
    classSpellcastings: state.classSpellcastings,
    proficiencyBonus: state.proficiencyBonus,
    canCastSpells: state.canCastSpells,
    spellSlots: state.spellSlots,
    pactOfTheChainSpawnedCompanion:
      pactOfTheChainSpawnedCompanion === undefined
        ? null
        : {
            invocationMode: pactOfTheChainSpawnedCompanion.invocationMode,
          },
    spawnedCompanionLifecycle:
      pactOfTheChainSpawnedCompanion?.mechanics.execution ?? null,
  };
}

export function effectiveCharacterBattleCantrips(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses" | "cantrips" | "classSpellcastings"
  >,
): readonly CharacterBattleAdmittedSpell[] {
  return distinctAdmittedSpellsById([
    ...spellcasting.cantrips,
    ...bookOfShadowsAdmittedSpells(spellcasting, (access) => access.cantrips),
  ]);
}

export function effectiveCharacterBattlePreparedSpells(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses" | "preparedSpells" | "classSpellcastings"
  >,
): readonly CharacterBattleAdmittedSpell[] {
  return distinctAdmittedSpellsById([
    ...spellcasting.preparedSpells,
    ...bookOfShadowsAdmittedSpells(
      spellcasting,
      (access) => access.ritualSpells,
    ),
  ]);
}

/** The book's spells "function as Warlock spells for you" (Pact of the Tome). */
function bookOfShadowsAdmittedSpells(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses" | "classSpellcastings"
  >,
  spells: (
    access: CharacterBattleBookOfShadowsSpellAccessInit,
  ) => readonly SpellRecord[],
): readonly CharacterBattleAdmittedSpell[] {
  const warlock = classSpellcastingFor(
    spellcasting.classSpellcastings,
    "warlock",
  );
  if (warlock === undefined) return [];
  return bookOfShadowsOnPersonAccesses(spellcasting).flatMap((access) =>
    spells(access).map((spell) => ({
      spell,
      castingSource: classSpellcastingSource(warlock),
      spellAccessFreeCastResourcePoolRefs: [],
    })),
  );
}

function distinctAdmittedSpellsById(
  spells: readonly CharacterBattleAdmittedSpell[],
): readonly CharacterBattleAdmittedSpell[] {
  const seen = new Set<string>();
  const result: CharacterBattleAdmittedSpell[] = [];
  for (const spell of spells) {
    const key =
      spell.castingSource.tag === "spellAccess"
        ? `${spell.castingSource.spellAccessRef}\u0000${spell.spell.id}`
        : `${spell.castingSource.className}\u0000${spell.spell.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(spell);
  }
  return result;
}

export function admittedSpellToAdmissionSource(
  admitted: CharacterBattleAdmittedSpell,
): BattleSpellAdmissionSource & {
  readonly castingSource: CharacterSpellCastingSource;
} {
  const definitionRuleFacts = projectSpellDefinitionRuleFacts(
    admitted.spell.mechanics,
  );
  return {
    ...spellAdmissionIdentity(admitted.spell),
    mechanics: admitted.spell.mechanics,
    spellDefinitionRuleFacts:
      admitted.heldItemCastOptions === undefined
        ? definitionRuleFacts
        : withoutSpellComponents(definitionRuleFacts),
    castingSource: admitted.castingSource,
    spellAccessFreeCastResourcePoolRefs:
      admitted.spellAccessFreeCastResourcePoolRefs,
  };
}

export function spellRecordToAdmissionSource(
  spell: SpellRecord,
  castingSource: CharacterBattleAdmittedSpell["castingSource"],
): BattleSpellAdmissionSource & {
  readonly castingSource: CharacterSpellCastingSource;
} {
  return {
    ...spellAdmissionIdentity(spell),
    mechanics: spell.mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(spell.mechanics),
    castingSource,
    spellAccessFreeCastResourcePoolRefs: [],
  };
}

function bookOfShadowsOnPersonAccesses(
  spellcasting: Pick<
    CharacterBattleSpellcastingState,
    "bookOfShadowsSpellAccesses"
  >,
): readonly CharacterBattleBookOfShadowsSpellAccessInit[] {
  return spellcasting.bookOfShadowsSpellAccesses.filter(
    (access) => access.bookPresence.tag === "onPerson",
  );
}

/* v8 ignore start -- @preserve -- Malformed ritual-access initialization: admitted spellbook entries are unique, leveled ritual spells carrying their typed spellbook-Ritual facts. */
export function characterBattleSpellbookRitualSpellAccessInitIssue(
  spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[],
): string | null {
  const spellIds = new Set<SpellRecord["id"]>();
  for (const access of spellbookRitualSpellAccesses) {
    if (access.tag !== "spellbookRitual") {
      return "Spellbook Ritual Spell Access must carry spellbook Ritual facts.";
    }
    if (
      access.spell.mechanics.level < 1 ||
      !spellHasTopLevelRitualTag(access.spell)
    ) {
      return "Spellbook Ritual Spell Access must reference ritual-tagged leveled Spell Definitions.";
    }
    if (spellIds.has(access.spell.id)) {
      return "Spellbook Ritual Spell Access spell ids must be unique.";
    }
    spellIds.add(access.spell.id);
  }
  return null;
}
/* v8 ignore stop -- @preserve */

export function parseCharacterBattleInvocationSpellAccesses(
  invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessInit[],
): CharacterBattleInvocationSpellAccessParseResult {
  const parsed: CharacterBattleInvocationSpellAccessState[] = [];
  const issues: CharacterBattleInvocationSpellAccessIssue[] = [];
  for (const [accessIndex, access] of invocationSpellAccesses.entries()) {
    if (access.tag === "armorOfShadowsMageArmor") {
      const inspection = inspectPersistentArmorEffectSpell(access.spell);
      if (inspection.tag === "notRepresented") {
        issues.push({
          tag: "armorOfShadowsSpellNotRepresented",
          accessIndex,
          message: "Armor of Shadows Spell Access must grant Mage Armor.",
        });
        continue;
      }
      if (inspection.tag === "unsupported") {
        issues.push(
          ...inspection.issues.map((issue) => ({
            tag: "armorOfShadowsMechanicsUnsupported" as const,
            accessIndex,
            issue,
          })),
        );
        continue;
      }
      parsed.push({
        tag: access.tag,
        admission: inspection.admission,
      });
      continue;
    }
    const profileResult = admitSpawnedCompanionLifecycleMechanics({
      mechanics: access.spell.mechanics,
      spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(
        access.spell.mechanics,
      ),
    });
    if (profileResult.tag === "notRepresented") {
      issues.push({
        tag: "spawnedCompanionSpellNotRepresented",
        accessIndex,
        message: "Pact of the Chain Spell Access must grant Find Familiar.",
      });
      continue;
    }
    if (profileResult.tag === "unsupported") {
      issues.push(
        ...profileResult.issues.map((issue) => ({
          tag: "spawnedCompanionMechanicsUnsupported" as const,
          accessIndex,
          issue,
        })),
      );
      continue;
    }
    parsed.push({
      tag: access.tag,
      invocationMode: PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE,
      mechanics: {
        ...profileResult.admitted.facts,
        eligibleForms: {
          ...profileResult.admitted.facts.eligibleForms,
          specialForms: PACT_OF_THE_CHAIN_SPECIAL_FORM_REFS,
        },
      },
    });
  }
  const [firstIssue, ...remainingIssues] = issues;
  if (firstIssue !== undefined) {
    return { tag: "issues", issues: [firstIssue, ...remainingIssues] };
  }
  return {
    tag: "parsed",
    invocationSpellAccesses: parsed,
  };
}

export function characterResourceState(
  admission: AdmittedCharacterBattleResourceInit,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): CharacterBattleResourceState {
  return admission.bind(resourcePoolRef);
}

function characterResourceStateDraft(
  input: CharacterBattleResourceInit,
  level: number,
  resource: CharacterBattleResourceExecutionFacts,
): CharacterBattleResourceStateDraft {
  if (characterBattleResourceCountsPoints(resource)) {
    const defaultPointsRemaining = supportedResourceCapForLevel(
      resource,
      level,
      input.capAbilityModifier,
    );
    return {
      resource,
      pointsRemaining:
        input.pointsRemaining === undefined
          ? defaultPointsRemaining
          : resourceCount(input.pointsRemaining),
    };
  }
  const useCountBase = {
    usedThisTurn: false,
  };
  if (activationResourceIsUnlimited(resource)) {
    return { ...useCountBase, resource };
  }
  if (input.usesRemaining !== undefined) {
    return {
      ...useCountBase,
      resource,
      usesRemaining: resourceCount(input.usesRemaining),
    };
  }
  const defaultUsesRemaining = supportedResourceCapForLevel(
    resource,
    level,
    input.capAbilityModifier,
  );
  return {
    ...useCountBase,
    resource,
    usesRemaining: defaultUsesRemaining,
  };
}

export function characterBattleResourceMaxUses(input: {
  readonly unit: UnitRecord;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined {
  return characterBattleResourceMaxUsesForExecutionFacts({
    ...input,
    resource: characterBattleResourceForUnit(input.unit),
  });
}

export function characterBattleResourceMaxUsesForExecutionFacts(input: {
  readonly unit: UnitRecord;
  readonly resource: CharacterBattleResourceExecutionFacts;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined {
  const resource = input.resource;
  if (characterBattleResourceCountsPoints(resource)) {
    return undefined;
  }
  if (activationResourceIsUnlimited(resource)) {
    return undefined;
  }
  return supportedResourceCapForLevel(
    resource,
    characterBattleResourceLevel(input.unit, input.classLevels),
    input.capAbilityModifier,
  );
}

export function characterBattleResourceMaxPoints(input: {
  readonly unit: UnitRecord;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined {
  return characterBattleResourceMaxPointsForExecutionFacts({
    ...input,
    resource: characterBattleResourceForUnit(input.unit),
  });
}

export function characterBattleResourceMaxPointsForExecutionFacts(input: {
  readonly unit: UnitRecord;
  readonly resource: CharacterBattleResourceExecutionFacts;
  readonly classLevels: CharacterBattleClassLevels;
  readonly capAbilityModifier?: AbilityModifier;
}): ResourceCount | undefined {
  const resource = input.resource;
  if (!characterBattleResourceCountsPoints(resource)) {
    return undefined;
  }
  return supportedResourceCapForLevel(
    resource,
    characterBattleResourceLevel(input.unit, input.classLevels),
    input.capAbilityModifier,
  );
}

function characterBattleResourceLevel(
  unit: UnitRecord,
  classLevels: CharacterBattleClassLevels,
): number {
  const unitClassLevel =
    unit.kind === "class_feature"
      ? requireCharacterClassLevel(classLevels, unit.className)
      : undefined;
  return unitClassLevel ?? Number(characterBattleLevel(classLevels));
}

function admitCharacterBattleResourceLevel(
  input: CharacterBattleResourceInit,
  classLevels: CharacterBattleClassLevels,
  resource: CharacterBattleResourceExecutionFacts,
): Result.Result<number, string> {
  if (
    resource.kind === "use_count" &&
    (activationResourceIsUnlimited(resource) ||
      input.usesRemaining !== undefined)
  ) {
    return Result.succeed(Number(characterBattleLevel(classLevels)));
  }
  if (input.unit.kind !== "class_feature") {
    return Result.succeed(Number(characterBattleLevel(classLevels)));
  }
  const level = findCharacterClassLevel(classLevels, input.unit.className);
  return level === undefined
    ? Result.fail(
        `Character class feature resource requires a ${input.unit.className} class level.`,
      )
    : Result.succeed(Number(level));
}

/* v8 ignore start -- @preserve -- Malformed resource initialization: admitted character resources match their Unit-defined pool kind, cap, and nonnegative bounded remaining amount. */
function spellAccessFreeCastResourceInitIssue(
  input: CharacterBattleResourceInit & {
    readonly spellAccessFreeCast: NonNullable<
      CharacterBattleResourceInit["spellAccessFreeCast"]
    >;
  },
): string | null {
  return !Number.isInteger(input.spellAccessFreeCast.count) ||
    input.spellAccessFreeCast.count < 1 ||
    !Number.isInteger(input.usesRemaining) ||
    input.usesRemaining < 0 ||
    input.usesRemaining > input.spellAccessFreeCast.count
    ? "Spell Access free-cast battle resource requires bounded positive use-count state."
    : null;
}

function characterBattleResourceStateInitIssue(
  input: CharacterBattleResourceInit,
  level: Result.Result<number, string>,
  resource: CharacterBattleResourceExecutionFacts,
): string | null {
  const countsPoints = characterBattleResourceCountsPoints(resource);
  if (
    countsPoints &&
    (input.usesRemaining !== undefined ||
      input.capAbilityModifier !== undefined)
  ) {
    return "Point-pool character battle resources must not carry use-count state.";
  }
  if (!countsPoints && input.pointsRemaining !== undefined) {
    return "Use-count character battle resources must not carry point-pool state.";
  }
  return characterBattleResourceCountsPoints(resource)
    ? pointPoolResourceInitIssue(input, level, resource)
    : useCountResourceInitIssue(input, resource);
}

function pointPoolResourceInitIssue(
  input: CharacterBattleResourceInit,
  level: Result.Result<number, string>,
  resource: CharacterBattlePointCountResource,
): string | null {
  if (input.pointsRemaining === undefined) return null;
  if (!Number.isInteger(input.pointsRemaining) || input.pointsRemaining < 0) {
    return "Point-pool character battle resource remaining points must be a nonnegative integer.";
  }
  if (Result.isFailure(level)) return level.failure;
  const maxPoints = supportedResourceCapForLevel(
    resource,
    level.success,
    undefined,
  );
  return input.pointsRemaining > maxPoints
    ? "Point-pool character battle resource remaining points must not exceed its maximum."
    : null;
}

function useCountResourceInitIssue(
  input: CharacterBattleResourceInit,
  resource: Extract<
    CharacterBattleResourceExecutionFacts,
    { readonly kind: "use_count" }
  >,
): string | null {
  if (input.pointsRemaining !== undefined) {
    return "Use-count character battle resources must not carry point-pool state.";
  }
  if (input.usesRemaining !== undefined) {
    return Number.isInteger(input.usesRemaining) && input.usesRemaining >= 0
      ? null
      : "Use-count character battle resource remaining uses must be a nonnegative integer.";
  }
  return resource.cap.kind === "ability_modifier" &&
    input.capAbilityModifier === undefined
    ? "Ability-modifier resource cap requires the projected ability modifier."
    : null;
}
/* v8 ignore stop -- @preserve */

/* v8 ignore start -- @preserve -- Malformed Metamagic initialization: admitted state has unique positive-cost options and references its character-owned Sorcery Point pool. */
export function characterBattleMetamagicInitIssue(input: {
  readonly metamagic: CharacterBattleMetamagicInit | undefined;
  readonly resources: readonly CharacterBattleResourceInit[];
}): string | null {
  if (input.metamagic === undefined) {
    return null;
  }
  if (input.metamagic.knownOptions.length === 0) {
    return "Metamagic battle state requires at least one known option fact.";
  }
  const effectKinds = new Set<
    CharacterBattleMetamagicOptionFact["effectKind"]
  >();
  for (const option of input.metamagic.knownOptions) {
    if (effectKinds.has(option.effectKind)) {
      return "Metamagic battle option facts must not duplicate effect kinds.";
    }
    effectKinds.add(option.effectKind);
    if (
      !Number.isInteger(option.sorceryPointCost) ||
      option.sorceryPointCost <= 0
    ) {
      return "Metamagic battle option facts require positive Sorcery Point costs.";
    }
  }
  const sorceryPointResource = input.resources.find(
    (resource) =>
      resource.unit.id === input.metamagic?.sorceryPointResourceUnitId,
  );
  if (sorceryPointResource === undefined) {
    return "Metamagic battle state requires its shared Sorcery Point resource.";
  }
  const resource = characterBattleResourceForUnitOrNull(
    sorceryPointResource.unit,
  );
  return resource?.kind === "point_pool"
    ? null
    : "Metamagic battle state must reference a point-pool Sorcery Point resource.";
}
/* v8 ignore stop -- @preserve */

/** Why the activation alternate costs don't fit the character's resources, if they don't. */
export function characterBattleActivationAlternateCostInitIssue(input: {
  readonly costs: readonly CharacterBattleActivationAlternateCostInit[];
  readonly resources: readonly CharacterBattleResourceInit[];
}): string | null {
  const resourceKind = (unitId: UnitRecord["id"]) => {
    const resource = input.resources.find(
      (candidate) => candidate.unit.id === unitId,
    );
    return resource === undefined
      ? undefined
      : characterBattleResourceForUnitOrNull(resource.unit)?.kind;
  };
  for (const cost of input.costs) {
    if (cost.points <= 0) {
      return "An activation alternate cost requires a positive point cost.";
    }
    if (resourceKind(cost.featureUnitId) !== "use_count") {
      return "An activation alternate cost requires its feature's use-count resource.";
    }
    if (resourceKind(cost.pointResourceUnitId) !== "point_pool") {
      return "An activation alternate cost requires its point-pool resource.";
    }
  }
  return null;
}

/** Why the Spell Slot exchanges don't fit the character's resources, if they don't. */
export function characterBattleSpellSlotForFeatureUseExchangeInitIssue(input: {
  readonly exchanges: readonly CharacterBattleSpellSlotForFeatureUseExchangeInit[];
  readonly resources: readonly CharacterBattleResourceInit[];
  readonly hasSpellcasting: boolean;
}): string | null {
  if (input.exchanges.length > 0 && !input.hasSpellcasting) {
    return "A Spell Slot exchange requires the character's spellcasting.";
  }
  const restoredUnitIds = input.exchanges.map(
    (exchange) => exchange.resourceUnitId,
  );
  if (new Set(restoredUnitIds).size !== restoredUnitIds.length) {
    return "A resource's Spell Slot exchange must be named once.";
  }
  const limitedUseCount = (unitId: UnitRecord["id"]) => {
    const resource = input.resources.find(
      (candidate) => candidate.unit.id === unitId,
    );
    const admitted =
      resource === undefined
        ? null
        : characterBattleResourceForUnitOrNull(resource.unit);
    return admitted?.kind === "use_count" && admitted.cap.kind !== "unlimited";
  };
  return restoredUnitIds.every(limitedUseCount)
    ? null
    : "A Spell Slot exchange requires its limited use-count resource.";
}

/** The Spell Slot exchanges, with the pool references of the resources they restore. */
export function characterBattleSpellSlotForFeatureUseExchanges(
  exchanges:
    | readonly CharacterBattleSpellSlotForFeatureUseExchangeInit[]
    | undefined,
  ownership: readonly CharacterBattleResourceOwnership[],
):
  | ReadonlyNonEmptyArray<CharacterBattleSpellSlotForFeatureUseExchange>
  | undefined {
  const admitted = (exchanges ?? []).flatMap((exchange) => {
    const resourcePoolRef = ownership.find(
      (candidate) =>
        candidate.purpose.tag === "unitResource" &&
        candidate.unit.id === exchange.resourceUnitId,
    )?.resourcePoolRef;
    /* v8 ignore next -- @preserve -- Admission checked the resource with characterBattleSpellSlotForFeatureUseExchangeInitIssue. */
    if (resourcePoolRef === undefined) return [];
    return [{ resourcePoolRef, madeInRound: null }];
  });
  return isReadonlyArrayNonEmpty(admitted) ? admitted : undefined;
}

/** The activation alternate costs, with their resources' pool references. */
export function characterBattleActivationAlternateCosts(
  costs: readonly CharacterBattleActivationAlternateCostInit[] | undefined,
  ownership: readonly CharacterBattleResourceOwnership[],
): ReadonlyNonEmptyArray<CharacterBattleActivationAlternateCost> | undefined {
  const poolRef = (unitId: UnitRecord["id"]) =>
    ownership.find(
      (candidate) =>
        candidate.purpose.tag === "unitResource" &&
        candidate.unit.id === unitId,
    )?.resourcePoolRef;
  const admitted = (costs ?? []).flatMap((cost) => {
    const activationResourcePoolRef = poolRef(cost.featureUnitId);
    const pointResourcePoolRef = poolRef(cost.pointResourceUnitId);
    /* v8 ignore next -- @preserve -- Admission checked both resources with characterBattleActivationAlternateCostInitIssue. */
    if (
      activationResourcePoolRef === undefined ||
      pointResourcePoolRef === undefined
    )
      return [];
    return [
      { activationResourcePoolRef, pointResourcePoolRef, points: cost.points },
    ];
  });
  return isReadonlyArrayNonEmpty(admitted) ? admitted : undefined;
}

export function characterBattleMetamagicState(
  metamagic: CharacterBattleMetamagicInit | undefined,
  resources: readonly CharacterBattleResourceState[],
  ownership: readonly CharacterBattleResourceOwnership[],
): CharacterBattleMetamagicState | undefined {
  if (metamagic === undefined) return undefined;
  const owner = ownership.find(
    (candidate) => candidate.unit.id === metamagic.sorceryPointResourceUnitId,
  );
  const resource = resources.find(
    (candidate) => candidate.resourcePoolRef === owner?.resourcePoolRef,
  );
  return resource === undefined
    ? undefined
    : {
        sorceryPointResourcePoolRef: resource.resourcePoolRef,
        spellUseLimit: metamagic.spellUseLimit,
        knownOptions: metamagic.knownOptions,
      };
}

export function characterBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts {
  const resource = characterBattleResourceForUnitOrNull(unit);
  if (resource === null) {
    throw new Error(
      "Character battle resources must be supported resource Units.",
    );
  }
  return resource;
}

export type CharacterBattleResourceUnitAdmission =
  | ResourceFeatureAdmission
  | {
      readonly tag: "battleResource";
      readonly executionFacts: CharacterBattleResourceExecutionFacts;
    };

export function admitCharacterBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceUnitAdmission {
  const feature = admitResourceFeature(unit);
  if (feature.tag !== "notBattleOwned") return feature;
  const executionFacts = legacyCharacterBattleResourceForUnitOrNull(unit);
  return executionFacts === null
    ? feature
    : { tag: "battleResource", executionFacts };
}

export function characterBattleResourceSupportedForUnit(
  unit: UnitRecord,
): boolean {
  return characterBattleResourceForUnitOrNull(unit) !== null;
}

function characterBattleResourceForUnitOrNull(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts | null {
  const admission = admitCharacterBattleResourceForUnit(unit);
  return Match.value(admission).pipe(
    Match.discriminatorsExhaustive("tag")({
      rejected: () => null,
      notBattleOwned: () => null,
      admitted: ({ procedure }) => resourceFeatureExecutionFacts(procedure),
      battleResource: ({ executionFacts }) => executionFacts,
    }),
  );
}

function legacyCharacterBattleResourceForUnitOrNull(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts | null {
  const freeCastResource = classFeatureSpellFreeCastResource(unit);
  if (freeCastResource !== null) {
    return freeCastResource;
  }
  const zeroHitPointReplacement = zeroHitPointReplacementUnitProfile(unit);
  if (zeroHitPointReplacement !== null) {
    return zeroHitPointReplacement.resource;
  }
  const speciesTraitResource = speciesTraitBattleResourceForUnit(unit);
  if (speciesTraitResource !== null) return speciesTraitResource;
  return classFeatureBattleResourceForUnit(unit);
}

function speciesTraitBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts | null {
  if (unit.kind !== "species_trait") return null;
  // A chosen Giant Ancestry benefit spends the trait's uses.
  if (unit.mechanics.family === "species_ancestry_benefit_choice") {
    return unit.mechanics.resource;
  }
  if (unit.mechanics.family !== "activation") return null;
  if (!speciesTraitHasBattleResourceProfile(unit)) return null;
  const resource = unit.mechanics.resource;
  if (resource === undefined) return null;
  if (!activationResourceIsSupportedByBattleForUnit(unit, resource)) {
    /* v8 ignore start -- @preserve -- Every admitted species-resource profile requires a use-count resource with a fixed or Proficiency Bonus cap, so this support predicate is established by the profile guards above. */
    return null;
    /* v8 ignore stop -- @preserve */
  }
  return resource;
}

function speciesTraitHasBattleResourceProfile(
  unit: Extract<UnitRecord, { readonly kind: "species_trait" }>,
): boolean {
  return (
    bonusActionDashTemporaryHitPointsProfileForUnit(unit) !== null ||
    unitHasAttackActionAreaSaveDamageReplacementResourceShape(unit) ||
    speciesTraitHasOngoingFeatureMechanics(unit)
  );
}

function classFeatureBattleResourceForUnit(
  unit: UnitRecord,
): CharacterBattleResourceExecutionFacts | null {
  if (unit.kind !== "class_feature") return null;
  if (
    unit.mechanics.family === "resource_pool" &&
    pointPoolResourceIsSupportedByBattle(unit.mechanics.resource)
  ) {
    return unit.mechanics.resource;
  }
  if (unit.mechanics.family === "martial_arts_self_healing") {
    return unit.mechanics.resource;
  }
  if (unit.mechanics.family === "circle_spell_recovery") {
    return unit.mechanics.preparedSpellFreeCast.resource;
  }
  if (unit.mechanics.family === "resource_container") {
    return activationResourceIsSupportedByBattleForUnit(
      unit,
      unit.mechanics.resource,
    )
      ? unit.mechanics.resource
      : null;
  }
  return classFeatureActivationOrChargePoolResourceForUnit(unit);
}

function classFeatureActivationOrChargePoolResourceForUnit(
  unit: Extract<UnitRecord, { readonly kind: "class_feature" }>,
): CharacterBattleResourceExecutionFacts | null {
  return (
    touchHealingChargePoolResourceForUnit(unit) ??
    classFeatureActivationResourceForUnit(unit)
  );
}

// A charge pool is a battle resource only for a feature the battle spends it
// on: Lay On Hands's pool of healing.
function touchHealingChargePoolResourceForUnit(
  unit: Extract<UnitRecord, { readonly kind: "class_feature" }>,
): SupportedChargePoolResource | null {
  if (
    unit.mechanics.family !== "activation" ||
    touchHealingPoolProfileForUnit(unit) === null
  ) {
    return null;
  }
  const resource = unit.mechanics.resource;
  return resource?.kind === "charge_pool" &&
    resource.cap.kind === "linear_per_level" &&
    resource.initialCount === undefined &&
    resource.lifetimeAbsorptionCap === undefined
    ? {
        kind: resource.kind,
        cap: resource.cap,
      }
    : null;
}

function classFeatureActivationResourceForUnit(
  unit: Extract<UnitRecord, { readonly kind: "class_feature" }>,
): CharacterBattleResourceExecutionFacts | null {
  const featureDieOwnUse = d20TestFeatureDieOwnUseResource(unit);
  if (featureDieOwnUse !== null) {
    return activationResourceIsSupportedByBattle(featureDieOwnUse)
      ? featureDieOwnUse
      : null;
  }
  if (
    unit.mechanics.family !== "activation" &&
    unit.mechanics.family !== "reaction_roll_or_damage_reduction"
  ) {
    return null;
  }
  if (!("resource" in unit.mechanics)) return null;
  if (unit.mechanics.resource === undefined) return null;
  return activationResourceIsSupportedByBattleForUnit(
    unit,
    unit.mechanics.resource,
  )
    ? unit.mechanics.resource
    : null;
}

function classFeatureSpellFreeCastResource(
  unit: UnitRecord,
): LimitedUseCountActivationResource | null {
  const grants = classFeatureSpellFreeCastGrantsForUnit(unit);
  const freeCastGrant = grants?.freeCastGrant;
  if (freeCastGrant === undefined) {
    return null;
  }
  return {
    kind: "use_count",
    cap: numericSpellFreeCastCap(freeCastGrant),
  };
}

type CharacterBattleClassFeatureSpellFreeCastGrants = Omit<
  ClassFeaturePreparedSpellFreeCastGrants,
  "freeCastGrant"
> & {
  readonly freeCastGrant: NumericSpellFreeCastGrant;
};

export function classFeatureSpellFreeCastGrantsForUnit(
  unit: UnitRecord,
): CharacterBattleClassFeatureSpellFreeCastGrants | null {
  const grants = classFeaturePreparedSpellFreeCastGrants(unit);
  const grant = grants[0];
  if (
    grants.length !== 1 ||
    grant === undefined ||
    typeof grant.freeCastGrant.count !== "number" ||
    grant.freeCastGrant.resetCadence !== "long_rest"
  ) {
    return null;
  }
  return {
    preparedSpellGrant: grant.preparedSpellGrant,
    freeCastGrant: {
      ...grant.freeCastGrant,
      count: grant.freeCastGrant.count,
    },
  };
}

export function classFeatureSpellFreeCastGrantsForResource(
  resource: CharacterBattleResourceOwnership,
): CharacterBattleClassFeatureSpellFreeCastGrants | null {
  return classFeatureSpellFreeCastGrantsForUnit(resource.unit);
}

export function characterResourceIsSpellAccessFreeCastForSpell(
  resource: CharacterBattleResourceOwnership,
  spellId: SpellRecord["id"],
): boolean {
  return (
    classFeatureSpellFreeCastGrantsForResource(resource)?.freeCastGrant
      .spellId === spellId
  );
}

function activationResourceIsUnlimited(
  resource: ActivationResource,
): resource is UnlimitedActivationResource {
  return resource.kind === "use_count" && resource.cap.kind === "unlimited";
}

function activationResourceIsSupportedByBattle(
  resource: ActivationResource,
): resource is CharacterBattleActivationResource {
  return (
    resource.kind === "use_count" &&
    (resource.cap.kind === "fixed" ||
      resource.cap.kind === "proficiency_bonus" ||
      resource.cap.kind === "linear_per_level" ||
      resource.cap.kind === "threshold_tiers" ||
      resource.cap.kind === "ability_modifier" ||
      resource.cap.kind === "unlimited")
  );
}

function activationResourceIsSupportedByBattleForUnit(
  unit: UnitRecord,
  resource: ActivationResource,
): resource is CharacterBattleActivationResource {
  if (!activationResourceIsSupportedByBattle(resource)) {
    return false;
  }
  return (
    resource.cap.kind !== "ability_modifier" ||
    unitHasSupportedAbilityModifierBattleResourceProfile(unit)
  );
}

function pointPoolResourceIsSupportedByBattle(
  resource: PointPoolResource,
): resource is SupportedPointPoolResource {
  return (
    resource.kind === "point_pool" &&
    (resource.cap.kind === "fixed" ||
      resource.cap.kind === "proficiency_bonus" ||
      resource.cap.kind === "linear_per_level" ||
      resource.cap.kind === "threshold_tiers")
  );
}

function unitHasSupportedAbilityModifierBattleResourceProfile(
  unit: UnitRecord,
): boolean {
  if (unit.kind !== "class_feature") {
    return false;
  }
  const reactionSupport =
    battleReactionRollOrDamageReductionSupportForUnit(unit);
  if (reactionSupport !== null && reactionSupport !== "unsupported") {
    return true;
  }
  const bardicInspirationSupport =
    battleBardicInspirationGrantSupportForUnit(unit);
  return (
    bardicInspirationSupport !== null &&
    bardicInspirationSupport !== "unsupported"
  );
}

/**
 * A class's spell, with the free casts of that class's own features. A feat or
 * species trait gives its free cast to its own Spell Access instead, which has
 * its own spellcasting ability (SRD 5.2.1 "Magic Initiate").
 */
function admittedClassSpell(
  spell: SpellRecord,
  source: CharacterBattleClassSpellcasting,
  resources: readonly CharacterBattleResourceState[],
  resourceOwnership: readonly CharacterBattleResourceOwnership[],
  circleSpellSourceUnitId?: UnitRecord["id"],
): CharacterBattleAdmittedSpell {
  return {
    spell,
    castingSource: classSpellcastingSource(source),
    spellAccessFreeCastResourcePoolRefs: resourceOwnership.flatMap((owner) => {
      const resource = resources.find(
        (candidate) => candidate.resourcePoolRef === owner.resourcePoolRef,
      );
      return resource !== undefined &&
        owner.unit.kind === "class_feature" &&
        owner.unit.className === source.className &&
        ((owner.purpose.tag === "spellAccessFreeCast" &&
          owner.purpose.spellId === spell.id) ||
          characterResourceIsSpellAccessFreeCastForSpell(owner, spell.id) ||
          circleSpellFreeCastApplies(
            owner.unit,
            spell,
            circleSpellSourceUnitId,
          ))
        ? [resource.resourcePoolRef]
        : [];
    }),
  };
}

function circleSpellFreeCastApplies(
  unit: UnitRecord,
  spell: SpellRecord,
  preparationSource: UnitRecord["id"] | undefined,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "circle_spell_recovery" &&
    unit.mechanics.preparedSpellFreeCast.sourceUnitId === preparationSource &&
    spell.mechanics.level >=
      unit.mechanics.preparedSpellFreeCast.minimumSpellLevel
  );
}

export function characterSpellcastingStateInitIssue(
  input: CharacterBattleSpellcastingInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
): string | null {
  const issues = [
    ...spellcastingAccessInitIssues(
      input,
      spellAccessUnits,
      sourceUnits,
      Number(characterBattleLevel(classLevels)),
    ),
    ...druidCircleLandSpellInitIssues(input, sourceUnits, classLevels),
    ...spellSlotInitIssues(input, classLevels),
    ...spellSlotExpenditureInitIssues(input),
    ...featurePreparedSpellAccessInitIssues(
      input,
      spellAccessUnits,
      sourceUnits,
      classLevels,
    ),
    ...classSpellcastingUseInitIssues(input, spellAccessUnits),
  ];
  return issues.length === 0 ? null : [...new Set(issues)].join("; ");
}

function druidCircleLandSpellInitIssues(
  input: CharacterBattleSpellcastingInit,
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
): readonly string[] {
  const access = input.druidCircleLandSpells;
  if (access === undefined) {
    return sourceUnits.some(unitOwnsCircleSpellRecovery)
      ? ["Natural Recovery requires a retained Circle Spells land choice."]
      : [];
  }
  const druidLevel = findCharacterClassLevel(classLevels, "druid");
  const grant = druidCircleLandSpellGrant(
    sourceUnits.find((unit) => unit.id === access.sourceUnitId),
  );
  if (
    !classSpellcastingInits(input).some(
      ({ className }) => className === "druid",
    ) ||
    druidLevel === undefined ||
    grant === undefined
  ) {
    return ["Circle Spells require their Druid Spellcasting and source Unit."];
  }
  return circleSpellRosterMatches(
    circleLandPreparedSpellIds(grant, access.land, druidLevel),
    access.spells,
  )
    ? []
    : ["Circle Spells must match the selected land and Druid level."];
}

function druidCircleLandSpellGrant(unit: UnitRecord | undefined) {
  if (
    unit?.kind !== "class_feature" ||
    unit.className !== "druid" ||
    unit.mechanics.family !== "passive"
  )
    return undefined;
  return unit.mechanics.grants.find(
    (grant) => grant.kind === "grant_land_choice_prepared_spell_access",
  );
}

function circleSpellRosterMatches(
  eligibleSpellIds: readonly string[],
  spells: readonly SpellRecord[],
): boolean {
  const eligibleIds = new Set(eligibleSpellIds);
  const suppliedIds = new Set<string>(spells.map((spell) => spell.id));
  return (
    eligibleIds.size > 0 &&
    suppliedIds.size === eligibleIds.size &&
    suppliedIds.size === spells.length &&
    [...eligibleIds].every((spellId) => suppliedIds.has(spellId))
  );
}

function spellcastingAccessInitIssues(
  input: CharacterBattleSpellcastingInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
  characterLevel: number,
): readonly string[] {
  const issues: string[] = [];
  if (spellcastingSourceCarriesClassAccess(input)) {
    issues.push(
      "Spell-Access-only casting must not contain class Spell Access.",
    );
  }
  const spellAccessKeys = new Set<string>();
  const speciesTraitSources = new Set<UnitRecord["id"]>();
  for (const source of input.spellAccesses) {
    if (source.source.tag === "speciesTrait") {
      const traitId = source.source.sourceUnit.id;
      if (speciesTraitSources.has(traitId)) {
        issues.push(
          "A species trait may grant only one Spell Access selection.",
        );
      }
      speciesTraitSources.add(traitId);
    }
    issues.push(
      ...spellAccessSourceInitIssues(source, {
        spellAccessUnits,
        sourceUnits,
        characterLevel,
        proficiencyBonus: Number(input.proficiencyBonus),
      }),
      ...spellAccessEntryInitIssues(source, spellAccessKeys),
    );
  }
  return issues;
}

function spellcastingSourceCarriesClassAccess(
  input: CharacterBattleSpellcastingInit,
): boolean {
  return (
    input.spellcastingSource.tag === "spellAccessOnly" &&
    classSpellAccessIsPresent(input)
  );
}

function classSpellAccessIsPresent(
  input: CharacterBattleSpellcastingInit,
): boolean {
  return (
    input.cantrips.length > 0 ||
    input.preparedSpells.length > 0 ||
    input.featurePreparedSpells.length > 0 ||
    input.spellbookRitualSpellAccesses.length > 0 ||
    (input.bookOfShadowsSpellAccesses?.length ?? 0) > 0 ||
    input.invocationSpellAccesses.length > 0
  );
}

function spellAccessEntryInitIssues(
  source: CharacterBattleSpellAccessInit,
  spellAccessKeys: Set<string>,
): readonly string[] {
  const issues: string[] = [];
  for (const access of spellAccessEntries(source)) {
    const key = `${source.source.sourceUnit.id}\u0000${access.spell.id}`;
    if (spellAccessKeys.has(key)) {
      issues.push("Spell Access source-and-spell keys must be unique.");
    }
    spellAccessKeys.add(key);
    if (spellAccessPreparationHasWrongLevel(access)) {
      issues.push(
        "Spell Access preparation must match the Spell Definition level.",
      );
    }
  }
  return issues;
}

function spellAccessPreparationHasWrongLevel(
  access: CharacterBattleSpellAccessEntry,
): boolean {
  return (
    (access.preparation === "learnedCantrip" &&
      access.spell.mechanics.level !== 0) ||
    (access.preparation === "alwaysPrepared" &&
      access.spell.mechanics.level < 1)
  );
}

function spellSlotInitPool(slot: {
  readonly slotPool?: SpellSlotPool;
}): SpellSlotPool {
  return slot.slotPool ?? "spellcasting";
}

/** Identifies a slot entry: a level occurs once in each pool. */
function spellSlotInitKey(slot: {
  readonly slotPool?: SpellSlotPool;
  readonly spellLevel: number;
}): string {
  return `${spellSlotInitPool(slot)}:${slot.spellLevel}`;
}

function spellSlotInitIssues(
  input: CharacterBattleSpellcastingInit,
  classLevels: CharacterBattleClassLevels,
): readonly string[] {
  const issues: string[] = [];
  const slotKeys = new Set<string>();
  for (const slot of input.spellSlots) {
    if (spellSlotHasInvalidCapacity(slot)) {
      issues.push(
        "Spell Slot level must be 1-9 and count must be a non-negative integer.",
      );
    }
    const slotKey = spellSlotInitKey(slot);
    if (slotKeys.has(slotKey)) {
      issues.push("Spell Slot levels must be unique within a slot pool.");
    }
    slotKeys.add(slotKey);
  }
  return [...issues, ...pactMagicSlotInitIssues(input, classLevels)];
}

/**
 * Only a Warlock has Pact Magic slots, "all of which are the same level"
 * (SRD 5.2.1 "Pact Magic").
 */
function pactMagicSlotInitIssues(
  input: CharacterBattleSpellcastingInit,
  classLevels: CharacterBattleClassLevels,
): readonly string[] {
  const slotLevels = new Set(
    input.spellSlots.flatMap((slot) =>
      spellSlotInitPool(slot) === "pactMagic" ? [slot.spellLevel] : [],
    ),
  );
  return [
    ...(slotLevels.size > 0 &&
    findCharacterClassLevel(classLevels, "warlock") === undefined
      ? ["Pact Magic slots require a Warlock level."]
      : []),
    ...(slotLevels.size > 1
      ? ["Pact Magic slots must all be of the same level."]
      : []),
  ];
}

function spellSlotHasInvalidCapacity(
  slot: CharacterBattleSpellcastingInit["spellSlots"][number],
): boolean {
  return (
    !Number.isInteger(slot.spellLevel) ||
    slot.spellLevel < 1 ||
    slot.spellLevel > 9 ||
    !Number.isInteger(slot.count) ||
    slot.count < 0
  );
}

function spellSlotExpenditureInitIssues(
  input: CharacterBattleSpellcastingInit,
): readonly string[] {
  const spellSlotExpenditures = input.spellSlotExpenditures;
  if (spellSlotExpenditures === undefined) return [];
  const issues: string[] = [];
  if (spellSlotExpenditures.length !== input.spellSlots.length) {
    issues.push("Spell Slot expenditure state must match slot capacity.");
  }
  const expenditureKeys = new Set<string>();
  for (const expenditure of spellSlotExpenditures) {
    const slotKey = spellSlotInitKey(expenditure);
    const capacity = input.spellSlots.find(
      (slot) => spellSlotInitKey(slot) === slotKey,
    );
    if (capacity === undefined || expenditureKeys.has(slotKey)) {
      issues.push("Spell Slot expenditure state must match slot capacity.");
      continue;
    }
    expenditureKeys.add(slotKey);
    if (spellSlotExpenditureHasInvalidCount(expenditure, capacity.count)) {
      issues.push(
        "Spell Slot expenditure must be an integer between zero and count.",
      );
    }
  }
  return issues;
}

function spellSlotExpenditureHasInvalidCount(
  expenditure: CharacterBattleSpellSlotExpenditureInit,
  capacity: number,
): boolean {
  return (
    !Number.isInteger(expenditure.expended) ||
    expenditure.expended < 0 ||
    expenditure.expended > capacity
  );
}

function featurePreparedSpellAccessInitIssues(
  input: CharacterBattleSpellcastingInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
): readonly string[] {
  const spells = grantedFeaturePreparedSpellsByClass(
    input,
    spellAccessUnits,
    sourceUnits,
    classLevels,
  );
  return [
    ...(Result.isFailure(spells) ? [spells.failure] : []),
    ...(input.spellcastingSource.tag === "classSpellcasting" &&
    Result.isSuccess(spells) &&
    spells.success.some(
      ({ className }) =>
        classSpellcastingFor(classSpellcastingInits(input), className) ===
        undefined,
    )
      ? ["Feature-prepared spells require their class's Spellcasting."]
      : []),
  ];
}

/**
 * Class features that use their class's Spellcasting, beside those that
 * prepare a spell: another listed class can't stand in for theirs.
 */
function classSpellcastingUseInitIssues(
  input: CharacterBattleSpellcastingInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
): readonly string[] {
  const classes = classSpellcastingInits(input);
  const isMissing = (className: ClassName) =>
    classSpellcastingFor(classes, className) === undefined;
  const castsAsWarlock =
    (input.bookOfShadowsSpellAccesses?.length ?? 0) > 0 ||
    input.invocationSpellAccesses.some(
      (access) => access.tag === "armorOfShadowsMageArmor",
    );
  return [
    ...(spellAccessUnits.some(
      (source) =>
        "kind" in source &&
        (source.kind === "magicActionAreaSaveDamageHealing"
          ? isMissing(source.damageHealing.save.dc.className)
          : source.kind === "magicActionSaveGatedCondition"
            ? isMissing(source.condition.save.dc.className)
            : source.kind === "magicActionRestoreOrSaveDamage" &&
              isMissing(source.restoreOrDamage.save.dc.className)),
    )
      ? ["A class feature's spell save DC requires that class's Spellcasting."]
      : []),
    ...(castsAsWarlock && isMissing("warlock")
      ? ["Armor of Shadows and Book of Shadows require Warlock spellcasting."]
      : []),
  ];
}

export function grantedFeaturePreparedSpellsByClass(
  input: Pick<
    CharacterBattleSpellcastingInit,
    | "featurePreparedSpells"
    | "spellcastingSource"
    | "cantrips"
    | "preparedSpells"
  >,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
): Result.Result<readonly CharacterBattleFeaturePreparedSpell[], string> {
  const units = [...spellAccessUnits.map(({ unit }) => unit), ...sourceUnits];
  const spells: CharacterBattleFeaturePreparedSpell[] = [];
  const chosenSources = new Set<UnitRecord["id"]>();
  for (const entry of input.featurePreparedSpells) {
    if ("chosen" in entry) {
      if (chosenSources.has(entry.sourceUnitId))
        return Result.fail("A chosen prepared-spell source must occur once.");
      chosenSources.add(entry.sourceUnitId);
    }
    const admitted = admitFeaturePreparedSpellEntry(
      entry,
      units,
      sourceUnits,
      classLevels,
      classSpellcastingInits(input),
    );
    if (Result.isFailure(admitted)) return admitted;
    spells.push(...admitted.success);
  }
  return Result.succeed(spells);
}

function admitFeaturePreparedSpellEntry(
  entry: CharacterBattleFeaturePreparedSpellInit,
  units: readonly UnitRecord[],
  sourceUnits: readonly UnitRecord[],
  classLevels: CharacterBattleClassLevels,
  classes: readonly CharacterBattleClassSpellcastingInit[],
): Result.Result<readonly CharacterBattleFeaturePreparedSpell[], string> {
  const unit = units.find((candidate) => candidate.id === entry.sourceUnitId);
  if (unit?.kind !== "class_feature")
    return Result.fail(
      "Feature-prepared spells must trace to a character Unit grant.",
    );
  if ("chosen" in entry) {
    const owner = sourceUnits.find(
      (candidate) =>
        candidate.kind === "class" && candidate.className === unit.className,
    );
    const issue = chosenFeaturePreparedSpellIssue({
      entry,
      feature: unit,
      owner,
      classLevel: findCharacterClassLevel(classLevels, unit.className),
    });
    if (issue !== null) return Result.fail(issue);
    if (classSpellcastingFor(classes, unit.className) === undefined)
      return Result.fail(
        "Feature-prepared spells require their class's Spellcasting.",
      );
    return Result.succeed(
      entry.spells.map((spell) => ({ className: unit.className, spell })),
    );
  }
  return classFeaturePreparesSpell(unit, entry.spell.id, classLevels)
    ? Result.succeed([{ className: unit.className, spell: entry.spell }])
    : Result.fail(
        "Feature-prepared spells must trace to a character Unit grant.",
      );
}

function classFeaturePreparesSpell(
  unit: ClassFeatureRecord,
  spellId: SpellRecord["id"],
  classLevels: CharacterBattleClassLevels,
): boolean {
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  return (
    classLevel !== undefined &&
    unit.mechanics.family === "passive" &&
    unit.mechanics.grants.some((grant) =>
      classFeaturePreparedSpellIds(grant, classLevel).includes(spellId),
    )
  );
}

/** The classes that give the character spells, or none for Spell Access alone. */
export function classSpellcastingInits({
  spellcastingSource,
  cantrips,
  preparedSpells,
}: Pick<
  CharacterBattleSpellcastingInit,
  "spellcastingSource" | "cantrips" | "preparedSpells"
>): readonly CharacterBattleClassSpellcastingInit[] {
  if (spellcastingSource.tag === "spellAccessOnly") return [];
  const { className, abilityModifier, otherClasses = [] } = spellcastingSource;
  return [
    { className, abilityModifier, cantrips, preparedSpells },
    ...otherClasses,
  ];
}

function magicInitiateSpellAccessSourceInitIssues(
  access: CharacterBattleFeatSpellAccessInit,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
): readonly string[] {
  const source = access.source;
  const facts = readMagicInitiateSpellAccessSourceFacts(source.sourceUnit);
  if (facts.tag !== "readable") {
    return [
      "Feat Spell Access source must carry supported Magic Initiate mechanics.",
    ];
  }
  const entries = magicInitiateSpellAccessEntries(access);
  const issues = magicInitiateSourceInvariantIssues(
    access,
    facts,
    spellAccessUnits,
    sourceUnits,
  );
  const spellList = access.source.spellList;
  for (const access of entries) {
    issues.push(
      ...magicInitiateSpellAccessEntryIssues(
        access,
        spellList,
        spellAccessUnits,
        source.sourceUnit.id,
      ),
    );
  }
  return issues;
}

type ReadableMagicInitiateSourceFacts = Extract<
  ReturnType<typeof readMagicInitiateSpellAccessSourceFacts>,
  { readonly tag: "readable" }
>;

function magicInitiateSourceInvariantIssues(
  access: CharacterBattleFeatSpellAccessInit,
  facts: ReadableMagicInitiateSourceFacts,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnits: readonly UnitRecord[],
): string[] {
  const sourceId = access.source.sourceUnit.id;
  const sourceIsOwned =
    sourceUnits.some((unit) => unit.id === sourceId) ||
    spellAccessUnits.some(({ unit }) => unit.id === sourceId);
  const entries = magicInitiateSpellAccessEntries(access);
  const cantripAccesses = entries.filter(
    (entry) => entry.preparation === "learnedCantrip",
  );
  const leveledAccesses = entries.filter(
    (entry) => entry.preparation === "alwaysPrepared",
  );
  const sourceFreeCastResources = spellAccessUnits.filter(
    (candidate): candidate is CharacterBattleSpellAccessFreeCastResourceInit =>
      "spellAccessFreeCast" in candidate &&
      candidate.spellAccessFreeCast !== undefined &&
      candidate.unit.id === sourceId,
  );
  const source = access.source;
  return [
    ...(sourceIsOwned
      ? []
      : ["Feat Spell Access must reference a character source Unit."]),
    ...(source.spellList?.className === facts.value.spellList
      ? []
      : [
          "Magic Initiate Spell Access list source must match its parsed source mechanics.",
        ]),
    ...(cantripsMatchMagicInitiateFacts(cantripAccesses, facts)
      ? []
      : [
          "Magic Initiate Spell Access must contain exactly two distinct cantrips.",
        ]),
    ...(leveledSpellMatchesMagicInitiateFacts(access, leveledAccesses, facts)
      ? []
      : [
          "Magic Initiate Spell Access must contain exactly one level-1 spell.",
        ]),
    ...(freeCastMatchesMagicInitiateFacts(
      sourceFreeCastResources,
      access.levelOneSpell.id,
    )
      ? []
      : [
          "Magic Initiate Spell Access must have exactly one one-use free-cast resource for its level-1 spell.",
        ]),
  ];
}

function cantripsMatchMagicInitiateFacts(
  cantripAccesses: readonly {
    readonly spell: SpellRecord;
    readonly preparation: "learnedCantrip";
  }[],
  facts: ReadableMagicInitiateSourceFacts,
): boolean {
  return (
    cantripAccesses.length === facts.value.selectedCantrips.count &&
    new Set(cantripAccesses.map((access) => access.spell.id)).size ===
      cantripAccesses.length
  );
}

function leveledSpellMatchesMagicInitiateFacts(
  access: CharacterBattleFeatSpellAccessInit,
  leveledAccesses: readonly {
    readonly spell: SpellRecord;
    readonly preparation: "alwaysPrepared";
  }[],
  facts: ReadableMagicInitiateSourceFacts,
): boolean {
  return (
    leveledAccesses.length === facts.value.selectedLevelOneSpell.count &&
    access.levelOneSpell.mechanics.level ===
      facts.value.selectedLevelOneSpell.spellLevel
  );
}

function freeCastMatchesMagicInitiateFacts(
  resources: readonly CharacterBattleSpellAccessFreeCastResourceInit[],
  spellId: SpellRecord["id"],
): boolean {
  return (
    resources.length === 1 &&
    resources[0]?.spellAccessFreeCast.spellId === spellId &&
    resources[0].spellAccessFreeCast.count === 1
  );
}

function magicInitiateSpellAccessEntryIssues(
  access: ReturnType<typeof magicInitiateSpellAccessEntries>[number],
  spellList: CharacterBattleFeatSpellAccessInit["source"]["spellList"],
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
  sourceUnitId: UnitRecord["id"],
): readonly string[] {
  const isListed = magicInitiateSpellIsListed(access, spellList);
  const matchingFreeCasts = spellAccessUnits.filter(
    (candidate): candidate is CharacterBattleSpellAccessFreeCastResourceInit =>
      "spellAccessFreeCast" in candidate &&
      candidate.spellAccessFreeCast !== undefined &&
      candidate.unit.id === sourceUnitId &&
      candidate.spellAccessFreeCast.spellId === access.spell.id,
  );
  return [
    ...(isListed
      ? []
      : [
          "Magic Initiate Spell Access must reference a spell on its canonical spell list.",
        ]),
    ...magicInitiateFreeCastEntryIssue(access, matchingFreeCasts),
  ];
}

function magicInitiateSpellIsListed(
  access: ReturnType<typeof magicInitiateSpellAccessEntries>[number],
  spellList: CharacterBattleFeatSpellAccessInit["source"]["spellList"],
): boolean {
  if (spellList === undefined) return false;
  return access.preparation === "learnedCantrip"
    ? spellList.cantrips.some((spellId) => spellId === access.spell.id)
    : spellList.leveled.some(
        ({ spellId, spellLevel }) =>
          spellId === access.spell.id &&
          spellLevel === access.spell.mechanics.level,
      );
}

function magicInitiateFreeCastEntryIssue(
  access: ReturnType<typeof magicInitiateSpellAccessEntries>[number],
  matchingFreeCasts: readonly CharacterBattleSpellAccessFreeCastResourceInit[],
): readonly string[] {
  if (access.preparation === "alwaysPrepared") {
    return matchingFreeCasts.length === 1 &&
      matchingFreeCasts[0]?.spellAccessFreeCast.count === 1
      ? []
      : [
          "Magic Initiate Spell Access must correlate with exactly one matching free-cast resource for its leveled spell only.",
        ];
  }
  return matchingFreeCasts.length === 0
    ? []
    : [
        "Magic Initiate cantrip Spell Access must not have a free-cast resource.",
      ];
}

type CharacterBattleSpellAccessEntry = {
  readonly spell: SpellRecord;
  readonly preparation: "learnedCantrip" | "alwaysPrepared";
  /** How an item in hand casts the spell. */
  readonly itemCasting?: ItemChargeSpellCasting;
};

function spellAccessEntries(
  source: CharacterBattleSpellAccessInit,
): readonly CharacterBattleSpellAccessEntry[] {
  return Match.value(source).pipe(
    Match.when({ source: { tag: "feat" } }, magicInitiateSpellAccessEntries),
    Match.when({ source: { tag: "heldItem" } }, heldItemSpellAccessEntries),
    Match.when({ source: { tag: "speciesTrait" } }, (speciesTrait) => [
      ...speciesTrait.cantrips.map((spell) => ({
        spell,
        preparation: "learnedCantrip" as const,
      })),
      ...speciesTrait.alwaysPreparedSpells.map((spell) => ({
        spell,
        preparation: "alwaysPrepared" as const,
      })),
    ]),
    Match.exhaustive,
  );
}

/** What a Spell Access source is checked against at battle admission. */
type SpellAccessSourceInitContext = {
  readonly spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[];
  readonly sourceUnits: readonly UnitRecord[];
  readonly characterLevel: number;
  readonly proficiencyBonus: number;
};

function spellAccessSourceInitIssues(
  access: CharacterBattleSpellAccessInit,
  context: SpellAccessSourceInitContext,
): readonly string[] {
  return Match.value(access).pipe(
    Match.when({ source: { tag: "feat" } }, (feat) =>
      magicInitiateSpellAccessSourceInitIssues(
        feat,
        context.spellAccessUnits,
        context.sourceUnits,
      ),
    ),
    Match.when({ source: { tag: "speciesTrait" } }, (speciesTrait) =>
      speciesTraitSpellAccessSourceInitIssues(speciesTrait, context),
    ),
    // Checked with the item in hand, whose charges the spells expend.
    Match.when({ source: { tag: "heldItem" } }, () => []),
    Match.exhaustive,
  );
}

// A species trait's spells must be exactly those its selected lineage option,
// or its fixed grants, give at the character's level, and each prepared spell
// has exactly one free-cast resource from the trait, of the granted count,
// while each cantrip has none.
function speciesTraitSpellAccessSourceInitIssues(
  access: CharacterBattleSpeciesTraitSpellAccessInit,
  context: SpellAccessSourceInitContext,
): readonly string[] {
  const sourceUnit = context.sourceUnits.find(
    (unit) => unit.id === access.source.sourceUnit.id,
  );
  if (sourceUnit?.kind !== "species_trait") {
    return [
      "Species trait Spell Access must reference a character source Unit.",
    ];
  }
  const granted = speciesTraitSelectedSpellGrants(
    sourceUnit,
    access.source.grantSelection,
    context.characterLevel,
  );
  if (Option.isNone(granted)) {
    return [
      "Species trait Spell Access grant selection must match its trait's spell grants.",
    ];
  }
  const freeCasts = context.spellAccessUnits.flatMap((candidate) =>
    "spellAccessFreeCast" in candidate &&
    candidate.spellAccessFreeCast !== undefined &&
    candidate.unit.id === sourceUnit.id
      ? [candidate.spellAccessFreeCast]
      : [],
  );
  const expectedFreeCasts = granted.value.flatMap((grant) =>
    grant.mode === "prepared" && grant.freeCasts !== undefined
      ? [
          {
            spellId: grant.spellId,
            count: speciesTraitFreeCastCount(
              grant.freeCasts.count,
              context.proficiencyBonus,
            ),
          },
        ]
      : [],
  );
  return [
    ...(sameSpellIds(
      access.cantrips.map((spell) => spell.id),
      speciesTraitGrantSpellIds(granted.value, "known"),
    ) &&
    sameSpellIds(
      access.alwaysPreparedSpells.map((spell) => spell.id),
      speciesTraitGrantSpellIds(granted.value, "prepared"),
    )
      ? []
      : [
          "Species trait Spell Access must contain exactly the spells its trait grants at the character's level.",
        ]),
    ...(freeCasts.length === expectedFreeCasts.length &&
    expectedFreeCasts.every(
      (expected) =>
        freeCasts.filter(
          (freeCast) =>
            freeCast.spellId === expected.spellId &&
            Number(freeCast.count) === expected.count,
        ).length === 1,
    )
      ? []
      : [
          "Species trait Spell Access must have exactly one free-cast resource, of its granted count, for each prepared spell and none for its cantrips.",
        ]),
  ];
}

function speciesTraitSelectedSpellGrants(
  sourceUnit: CharacterBattleSpeciesTraitSpellAccessInit["source"]["sourceUnit"],
  grantSelection: CharacterBattleSpeciesTraitSpellGrantSelection,
  characterLevel: number,
): Option.Option<readonly SpeciesTraitSpellGrant[]> {
  const { mechanics } = sourceUnit;
  return Match.value(grantSelection).pipe(
    Match.when({ tag: "lineageOption" }, ({ lineageOptionId }) => {
      if (mechanics.family !== "species_lineage_choice") return Option.none();
      const option = mechanics.options.find(
        (candidate) => candidate.id === lineageOptionId,
      );
      return option === undefined
        ? Option.none()
        : Option.some(speciesLineageOptionSpellGrants(option, characterLevel));
    }),
    Match.when({ tag: "lineageAbilitySpells" }, () =>
      mechanics.family === "species_lineage_ability_spell_access"
        ? Option.some(speciesTraitSpellGrants(mechanics.grants))
        : Option.none(),
    ),
    Match.exhaustive,
  );
}

function speciesTraitGrantSpellIds(
  grants: readonly SpeciesTraitSpellGrant[],
  mode: SpeciesTraitSpellGrant["mode"],
): readonly string[] {
  return grants.flatMap((grant) =>
    grant.mode === mode ? [grant.spellId] : [],
  );
}

function sameSpellIds(
  actual: readonly string[],
  expected: readonly string[],
): boolean {
  return (
    actual.length === expected.length &&
    [...actual].sort().join("\u0000") === [...expected].sort().join("\u0000")
  );
}

// A free-cast count is a number, or the Proficiency Bonus (Forest Gnome's
// Speak with Animals).
function speciesTraitFreeCastCount(
  count: NonNullable<SpeciesTraitSpellGrant["freeCasts"]>["count"],
  proficiencyBonus: number,
): number {
  return typeof count === "number" ? count : proficiencyBonus;
}

function magicInitiateSpellAccessEntries(
  source: CharacterBattleFeatSpellAccessInit,
): readonly [
  {
    readonly spell: SpellRecord;
    readonly preparation: "learnedCantrip";
  },
  {
    readonly spell: SpellRecord;
    readonly preparation: "learnedCantrip";
  },
  {
    readonly spell: SpellRecord;
    readonly preparation: "alwaysPrepared";
  },
] {
  return [
    { spell: source.cantrips[0], preparation: "learnedCantrip" },
    { spell: source.cantrips[1], preparation: "learnedCantrip" },
    { spell: source.levelOneSpell, preparation: "alwaysPrepared" },
  ];
}

export function characterSpellcastingState(
  input: CharacterBattleSpellcastingStateInit,
  classLevels: readonly CharacterBattleClassLevel[],
  resources: readonly CharacterBattleResourceState[],
  resourceOwnership: readonly CharacterBattleResourceOwnership[],
  scopeRef: BattleCharacterExecutionScopeRef,
): CharacterBattleSpellcastingState {
  const classes = classSpellcastingInits(input).map((init) => ({
    ...init,
    className: spellcastingSourceClassName(init.className, classLevels),
    abilityModifier: abilityModifier(init.abilityModifier),
  }));
  const classSpellcastings = classes.map(({ className, abilityModifier }) => ({
    className,
    abilityModifier,
  }));
  const spellSlotExpenditures =
    input.spellSlotExpenditures ??
    input.spellSlots.map((slot) => ({
      ...slot,
      expended: resourceCount(0),
    }));
  const accessEntries = input.spellAccesses.flatMap((source) =>
    spellAccessEntries(source).map((access) => ({
      source,
      access,
    })),
  );
  const circleSpells = input.druidCircleLandSpells?.spells ?? [];
  const circleSourceUnitId = input.druidCircleLandSpells?.sourceUnitId;
  return {
    classSpellcastings,
    proficiencyBonus: input.proficiencyBonus,
    canCastSpells: input.canCastSpells,
    cantrips: classes.flatMap((source) =>
      distinctSpellsById([
        ...source.cantrips,
        ...input.featurePreparedSpells.flatMap(({ className, spell }) =>
          className === source.className && spell.mechanics.level === 0
            ? [spell]
            : [],
        ),
        ...circleSpells.filter(
          (spell) =>
            spell.mechanics.level === 0 && source.className === "druid",
        ),
      ]).map((spell) =>
        admittedClassSpell(spell, source, resources, resourceOwnership),
      ),
    ),
    preparedSpells: classes.flatMap((source) => {
      const ownCircleSpells = circleSpells.filter(
        (spell) => spell.mechanics.level > 0 && source.className === "druid",
      );
      return distinctSpellsById([
        ...source.preparedSpells,
        ...input.featurePreparedSpells.flatMap(({ className, spell }) =>
          className === source.className && spell.mechanics.level > 0
            ? [spell]
            : [],
        ),
        ...ownCircleSpells,
      ]).map((spell) =>
        admittedClassSpell(
          spell,
          source,
          resources,
          resourceOwnership,
          ownCircleSpells.some((candidate) => candidate.id === spell.id)
            ? circleSourceUnitId
            : undefined,
        ),
      );
    }),
    spellAccesses: accessEntries.map(({ source, access }, ordinal) => {
      const sourceUnitId = source.source.sourceUnit.id;
      return {
        spell: access.spell,
        castingSource: {
          tag: "spellAccess" as const,
          spellAccessRef: battleSpellAccessExecutionRef(
            scopeRef,
            NonNegativeInteger(ordinal),
          ),
          abilityModifier: abilityModifier(source.spellcastingAbilityModifier),
          ...(access.itemCasting === undefined
            ? {}
            : heldItemPrintedCastingFacts(access.itemCasting)),
        },
        ...(access.itemCasting === undefined
          ? {}
          : { heldItemCastOptions: heldItemCastOptions(access.itemCasting) }),
        spellAccessFreeCastResourcePoolRefs: resourceOwnership.flatMap(
          (owner) =>
            owner.unit.id === sourceUnitId &&
            owner.purpose.tag === "spellAccessFreeCast" &&
            owner.purpose.spellId === access.spell.id
              ? [owner.resourcePoolRef]
              : [],
        ),
      };
    }),
    spellbookRitualSpellAccesses: input.spellbookRitualSpellAccesses,
    bookOfShadowsSpellAccesses: input.bookOfShadowsSpellAccesses,
    invocationSpellAccesses: input.invocationSpellAccesses,
    spellSlots: input.spellSlots.map((slot) => {
      const expenditure = spellSlotExpenditures.find(
        (candidate) => spellSlotInitKey(candidate) === spellSlotInitKey(slot),
      );
      /* v8 ignore start -- @preserve -- The preceding length, membership, and uniqueness checks establish an expenditure for every admitted slot. */
      if (expenditure === undefined) {
        throw new Error(
          "Spell Slot expenditure state must match slot capacity.",
        );
      }
      /* v8 ignore stop -- @preserve */
      return {
        slotPool: spellSlotInitPool(slot),
        spellLevel: spellSlotLevel(slot.spellLevel),
        count: resourceCount(slot.count),
        expended: resourceCount(expenditure.expended),
      };
    }),
  };
}

function distinctSpellsById(
  spells: readonly SpellRecord[],
): readonly SpellRecord[] {
  const seenSpellIds = new Set<SpellRecord["id"]>();
  const distinct: SpellRecord[] = [];
  for (const spell of spells) {
    if (!seenSpellIds.has(spell.id)) {
      seenSpellIds.add(spell.id);
      distinct.push(spell);
    }
  }
  return distinct;
}

function spellcastingSourceClassName(
  sourceClassName: ClassName,
  classLevels: readonly CharacterBattleClassLevel[],
): ClassName {
  if (
    classLevels.some((classLevel) => classLevel.className === sourceClassName)
  ) {
    return sourceClassName;
  }
  /* v8 ignore next -- @preserve -- Character spellcasting admission checks the source class against the admitted class-level set before state projection. */
  throw new Error(
    "Battle spellcasting source class must match a character class level.",
  );
}

function supportedResourceCapForLevel(
  resource:
    | LimitedUseCountActivationResource
    | CharacterBattlePointCountResource,
  level: number,
  capAbilityModifier: AbilityModifier | undefined,
): ResourceCount {
  if (resource.cap.kind === "fixed") {
    return resourceCount(resource.cap.uses);
  }
  if (resource.cap.kind === "proficiency_bonus") {
    return resourceCount(
      proficiencyBonusForCharacterLevel(characterLevel(level)),
    );
  }
  if (resource.cap.kind === "linear_per_level") {
    return resourceCount(
      resource.cap.base +
        Math.max(0, level - resource.cap.startingAtLevel) *
          resource.cap.perLevel,
    );
  }
  if (resource.cap.kind === "ability_modifier") {
    if (capAbilityModifier === undefined) {
      throw new Error(
        "Ability-modifier resource cap requires the projected ability modifier.",
      );
    }
    return resourceCount(
      Math.max(
        resource.cap.minimum === undefined ? 1 : resource.cap.minimum,
        1,
        Number(abilityModifier(capAbilityModifier)),
      ),
    );
  }

  return resourceCount(
    resource.cap.tiers.reduce(
      (cap, tier) => (level >= tier.atLevel ? tier.value : cap),
      resource.cap.base,
    ),
  );
}
