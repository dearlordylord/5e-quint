import { test } from "vitest";

import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Fighter 9, 10 and 11 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(fighterLevelPathScenario, unitLibrary, {
    comparedThrough: 11,
    resourceMaximums: {
      // SRD 5.2 Fighter table.
      9: {
        fighter_action_surge: 1,
        fighter_indomitable: 1,
        fighter_second_wind: 3,
      },
      10: {
        fighter_action_surge: 1,
        fighter_indomitable: 1,
        fighter_second_wind: 4,
      },
      11: {
        fighter_action_surge: 1,
        fighter_indomitable: 1,
        fighter_second_wind: 4,
      },
    },
  });
});
