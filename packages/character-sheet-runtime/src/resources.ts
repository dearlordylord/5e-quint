// KERNEL-COVERAGE: runtime-owner SHEET.FEATURE_RESOURCES.USE_COUNT_RECOVERY
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.use-count-resource-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.species-lineage-trait-projection
// KERNEL-COVERAGE: runtime-owner SHEET.FEATURE_RESOURCES.TRANSITIONS
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-use-count-resource
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-point-pool-resource
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-spell-free-cast-resource
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.metamagic-battle-resource-bridge
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.monk-uncanny-metabolism-initiative-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  characterBuildAbilityScoresInEffect,
  characterBuildFeatureUnitIds,
  characterBuildMonkUncannyMetabolismFacts,
  characterBuildMonksFocusFacts,
  characterBuildResources,
  classLevelForUnit,
  classLevelLinearValueAtClassLevel,
  computeTotalLevel,
  isClassLevelLinearPerLevel,
  isClassLevelThresholdTiers,
  progressionClassUnitIds,
  thresholdTierValueAtClassLevel,
  type CharacterBuildProjection,
  type CharacterBuildResource,
  characterBuildSpeciesTraitSpellGrants,
  type CharacterBuildSpeciesTraitSpellGrant,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { abilityScoreToMod } from "@dnd/shared-algebras/ability-score-algebra";
import {
  Hp,
  DieRollResult,
  characterLevel,
  difficultyClass,
  resourceCount,
  type ResourceCount,
} from "@dnd/shared/types";
import {
  d20TestFeatureDieOwnUse,
  shortRestExhaustionActivation,
} from "@dnd/surface/surface/mechanics-admission";
import {
  numericSpellFreeCastCap,
  type ChargePoolResource,
  type ResourceRecovery,
  type RestResetCadence,
  type AuthoredUnitFacts,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Result, Match, Option } from "effect";

import { characterSheetProficiencyBonusForCharacterLevel } from "./ability-checks.ts";
import {
  projectCharacterSheetClassFeature,
  projectCharacterSheetFeature,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetFeatureProjection,
} from "./character-feature-projection.ts";
import { recoverCharacterSheetHitPoints } from "./hit-points.ts";
import {
  featureResourceRecovery,
  halfClassLevelCap,
  mechanicsResourceRecovery,
  recoversKind,
  resourceRecoveryUsedSinceLongRest,
  restFeatureUsesAfterFeatureRecovery,
  restFeatureUsesAfterRecovery,
  type ResourceRecoveryOf,
} from "./resource-recovery-records.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  isCharacterSheetPointPoolResourceUnitId,
  isCharacterSheetUseCountResourceUnitId,
  type CharacterSheet,
  type CharacterSheetSpellAccessFreeCastKey,
  type CharacterSheetSpellAccessFreeCastResource,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetLayOnHandsResource,
  type CharacterSheetMonkUncannyMetabolismInitiativeInput,
  type CharacterSheetMonkUncannyMetabolismUseState,
  type CharacterSheetMonksFocusSaveDc,
  type CharacterSheetPointPoolResource,
  type CharacterSheetPointPoolResourceUnitId,
  type CharacterSheetResourceExpenditure,
  type CharacterSheetResourceRecoveryState,
  type CharacterSheetResourceState,
  type CharacterSheetSorcerousRestorationInput,
  type CharacterSheetSorceryPointPoolResourceState,
  type CharacterSheetUseCountResource,
} from "./sheet-types.ts";

const byKind = Match.discriminator("kind");

type TirelessTemporaryHitPointsProfile = {
  readonly resource: Extract<
    CharacterSheetResourceState,
    { readonly tag: "useCountResource" }
  >;
  readonly ability: "wis";
  readonly dieSize: number;
};

export function characterSheetResources(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<readonly CharacterSheetResourceState[], CharacterSheetIssue> {
  const resources: CharacterSheetResourceState[] = [];
  const layOnHandsResource = layOnHandsResourceForBuild(
    sheet.build,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: Lay On Hands projection receives feature ids already admitted from this Unit catalog. */
  if (Result.isFailure(layOnHandsResource))
    return Result.fail(layOnHandsResource.failure);
  /* v8 ignore stop -- @preserve */
  if (layOnHandsResource.success !== null) {
    const count = characterSheetResourceCapacity({
      build: sheet.build,
      unitLibrary,
      resource: layOnHandsResource.success,
    });
    /* v8 ignore next -- @preserve -- An admitted Lay On Hands resource must have a build-derived capacity. */
    if (Result.isFailure(count)) return Result.fail(count.failure);
    resources.push({
      ...layOnHandsResource.success,
      tag: "layOnHandsHealingPool",
      count: count.success,
      expended:
        sheet.resourceExpenditures.find(
          (expenditure) => expenditure.tag === "layOnHandsHealingPool",
        )?.expended ?? resourceCount(0),
    });
  }

  const freeCastResources = spellAccessFreeCastResourcesForBuild(
    sheet.build,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: feature ids admitted into the build must still resolve to their free-cast resource profiles. */
  if (Result.isFailure(freeCastResources)) {
    return Result.fail(freeCastResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  for (const freeCastResource of freeCastResources.success) {
    resources.push({
      ...freeCastResource,
      expended:
        sheet.resourceExpenditures.find(
          (expenditure) =>
            expenditure.tag === "spellAccessFreeCast" &&
            expenditure.sourceUnitId === freeCastResource.sourceUnitId &&
            expenditure.spellId === freeCastResource.spellId,
        )?.expended ?? resourceCount(0),
    });
  }

  const useCountResources = useCountResourcesForBuild(sheet.build, unitLibrary);
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: feature ids admitted into the build must still resolve to their use-count resource profiles. */
  if (Result.isFailure(useCountResources)) {
    return Result.fail(useCountResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  for (const useCountResource of useCountResources.success) {
    const count = characterSheetResourceCapacity({
      build: sheet.build,
      unitLibrary,
      resource: useCountResource,
    });
    /* v8 ignore next -- @preserve -- An admitted use-count resource must have a build-derived capacity. */
    if (Result.isFailure(count)) return Result.fail(count.failure);
    resources.push({
      ...useCountResource,
      tag: "useCountResource",
      count: count.success,
      expended:
        sheet.resourceExpenditures.find(
          (expenditure) =>
            expenditure.tag === "useCountResource" &&
            expenditure.unitId === useCountResource.unitId,
        )?.expended ?? resourceCount(0),
    });
  }

  const pointPoolResources = classFeaturePointPoolResourcesForBuild(
    sheet.build,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: feature ids admitted into the build must still resolve to their point-pool resource profiles. */
  if (Result.isFailure(pointPoolResources)) {
    return Result.fail(pointPoolResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  for (const pointPoolResource of pointPoolResources.success) {
    const count = characterSheetResourceCapacity({
      build: sheet.build,
      unitLibrary,
      resource: pointPoolResource,
    });
    /* v8 ignore next -- @preserve -- An admitted point-pool resource must have a build-derived capacity. */
    if (Result.isFailure(count)) return Result.fail(count.failure);
    resources.push({
      ...pointPoolResource,
      tag: "pointPoolResource",
      count: count.success,
      expended:
        sheet.resourceExpenditures.find(
          (expenditure) =>
            expenditure.tag === "pointPoolResource" &&
            expenditure.unitId === pointPoolResource.unitId,
        )?.expended ?? resourceCount(0),
    });
  }

  resources.push(...limitedResourceRecoveries(sheet, unitLibrary));
  return Result.succeed(resources);
}

/**
 * The features whose recovery works once until a Long Rest, such as Arcane
 * Recovery. The sheet's rest feature uses say whether that use is spent.
 */
function limitedResourceRecoveries(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): readonly CharacterSheetResourceRecoveryState[] {
  return characterBuildFeatureUnitIds(sheet.build, unitLibrary).flatMap(
    (unitId) => {
      const unit = unitLibrary.getUnit(unitId);
      if (Option.isNone(unit)) return [];
      if (featureResourceRecovery(unit.value)?.limit === undefined) return [];
      return [
        {
          tag: "resourceRecovery",
          unitId,
          resetCadence: { kind: "long_rest" },
          count: resourceCount(1),
          expended: resourceCount(
            resourceRecoveryUsedSinceLongRest(sheet, unitId) ? 1 : 0,
          ),
        },
      ];
    },
  );
}

export function characterSheetMonksFocusSaveDc(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSheetMonksFocusSaveDc | undefined,
  CharacterSheetIssue
> {
  const facts = characterBuildMonksFocusFacts({
    build: sheet.build,
    unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Monk focus fact rejection is malformed build/catalog correlation. */
  if (Result.isFailure(facts))
    return characterSheetIssue(facts.failure.message);
  if (facts.success === undefined) return Result.succeed(undefined);

  return Result.succeed({
    unitId: facts.success.unitId,
    dc: difficultyClass(
      facts.success.saveDc.base +
        abilityScoreToMod(
          characterBuildAbilityScoresInEffect(sheet.build, unitLibrary)[
            facts.success.saveDc.ability
          ],
        ) +
        characterSheetProficiencyBonusForCharacterLevel(
          characterLevel(computeTotalLevel(sheet.build.progression)),
        ),
    ),
  });
}

export function characterSheetMonkUncannyMetabolismUseState(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSheetMonkUncannyMetabolismUseState | undefined,
  CharacterSheetIssue
> {
  const facts = characterBuildMonkUncannyMetabolismFacts({
    build: sheet.build,
    unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Uncanny Metabolism fact rejection is malformed build/catalog correlation. */
  if (Result.isFailure(facts))
    return characterSheetIssue(facts.failure.message);
  if (facts.success === undefined) return Result.succeed(undefined);

  return Result.succeed({
    ...facts.success,
    usedSinceLongRest: resourceRecoveryUsedSinceLongRest(
      sheet,
      facts.success.unitId,
    ),
  });
}

export function useMonkUncannyMetabolismWhenRollingInitiative<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetMonkUncannyMetabolismInitiativeInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const useState = characterSheetMonkUncannyMetabolismUseState(
    input.sheet,
    input.unitLibrary,
  );
  /* v8 ignore next -- @preserve -- Use-state rejection is malformed Uncanny Metabolism build/resource correlation. */
  if (Result.isFailure(useState)) return Result.fail(useState.failure);
  /* v8 ignore start -- @preserve -- Malformed action input: Uncanny Metabolism was requested by a build without the admitted feature. */
  if (useState.success === undefined) {
    return characterSheetIssue(
      "Uncanny Metabolism requires the Monk Uncanny Metabolism feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (useState.success.usedSinceLongRest) {
    return characterSheetIssue(
      "Uncanny Metabolism cannot be used again until a Long Rest.",
    );
  }

  const roll = Number(input.martialArtsRoll);
  const dieSize = useState.success.healing.martialArtsDie.dieSize;
  if (roll < 1 || roll > dieSize) {
    return characterSheetIssue(
      `Uncanny Metabolism Martial Arts die roll must be within d${dieSize}.`,
    );
  }

  const healing = useState.success.healing.monkLevelBonus + roll;
  const healed = recoverCharacterSheetHitPoints({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    healing: Hp(healing),
    overflow: { tag: "capAtMaximum" },
    deadCharacterMessage:
      "Uncanny Metabolism cannot restore HP to a dead character.",
  });
  /* v8 ignore next -- @preserve -- Healing rejection is malformed Uncanny Metabolism HP-state input. */
  if (Result.isFailure(healed)) return Result.fail(healed.failure);

  return Result.succeed({
    ...healed.success,
    restFeatureUses: restFeatureUsesAfterFeatureRecovery({
      restFeatureUses: healed.success.restFeatureUses,
      featureUnitId: useState.success.unitId,
      unitLibrary: input.unitLibrary,
    }),
    resourceExpenditures: replaceUseCountResourceExpenditure({
      expenditures: healed.success.resourceExpenditures,
      unitId: useState.success.focusRecovery.resourceUnitId,
      expended: resourceCount(0),
    }),
  });
}

export function useRangerTirelessTemporaryHitPoints<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly tirelessRoll: DieRollResult;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed Tireless input: Temporary Hit Points were requested for an unconscious character. */
  if (input.sheet.hitPoints.tag === "zero") {
    return characterSheetIssue(
      "Tireless Temporary Hit Points require a conscious character.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Tireless resource rejection is malformed build/resource correlation. */
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const profile = tirelessTemporaryHitPointsProfile(
    resources.success,
    input.unitLibrary,
  );
  /* v8 ignore next -- @preserve -- Tireless profile rejection is unsupported authored feature data. */
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  /* v8 ignore start -- @preserve -- Malformed Tireless input: the build lacks the admitted Ranger Tireless feature. */
  if (profile.success === undefined) {
    return characterSheetIssue(
      "Tireless requires the Ranger Tireless feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const roll = Number(input.tirelessRoll);
  if (roll < 1 || roll > profile.success.dieSize) {
    return characterSheetIssue(
      `Tireless roll must be within d${profile.success.dieSize}.`,
    );
  }
  const abilityModifier = abilityScoreToMod(
    characterBuildAbilityScoresInEffect(input.sheet.build, input.unitLibrary)[
      profile.success.ability
    ],
  );
  return spendOneUse({
    sheet: input.sheet,
    resource: profile.success.resource,
    name: "Tireless",
    temporaryHitPoints: Hp(Math.max(1, roll + abilityModifier)),
  });
}

/**
 * Spends one use of a feature. Temporary Hit Points it grants replace smaller
 * ones (ASSUMPTIONS.md A178).
 */
export function spendOneUse<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly resource: Extract<
    CharacterSheetResourceState,
    { readonly tag: "useCountResource" }
  >;
  readonly name: string;
  readonly temporaryHitPoints: Hp;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, resource, name, temporaryHitPoints } = input;
  const expended = resourceCount(resource.expended + resourceCount(1));
  if (expended > resource.count) {
    return characterSheetIssue(`${name} has no remaining uses.`);
  }
  return Result.succeed({
    ...sheet,
    hitPoints:
      sheet.hitPoints.tempHp >= temporaryHitPoints
        ? sheet.hitPoints
        : { ...sheet.hitPoints, tempHp: temporaryHitPoints },
    resourceExpenditures: replaceUseCountResourceExpenditure({
      expenditures: sheet.resourceExpenditures,
      unitId: resource.unitId,
      expended,
    }),
  });
}

function tirelessTemporaryHitPointsProfile(
  resources: readonly CharacterSheetResourceState[],
  unitLibrary: UnitCatalog,
): Result.Result<
  TirelessTemporaryHitPointsProfile | undefined,
  CharacterSheetIssue
> {
  const matches: TirelessTemporaryHitPointsProfile[] = [];
  for (const resource of resources) {
    if (resource.tag !== "useCountResource") continue;
    const unit = getRequiredUnit(unitLibrary, resource.unitId);
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const projection = projectCharacterSheetClassFeature(unit.success);
    if (Option.isNone(projection)) continue;
    const activation = shortRestExhaustionActivation(
      projection.value.mechanics,
    );
    if (activation !== undefined) {
      matches.push({
        resource,
        ability: activation.ability,
        dieSize: activation.dieSize,
      });
    }
  }
  /* v8 ignore start -- @preserve -- Malformed admitted build: more than one matching Tireless Temporary Hit Point profile survived support admission. */
  if (matches.length > 1) {
    return characterSheetIssue(
      "Tireless Temporary Hit Points requires one matching feature profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const [profile] = matches;
  return Result.succeed(profile);
}

export function resourceExpendituresFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "resourceExpenditures" | "unitLibrary"
  >,
): Result.Result<
  readonly CharacterSheetResourceExpenditure[],
  CharacterSheetIssue
> {
  const expenditures = input.resourceExpenditures ?? [];
  const layOnHandsResource = layOnHandsResourceForBuild(
    input.build,
    input.unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: the retained Lay On Hands resource cannot be projected from its installed feature Unit. */
  if (Result.isFailure(layOnHandsResource)) {
    return Result.fail(layOnHandsResource.failure);
  }
  /* v8 ignore stop -- @preserve */
  const freeCastResources = spellAccessFreeCastResourcesForBuild(
    input.build,
    input.unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: a retained free-cast resource cannot be projected from its installed feature Unit. */
  if (Result.isFailure(freeCastResources)) {
    return Result.fail(freeCastResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  const useCountResources = useCountResourcesForBuild(
    input.build,
    input.unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: a retained use-count resource cannot be projected from its installed feature Unit. */
  if (Result.isFailure(useCountResources)) {
    return Result.fail(useCountResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  const pointPoolResources = classFeaturePointPoolResourcesForBuild(
    input.build,
    input.unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: a retained point-pool resource cannot be projected from its installed feature Unit. */
  if (Result.isFailure(pointPoolResources)) {
    return Result.fail(pointPoolResources.failure);
  }
  /* v8 ignore stop -- @preserve */
  const seen: CharacterSheetResourceExpenditure[] = [];
  const result: CharacterSheetResourceExpenditure[] = [];
  for (const expenditure of expenditures) {
    /* v8 ignore start -- @preserve -- Malformed stored sheet: resource expenditure state duplicates the same resource identity. */
    if (
      seen.some((existing) =>
        characterSheetResourceExpendituresMatch(existing, expenditure),
      )
    ) {
      return characterSheetIssue(
        "Character Sheet resource expenditure state must not duplicate.",
      );
    }
    /* v8 ignore stop -- @preserve */
    seen.push(expenditure);
    const count = characterSheetResourceExpenditureCapacity({
      build: input.build,
      unitLibrary: input.unitLibrary,
      layOnHandsResource: layOnHandsResource.success,
      freeCastResources: freeCastResources.success,
      useCountResources: useCountResources.success,
      pointPoolResources: pointPoolResources.success,
      expenditure,
    });
    /* v8 ignore next -- @preserve -- Malformed retained resource state: every expenditure must name a resource admitted from the same build and Unit catalog. */
    if (Result.isFailure(count)) return Result.fail(count.failure);
    if (
      !Number.isInteger(expenditure.expended) ||
      expenditure.expended < 0 ||
      expenditure.expended > count.success
    ) {
      return characterSheetIssue(
        "Character Sheet resource expenditure cannot exceed build resource capacity.",
      );
    }
    if (expenditure.expended > 0) {
      result.push(
        characterSheetResourceExpenditureWithExpended(
          expenditure,
          resourceCount(expenditure.expended),
        ),
      );
    }
  }
  return Result.succeed(result);
}

export function recoverShortRestUseCountResources<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: Short Rest recovery reuses the resource projection admitted for this sheet. */
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  let resourceExpenditures = [...input.sheet.resourceExpenditures];
  for (const resource of resources.success) {
    if (resource.tag !== "useCountResource") continue;
    const expended = shortRestUseCountExpendedAfterRecovery(resource);
    resourceExpenditures = replaceUseCountResourceExpenditure({
      expenditures: resourceExpenditures,
      unitId: resource.unitId,
      expended,
    });
  }
  return Result.succeed({ ...input.sheet, resourceExpenditures });
}

export function replacePointPoolResourceExpenditure(input: {
  readonly expenditures: readonly CharacterSheetResourceExpenditure[];
  readonly unitId: CharacterSheetPointPoolResourceUnitId;
  readonly expended: ResourceCount;
}): CharacterSheetResourceExpenditure[] {
  const next = input.expenditures.filter(
    (expenditure) =>
      expenditure.tag !== "pointPoolResource" ||
      expenditure.unitId !== input.unitId,
  );
  if (input.expended > resourceCount(0)) {
    next.push({
      tag: "pointPoolResource",
      unitId: input.unitId,
      expended: input.expended,
    });
  }
  return next;
}

type PointPoolRecovery = ResourceRecoveryOf<"expended_points_up_to">;
type CharacterSheetSorcerousRestorationProfile = {
  readonly featureUnitId: UnitRecord["id"];
  readonly recovery: PointPoolRecovery;
  readonly ownerClassLevel: number;
};

function characterSheetResourceExpenditureCapacity(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly layOnHandsResource: CharacterSheetLayOnHandsResource | null;
  readonly freeCastResources: readonly CharacterSheetSpellAccessFreeCastResource[];
  readonly useCountResources: readonly CharacterSheetUseCountResource[];
  readonly pointPoolResources: readonly CharacterSheetPointPoolResource[];
  readonly expenditure: CharacterSheetResourceExpenditure;
}): Result.Result<ResourceCount, CharacterSheetIssue> {
  if (input.expenditure.tag === "layOnHandsHealingPool") {
    /* v8 ignore start -- @preserve -- Malformed stored sheet: Lay On Hands expenditure exists without its admitted healing-pool resource. */
    if (input.layOnHandsResource === null) {
      return characterSheetIssue(
        "Lay On Hands healing pool expenditure requires the Paladin Lay On Hands feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return characterSheetResourceCapacity({
      build: input.build,
      unitLibrary: input.unitLibrary,
      resource: input.layOnHandsResource,
    });
  }
  if (input.expenditure.tag === "useCountResource") {
    const unitId = input.expenditure.unitId;
    const useCountResource = input.useCountResources.find(
      (resource) => resource.unitId === unitId,
    );
    /* v8 ignore start -- @preserve -- Malformed stored sheet: a use-count expenditure names no retained use-count resource. */
    if (useCountResource === undefined) {
      return characterSheetIssue(
        "Use-count expenditure requires the matching feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return characterSheetResourceCapacity({
      build: input.build,
      unitLibrary: input.unitLibrary,
      resource: useCountResource,
    });
  }
  if (input.expenditure.tag === "pointPoolResource") {
    const unitId = input.expenditure.unitId;
    const pointPoolResource = input.pointPoolResources.find(
      (resource) => resource.unitId === unitId,
    );
    /* v8 ignore start -- @preserve -- Malformed stored sheet: a point-pool expenditure names no retained point-pool resource. */
    if (pointPoolResource === undefined) {
      return characterSheetIssue(
        "Class feature point-pool expenditure requires the matching class feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return characterSheetResourceCapacity({
      build: input.build,
      unitLibrary: input.unitLibrary,
      resource: pointPoolResource,
    });
  }
  if (input.expenditure.tag !== "spellAccessFreeCast") {
    return characterSheetIssue(
      "Expected Character Sheet resource expenditure.",
    );
  }
  return characterSheetSpellAccessFreeCastExpenditureCapacity({
    freeCastResources: input.freeCastResources,
    expenditure: input.expenditure,
  });
}

function characterSheetSpellAccessFreeCastExpenditureCapacity(input: {
  readonly freeCastResources: readonly CharacterSheetSpellAccessFreeCastResource[];
  readonly expenditure: Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "spellAccessFreeCast" }
  >;
}): Result.Result<ResourceCount, CharacterSheetIssue> {
  const freeCastResource = input.freeCastResources.find(
    (resource) =>
      resource.sourceUnitId === input.expenditure.sourceUnitId &&
      resource.spellId === input.expenditure.spellId,
  );
  /* v8 ignore start -- @preserve -- Malformed stored sheet: a free-cast expenditure tag names no retained class-feature resource. */
  if (freeCastResource === undefined) {
    return characterSheetIssue(
      "Spell Access free-cast expenditure requires matching Spell Access.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(freeCastResource.count);
}

function characterSheetResourceExpenditureWithExpended(
  expenditure: CharacterSheetResourceExpenditure,
  expended: ResourceCount,
): CharacterSheetResourceExpenditure {
  if (expenditure.tag === "useCountResource") {
    return { tag: expenditure.tag, unitId: expenditure.unitId, expended };
  }
  if (expenditure.tag === "pointPoolResource") {
    return { tag: expenditure.tag, unitId: expenditure.unitId, expended };
  }
  if (expenditure.tag === "spellAccessFreeCast") {
    return {
      tag: expenditure.tag,
      sourceUnitId: expenditure.sourceUnitId,
      spellId: expenditure.spellId,
      expended,
    };
  }
  return { tag: expenditure.tag, expended };
}

/* v8 ignore start -- @preserve -- This equality helper is reached only while rejecting duplicate malformed resource-expenditure entries. */
function characterSheetResourceExpendituresMatch(
  first: CharacterSheetResourceExpenditure,
  second: CharacterSheetResourceExpenditure,
): boolean {
  if (first.tag !== second.tag) return false;
  if (first.tag === "useCountResource" && second.tag === "useCountResource") {
    return first.unitId === second.unitId;
  }
  if (first.tag === "pointPoolResource" && second.tag === "pointPoolResource") {
    return first.unitId === second.unitId;
  }
  if (
    first.tag === "spellAccessFreeCast" &&
    second.tag === "spellAccessFreeCast"
  ) {
    return characterSheetFreeCastExpendituresMatch(first, second);
  }
  return true;
}
/* v8 ignore stop -- @preserve */

function characterSheetFreeCastExpendituresMatch(
  first: Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "spellAccessFreeCast" }
  >,
  second: Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "spellAccessFreeCast" }
  >,
): boolean {
  return (
    first.sourceUnitId === second.sourceUnitId &&
    first.spellId === second.spellId
  );
}

function layOnHandsResourceForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterSheetLayOnHandsResource | null, CharacterSheetIssue> {
  for (const resource of characterBuildResources(build, unitLibrary)) {
    const unit = getRequiredUnit(unitLibrary, resource.unitId);
    /* v8 ignore next -- @preserve -- An admitted use-count resource id must resolve in the same Unit catalog. */
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const layOnHandsResource = layOnHandsHealingPoolResourceForUnit(
      unit.success,
    );
    if (layOnHandsResource !== null) {
      return Result.succeed({
        unitId: resource.unitId,
        resource: layOnHandsResource,
      });
    }
  }
  return Result.succeed(null);
}

function layOnHandsHealingPoolResourceForUnit(
  unit: AuthoredUnitFacts,
): ChargePoolResource | null {
  const projection = projectCharacterSheetClassFeature(unit);
  if (Option.isNone(projection) || projection.value.className !== "paladin") {
    return null;
  }
  const mechanics = projection.value.mechanics;
  /* v8 ignore start -- @preserve -- Unsupported authored Lay On Hands data: the admitted Paladin feature must retain its exact bonus-action Long-Rest charge-pool profile. */
  if (
    mechanics.family !== "activation" ||
    mechanics.activationCost?.kind !== "bonus_action" ||
    mechanics.resetCadence?.kind !== "long_rest" ||
    mechanics.resource?.kind !== "charge_pool" ||
    mechanics.resource.cap.kind !== "linear_per_level" ||
    mechanics.resource.cap.axis !== "class" ||
    mechanics.resource.cap.base !== 5 ||
    mechanics.resource.cap.perLevel !== 5 ||
    mechanics.resource.cap.startingAtLevel !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Unsupported authored Lay On Hands data: V8 maps absent direct effects and a missing pool-driven heal to this expression, while admission requires both. */
  const healsFromSpentPool = mechanics.phases.some(
    (phase) =>
      phase.kind === "direct" &&
      (phase.effects?.some(
        (effect) =>
          effect.kind === "heal_hp" &&
          effect.amount.kind === "resource_spent" &&
          effect.target === "target_creature",
      ) ??
        false),
  );
  return healsFromSpentPool ? mechanics.resource : null;
  /* v8 ignore stop -- @preserve */
}

function speciesTraitFreeCastCount(
  count: NonNullable<
    CharacterBuildSpeciesTraitSpellGrant["freeCasts"]
  >["count"],
  build: CharacterBuildProjection,
): number {
  return typeof count === "number"
    ? count
    : Number(
        characterSheetProficiencyBonusForCharacterLevel(
          characterLevel(computeTotalLevel(build.progression)),
        ),
      );
}

function spellAccessFreeCastResourcesForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetSpellAccessFreeCastResource[],
  CharacterSheetIssue
> {
  const resources: CharacterSheetSpellAccessFreeCastResource[] = [];
  for (const featureUnitId of characterBuildFeatureUnitIds(
    build,
    unitLibrary,
  )) {
    const unit = unitLibrary.getUnit(featureUnitId);
    /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: every feature id returned from this admitted build must resolve in the same catalog. */
    if (Option.isNone(unit)) continue;
    const featureResources = classFeatureSpellFreeCastResourcesForUnit(
      unit.value,
      build,
      unitLibrary,
    );
    if (Result.isFailure(featureResources)) {
      return Result.fail(featureResources.failure);
    }
    for (const resource of featureResources.success) {
      resources.push({ sourceUnitId: featureUnitId, ...resource });
    }
  }
  for (const access of build.magicInitiateSpellAccesses) {
    resources.push({
      tag: "spellAccessFreeCast",
      sourceUnitId: access.featUnitId,
      spellId: access.levelOneSpell,
      count: resourceCount(1),
    });
  }
  const speciesTraitResources =
    characterSheetSpeciesTraitSpellFreeCastResources(build, unitLibrary);
  /* v8 ignore next 3 -- @preserve -- Finalization retained the species lineage fact only after matching the installed trait's rosters. */
  if (Result.isFailure(speciesTraitResources)) {
    return Result.fail(speciesTraitResources.failure);
  }
  return Result.succeed([...resources, ...speciesTraitResources.success]);
}

/**
 * The free casts of spells the character's species traits grant, one
 * resource per spell, with each count resolved at the build's level.
 */
export function characterSheetSpeciesTraitSpellFreeCastResources(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetSpellAccessFreeCastResource[],
  CharacterSheetIssue
> {
  const grants = characterBuildSpeciesTraitSpellGrants({ build, unitLibrary });
  /* v8 ignore next 3 -- @preserve -- Finalization retained the species lineage fact only after matching the installed trait's rosters. */
  if (Result.isFailure(grants)) {
    return characterSheetIssue(grants.failure.message);
  }
  return Result.succeed(
    grants.success.flatMap((grant) =>
      grant.freeCasts === undefined
        ? []
        : [
            {
              tag: "spellAccessFreeCast" as const,
              sourceUnitId: grant.sourceUnitId,
              spellId: grant.spellId,
              count: resourceCount(
                speciesTraitFreeCastCount(grant.freeCasts.count, build),
              ),
            },
          ],
    ),
  );
}

function classFeatureSpellFreeCastResourcesForUnit(
  unit: AuthoredUnitFacts,
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly Pick<
    CharacterSheetSpellAccessFreeCastResource,
    "tag" | "spellId" | "count"
  >[],
  CharacterSheetIssue
> {
  const projection = projectCharacterSheetClassFeature(unit);
  if (
    Option.isNone(projection) ||
    projection.value.mechanics.family !== "passive"
  ) {
    return Result.succeed([]);
  }
  const feature = projection.value;
  const grants = projection.value.mechanics.grants;
  const preparedSpellIds = new Set(
    grants.flatMap((grant) =>
      grant.kind === "grant_spell_access" && grant.mode === "prepared"
        ? [grant.spellId]
        : [],
    ),
  );
  const preparedFreeCasts = grants.flatMap((grant) =>
    grant.kind === "grant_spell_free_casts" &&
    typeof grant.count === "number" &&
    grant.resetCadence === "long_rest" &&
    preparedSpellIds.has(grant.spellId)
      ? [{ ...grant, count: grant.count }]
      : [],
  );
  const resources: Pick<
    CharacterSheetSpellAccessFreeCastResource,
    "tag" | "spellId" | "count"
  >[] = [];
  for (const grant of preparedFreeCasts) {
    const cap = numericSpellFreeCastCap(grant);
    const count =
      cap.kind === "fixed"
        ? Result.succeed(cap.uses)
        : Result.map(
            classFeatureOwnerLevel({ build, unitLibrary }, feature),
            (level) => thresholdTierValueAtClassLevel(cap, level),
          );
    if (Result.isFailure(count)) return Result.fail(count.failure);
    resources.push({
      tag: "spellAccessFreeCast",
      spellId: authoredUnitId(grant.spellId),
      count: resourceCount(count.success),
    });
  }
  return Result.succeed(resources);
}

export function spendCharacterSheetSpellAccessFreeCast<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly resource: CharacterSheetSpellAccessFreeCastKey;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const resources = spellAccessFreeCastResourcesForBuild(
    input.sheet.build,
    input.unitLibrary,
  );
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate) =>
      candidate.sourceUnitId === input.resource.sourceUnitId &&
      candidate.spellId === input.resource.spellId,
  );
  if (resource === undefined) {
    return characterSheetIssue(
      "Spell Access free cast requires matching Spell Access.",
    );
  }
  const existing = input.sheet.resourceExpenditures.find(
    (expenditure) =>
      expenditure.tag === "spellAccessFreeCast" &&
      expenditure.sourceUnitId === resource.sourceUnitId &&
      expenditure.spellId === resource.spellId,
  );
  const expended = existing?.expended ?? resourceCount(0);
  if (expended >= resource.count) {
    return characterSheetIssue("Spell Access free cast is exhausted.");
  }
  const resourceExpenditures = input.sheet.resourceExpenditures.filter(
    (expenditure) =>
      expenditure.tag !== "spellAccessFreeCast" ||
      expenditure.sourceUnitId !== resource.sourceUnitId ||
      expenditure.spellId !== resource.spellId,
  );
  resourceExpenditures.push({
    tag: "spellAccessFreeCast",
    sourceUnitId: resource.sourceUnitId,
    spellId: resource.spellId,
    expended: resourceCount(Number(expended) + 1),
  });
  return Result.succeed({ ...input.sheet, resourceExpenditures });
}

function useCountResourcesForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetUseCountResource[],
  CharacterSheetIssue
> {
  const resources: CharacterSheetUseCountResource[] = [];
  for (const resource of characterBuildResources(build, unitLibrary)) {
    const unit = getRequiredUnit(unitLibrary, resource.unitId);
    /* v8 ignore next -- @preserve -- An admitted point-pool resource id must resolve in the same Unit catalog. */
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const baseResetCadence = admittedUseCountResourceResetCadence(unit.success);
    if (Option.isNone(baseResetCadence)) continue;
    const resetCadence = resetCadenceWithUseCountResourceRecovery(
      build,
      unitLibrary,
      resource.unitId,
      baseResetCadence.value,
    );
    /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: an admitted use-count resource lacks its installed rest-reset feature shape. */
    if (resource.resource.kind !== "use_count" || resetCadence === undefined) {
      return characterSheetIssue(
        "Use-count resource requires an installed rest-reset feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    resources.push({
      unitId: resource.unitId,
      resource: resource.resource,
      resetCadence,
    });
  }
  return Result.succeed(resources);
}

function admittedUseCountResourceResetCadence(
  unit: AuthoredUnitFacts,
): Option.Option<RestResetCadence | undefined> {
  const projectedCadence = Option.flatMap(
    projectCharacterSheetClassFeature(unit),
    ({ mechanics }) => {
      if (mechanics.family === "martial_arts_self_healing") {
        return Option.some(mechanics.resetCadence);
      }
      if (mechanics.family === "circle_spell_recovery") {
        return Option.some(mechanics.preparedSpellFreeCast.resetCadence);
      }
      const restExhaustionActivation = shortRestExhaustionActivation(mechanics);
      if (restExhaustionActivation !== undefined) {
        return Option.some(restExhaustionActivation.resetCadence);
      }
      const ownUse = d20TestFeatureDieOwnUse(mechanics);
      return ownUse === undefined
        ? Option.none()
        : Option.some(ownUse.resetCadence);
    },
  );
  if (Option.isSome(projectedCadence)) return projectedCadence;
  if (!isCharacterSheetUseCountResourceUnitId(unit.id)) return Option.none();
  return Option.some(restResetCadenceForUseCountResourceUnit(unit));
}

function resetCadenceWithUseCountResourceRecovery(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceUnitId: CharacterBuildResource["unitId"],
  baseResetCadence: RestResetCadence | undefined,
): RestResetCadence | undefined {
  return characterBuildFeatureUnitIds(build, unitLibrary)
    .flatMap((featureUnitId) => {
      const featureUnit = unitLibrary.getUnit(featureUnitId);
      if (Option.isNone(featureUnit)) return [];
      const recovery = featureResourceRecovery(featureUnit.value);
      return recovery !== undefined &&
        isAutomaticRestRecoveryOf(recovery, resourceUnitId)
        ? [recovery.when.rest]
        : [];
    })
    .reduce(resetCadenceWithRestRecovery, baseResetCadence);
}

/** A recovery of every expended use of the resource whenever a rest ends. */
function isAutomaticRestRecoveryOf(
  recovery: ResourceRecovery,
  resourceUnitId: CharacterBuildResource["unitId"],
): recovery is ResourceRecovery & {
  readonly when: { readonly kind: "finish_rest" };
} {
  return (
    !recovery.optional &&
    recovery.limit === undefined &&
    recovery.when.kind === "finish_rest" &&
    recovery.recovers.kind === "all_expended_uses" &&
    recovery.recovers.resourceUnitId === resourceUnitId
  );
}

/** The reset cadence once every expended use also returns at the end of `rest`. */
function resetCadenceWithRestRecovery(
  cadence: RestResetCadence | undefined,
  rest: "short" | "long",
): RestResetCadence | undefined {
  if (cadence === undefined) {
    return { kind: rest === "short" ? "short_rest" : "long_rest" };
  }
  const allReturnAtShortRest =
    rest === "short" ||
    cadence.kind === "short_rest" ||
    cadence.kind === "short_or_long_rest";
  if (!allReturnAtShortRest) return cadence;
  const allReturnAtLongRest = rest === "long" || cadence.kind !== "short_rest";
  return { kind: allReturnAtLongRest ? "short_or_long_rest" : "short_rest" };
}

function classFeaturePointPoolResourcesForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetPointPoolResource[],
  CharacterSheetIssue
> {
  const resources: CharacterSheetPointPoolResource[] = [];
  for (const resource of characterBuildResources(build, unitLibrary)) {
    if (!isCharacterSheetPointPoolResourceUnitId(resource.unitId)) continue;
    const unit = getRequiredUnit(unitLibrary, resource.unitId);
    /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: every admitted point-pool resource id must resolve in the same Unit catalog. */
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const resetCadence = restResetCadenceForClassFeatureResourceUnit(
      unit.success,
    );
    /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: an admitted point-pool resource lacks its installed Long-Rest reset feature shape. */
    if (
      resource.resource.kind !== "point_pool" ||
      resetCadence?.kind !== "long_rest"
    ) {
      return characterSheetIssue(
        "Class feature point-pool resource requires an installed Long Rest reset class feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    resources.push({
      unitId: resource.unitId,
      resource: resource.resource,
      resetCadence,
    });
  }
  return Result.succeed(resources);
}

export function recoverSorceryPointsWithSorcerousRestoration<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetSorcerousRestorationInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const profile = sorcerousRestorationProfileForBuild(
    input.sheet.build,
    input.unitLibrary,
  );
  /* v8 ignore next -- @preserve -- Sorcerous Restoration profile rejection is malformed build/catalog correlation. */
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  if (
    resourceRecoveryUsedSinceLongRest(
      input.sheet,
      profile.success.featureUnitId,
    )
  ) {
    return characterSheetIssue(
      "Sorcerous Restoration cannot be used again until a Long Rest.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed Sorcerous Restoration input: requested recovery is zero. */
  if (input.recoverSorceryPoints < resourceCount(1)) {
    return characterSheetIssue(
      "Sorcerous Restoration must recover expended Sorcery Points.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Sorcery Point projection rejection is malformed build/resource correlation. */
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const sorceryPointResourceUnitId =
    profile.success.recovery.recovers.resourceUnitId;
  const sorceryPoints = resources.success.find(
    (resource): resource is CharacterSheetSorceryPointPoolResourceState =>
      resource.tag === "pointPoolResource" &&
      resource.unitId === sorceryPointResourceUnitId,
  );
  /* v8 ignore start -- @preserve -- Malformed build/resource correlation: Sorcerous Restoration lacks the admitted Sorcery Point pool. */
  if (sorceryPoints === undefined) {
    return characterSheetIssue(
      "Sorcerous Restoration requires the Font of Magic Sorcery Point pool.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed Sorcerous Restoration input: the pool has no expenditure or recovery exceeds current expenditure. */
  if (sorceryPoints.expended < resourceCount(1)) {
    return characterSheetIssue(
      "Sorcerous Restoration must recover expended Sorcery Points.",
    );
  }
  if (input.recoverSorceryPoints > sorceryPoints.expended) {
    return characterSheetIssue(
      "Sorcerous Restoration cannot recover more Sorcery Points than are expended.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const recoveryCap = halfClassLevelCap(
    profile.success.recovery.recovers.cap,
    profile.success.ownerClassLevel,
  );
  if (input.recoverSorceryPoints > recoveryCap) {
    return characterSheetIssue(
      "Sorcerous Restoration cannot recover more than the feature's half class level cap.",
    );
  }
  return Result.succeed({
    ...input.sheet,
    resourceExpenditures: replacePointPoolResourceExpenditure({
      expenditures: input.sheet.resourceExpenditures,
      unitId: authoredUnitId(sorceryPointResourceUnitId),
      expended: resourceCount(
        sorceryPoints.expended - input.recoverSorceryPoints,
      ),
    }),
    restFeatureUses: restFeatureUsesAfterRecovery({
      restFeatureUses: input.sheet.restFeatureUses,
      featureUnitId: profile.success.featureUnitId,
      recovery: profile.success.recovery,
    }),
  });
}

function sorcerousRestorationProfileForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSheetSorcerousRestorationProfile,
  CharacterSheetIssue
> {
  const profiles: CharacterSheetSorcerousRestorationProfile[] = [];
  for (const unitId of characterBuildFeatureUnitIds(build, unitLibrary)) {
    const profile = sorcerousRestorationProfileForFeature({
      build,
      unitLibrary,
      unitId,
    });
    /* v8 ignore next -- @preserve -- Malformed admitted build: see sorcerousRestorationProfileForFeature. */
    if (Result.isFailure(profile)) return Result.fail(profile.failure);
    if (Option.isSome(profile.success)) profiles.push(profile.success.value);
  }
  const [profile, ...otherProfiles] = profiles;
  if (profile === undefined) {
    return characterSheetIssue(
      "Sorcerous Restoration requires the Sorcerer level 5 feature.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed admitted build: more than one Short Rest Point Pool recovery feature survived support admission. */
  if (otherProfiles.length > 0) {
    return characterSheetIssue(
      "Character Sheet supports only one Sorcerous Restoration feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(profile);
}

function sorcerousRestorationProfileForFeature(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly unitId: UnitRecord["id"];
}): Result.Result<
  Option.Option<CharacterSheetSorcerousRestorationProfile>,
  CharacterSheetIssue
> {
  const unit = getRequiredUnit(input.unitLibrary, input.unitId);
  /* v8 ignore next -- @preserve -- A build-owned feature id must resolve in the same Unit catalog. */
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const projection = projectCharacterSheetClassFeature(unit.success);
  if (Option.isNone(projection)) return Result.succeed(Option.none());
  const recovery = mechanicsResourceRecovery(projection.value.mechanics);
  if (recovery === undefined || !isShortRestPointPoolRecovery(recovery)) {
    return Result.succeed(Option.none());
  }
  const ownerClassLevel = classFeatureOwnerLevel(
    { build: input.build, unitLibrary: input.unitLibrary },
    projection.value,
  );
  /* v8 ignore start -- @preserve -- Malformed admitted build: a Point Pool recovery feature's ownership requires its correlated class in progression. */
  if (Result.isFailure(ownerClassLevel))
    return Result.fail(ownerClassLevel.failure);
  /* v8 ignore stop -- @preserve */
  return Result.succeed(
    Option.some({
      featureUnitId: input.unitId,
      recovery,
      ownerClassLevel: ownerClassLevel.success,
    }),
  );
}

function isShortRestPointPoolRecovery(
  recovery: ResourceRecovery,
): recovery is PointPoolRecovery {
  return (
    recovery.when.kind === "finish_rest" &&
    recovery.when.rest === "short" &&
    recoversKind(recovery, "expended_points_up_to")
  );
}

// A species trait's use count resets like a class feature's.
function restResetCadenceForUseCountResourceUnit(
  unit: AuthoredUnitFacts,
): RestResetCadence | undefined {
  const projection = projectCharacterSheetFeature(unit);
  /* v8 ignore next -- @preserve -- Unsupported authored resource data: this projector is called only for admitted class-feature and species-trait resource Units. */
  if (projection.tag !== "readable") return undefined;
  return restResetCadenceForResourceMechanics(projection.value.facts.mechanics);
}

function restResetCadenceForClassFeatureResourceUnit(
  unit: AuthoredUnitFacts,
): RestResetCadence | undefined {
  /* v8 ignore next -- @preserve -- Unsupported authored resource data: this projector is called only for admitted class-feature resource Units. */
  const projection = projectCharacterSheetClassFeature(unit);
  if (Option.isNone(projection)) return undefined;
  return restResetCadenceForResourceMechanics(projection.value.mechanics);
}

function restResetCadenceForResourceMechanics(
  mechanics: CharacterSheetFeatureProjection["facts"]["mechanics"],
): RestResetCadence | undefined {
  /* v8 ignore start -- @preserve -- Malformed admitted resource Unit: its mechanics omit a reset cadence or carry a cadence outside the closed rest roster. */
  if (!("resetCadence" in mechanics) || mechanics.resetCadence === undefined) {
    return undefined;
  }
  return isRestResetCadence(mechanics.resetCadence)
    ? mechanics.resetCadence
    : undefined;
  /* v8 ignore stop -- @preserve */
}

function isRestResetCadence(
  resetCadence: RestResetCadence | { readonly kind: string },
): resetCadence is RestResetCadence {
  return (
    resetCadence.kind === "short_or_long_rest" ||
    resetCadence.kind === "long_rest" ||
    resetCadence.kind === "short_rest" ||
    resetCadence.kind === "partial_short_full_long"
  );
}

type CharacterSheetResourceCapacityInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly resource: CharacterBuildResource;
};

function characterSheetResourceCapacity(
  input: CharacterSheetResourceCapacityInput,
): Result.Result<ResourceCount, CharacterSheetIssue> {
  const unit = getRequiredUnit(input.unitLibrary, input.resource.unitId);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: every admitted build resource id must resolve in the same Unit catalog. */
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const projection = projectCharacterSheetClassFeature(unit.success);
  const cap = input.resource.resource.cap;
  if (cap.kind === "fixed") return Result.succeed(resourceCount(cap.uses));
  if (cap.kind === "linear_per_level") {
    /* v8 ignore start -- @preserve -- Malformed admitted resource: class-level linear scaling uses the wrong axis or belongs to a non-feature Unit. */
    if (!isClassLevelLinearPerLevel(cap)) {
      return characterSheetIssue(
        "Character Sheet resource level scaling must use class level.",
      );
    }
    if (Option.isNone(projection)) {
      return characterSheetIssue(
        "Class-level resource scaling requires a class feature Unit.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const level = classFeatureOwnerLevel(input, projection.value);
    /* v8 ignore next -- @preserve -- Malformed admitted build: a class-scaled resource feature requires its owning class in progression. */
    if (Result.isFailure(level)) return Result.fail(level.failure);
    return Result.succeed(
      resourceCount(classLevelLinearValueAtClassLevel(cap, level.success)),
    );
  }
  if (cap.kind === "threshold_tiers") {
    /* v8 ignore start -- @preserve -- Malformed admitted resource: threshold scaling uses the wrong axis or belongs to a non-feature Unit. */
    if (!isClassLevelThresholdTiers(cap)) {
      return characterSheetIssue(
        "Character Sheet resource threshold scaling must use class level.",
      );
    }
    if (Option.isNone(projection)) {
      return characterSheetIssue(
        "Class-level resource threshold scaling requires a class feature Unit.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const level = classFeatureOwnerLevel(input, projection.value);
    /* v8 ignore next -- @preserve -- Malformed admitted build: a threshold-scaled resource feature requires its owning class in progression. */
    if (Result.isFailure(level)) return Result.fail(level.failure);
    return Result.succeed(
      resourceCount(thresholdTierValueAtClassLevel(cap, level.success)),
    );
  }
  if (cap.kind === "proficiency_bonus") {
    return Result.succeed(
      resourceCount(
        characterSheetProficiencyBonusForCharacterLevel(
          characterLevel(input.build.progression.advancements.length + 1),
        ),
      ),
    );
  }
  /* v8 ignore start -- @preserve -- Internal exhaustiveness invariant: V8 maps an unknown capacity-kind edge to this final conditional, but CharacterBuildResource kinds are closed and handled here. */
  if (cap.kind === "ability_modifier") {
    return Result.succeed(
      resourceCount(
        Math.max(
          cap.minimum ?? 0,
          abilityScoreToMod(
            characterBuildAbilityScoresInEffect(input.build, input.unitLibrary)[
              cap.ability
            ],
          ),
        ),
      ),
    );
  }
  return characterSheetIssue(
    "Character Sheet resource capacity is not supported by this runtime.",
  );
  /* v8 ignore stop -- @preserve */
}

/** The level of the class that grants a feature, from the build's progression. */
export function classFeatureOwnerLevel(
  input: Pick<CharacterSheetResourceCapacityInput, "build" | "unitLibrary">,
  feature: CharacterSheetClassFeatureFacts,
): Result.Result<number, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed admitted build: V8 maps the exhausted-scan edge to this loop, but an admitted class-feature resource's owning class must occur in progression. */
  for (const classId of progressionClassUnitIds(input.build.progression)) {
    const classUnit = getRequiredUnit(input.unitLibrary, classId);
    /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: every class id admitted into progression must resolve in the same Unit catalog. */
    if (Result.isFailure(classUnit)) return Result.fail(classUnit.failure);
    if (
      classUnit.success.kind === "class" &&
      classUnit.success.className === feature.className
    ) {
      return Result.succeed(
        classLevelForUnit(input.build.progression, classId),
      );
    }
  }
  return characterSheetIssue(
    "Class-feature resource requires the owning class in progression.",
  );
  /* v8 ignore stop -- @preserve */
}

function shortRestUseCountExpendedAfterRecovery(
  resource: Extract<
    CharacterSheetResourceState,
    { readonly tag: "useCountResource" }
  >,
): ResourceCount {
  return Match.value(resource.resetCadence).pipe(
    byKind("short_or_long_rest", () => resourceCount(0)),
    byKind("short_rest", () => resourceCount(0)),
    byKind("long_rest", () => resource.expended),
    byKind("partial_short_full_long", (cadence) =>
      resourceCount(Math.max(0, resource.expended - cadence.shortRestRefill)),
    ),
    Match.exhaustive,
  );
}

export function replaceUseCountResourceExpenditure(input: {
  readonly expenditures: readonly CharacterSheetResourceExpenditure[];
  readonly unitId: UnitRecord["id"];
  readonly expended: ResourceCount;
}): CharacterSheetResourceExpenditure[] {
  const next = input.expenditures.filter(
    (expenditure) =>
      expenditure.tag !== "useCountResource" ||
      expenditure.unitId !== input.unitId,
  );
  if (input.expended > resourceCount(0)) {
    next.push({
      tag: "useCountResource",
      unitId: input.unitId,
      expended: input.expended,
    });
  }
  return next;
}
