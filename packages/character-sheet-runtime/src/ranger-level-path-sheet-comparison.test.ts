import { test } from "vitest";

import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Ranger 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(rangerLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // SRD 5.2 Favored Enemy column; Tireless is Wisdom 14 (+2) after the level-8 increase.
      9: { "ranger_favored_enemy:hunters_mark": 4 },
      10: { "ranger_favored_enemy:hunters_mark": 4, ranger_tireless: 2 },
    },
  });
});
