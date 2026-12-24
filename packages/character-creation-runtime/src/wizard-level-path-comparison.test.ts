import { describe, test } from "vitest";

import {
  classChoice,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import { WIZARD_CANTRIP_CHOICE_KEY } from "./phase1-manifest.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "./wizard-level-path-scenario.test-support.ts";

describe("Wizard 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(wizardLevelPathScenario, unitLibrary);
  });

  test("a level-10 cantrip the Wizard already knows is rejected, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(wizardLevelPathScenario, unitLibrary, {
      level: 10,
      decision: classChoice(
        wizardLevelPathScenario.classUnitId,
        WIZARD_CANTRIP_CHOICE_KEY,
      )(["fire_bolt"]),
      failure: {
        code: "invalidWizardSpellcastingGains",
        message: "Wizard cantrip gains must be distinct eligible new cantrips.",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });
});
