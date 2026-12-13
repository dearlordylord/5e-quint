import {
  characterClassLevel,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import { abilityScore, DieRollResult } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
  type UnitCatalog,
} from "@dnd/surface/surface/unit-catalog";
import type { EffectAtom, UnitRecord } from "@dnd/surface/surface/types";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import { classUnitId } from "./character-progression-types.ts";
import {
  allFinalizedChoicesSupported,
  applyBackgroundAbilityScoreIncrease,
  characterBuildArmorTraining,
  characterBuildFeatureUnitIds,
  characterBuildHitPoints,
  characterBuildProficiencies,
  characterBuildResources,
  characterBuildSpellcastingSlotCapacity,
  characterBuildUnitRefs,
  classFeatureAcquisitionOptionFeatures,
  finalizedBuildEquipment,
  finalizedClassChoiceFeatures,
  finalizedSelections,
  parseCharacterBuildSpeciesChoiceFacts,
  isSupportedBackgroundAbilityScoreIncrease,
  selectedPreparedSpellsAreInSelectedSpellbook,
} from "./finalization.ts";
import { unitSource } from "./hole-factories.ts";
import {
  HUNTERS_PREY_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import type {
  AbilityScoreAssignment,
  CharacterBuild,
  FinalizedCharacterSelections,
} from "./types.ts";
import {
  characterDraftId,
  creationChoiceOptionId,
  draftRevision,
  copperPieceAmount,
  toolProficiencyId,
} from "./types.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("The SRD Unit catalog finalization fixture must compose.");
}
const unitLibrary = catalogResult.catalog;

type HitPointMaximumDelta = Extract<
  EffectAtom,
  { readonly kind: "modify_max_hp" }
>["delta"];

const baseScores = {
  str: abilityScore(10),
  dex: abilityScore(10),
  con: abilityScore(10),
  int: abilityScore(10),
  wis: abilityScore(10),
  cha: abilityScore(10),
} as const satisfies AbilityScoreAssignment;

function selectionsWithStartingClass(
  startingClass: ReturnType<typeof classUnitId>,
): FinalizedCharacterSelections {
  return {
    progression: { startingClass, advancements: [] },
    background: authoredUnitId("background_soldier"),
    abilityScoreGeneration: {
      method: "standardArray",
      assignedScores: baseScores,
    },
    backgroundAbilityScoreIncrease: { kind: "oneEach" },
    species: authoredUnitId("species_orc"),
    languages: ["Common", "Dwarvish", "Goblin"],
    alignment: { order: "neutral", morality: "neutral" },
    choices: [],
    equipment: { selectedUnitIds: [] },
  };
}

const dieRollResult = (value: number) => DieRollResult(value);

function projectionBuild(
  startingClass: ReturnType<typeof classUnitId>,
): Pick<
  CharacterBuild,
  | "progression"
  | "background"
  | "species"
  | "abilityScores"
  | "features"
  | "proficiencyChoices"
> {
  return {
    progression: { startingClass, advancements: [] },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    abilityScores: baseScores,
    features: [],
    proficiencyChoices: [],
  };
}

function fighterSorcererMulticlassProjectionBuild(): ReturnType<
  typeof projectionBuild
> {
  const fighterClassUnitId = classUnitId(authoredUnitId("class_fighter"));
  const sorcererClassUnitId = classUnitId(authoredUnitId("class_sorcerer"));
  const startingBuild = projectionBuild(fighterClassUnitId);
  return {
    ...startingBuild,
    abilityScores: {
      ...startingBuild.abilityScores,
      str: abilityScore(13),
      cha: abilityScore(13),
    },
    progression: {
      ...startingBuild.progression,
      advancements: [
        {
          classUnitId: sorcererClassUnitId,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          constitutionModifierAtGain: 0,
        },
      ],
    },
  };
}

function catalogWithHitPointMaximumFeature(
  featureUnitId: UnitRecord["id"],
  delta: HitPointMaximumDelta,
): typeof unitLibrary {
  const source = unitLibrary.requireUnit("sorcerer_draconic_resilience");
  if (
    source.kind !== "class_feature" ||
    source.className !== "sorcerer" ||
    source.mechanics.family !== "composite"
  ) {
    throw new Error("The Hit Point feature fixture must remain composite.");
  }
  const [hitPointPart, ...remainingParts] = source.mechanics.parts;
  if (hitPointPart.family !== "passive") {
    throw new Error("The Hit Point feature fixture must begin with a passive.");
  }
  if (
    hitPointPart.grants.filter((grant) => grant.kind === "modify_max_hp")
      .length !== 1
  ) {
    throw new Error(
      "The Hit Point feature fixture must retain one maximum-HP grant.",
    );
  }
  const feature = {
    ...source,
    id: featureUnitId,
    acquiredAtLevel: 1,
    name: "Synthetic Level-One Hit Point Bonus",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic hit point projection boundary",
    },
    mechanics: {
      ...source.mechanics,
      parts: [
        {
          ...hitPointPart,
          grants: hitPointPart.grants.map((grant) =>
            grant.kind === "modify_max_hp" ? { ...grant, delta } : grant,
          ),
        },
        ...remainingParts,
      ],
    },
  } satisfies UnitRecord;

  return {
    getUnit: (unitId) =>
      unitId === featureUnitId
        ? Option.some(feature)
        : unitLibrary.getUnit(unitId),
    listUnits: () => [...unitLibrary.listUnits(), feature],
    requireUnit: (unitId) =>
      unitId === featureUnitId ? feature : unitLibrary.requireUnit(unitId),
  };
}

function buildWithSelectedHitPointFeature(
  build: ReturnType<typeof projectionBuild>,
  featureUnitId: UnitRecord["id"],
): ReturnType<typeof projectionBuild> {
  return {
    ...build,
    features: [
      {
        kind: "selectedClassChoice",
        selectedFromUnitId: authoredUnitId("synthetic_feature_source"),
        unitId: featureUnitId,
      },
    ],
  };
}

function expectUnsupportedHitPointDelta(input: {
  readonly build: ReturnType<typeof projectionBuild>;
  readonly suffix: string;
  readonly delta: HitPointMaximumDelta;
}): void {
  const featureUnitId = authoredUnitId(`synthetic_hit_point_${input.suffix}`);
  expect(
    characterBuildHitPoints(
      buildWithSelectedHitPointFeature(input.build, featureUnitId),
      catalogWithHitPointMaximumFeature(featureUnitId, input.delta),
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: [
      {
        cause: {
          tag: "unsupportedHitPointMaximumGrant",
          sourceUnitId: featureUnitId,
        },
      },
    ],
  });
}

describe("character finalization boundaries", () => {
  test.each([
    {
      species: "species_dragonborn",
      value: {
        draconicAncestry: { kind: "draconicAncestry", ancestorId: "red" },
      },
    },
    ...["forest_gnome", "rock_gnome"].map((lineageId) => ({
      species: "species_gnome",
      value: {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId,
          spellcastingAbility: "int",
        },
      },
    })),
    { species: "species_orc", value: undefined },
  ])("retains the selected facts for $species", ({ species, value }) => {
    expect(
      parseCharacterBuildSpeciesChoiceFacts({
        species: authoredUnitId(species),
        value,
        unitLibrary,
      }),
    ).toEqual(Result.succeed(value));
  });

  test.each(["species_unknown", "class_fighter"])(
    "rejects unavailable species facts from %s",
    (species) => {
      expect(
        Result.isFailure(
          parseCharacterBuildSpeciesChoiceFacts({
            species: authoredUnitId(species),
            value: undefined,
            unitLibrary,
          }),
        ),
      ).toBe(true);
    },
  );

  test.each([
    { name: "missing", replacement: Option.none<UnitRecord>() },
    {
      name: "unreadable",
      replacement: unitLibrary.getUnit("class_fighter"),
    },
    {
      name: "not a species trait",
      replacement: unitLibrary.getUnit("feat_alert"),
    },
  ])("rejects an unresolved species trait that is $name", ({ replacement }) => {
    const catalog: UnitCatalog = {
      ...unitLibrary,
      getUnit: (id) =>
        id === "species_gnome_gnomish_lineage"
          ? replacement
          : unitLibrary.getUnit(id),
    };
    expect(
      Result.isFailure(
        parseCharacterBuildSpeciesChoiceFacts({
          species: authoredUnitId("species_gnome"),
          value: undefined,
          unitLibrary: catalog,
        }),
      ),
    ).toBe(true);
  });

  test.each([
    {
      name: "ancestry outside the selected source options",
      species: "species_dragonborn",
      speciesChoiceFacts: {
        draconicAncestry: {
          kind: "draconicAncestry",
          ancestorId: "synthetic_unknown",
        },
      },
      expected:
        "Character Build Draconic Ancestry fact must reference the selected species source table.",
    },
    {
      name: "ancestry with a duplicated derived damage type",
      species: "species_dragonborn",
      speciesChoiceFacts: {
        draconicAncestry: {
          kind: "draconicAncestry",
          ancestorId: "red",
          damageType: "fire",
        },
      },
      expected:
        "Character Build species choice facts must contain exactly supported species choice facts.",
    },
    {
      name: "missing required lineage",
      species: "species_gnome",
      speciesChoiceFacts: undefined,
      expected:
        "Character Build requires selected species lineage fact for species with a species lineage source.",
    },
    {
      name: "missing required ancestry",
      species: "species_dragonborn",
      speciesChoiceFacts: undefined,
      expected:
        "Character Build requires selected Draconic Ancestry fact for species with a Draconic Ancestry source.",
    },
    {
      name: "lineage on a species without its source",
      species: "species_dwarf",
      speciesChoiceFacts: {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "int",
        },
      },
      expected:
        "Character Build cannot carry species lineage fact for species without a species lineage source.",
    },
    {
      name: "lineage on an ancestry species",
      species: "species_dragonborn",
      speciesChoiceFacts: {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "int",
        },
      },
      expected:
        "Character Build cannot carry species lineage fact for species without a species lineage source.",
    },
    {
      name: "ancestry on a lineage species",
      species: "species_gnome",
      speciesChoiceFacts: {
        draconicAncestry: { kind: "draconicAncestry", ancestorId: "red" },
      },
      expected:
        "Character Build cannot carry Draconic Ancestry fact for species without a Draconic Ancestry source.",
    },
    ...[
      {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "synthetic_unknown_lineage",
          spellcastingAbility: "int",
        },
      },
      {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "str",
        },
      },
      {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "int",
          extra: true,
        },
      },
      {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "int",
        },
        extra: true,
      },
      {
        speciesLineage: {
          kind: "speciesLineage",
          lineageId: "forest_gnome",
          spellcastingAbility: "int",
        },
        draconicAncestry: { kind: "draconicAncestry", ancestorId: "red" },
      },
    ].map((speciesChoiceFacts) => ({
      name: "malformed or excess lineage fields",
      species: "species_gnome",
      speciesChoiceFacts,
      expected:
        "Character Build species choice facts must contain exactly supported species choice facts.",
    })),
  ])("rejects $name", ({ species, speciesChoiceFacts, expected }) => {
    expect(
      parseCharacterBuildSpeciesChoiceFacts({
        species: authoredUnitId(species),
        value: speciesChoiceFacts,
        unitLibrary,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterBuildSpeciesChoiceFactsIssue",
        message: expected,
      }),
    );
  });

  test("rejects unknown spellbook owners while accepting non-Wizard owners", () => {
    expect(
      selectedPreparedSpellsAreInSelectedSpellbook(
        selectionsWithStartingClass(
          classUnitId(authoredUnitId("synthetic_unknown_class")),
        ),
        unitLibrary,
      ),
    ).toBe(false);
    expect(
      selectedPreparedSpellsAreInSelectedSpellbook(
        selectionsWithStartingClass(
          classUnitId(authoredUnitId("class_fighter")),
        ),
        unitLibrary,
      ),
    ).toBe(true);
  });

  test("checks background score increases against readable installed facts", () => {
    expect(
      isSupportedBackgroundAbilityScoreIncrease(
        { kind: "oneEach" },
        unitLibrary,
        authoredUnitId("synthetic_unknown_background"),
        baseScores,
      ),
    ).toBe(false);
    expect(
      isSupportedBackgroundAbilityScoreIncrease(
        { kind: "oneEach" },
        unitLibrary,
        authoredUnitId("weapon_longsword"),
        baseScores,
      ),
    ).toBe(false);
    expect(
      isSupportedBackgroundAbilityScoreIncrease(
        { kind: "oneEach" },
        unitLibrary,
        authoredUnitId("background_soldier"),
        baseScores,
      ),
    ).toBe(true);
    expect(
      applyBackgroundAbilityScoreIncrease(baseScores, { kind: "oneEach" }, [
        "str",
        "dex",
        "con",
      ]),
    ).toMatchObject({
      _tag: "Success",
      success: {
        str: 11,
        dex: 11,
        con: 11,
        int: 10,
        wis: 10,
        cha: 10,
      },
    });
  });

  test("reports missing and unreadable projection source Units", () => {
    const unknownClassBuild = projectionBuild(
      classUnitId(authoredUnitId("synthetic_unknown_class")),
    );
    expect(
      characterBuildHitPoints(unknownClassBuild, unitLibrary),
    ).toMatchObject({
      _tag: "Failure",
      failure: [{ cause: { tag: "unknownUnit", role: "class" } }],
    });
    expect(
      characterBuildProficiencies(unknownClassBuild, unitLibrary),
    ).toHaveProperty("_tag", "Failure");
    expect(
      characterBuildArmorTraining(unknownClassBuild, unitLibrary),
    ).toHaveProperty("_tag", "Failure");

    expect(
      characterBuildProficiencies(
        projectionBuild(classUnitId(authoredUnitId("weapon_longsword"))),
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "unreadableUnit",
            role: "class",
            issues: [{ code: "unsupportedUnitKind" }],
          },
        },
      ],
    });

    const fighterBuild = projectionBuild(
      classUnitId(authoredUnitId("class_fighter")),
    );
    expect(
      characterBuildProficiencies(
        {
          ...fighterBuild,
          background: authoredUnitId("synthetic_unknown_background"),
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [{ cause: { tag: "unknownUnit", role: "background" } }],
    });
    expect(
      characterBuildProficiencies(
        {
          ...fighterBuild,
          background: authoredUnitId("weapon_longsword"),
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [{ cause: { tag: "unreadableUnit", role: "background" } }],
    });
  });

  test("projects selected skill, expertise, weapon, tool, and armor proficiencies", () => {
    const fighterBuild = projectionBuild(
      classUnitId(authoredUnitId("class_fighter")),
    );
    const proficiencyChoices = [
      { kind: "skill", skill: "arcana" },
      { kind: "skill_expertise", skill: "athletics" },
      { kind: "weapon_category", category: "simple" },
      { kind: "tool", toolId: toolProficiencyId("thieves_tools") },
      { kind: "armor_category", category: "heavy" },
    ] as const satisfies CharacterBuild["proficiencyChoices"];

    expect(
      characterBuildProficiencies(
        { ...fighterBuild, proficiencyChoices },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Success",
      success: {
        skills: expect.arrayContaining(["arcana", "athletics"]),
        expertise: ["athletics"],
        weapon: expect.arrayContaining(["simple"]),
        tools: expect.arrayContaining(["thieves_tools"]),
      },
    });
    expect(
      characterBuildArmorTraining(
        { ...fighterBuild, proficiencyChoices },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Success",
      success: expect.arrayContaining(["heavy"]),
    });
  });

  test("reports selected-species and Hit Point grant source projection failures", () => {
    const fighterBuild = projectionBuild(
      classUnitId(authoredUnitId("class_fighter")),
    );
    const missingFeatureUnitId = authoredUnitId("synthetic_missing_feature");

    expect(
      characterBuildHitPoints(
        {
          ...fighterBuild,
          features: [
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("synthetic_feature_source"),
              unitId: missingFeatureUnitId,
            },
          ],
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "missingHitPointMaximumGrantSourceUnit",
            sourceUnitId: missingFeatureUnitId,
          },
        },
      ],
    });

    expect(
      characterBuildHitPoints(
        {
          ...fighterBuild,
          species: authoredUnitId("synthetic_missing_species"),
          features: [
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("synthetic_feature_source"),
              unitId: missingFeatureUnitId,
            },
          ],
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "unknownUnit",
            role: "species",
            unitId: "synthetic_missing_species",
          },
        },
        {
          cause: {
            tag: "missingHitPointMaximumGrantSourceUnit",
            sourceUnitId: missingFeatureUnitId,
          },
        },
      ],
    });

    expect(
      characterBuildHitPoints(
        {
          ...fighterBuild,
          species: authoredUnitId("weapon_longsword"),
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "unreadableUnit",
            role: "species",
            unitId: "weapon_longsword",
            issues: [{ code: "unsupportedUnitKind" }],
          },
        },
      ],
    });

    const resourceUnitIds = characterBuildResources(
      {
        progression: fighterBuild.progression,
        features: [
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: authoredUnitId("synthetic_feature_source"),
            unitId: missingFeatureUnitId,
          },
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: authoredUnitId("species_orc"),
            unitId: authoredUnitId("orc_relentless_endurance"),
          },
        ],
      },
      unitLibrary,
    ).map((resource) => resource.unitId);
    expect(resourceUnitIds).toContain(authoredUnitId("fighter_second_wind"));
    expect(resourceUnitIds).toContain(
      authoredUnitId("orc_relentless_endurance"),
    );
    expect(resourceUnitIds).not.toContain(missingFeatureUnitId);
  });

  test("rejects retained Hit Point bonuses whose value depends on a roll or runtime state", () => {
    const fighterBuild = projectionBuild(
      classUnitId(authoredUnitId("class_fighter")),
    );

    const cases = [
      {
        suffix: "rolled_fixed",
        delta: {
          kind: "fixed",
          expr: { dice: 1, dieSize: 6 },
        },
      },
      {
        suffix: "rolled_linear_base",
        delta: {
          kind: "linear_per_level",
          axis: "class",
          base: { dice: 1, dieSize: 6 },
          perLevel: { flat: 1 },
          startingAtLevel: 3,
        },
      },
      {
        suffix: "threshold_tiers_exploding_max_die",
        delta: {
          kind: "threshold_tiers_exploding_max_die",
          axis: "character",
          baseDice: 1,
          dieSize: 6,
          tiers: [{ atLevel: 2, dice: 1 }],
          maxAdditionalDice: "spellcasting_ability_modifier",
        },
      },
      {
        suffix: "resource_spent",
        delta: { kind: "resource_spent" },
      },
      {
        suffix: "resource_spent_linear",
        delta: {
          kind: "resource_spent_linear",
          base: { dice: 0, dieSize: 1, flat: 1 },
          perResource: { flat: 1 },
        },
      },
      {
        suffix: "linked",
        delta: {
          kind: "linked",
          link: { kind: "damage_taken", scale: "half" },
        },
      },
    ] as const satisfies readonly {
      readonly suffix: string;
      readonly delta: HitPointMaximumDelta;
    }[];

    for (const { suffix, delta } of cases) {
      expectUnsupportedHitPointDelta({
        build: fighterBuild,
        suffix,
        delta,
      });
    }
  });

  test("rejects deterministic retained Hit Point delta kinds outside the support profile", () => {
    const fighterBuild = projectionBuild(
      classUnitId(authoredUnitId("class_fighter")),
    );
    const cases = [
      {
        suffix: "flat_threshold_tiers",
        delta: {
          kind: "threshold_tiers",
          axis: "character",
          base: { dice: 0, dieSize: 1, flat: 1 },
          tiers: [{ atLevel: 2, override: { flat: 2 } }],
        },
      },
      {
        suffix: "proficiency_bonus",
        delta: { kind: "proficiency_bonus" },
      },
    ] as const satisfies readonly {
      readonly suffix: string;
      readonly delta: HitPointMaximumDelta;
    }[];

    for (const { suffix, delta } of cases) {
      expectUnsupportedHitPointDelta({
        build: fighterBuild,
        suffix,
        delta,
      });
    }
  });

  test("scales retained character-axis Hit Point grants by total level", () => {
    const featureUnitId = authoredUnitId(
      "synthetic_character_axis_hit_point_bonus",
    );
    const build = fighterSorcererMulticlassProjectionBuild();

    expect(
      characterBuildHitPoints(
        buildWithSelectedHitPointFeature(build, featureUnitId),
        catalogWithHitPointMaximumFeature(featureUnitId, {
          kind: "linear_per_level",
          axis: "character",
          base: { dice: 0, dieSize: 1, flat: 1 },
          perLevel: { flat: 1 },
          startingAtLevel: 1,
        }),
      ),
    ).toMatchObject({
      _tag: "Success",
      success: { maximum: 16 },
    });
  });

  test("scales retained class-axis Hit Point grants by the source class level", () => {
    const featureUnitId = authoredUnitId(
      "synthetic_class_axis_hit_point_bonus",
    );
    const build = fighterSorcererMulticlassProjectionBuild();

    expect(
      characterBuildHitPoints(
        buildWithSelectedHitPointFeature(build, featureUnitId),
        catalogWithHitPointMaximumFeature(featureUnitId, {
          kind: "linear_per_level",
          axis: "class",
          base: { dice: 0, dieSize: 1, flat: 1 },
          perLevel: { flat: 1 },
          startingAtLevel: 1,
        }),
      ),
    ).toMatchObject({
      _tag: "Success",
      success: { maximum: 15 },
    });
  });

  test("adds a rolled Hit Die plus the Constitution modifier for a level after 1", () => {
    const fighterClassUnitId = classUnitId(authoredUnitId("class_fighter"));
    const startingBuild = projectionBuild(fighterClassUnitId);
    const fighterLevelTwo = (
      hitPointRule: CharacterBuild["progression"]["advancements"][number]["hitPointRule"],
      con: number,
      conAtGain: number = con,
    ) => ({
      ...startingBuild,
      abilityScores: { ...startingBuild.abilityScores, con: abilityScore(con) },
      progression: {
        ...startingBuild.progression,
        advancements: [
          {
            classUnitId: fighterClassUnitId,
            hitPointRule,
            constitutionModifierAtGain: Math.floor((conAtGain - 10) / 2),
          },
        ],
      },
    });
    const rolled = (hitDieResult: number) => ({
      tag: "rolledHigherLevelGain" as const,
      hitDieResult: dieRollResult(hitDieResult),
    });

    expect(
      characterBuildHitPoints(
        fighterLevelTwo({ tag: "fixedHigherLevelGain" }, 14),
        unitLibrary,
      ),
    ).toMatchObject({ _tag: "Success", success: { maximum: 12 + 8 } });
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(10), 14), unitLibrary),
    ).toMatchObject({
      _tag: "Success",
      success: {
        maximum: 12 + 12,
        hitDice: [{ classUnitId: "class_fighter", dieSize: 10, total: 2 }],
      },
    });
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(2), 10), unitLibrary),
    ).toMatchObject({ _tag: "Success", success: { maximum: 10 + 2 } });
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(1), 3), unitLibrary),
    ).toMatchObject({ _tag: "Success", success: { maximum: 6 + 1 } });
    // Level 2 rolled 1 at Constitution 8 (gain 1); Constitution 10 adds 1.
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(1), 10, 8), unitLibrary),
    ).toMatchObject({ _tag: "Success", success: { maximum: 10 + 2 } });
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(5), 10, 14), unitLibrary),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "constitutionModifierAtGainAboveCurrent",
            characterLevel: 2,
            constitutionModifierAtGain: 2,
            constitutionModifier: 0,
          },
        },
      ],
    });
    expect(
      characterBuildHitPoints(fighterLevelTwo(rolled(11), 10), unitLibrary),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "rolledHitDieResultAboveHitDie",
            classUnitId: "class_fighter",
            hitDieResult: 11,
            hitDieSize: 10,
          },
        },
      ],
    });
    const levelTwo = fighterLevelTwo(rolled(5), 14);
    const [levelTwoGain] = levelTwo.progression.advancements;
    expect(levelTwoGain).toBeDefined();
    expect(
      characterBuildHitPoints(
        {
          ...levelTwo,
          progression: {
            ...levelTwo.progression,
            advancements: levelTwoGain
              ? [
                  levelTwoGain,
                  { ...levelTwoGain, constitutionModifierAtGain: 1 },
                ]
              : [],
          },
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        {
          cause: {
            tag: "constitutionModifierAtGainBelowEarlier",
            characterLevel: 3,
            constitutionModifierAtGain: 1,
            earlierCharacterLevel: 2,
            earlierConstitutionModifierAtGain: 2,
          },
        },
      ],
    });
  });

  test("omits unavailable feature grants and absent ordinary slot pools", () => {
    expect(
      characterBuildFeatureUnitIds(
        {
          progression: {
            startingClass: classUnitId(
              authoredUnitId("synthetic_unknown_class"),
            ),
            advancements: [],
          },
          features: [],
        },
        unitLibrary,
      ),
    ).toEqual([]);
    expect(
      characterBuildFeatureUnitIds(
        {
          progression: {
            startingClass: classUnitId(authoredUnitId("weapon_longsword")),
            advancements: [],
          },
          features: [],
        },
        unitLibrary,
      ),
    ).toEqual([]);
    expect(characterBuildSpellcastingSlotCapacity({})).toEqual([]);
    expect(
      characterBuildSpellcastingSlotCapacity({
        spellcasting: {
          sources: [
            {
              sourceUnitId: authoredUnitId("synthetic_spellcasting_source"),
              spellcastingAbility: "int",
              cantrips: [],
              spellbook: [],
              preparedSpells: [],
              spellcastingFocuses: [],
            },
          ],
          slotPools: {},
        },
      }),
    ).toEqual([]);
    expect(
      characterBuildSpellcastingSlotCapacity({
        spellcasting: {
          sources: [
            {
              sourceUnitId: authoredUnitId("synthetic_spellcasting_source"),
              spellcastingAbility: "int",
              cantrips: [],
              spellbook: [],
              preparedSpells: [],
              spellcastingFocuses: [],
            },
          ],
          slotPools: {
            spellcasting: { kind: "spellcasting", slots: [] },
          },
        },
      }),
    ).toEqual([]);

    expect(
      characterBuildFeatureUnitIds(
        {
          progression: {
            startingClass: classUnitId(authoredUnitId("class_wizard")),
            advancements: [],
          },
          features: [
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("class_fighter"),
              unitId: authoredUnitId("subclass_fighter_champion"),
            },
          ],
        },
        unitLibrary,
      ),
    ).not.toEqual(
      expect.arrayContaining([
        authoredUnitId("fighter_improved_critical"),
        authoredUnitId("fighter_remarkable_athlete"),
      ]),
    );
    expect(
      characterBuildFeatureUnitIds(
        {
          progression: {
            startingClass: classUnitId(authoredUnitId("class_fighter")),
            advancements: [
              {
                classUnitId: classUnitId(authoredUnitId("class_fighter")),
                hitPointRule: { tag: "fixedHigherLevelGain" },
              },
              {
                classUnitId: classUnitId(authoredUnitId("class_fighter")),
                hitPointRule: { tag: "fixedHigherLevelGain" },
              },
            ],
          },
          features: [
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("class_fighter"),
              unitId: authoredUnitId("subclass_fighter_champion"),
            },
          ],
        },
        unitLibrary,
      ),
    ).toEqual(
      expect.arrayContaining([authoredUnitId("fighter_improved_critical")]),
    );
  });

  test("projects supported class-choice identities and drops invalid option ids", () => {
    const base = selectionsWithStartingClass(
      classUnitId(authoredUnitId("class_ranger")),
    );
    expect(
      finalizedClassChoiceFeatures({
        ...base,
        choices: [
          {
            kind: "unitChoice",
            source: unitSource(
              authoredUnitId("ranger_hunters_prey"),
              HUNTERS_PREY_CHOICE_KEY,
            ),
            options: [{ optionId: creationChoiceOptionId("horde_breaker") }],
          },
        ],
      }),
    ).toEqual([
      {
        kind: "selectedClassChoice",
        selectedFromUnitId: "ranger_hunters_prey",
        unitId: "ranger_hunters_prey",
        selectedOption: {
          kind: "huntersPrey",
          selection: "nearbyDifferentTargetSameWeaponAttack",
        },
      },
    ]);
    expect(
      finalizedClassChoiceFeatures({
        ...base,
        choices: [
          {
            kind: "unitChoice",
            source: unitSource(
              authoredUnitId("ranger_hunters_prey"),
              HUNTERS_PREY_CHOICE_KEY,
            ),
            options: [{ optionId: creationChoiceOptionId("colossus_slayer") }],
          },
        ],
      }),
    ).toEqual([
      {
        kind: "selectedClassChoice",
        selectedFromUnitId: "ranger_hunters_prey",
        unitId: "ranger_hunters_prey",
        selectedOption: {
          kind: "huntersPrey",
          selection: "woundedTargetWeaponDamage",
        },
      },
    ]);
    expect(
      finalizedClassChoiceFeatures({
        ...base,
        choices: [
          {
            kind: "unitChoice",
            source: unitSource(
              authoredUnitId("sorcerer_metamagic"),
              SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
            ),
            options: [
              { optionId: creationChoiceOptionId("synthetic_invalid_option") },
            ],
          },
        ],
      }),
    ).toEqual([]);
  });

  test("distinguishes incomplete drafts at the finalization projection boundary", () => {
    expect(
      finalizedSelections({
        draftId: characterDraftId("draft:incomplete-finalization-boundary"),
        revision: draftRevision(0),
        selections: { choices: [] },
      }),
    ).toBeUndefined();
  });

  test("omits unavailable and unreadable derived Unit references", () => {
    const refsFor = (
      unitId: ReturnType<typeof authoredUnitId>,
      includeBookOfShadows = false,
    ): readonly string[] =>
      characterBuildUnitRefs(
        {
          progression: {
            startingClass: classUnitId(unitId),
            advancements: [],
          },
          background: unitId,
          species: unitId,
          features: [],
          magicInitiateSpellAccesses: [],
          equipment: {
            startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
            owned: [],
            loadout: {},
          },
          spellcasting: {
            sources: [
              {
                sourceUnitId: authoredUnitId("synthetic_spellcasting_source"),
                spellcastingAbility: "int",
                cantrips: [],
                spellbook: [],
                preparedSpells: [],
                spellcastingFocuses: [],
                ...(includeBookOfShadows
                  ? {
                      bookOfShadows: {
                        tag: "bookOfShadows",
                        cantrips: [
                          authoredUnitId("synthetic_cantrip_one"),
                          authoredUnitId("synthetic_cantrip_two"),
                          authoredUnitId("synthetic_cantrip_three"),
                        ],
                        ritualSpells: [
                          authoredUnitId("synthetic_ritual_one"),
                          authoredUnitId("synthetic_ritual_two"),
                        ],
                        spellcastingFocus: "book_of_shadows",
                      },
                    }
                  : {}),
              },
            ],
            slotPools: {},
          },
        },
        unitLibrary,
      ).map((ref) => ref.unitId);

    expect(refsFor(authoredUnitId("synthetic_unknown_unit"))).toEqual([
      "synthetic_unknown_unit",
      "synthetic_spellcasting_source",
    ]);
    expect(refsFor(authoredUnitId("weapon_longsword"))).toEqual([
      "weapon_longsword",
      "synthetic_spellcasting_source",
    ]);
    expect(refsFor(authoredUnitId("synthetic_unknown_unit"), true)).toEqual([
      "synthetic_unknown_unit",
      "synthetic_spellcasting_source",
      "synthetic_cantrip_one",
      "synthetic_cantrip_two",
      "synthetic_cantrip_three",
      "synthetic_ritual_one",
      "synthetic_ritual_two",
    ]);
  });

  test("rejects finalization support checks with missing or unreadable owners", () => {
    const unsupportedSelections = [
      selectionsWithStartingClass(
        classUnitId(authoredUnitId("synthetic_unknown_class")),
      ),
      selectionsWithStartingClass(
        classUnitId(authoredUnitId("weapon_longsword")),
      ),
      {
        ...selectionsWithStartingClass(
          classUnitId(authoredUnitId("class_fighter")),
        ),
        background: authoredUnitId("synthetic_unknown_background"),
      },
      {
        ...selectionsWithStartingClass(
          classUnitId(authoredUnitId("class_fighter")),
        ),
        background: authoredUnitId("weapon_longsword"),
      },
      {
        ...selectionsWithStartingClass(
          classUnitId(authoredUnitId("class_fighter")),
        ),
        progression: {
          startingClass: classUnitId(authoredUnitId("class_fighter")),
          advancements: [
            {
              classUnitId: classUnitId(
                authoredUnitId("synthetic_unknown_class"),
              ),
              hitPointRule: { tag: "fixedHigherLevelGain" },
            },
          ],
        },
      },
    ] as const satisfies readonly FinalizedCharacterSelections[];

    for (const selections of unsupportedSelections) {
      expect(allFinalizedChoicesSupported(selections, unitLibrary)).toBe(false);
    }
  });

  test("accumulates starting-equipment owner failures independently", () => {
    const bothUnknown = selectionsWithStartingClass(
      classUnitId(authoredUnitId("synthetic_unknown_class")),
    );
    expect(
      finalizedBuildEquipment(
        {
          ...bothUnknown,
          background: authoredUnitId("synthetic_unknown_background"),
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [
        { cause: { tag: "unknownUnit", role: "class" } },
        { cause: { tag: "unknownUnit", role: "background" } },
      ],
    });

    expect(finalizedBuildEquipment(bothUnknown, unitLibrary)).toMatchObject({
      _tag: "Failure",
      failure: [{ cause: { tag: "unknownUnit", role: "class" } }],
    });

    const fighter = selectionsWithStartingClass(
      classUnitId(authoredUnitId("class_fighter")),
    );
    expect(
      finalizedBuildEquipment(
        {
          ...fighter,
          background: authoredUnitId("synthetic_unknown_background"),
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: [{ cause: { tag: "unknownUnit", role: "background" } }],
    });

    expect(finalizedBuildEquipment(fighter, unitLibrary)).toMatchObject({
      _tag: "Success",
      success: { startingEquipmentCurrencyRemainderCp: 0 },
    });
  });

  test("retains a chosen acquisition option only when the battle runs its mechanics", () => {
    const divineOrderId = authoredUnitId("cleric_divine_order");
    const divineOrder = unitLibrary.requireUnit(divineOrderId);
    if (
      divineOrder.kind !== "class_feature" ||
      divineOrder.mechanics.family !== "class_feature_acquisition_choice"
    ) {
      throw new Error("Divine Order must be an acquisition choice.");
    }
    const [protector] = divineOrder.mechanics.options;
    const chosenFeature = {
      ...divineOrder,
      provenance: {
        kind: "synthetic-test",
        section: "synthetic acquisition option retention boundary",
      },
      mechanics: {
        ...divineOrder.mechanics,
        options: [
          protector,
          {
            id: "synthetic_strike",
            displayName: "Synthetic Strike",
            mechanics: {
              family: "on_hit_trigger",
              trigger: {
                kind: "attack_outcome",
                on: "attack_hit",
                filter: {
                  anyOf: [
                    {
                      attackSource: "weapon",
                      target: "creature",
                      turn: "your_turn",
                    },
                  ],
                },
              },
              optional: true,
              usageLimit: { kind: "once_per_turn" },
              effect: {
                kind: "add_attack_damage_dice",
                damageType: {
                  kind: "choose_one_from",
                  options: ["necrotic", "radiant"],
                },
                dice: {
                  kind: "class_level_table",
                  dieSize: 8,
                  dice: [{ atLevel: 1, count: 1 }],
                },
              },
            },
          },
        ],
      },
    } satisfies UnitRecord;
    const catalog: UnitCatalog = {
      getUnit: (id) =>
        id === divineOrderId
          ? Option.some(chosenFeature)
          : unitLibrary.getUnit(id),
      listUnits: () => unitLibrary.listUnits(),
      requireUnit: (id) =>
        id === divineOrderId ? chosenFeature : unitLibrary.requireUnit(id),
    };
    const selection = (optionId: string) =>
      [
        {
          kind: "unitChoice",
          source: unitSource(
            divineOrderId,
            "divine_order",
            characterClassLevel(1),
          ),
          options: [{ optionId: creationChoiceOptionId(optionId) }],
        },
      ] as const;

    expect(
      classFeatureAcquisitionOptionFeatures(
        selection("synthetic_strike"),
        catalog,
      ),
    ).toEqual([
      {
        kind: "selectedClassChoice",
        unitId: divineOrderId,
        selectedFromUnitId: divineOrderId,
        selectedFromGrantLevel: 1,
        selectedOption: {
          kind: "classFeatureOption",
          optionId: "synthetic_strike",
        },
      },
    ]);
    expect(
      classFeatureAcquisitionOptionFeatures(selection(protector.id), catalog),
    ).toEqual([]);
  });
});
