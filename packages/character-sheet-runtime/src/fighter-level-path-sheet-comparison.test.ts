import { test } from "vitest";

import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Fighter 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(fighterLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // SRD 5.2 Fighter table. The sheet tracks Action Surge only; Second Wind
      // and Indomitable uses are not sheet resources yet (#1109).
      9: { fighter_action_surge: 1 },
      10: { fighter_action_surge: 1 },
    },
  });
});
