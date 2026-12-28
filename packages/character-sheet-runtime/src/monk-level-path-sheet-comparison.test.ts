import { test } from "vitest";

import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Monk 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(monkLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // SRD 5.2 Monk Focus Points column; Wholeness of Body is Wisdom 15 (+2)
      // after the level-8 increase.
      9: {
        monk_monks_focus: 9,
        monk_wholeness_of_body: 2,
        "monk_uncanny_metabolism:recovery": 1,
      },
      10: {
        monk_monks_focus: 10,
        monk_wholeness_of_body: 2,
        "monk_uncanny_metabolism:recovery": 1,
      },
    },
  });
});
