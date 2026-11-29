import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  characterBuildSpeciesLineageTraitProjection,
  characterBuildSpeciesTraitSpellGrants,
  classUnitId,
} from "./index.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("The SRD Unit catalog lineage fixture must compose.");
}
const unitLibrary = catalogResult.catalog;

const selectedLineage = {
  speciesLineage: {
    kind: "speciesLineage",
    lineageId: "forest_gnome",
    spellcastingAbility: "int",
  },
} as const;

describe("Gnomish Lineage projection boundaries", () => {
  test("distinguishes absent lineage facts from a selected lineage", () => {
    expect(
      characterBuildSpeciesLineageTraitProjection({
        build: { species: authoredUnitId("species_orc") },
        unitLibrary,
      }),
    ).toEqual(Result.succeed(undefined));

    expect(
      characterBuildSpeciesLineageTraitProjection({
        build: {
          species: authoredUnitId("species_gnome"),
          speciesChoiceFacts: selectedLineage,
        },
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Success",
      success: {
        traitUnitId: "species_gnome_gnomish_lineage",
        spellcastingAbility: "int",
        option: { id: "forest_gnome" },
      },
    });
  });

  test("reports missing, unreadable, and lineage-less selected species", () => {
    const speciesCases = [
      {
        species: authoredUnitId("synthetic_unknown"),
        message: "installed species Unit",
      },
      {
        species: authoredUnitId("weapon_longsword"),
        message: "readable species Unit",
      },
      {
        species: authoredUnitId("species_orc"),
        message: "one species lineage choice trait Unit",
      },
    ] as const;

    for (const { species, message } of speciesCases) {
      expect(
        characterBuildSpeciesLineageTraitProjection({
          build: { species, speciesChoiceFacts: selectedLineage },
          unitLibrary,
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "speciesLineageTraitProjectionIssue",
          message: expect.stringContaining(message),
        },
      });
    }
  });

  test("reports a selected species whose lineage trait Unit is unavailable", () => {
    const missingLineageTraitCatalog = {
      getUnit: (unitId: string) =>
        unitId === authoredUnitId("species_gnome_gnomish_lineage")
          ? Option.none()
          : unitLibrary.getUnit(unitId),
      listUnits: () =>
        unitLibrary
          .listUnits()
          .filter(
            (unit) =>
              unit.id !== authoredUnitId("species_gnome_gnomish_lineage"),
          ),
      requireUnit: (unitId: string) => {
        if (unitId === authoredUnitId("species_gnome_gnomish_lineage")) {
          throw new Error("The lineage trait fixture is deliberately absent.");
        }
        return unitLibrary.requireUnit(unitId);
      },
    };

    expect(
      characterBuildSpeciesLineageTraitProjection({
        build: {
          species: authoredUnitId("species_gnome"),
          speciesChoiceFacts: selectedLineage,
        },
        unitLibrary: missingLineageTraitCatalog,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "speciesLineageTraitProjectionIssue",
        message:
          "Selected species lineage requires one species lineage choice trait Unit.",
      },
    });
  });
});

/** A Fighter progression of `level` character levels. */
function fighterProgression(level: number) {
  const fighter = classUnitId(authoredUnitId("class_fighter"));
  return {
    startingClass: fighter,
    advancements: Array.from({ length: level - 1 }, () => ({
      classUnitId: fighter,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
      constitutionModifierAtGain: 0,
    })),
  };
}

describe("species trait spell grants", () => {
  const infernalTiefling = (level: number) =>
    characterBuildSpeciesTraitSpellGrants({
      build: {
        species: authoredUnitId("species_tiefling"),
        speciesChoiceFacts: {
          speciesLineage: {
            kind: "speciesLineage",
            lineageId: "infernal",
            spellcastingAbility: "cha",
          },
        },
        progression: fighterProgression(level),
      },
      unitLibrary,
    });
  const legacy = authoredUnitId("species_tiefling_fiendish_legacy");
  const presence = authoredUnitId("species_tiefling_otherworldly_presence");
  const cantrips = [
    {
      sourceUnitId: legacy,
      spellId: "fire_bolt",
      spellcastingAbility: "cha",
      preparation: "learnedCantrip",
    },
    {
      sourceUnitId: presence,
      spellId: "thaumaturgy",
      spellcastingAbility: "cha",
      preparation: "learnedCantrip",
    },
  ];
  const tierSpell = (spellId: string) => ({
    sourceUnitId: legacy,
    spellId,
    spellcastingAbility: "cha",
    preparation: "alwaysPrepared",
    freeCasts: { count: 1, resetCadence: "long_rest" },
  });

  test("grants a lineage's tier spells from their character level", () => {
    expect(infernalTiefling(2)).toEqual(Result.succeed(cantrips));
    expect(infernalTiefling(3)).toEqual(
      Result.succeed([cantrips[0], tierSpell("hellish_rebuke"), cantrips[1]]),
    );
    expect(infernalTiefling(5)).toEqual(
      Result.succeed([
        cantrips[0],
        tierSpell("hellish_rebuke"),
        tierSpell("darkness"),
        cantrips[1],
      ]),
    );
  });

  test("counts a Forest Gnome's free casts by Proficiency Bonus", () => {
    expect(
      characterBuildSpeciesTraitSpellGrants({
        build: {
          species: authoredUnitId("species_gnome"),
          speciesChoiceFacts: selectedLineage,
          progression: fighterProgression(1),
        },
        unitLibrary,
      }),
    ).toEqual(
      Result.succeed([
        {
          sourceUnitId: "species_gnome_gnomish_lineage",
          spellId: "minor_illusion",
          spellcastingAbility: "int",
          preparation: "learnedCantrip",
        },
        {
          sourceUnitId: "species_gnome_gnomish_lineage",
          spellId: "speak_with_animals",
          spellcastingAbility: "int",
          preparation: "alwaysPrepared",
          freeCasts: {
            count: { kind: "proficiency_bonus" },
            resetCadence: "long_rest",
          },
        },
      ]),
    );
  });

  test("reports a lineage fact on a species without a lineage", () => {
    expect(
      characterBuildSpeciesTraitSpellGrants({
        build: {
          species: authoredUnitId("species_orc"),
          speciesChoiceFacts: selectedLineage,
          progression: fighterProgression(1),
        },
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { tag: "speciesLineageTraitProjectionIssue" },
    });
  });

  test("grants nothing to a species without a lineage", () => {
    expect(
      characterBuildSpeciesTraitSpellGrants({
        build: {
          species: authoredUnitId("species_orc"),
          progression: fighterProgression(1),
        },
        unitLibrary,
      }),
    ).toEqual(Result.succeed([]));
  });
});
