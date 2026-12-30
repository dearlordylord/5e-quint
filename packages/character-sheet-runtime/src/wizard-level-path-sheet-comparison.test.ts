import { test } from "vitest";

import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Wizard 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(wizardLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      9: { "wizard_arcane_recovery:recovery": 1 },
      10: { "wizard_arcane_recovery:recovery": 1 },
    },
  });
});
