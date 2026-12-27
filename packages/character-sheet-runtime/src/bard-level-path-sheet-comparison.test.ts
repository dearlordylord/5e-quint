import { test } from "vitest";

import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Bard 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(bardLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // SRD 5.2 Bardic Inspiration: Charisma 17 (+3) after the level-4 increase.
      9: { bard_bardic_inspiration: 3 },
      10: { bard_bardic_inspiration: 3 },
    },
  });
});
