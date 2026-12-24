import { test } from "vitest";

import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Barbarian 9 and 10 sheets agree on proficiency bonus, skill bonuses and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(barbarianLevelPathScenario, unitLibrary, {
    // SRD 5.2 Barbarian table, Rages column.
    resourceMaximums: {
      9: { barbarian_rage: 4 },
      10: { barbarian_rage: 4 },
    },
  });
});
