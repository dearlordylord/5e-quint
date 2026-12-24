import { test } from "vitest";

import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Cleric 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(clericLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // SRD 5.2.1 Cleric table: 3 Channel Divinity uses at 9 and 10
      // (classes.md:1975-2006). Divine Intervention, from 10, is once per
      // Long Rest (classes.md:2249).
      9: { cleric_channel_divinity: 3 },
      10: { cleric_channel_divinity: 3, cleric_divine_intervention: 1 },
    },
  });
});
