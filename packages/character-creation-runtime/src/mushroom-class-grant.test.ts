import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { decodeMushroomCollections } from "@dnd/surface/surface/mushroom-collections";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  installedUnitFactsView,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { expect, test } from "vitest";
import rogueInput from "../../surface/content/class_rogue.json";
import publication from "../../surface/fixtures/hit-dice-relation.surface.json";
import { classLevelPathCreationPreferences } from "./class-level-path-comparison.test-support.ts";
import { createCharacterDraft } from "./draft.ts";
import { fillCreationHoles } from "./fill-reducer.ts";
import {
  characterBuildFeatureUnitIds,
  finalizeCharacterDraft,
} from "./finalization.ts";
import { rogueLevelPathScenario } from "./rogue-level-path-scenario.test-support.ts";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "./support-gates.ts";
import {
  completeCreationDraftWithFill,
  manifestFixtureOptionIds,
  progressionFill,
  supportedFillForHole,
} from "./supported-progression-fill.test-support.ts";

const reefRogue = unitId("synthetic_reef_rogue");
const rogue = unitId("class_rogue");
const edge = unitId("synthetic_reef_edge");
const followup = unitId("synthetic_reef_followup");
const plainEdge = unitId("synthetic_plain_edge");

function install() {
  const { provenance: _provenance, ...classFacts } = rogueInput;
  const mushroom = Result.getOrThrow(
    decodeMushroomCollections({
      ...publication,
      unitCollection: {
        ...publication.unitCollection,
        units: [
          ...publication.unitCollection.units,
          {
            ...classFacts,
            id: reefRogue,
            name: "Reef Rogue",
            featureGrants: rogueInput.featureGrants.map((grant) => {
              if (grant.unitId === "rogue_sneak_attack")
                return { ...grant, unitId: edge };
              if (grant.unitId === "rogue_cunning_strike")
                return { ...grant, unitId: followup };
              return grant;
            }),
          },
        ],
      },
    }),
  );
  const result = buildUnitCatalog({
    collections: [srdUnitCollection],
    statBlockCollections: [srdStatBlockCollection],
    mushroom,
  });
  if (result.tag !== "ok") throw new Error(JSON.stringify(result.issues));
  return {
    installed: result.catalog,
    unitLibrary: installedUnitFactsView(result.catalog),
  };
}

test("the default progression profile refuses the installed Reef class", () => {
  const { installed, unitLibrary } = install();
  const classEntry = installed.requireUnit(reefRogue);
  expect(classEntry.owner).toBe("mushroom-playbook");
  expect(unitLibrary.requireUnit(reefRogue)).toBe(classEntry.record);
  expect(installed.requireUnit(rogue).record).toHaveProperty("provenance");
  expect(unitLibrary.requireUnit(rogue)).not.toHaveProperty("provenance");

  const draft = createCharacterDraft({});
  const result = fillCreationHoles({
    draft,
    expectedRevision: draft.revision,
    fills: [progressionFill([reefRogue])],
    unitLibrary,
  });
  expect(result).toMatchObject({
    tag: "rejected",
    issues: [{ code: "unsupportedClassPath" }],
  });
  expect(result.draft).toBe(draft);
});

test("a fixture-only frontier lets the class earn the declared Reef grants", () => {
  const { unitLibrary } = install();
  const fixtureSupportProfile = {
    ...CHARACTER_CREATION_SUPPORT_PROFILE,
    progressionCapabilities: {
      classLevelFrontiers: [
        ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities
          .classLevelFrontiers,
        { classUnitId: reefRogue, throughClassLevel: characterClassLevel(5) },
      ],
    },
  };
  const earned = (classUnitId: typeof reefRogue, level: number) => {
    const supportProfile =
      classUnitId === reefRogue
        ? fixtureSupportProfile
        : CHARACTER_CREATION_SUPPORT_PROFILE;
    const scenario = {
      ...rogueLevelPathScenario,
      classUnitId,
      levels: {
        ...rogueLevelPathScenario.levels,
        8: {
          choices: rogueLevelPathScenario.levels[8].choices
            .filter((choice) => choice.grantLevel !== 8)
            .map((choice) =>
              choice.unitId === rogue
                ? { ...choice, unitId: classUnitId }
                : choice,
            ),
        },
      },
    };
    const draft = completeCreationDraftWithFill({
      draftId: `draft:${classUnitId}-${level}`,
      unitLibrary,
      supportProfile,
      fillForHole: (hole) =>
        supportedFillForHole({
          hole,
          classPath: [
            classUnitId,
            ...Array.from({ length: level - 1 }, () => classUnitId),
          ],
          preferredOptionIdsBySource: classLevelPathCreationPreferences(
            scenario,
            8,
          ),
          standardArrayAssignment: scenario.standardArrayAssignment,
          fixtureOptionIds: manifestFixtureOptionIds,
        }),
    });
    const result = finalizeCharacterDraft({
      draft,
      unitLibrary,
      supportProfile,
    });
    if (result.tag !== "ready") throw new Error(JSON.stringify(result));
    return characterBuildFeatureUnitIds(result.build, unitLibrary);
  };
  for (const level of [1, 4, 5]) {
    const features = earned(reefRogue, level);
    expect(features).toContain(edge);
    expect(features.includes(followup)).toBe(level === 5);
    expect(features).not.toContain(plainEdge);
    expect(features).not.toContain("rogue_sneak_attack");
    expect(features).not.toContain("rogue_cunning_strike");
  }
  const stockFeatures = earned(rogue, 5);
  expect(stockFeatures).toContain("rogue_sneak_attack");
  expect(stockFeatures).toContain("rogue_cunning_strike");
  for (const unit of [edge, followup, plainEdge]) {
    expect(stockFeatures).not.toContain(unit);
  }
});
