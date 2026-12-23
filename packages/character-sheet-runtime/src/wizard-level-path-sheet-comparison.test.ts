import { test } from "vitest";

import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Wizard 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(wizardLevelPathScenario, unitLibrary, {
    // The SRD 5.2 Wizard table has no uses column, and the sheet tracks no
    // counted Wizard resource at these levels.
    resourceMaximums: { 9: {}, 10: {} },
  });
});
