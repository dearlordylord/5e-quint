// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.passive-defense-projection
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-damage-resistance
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS BATTLE.ITEM.HELD_ITEM_RESISTANCE
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  characterBuildAbilityScoresInEffect,
  characterBuildFeatureUnitIds,
  characterBuildHeldItemResistances,
  characterBuildWornItemIssueMessage,
  characterBuildWornItems,
  type CharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  abilityModifier,
  abilityScoreToMod,
  DAMAGE_TYPES,
  type AbilityModifier,
} from "@dnd/shared/types";
import {
  wornItemConditionImmunities,
  wornItemDamageImmunities,
  wornItemDamageResistances,
} from "@dnd/shared-algebras/worn-item-algebra";
import {
  DRUID_CIRCLE_LAND_HOLE_ID,
  fiendishResilienceDamageTypeOptions,
  restChoiceResistance,
  type ClassSpellSchoolSpellFilter,
  type DamageType,
  type DruidCircleLandChoice,
  type SpellDamageRollAbilityModifierMechanics,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Result, Option } from "effect";

import {
  projectCharacterSheetClassFeature,
  type CharacterSheetClassFeatureFacts,
} from "./character-feature-projection.ts";
import type { CharacterSheetSpellSource } from "./character-spell-projection.ts";
import {
  CHARACTER_SHEET_CONDITIONS,
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetAuraOfCourage,
  type CharacterSheetEmpoweredEvocation,
  type CharacterSheetFiendishResilience,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetNatureWard,
  type CharacterSheetPassiveDefenseProjection,
  type CharacterSheetSelfRestoration,
  type CharacterSheetShortRestInput,
  type CharacterSheetLongRestInput,
} from "./sheet-types.ts";
import { isRecord, recordHasExactKeys } from "./record-shape.ts";

const FIENDISH_RESILIENCE_UNIT_ID = authoredUnitId(
  "warlock_fiendish_resilience",
);
const NATURES_WARD_UNIT_ID = authoredUnitId("druid_natures_ward");
const AURA_OF_COURAGE_UNIT_ID = authoredUnitId("paladin_aura_of_courage");
const AURA_OF_DEVOTION_UNIT_ID = authoredUnitId("paladin_aura_of_devotion");
const SELF_RESTORATION_UNIT_ID = authoredUnitId("monk_self_restoration");
const EMPOWERED_EVOCATION_UNIT_ID = authoredUnitId(
  "wizard_empowered_evocation",
);
const AURA_OF_COURAGE_CONDITION_IMMUNITIES = ["frightened"] as const;
export function fiendishResilienceFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "fiendishResilience"
  >,
): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  if (input.fiendishResilience === undefined) return Result.succeed(undefined);
  const featureOwned = ownedClassFeature(
    input,
    authoredUnitId(FIENDISH_RESILIENCE_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Feature lookup rejection is malformed Fiendish Resilience build/catalog correlation. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  if (featureOwned.success === undefined) {
    return characterSheetIssue(
      "Fiendish Resilience selection requires the Fiendish Resilience feature.",
    );
  }
  return fiendishResilienceSelection(
    featureOwned.success,
    input.fiendishResilience.damageType,
  );
}

/**
 * The damage types a build's Fiendish Resilience can resist, or undefined for
 * a build without the feature.
 */
export function fiendishResilienceDamageTypeChoicesForBuild(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<readonly DamageType[] | undefined, CharacterSheetIssue> {
  return Result.map(
    ownedClassFeature(input, FIENDISH_RESILIENCE_UNIT_ID),
    (feature) =>
      feature === undefined
        ? undefined
        : fiendishResilienceDamageTypes(feature),
  );
}

export function fiendishResilienceAfterShortRest(input: {
  readonly input: CharacterSheetShortRestInput<SheetBuildHistory>;
}): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  return fiendishResilienceAfterRest(input.input);
}

export function fiendishResilienceAfterLongRest(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory>;
}): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  return fiendishResilienceAfterRest(input.input);
}

function fiendishResilienceAfterRest(
  input:
    | CharacterSheetShortRestInput<SheetBuildHistory>
    | CharacterSheetLongRestInput<SheetBuildHistory>,
): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  const sheet = input.completion.startedRest.sheet;
  return fiendishResilienceAfterRestSelection({
    sheet,
    unitLibrary: input.unitLibrary,
    ...(input.fiendishResilienceDamageType === undefined
      ? {}
      : { selectedDamageType: input.fiendishResilienceDamageType }),
  });
}

function featureDamageResistances(
  fiendishResilience: CharacterSheetFiendishResilience | undefined,
  naturesWard: CharacterSheetNatureWard | undefined,
): readonly DamageType[] {
  return [
    ...(fiendishResilience === undefined
      ? []
      : [fiendishResilience.damageType]),
    ...(naturesWard === undefined ? [] : [naturesWard.resistance.damageType]),
  ];
}

export function characterSheetPassiveDefenseProjection(input: {
  readonly sheet: Pick<
    CharacterSheet<SheetBuildHistory>,
    "build" | "druidCircleLand" | "fiendishResilience"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheetPassiveDefenseProjection, CharacterSheetIssue> {
  const fiendishResilience = fiendishResilienceForSheet(input);
  /* v8 ignore start -- @preserve -- Malformed retained build/state correlation: Fiendish Resilience must reproject from the admitted feature and selection that created it. */
  if (Result.isFailure(fiendishResilience))
    return Result.fail(fiendishResilience.failure);
  /* v8 ignore stop -- @preserve */
  const naturesWard = naturesWardForSheet(input);
  /* v8 ignore next -- @preserve -- Nature's Ward projection rejection is malformed retained build/state correlation. */
  if (Result.isFailure(naturesWard)) return Result.fail(naturesWard.failure);
  const auras = paladinAuras(input);
  /* v8 ignore next -- @preserve -- An aura's projection rejection is malformed retained build/catalog correlation. */
  if (Result.isFailure(auras)) return Result.fail(auras.failure);
  const { auraOfCourage } = auras.success;
  const selfRestoration = selfRestorationForSheet(input);
  /* v8 ignore start -- @preserve -- A retained feature lookup failure indicates a build/catalog correlation error, not a passive-defense outcome. */
  if (Result.isFailure(selfRestoration)) {
    return Result.fail(selfRestoration.failure);
  }
  /* v8 ignore stop -- @preserve */
  const wornItems = characterBuildWornItems({
    equipment: input.sheet.build.equipment,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(wornItems))
    return characterSheetIssue(
      wornItems.failure.map(characterBuildWornItemIssueMessage).join(" "),
    );

  const damageResistances = distinctValues([
    ...featureDamageResistances(
      fiendishResilience.success,
      naturesWard.success,
    ),
    ...wornItems.success.flatMap(wornItemDamageResistances),
    ...characterBuildHeldItemResistances({
      equipment: input.sheet.build.equipment,
      unitLibrary: input.unitLibrary,
    }),
  ]);
  const damageImmunities = distinctValues(
    wornItems.success.flatMap(wornItemDamageImmunities),
  );
  const conditionImmunities = distinctValues([
    ...(naturesWard.success?.conditionImmunities ?? []),
    ...auras.success.conditionImmunities,
    ...wornItems.success.flatMap(wornItemConditionImmunities),
  ]);

  return Result.succeed({
    damageResistances,
    damageImmunities,
    conditionImmunities,
    ...(auraOfCourage === undefined ? {} : { auraOfCourage }),
    ...(selfRestoration.success === undefined
      ? {}
      : { selfRestoration: selfRestoration.success }),
    ...(fiendishResilience.success === undefined
      ? {}
      : { fiendishResilience: fiendishResilience.success }),
    ...(naturesWard.success === undefined
      ? {}
      : { naturesWard: naturesWard.success }),
  });
}

export function removeSelfRestorationConditionAtTurnEnd<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly condition: CharacterSheetSelfRestoration["turnEndRemovableConditions"][number];
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const selfRestoration = selfRestorationForSheet(input);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Self-Restoration must resolve from its admitted feature Unit. */
  if (Result.isFailure(selfRestoration))
    return Result.fail(selfRestoration.failure);
  /* v8 ignore start -- @preserve -- The typed turn-end operation can only be requested for a sheet whose build retained Self-Restoration. */
  if (selfRestoration.success === undefined) {
    return characterSheetIssue(
      "Self-Restoration requires the retained Monk Self-Restoration feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The condition parameter is derived from the three supported Self-Restoration choices. */
  if (
    !selfRestoration.success.turnEndRemovableConditions.includes(
      input.condition,
    )
  ) {
    return characterSheetIssue(
      "Self-Restoration can remove only Charmed, Frightened, or Poisoned.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (!input.sheet.conditions.includes(input.condition)) {
    return characterSheetIssue(
      "Self-Restoration requires the chosen condition to be present.",
    );
  }
  return Result.succeed({
    ...input.sheet,
    conditions: input.sheet.conditions.filter(
      (condition) => condition !== input.condition,
    ),
  });
}

type ClassSpellSchoolDamageRollModifier = {
  readonly mechanics: SpellDamageRollAbilityModifierMechanics;
  readonly spellFilter: ClassSpellSchoolSpellFilter;
};

/**
 * A spell damage roll modifier that names a class's spells of one school,
 * with its filter narrowed. Kept out of its caller to hold that caller's
 * cyclomatic complexity at its baseline.
 */
function classSpellSchoolDamageRollModifier(
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
): ClassSpellSchoolDamageRollModifier | null {
  return mechanics.family === "spell_damage_roll_ability_modifier" &&
    mechanics.spellFilter.kind === "class_spell_school"
    ? { mechanics, spellFilter: mechanics.spellFilter }
    : null;
}

export function empoweredEvocationDamageRollModifier(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly spell: CharacterSheetSpellSource;
  readonly spellSourceUnitId: UnitRecord["id"];
}): Result.Result<CharacterSheetEmpoweredEvocation, CharacterSheetIssue> {
  const featureOwned = ownedClassFeature(
    { build: input.sheet.build, unitLibrary: input.unitLibrary },
    authoredUnitId(EMPOWERED_EVOCATION_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Empowered Evocation must resolve from its admitted feature Unit. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  /* v8 ignore start -- @preserve -- This operation is admitted only after the retained Empowered Evocation feature is established. */
  if (featureOwned.success === undefined) {
    return characterSheetIssue(
      "Empowered Evocation requires the retained Wizard Empowered Evocation feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const modifier = classSpellSchoolDamageRollModifier(
    featureOwned.success.mechanics,
  );
  /* v8 ignore start -- @preserve -- The owned feature Unit failed the exact spell-damage modifier profile used to admit this operation. */
  if (modifier === null) {
    return characterSheetIssue(
      "Empowered Evocation requires supported spell damage roll modifier facts.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { mechanics, spellFilter } = modifier;
  const spellSourceUnit = input.unitLibrary.getUnit(input.spellSourceUnitId);
  if (
    Option.isNone(spellSourceUnit) ||
    spellSourceUnit.value.kind !== "class" ||
    spellSourceUnit.value.className !== spellFilter.spellSourceClassName
  ) {
    return characterSheetIssue(
      "Empowered Evocation requires Wizard Spell Access.",
    );
  }
  if (input.spell.mechanics.school !== spellFilter.school) {
    return characterSheetIssue(
      "Empowered Evocation requires an Evocation Spell Definition.",
    );
  }
  const spellSource = input.sheet.build.spellcasting?.sources.find(
    (source) => source.sourceUnitId === input.spellSourceUnitId,
  );
  /* v8 ignore start -- @preserve -- The selected Wizard source Unit and retained build spellcasting source are correlated during sheet construction. */
  if (spellSource === undefined) {
    return characterSheetIssue(
      "Empowered Evocation requires the selected spellcasting source.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Wizard source ability and Empowered Evocation ability are authored as one correlated support profile. */
  if (spellSource.spellcastingAbility !== mechanics.ability) {
    return characterSheetIssue(
      "Empowered Evocation requires Intelligence-based Wizard spellcasting.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellAccess = [
    ...spellSource.cantrips,
    ...spellSource.spellbook,
    ...spellSource.preparedSpells,
  ];
  /* v8 ignore start -- @preserve -- A spell passed to this narrowed operation must already belong to the selected Wizard spell-access source. */
  if (!spellAccess.includes(input.spell.unitId)) {
    return characterSheetIssue(
      "Empowered Evocation requires the spell to be present in Wizard Spell Access.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    sourceUnitId: EMPOWERED_EVOCATION_UNIT_ID,
    spellSourceUnitId: input.spellSourceUnitId,
    school: spellFilter.school,
    damageRollAbility: mechanics.ability,
    damageRollCount: mechanics.damageRollCount,
    damageRollModifier: abilityModifier(
      abilityScoreToMod(
        characterBuildAbilityScoresInEffect(
          input.sheet.build,
          input.unitLibrary,
        )[mechanics.ability],
      ),
    ) as AbilityModifier,
  });
}

function fiendishResilienceForSheet(input: {
  readonly sheet: Pick<
    CharacterSheet<SheetBuildHistory>,
    "build" | "fiendishResilience"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  return fiendishResilienceFromInput({
    build: input.sheet.build,
    unitLibrary: input.unitLibrary,
    ...(input.sheet.fiendishResilience === undefined
      ? {}
      : { fiendishResilience: input.sheet.fiendishResilience }),
  });
}

function naturesWardForSheet(input: {
  readonly sheet: Pick<
    CharacterSheet<SheetBuildHistory>,
    "build" | "druidCircleLand"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheetNatureWard | undefined, CharacterSheetIssue> {
  const featureOwned = ownedClassFeature(
    { build: input.sheet.build, unitLibrary: input.unitLibrary },
    authoredUnitId(NATURES_WARD_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Nature's Ward must resolve from its admitted feature Unit. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  if (featureOwned.success === undefined) return Result.succeed(undefined);
  /* v8 ignore start -- @preserve -- Nature's Ward ownership and retained Circle of the Land selection are correlated by sheet construction. */
  if (input.sheet.druidCircleLand === undefined) {
    return characterSheetIssue(
      "Nature's Ward resistance requires the current Circle Spells land choice.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return naturesWardForLand(
    featureOwned.success.mechanics,
    input.sheet.druidCircleLand.land,
  );
}

function naturesWardForLand(
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
  land: DruidCircleLandChoice,
): Result.Result<CharacterSheetNatureWard, CharacterSheetIssue> {
  const grants = mechanics.family === "passive" ? mechanics.grants : [];
  const [damageType] = grants.flatMap((grant) => {
    if (grant.kind !== "grant_resistance") return [];
    const resistance = restChoiceResistance(grant.damageType, {
      [DRUID_CIRCLE_LAND_HOLE_ID]: land,
    });
    return resistance.tag === "chosen" ? [resistance.damageType] : [];
  });
  /* v8 ignore start -- @preserve -- The published Nature's Ward record gives every Circle Spells land a Resistance. */
  if (damageType === undefined) {
    return characterSheetIssue(
      "Nature's Ward requires a Resistance for the current Circle Spells land.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    sourceUnitId: NATURES_WARD_UNIT_ID,
    conditionImmunities: grants.flatMap((grant) =>
      CHARACTER_SHEET_CONDITIONS.filter(
        (condition) =>
          grant.kind === "grant_condition_immunity" &&
          condition === grant.condition,
      ),
    ),
    resistance: { land, damageType },
  });
}

function auraOfCourageForSheet(input: {
  readonly sheet: Pick<CharacterSheet<SheetBuildHistory>, "build">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetAuraOfCourage | undefined,
  CharacterSheetIssue
> {
  const featureOwned = ownedClassFeature(
    { build: input.sheet.build, unitLibrary: input.unitLibrary },
    authoredUnitId(AURA_OF_COURAGE_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Aura of Courage must resolve from its admitted feature Unit. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  if (featureOwned.success === undefined) return Result.succeed(undefined);
  return Result.succeed({
    sourceUnitId: AURA_OF_COURAGE_UNIT_ID,
    conditionImmunities: AURA_OF_COURAGE_CONDITION_IMMUNITIES,
    auraMembershipSource: {
      kind: "auraOfProtection",
      condition: "frightened",
    },
  });
}

/** SRD 5.2.1 classes.md:6053, Oath of Devotion: "Immunity to the Charmed condition while in your Aura of Protection". */
function auraOfDevotionConditionImmunities(input: {
  readonly sheet: Pick<CharacterSheet<SheetBuildHistory>, "build">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<readonly ["charmed"] | readonly [], CharacterSheetIssue> {
  return Result.map(
    ownedClassFeature(
      { build: input.sheet.build, unitLibrary: input.unitLibrary },
      AURA_OF_DEVOTION_UNIT_ID,
    ),
    (feature) => (feature === undefined ? [] : ["charmed"]),
  );
}

/** The auras of a Paladin, and the conditions that they keep from them. */
function paladinAuras(input: {
  readonly sheet: Pick<CharacterSheet<SheetBuildHistory>, "build">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  {
    readonly auraOfCourage: CharacterSheetAuraOfCourage | undefined;
    readonly conditionImmunities: CharacterSheetPassiveDefenseProjection["conditionImmunities"];
  },
  CharacterSheetIssue
> {
  return Result.flatMap(auraOfCourageForSheet(input), (auraOfCourage) =>
    Result.map(auraOfDevotionConditionImmunities(input), (byDevotion) => ({
      auraOfCourage,
      conditionImmunities: [
        ...(auraOfCourage?.conditionImmunities ?? []),
        ...byDevotion,
      ],
    })),
  );
}

function selfRestorationForSheet(input: {
  readonly sheet: Pick<CharacterSheet<SheetBuildHistory>, "build">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetSelfRestoration | undefined,
  CharacterSheetIssue
> {
  const featureOwned = ownedClassFeature(
    { build: input.sheet.build, unitLibrary: input.unitLibrary },
    authoredUnitId(SELF_RESTORATION_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Self-Restoration must resolve from its admitted feature Unit. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  if (featureOwned.success === undefined) return Result.succeed(undefined);
  const { mechanics } = featureOwned.success;
  if (mechanics.family !== "self_restoration") {
    return characterSheetIssue(
      "Self-Restoration requires its typed feature mechanics.",
    );
  }
  return Result.succeed({
    sourceUnitId: SELF_RESTORATION_UNIT_ID,
    turnEndRemovableConditions: mechanics.removableConditions,
    foodAndDrinkExhaustionPrevented: mechanics.foodAndDrinkExhaustionPrevented,
  });
}

function fiendishResilienceAfterRestSelection(input: {
  readonly sheet: Pick<
    CharacterSheet<SheetBuildHistory>,
    "build" | "fiendishResilience"
  >;
  readonly unitLibrary: UnitCatalog;
  readonly selectedDamageType?: DamageType;
}): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  const featureOwned = ownedClassFeature(
    { build: input.sheet.build, unitLibrary: input.unitLibrary },
    authoredUnitId(FIENDISH_RESILIENCE_UNIT_ID),
  );
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Fiendish Resilience must resolve from its admitted feature Unit. */
  if (Result.isFailure(featureOwned)) return Result.fail(featureOwned.failure);
  const feature = featureOwned.success;
  if (input.selectedDamageType === undefined) {
    return feature !== undefined && input.sheet.fiendishResilience === undefined
      ? characterSheetIssue(
          "Fiendish Resilience requires a damage type when its first rest ends.",
        )
      : Result.succeed(input.sheet.fiendishResilience);
  }
  /* v8 ignore start -- @preserve -- Supplying a rest reselection without the retained Fiendish Resilience feature is a malformed rest request. */
  if (feature === undefined) {
    return characterSheetIssue(
      "Fiendish Resilience selection requires the Fiendish Resilience feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return fiendishResilienceSelection(feature, input.selectedDamageType);
}

function fiendishResilienceDamageTypes({
  mechanics,
}: CharacterSheetClassFeatureFacts): readonly DamageType[] {
  const grants = mechanics.family === "passive" ? mechanics.grants : [];
  return grants.flatMap((grant) =>
    grant.kind === "grant_resistance"
      ? (fiendishResilienceDamageTypeOptions(grant.damageType) ?? [])
      : [],
  );
}

function fiendishResilienceSelection(
  feature: CharacterSheetClassFeatureFacts,
  damageType: DamageType,
): Result.Result<CharacterSheetFiendishResilience, CharacterSheetIssue> {
  return fiendishResilienceDamageTypes(feature).includes(damageType)
    ? Result.succeed({
        damageType,
      })
    : characterSheetIssue(
        "Fiendish Resilience damage type must be a non-Force damage type.",
      );
}

export function parseStoredFiendishResilience(
  value: unknown,
): Result.Result<
  CharacterSheetFiendishResilience | undefined,
  CharacterSheetIssue
> {
  if (value === undefined) return Result.succeed(undefined);
  /* v8 ignore start -- @preserve -- Stored non-record Fiendish Resilience data is malformed boundary input. */
  if (!isRecord(value)) {
    return characterSheetIssue("Expected Fiendish Resilience selection.");
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Stored Fiendish Resilience records with missing or extra fields are malformed boundary input. */
  if (!recordHasExactKeys(value, ["damageType"])) {
    return characterSheetIssue(
      "Fiendish Resilience selection must contain exactly a damage type.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- A stored damageType outside the canonical damage-type vocabulary is malformed boundary input. */
  if (!isDamageType(value.damageType)) {
    return characterSheetIssue(
      "Fiendish Resilience damage type must be a damage type.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({ damageType: value.damageType });
}

function ownedClassFeature(
  input: {
    readonly build: Pick<CharacterBuild, "progression" | "features">;
    readonly unitLibrary: UnitCatalog;
  },
  featureUnitId: UnitRecord["id"],
): Result.Result<
  CharacterSheetClassFeatureFacts | undefined,
  CharacterSheetIssue
> {
  if (
    !characterBuildFeatureUnitIds(input.build, input.unitLibrary).includes(
      featureUnitId,
    )
  ) {
    return Result.succeed(undefined);
  }
  const unit = input.unitLibrary.getUnit(featureUnitId);
  /* v8 ignore start -- @preserve -- A build-owned feature id missing from the same Unit catalog is a build/catalog correlation failure. */
  if (Option.isNone(unit)) {
    return characterSheetIssue(`Missing class feature Unit ${featureUnitId}.`);
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Internal projection invariant: V8 maps the non-class-feature edge to this conditional, but characterBuildFeatureUnitIds yields only ids admitted as class-feature Units. */
  const projection = projectCharacterSheetClassFeature(unit.value);
  if (Option.isSome(projection)) return Result.succeed(projection.value);
  return characterSheetIssue(`${featureUnitId} is not a class feature Unit.`);
  /* v8 ignore stop -- @preserve */
}

function distinctValues<T>(values: readonly T[]): readonly T[] {
  return [...new Set(values)];
}

function isDamageType(value: unknown): value is DamageType {
  return DAMAGE_TYPES.some((damageType) => damageType === value);
}
