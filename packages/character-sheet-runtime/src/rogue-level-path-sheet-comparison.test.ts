import { test } from "vitest";

import { rogueLevelPathScenario } from "../../character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Rogue 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(rogueLevelPathScenario, unitLibrary, {
    // SRD 5.2 Rogue features: no rest-limited use before Stroke of Luck (20).
    resourceMaximums: { 9: {}, 10: {} },
  });
});
