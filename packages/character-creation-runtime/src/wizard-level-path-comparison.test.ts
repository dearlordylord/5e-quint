import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceClassLevelPathBuild,
  classLevelSheetFacts,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { creationChoiceOptionId } from "./index.ts";
import { WIZARD_CANTRIP_CHOICE_KEY } from "./phase1-manifest.ts";
import { wizardLevelPathScenario } from "./wizard-level-path-scenario.test-support.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok")
  throw new Error("SRD Unit catalog test fixture must build successfully.");
const unitLibrary = catalog.catalog;

describe("Wizard 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(wizardLevelPathScenario, unitLibrary);
  });

  test("a level-10 cantrip the Wizard already knows is rejected, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    const levelNine = Result.getOrThrow(
      advanceClassLevelPathBuild(
        wizardLevelPathScenario,
        unitLibrary,
        createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 8),
        9,
      ),
    );
    const levelNineSnapshot = structuredClone(levelNine);
    const knownCantrip = {
      ...wizardLevelPathScenario,
      levelGain: (input) => {
        const gain = wizardLevelPathScenario.levelGain(input);
        const [first, ...rest] = gain.gainedChoices.map((choice) =>
          choice.kind === "unitChoice" &&
          choice.choiceKey === WIZARD_CANTRIP_CHOICE_KEY
            ? { ...choice, optionIds: [creationChoiceOptionId("fire_bolt")] }
            : choice,
        );
        return { ...gain, gainedChoices: [first, ...rest] };
      },
    } satisfies ClassLevelPathScenario;

    expect(
      advanceClassLevelPathBuild(knownCantrip, unitLibrary, levelNine, 10),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "invalidWizardSpellcastingGains",
        message: "Wizard cantrip gains must be distinct eligible new cantrips.",
      },
    });
    expect(levelNine).toEqual(levelNineSnapshot);

    const retried = Result.getOrThrow(
      advanceClassLevelPathBuild(
        wizardLevelPathScenario,
        unitLibrary,
        levelNine,
        10,
      ),
    );
    expect(classLevelSheetFacts(retried, unitLibrary)).toEqual(
      classLevelSheetFacts(
        createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 10),
        unitLibrary,
      ),
    );
  });
});
