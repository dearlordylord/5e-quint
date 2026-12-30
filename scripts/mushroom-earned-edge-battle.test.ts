import { characterClassLevel } from "../packages/shared/src/game-facts.ts";
import {
  buildUnitCatalog,
  installedUnitFactsView,
  srdUnitCollection,
} from "../packages/surface/src/surface/unit-catalog.ts";
import { installSrdSurface } from "../packages/surface/src/surface/catalog-install.ts";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  characterId,
  combatantId,
  initiativeScore,
} from "../packages/battle-runtime/src/identity.ts";
import { battleCreatureInitFromCharacterBuild } from "../packages/character-battle-runtime/src/battle-creature-init.ts";
import { classLevelPathCreationPreferences } from "../packages/character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  characterBuildFeatureUnitIds,
  finalizeCharacterDraft,
} from "../packages/character-creation-runtime/src/finalization.ts";
import { rogueLevelPathScenario } from "../packages/character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "../packages/character-creation-runtime/src/support-gates.ts";
import {
  completeCreationDraftWithFill,
  manifestFixtureOptionIds,
  supportedFillForHole,
} from "../packages/character-creation-runtime/src/supported-progression-fill.test-support.ts";
import srdPublication from "../packages/surface/publication/srd-surface.json";
import {
  admitCollectionUnit,
  canonicalAdmission,
  clone,
  collection,
  edge,
  reef,
  rogue,
} from "./mushroom-static-installation.test-support.ts";

// The default Creation profile refuses the Reef class. Only this test's
// profile opens its first level.
const fixtureSupportProfile = {
  ...CHARACTER_CREATION_SUPPORT_PROFILE,
  progressionCapabilities: {
    classLevelFrontiers: [
      ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities
        .classLevelFrontiers,
      { classUnitId: reef, throughClassLevel: characterClassLevel(1) },
    ],
  },
};

function createdReefRogue() {
  const installation = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
    mushroom: collection("unearned"),
    admitCollectionUnit,
  });
  if (installation.tag === "rejected")
    throw new Error(JSON.stringify(installation.issues));
  const unitLibrary = installedUnitFactsView(installation.catalog.unitCatalog);
  const scenario = {
    ...rogueLevelPathScenario,
    classUnitId: reef,
    levels: {
      ...rogueLevelPathScenario.levels,
      8: {
        choices: rogueLevelPathScenario.levels[8].choices.map((choice) =>
          choice.unitId === rogue ? { ...choice, unitId: reef } : choice,
        ),
      },
    },
  };
  const draft = completeCreationDraftWithFill({
    draftId: "draft:reef-rogue-battle",
    unitLibrary,
    supportProfile: fixtureSupportProfile,
    fillForHole: (hole) =>
      supportedFillForHole({
        hole,
        classPath: [reef],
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
    supportProfile: fixtureSupportProfile,
  });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  return { build: result.build, unitLibrary };
}

function battleInput(build: ReturnType<typeof createdReefRogue>["build"]) {
  return {
    build,
    combatantId: combatantId("combatant:reef-rogue"),
    characterId: characterId("character:reef-rogue"),
    displayName: "Reef Rogue",
    initiative: initiativeScore(20),
    resourceExpenditures: [],
    ammunitionStocks: [],
  };
}

test("Creation earns Edge and leaves the installed clone unearned", () => {
  const { build, unitLibrary } = createdReefRogue();
  const features = characterBuildFeatureUnitIds(build, unitLibrary);

  expect(unitLibrary.requireUnit(clone).kind).toBe("class_feature");
  expect(features).toContain(edge);
  expect(features).not.toContain(clone);
});

test("Character Battle knows no collection class in the catalog it accepts", () => {
  const { build } = createdReefRogue();
  const srdCatalog = buildUnitCatalog({ collections: [srdUnitCollection] });
  if (srdCatalog.tag === "invalid") throw new Error("SRD catalog must build");

  const refused = battleCreatureInitFromCharacterBuild({
    ...battleInput(build),
    unitLibrary: srdCatalog.catalog,
  });

  if (Result.isSuccess(refused)) throw new Error("Expected a refusal");
  expect(refused.failure).toMatchObject({
    tag: "battleCreatureInitIssue",
    reason: "characterBuildProjection",
    phase: "hitPoints",
    cause: "unknownUnit",
    unitId: reef,
  });
});

test("Character Battle does not accept the installed facts a collection class was created from", () => {
  const { build, unitLibrary } = createdReefRogue();

  expect(() =>
    battleCreatureInitFromCharacterBuild({
      ...battleInput(build),
      // @ts-expect-error Battle reads Units that carry provenance; a
      // collection record has none, and none may be invented for it.
      unitLibrary,
    }),
  ).toThrow(TypeError);
});
