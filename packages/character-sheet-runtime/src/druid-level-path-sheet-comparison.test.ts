import { test } from "vitest";

import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

const DRUID_SHEET = {
  druidCircleLand: { land: "temperate" },
  druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
} as const;

test("Druid 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(druidLevelPathScenario, unitLibrary, {
    sheetInputs: { 9: DRUID_SHEET, 10: DRUID_SHEET },
    resourceMaximums: {
      // SRD 5.2.1 Druid table: 3 Wild Shape uses at 9 and 10
      // (classes.md:3264, 3283). Natural Recovery casts a Circle spell without
      // a slot once per Long Rest (classes.md:4538), and separately recovers
      // Spell Slots once per Long Rest (classes.md:4540).
      9: {
        druid_wild_shape: 3,
        druid_natural_recovery: 1,
        "druid_natural_recovery:recovery": 1,
      },
      10: {
        druid_wild_shape: 3,
        druid_natural_recovery: 1,
        "druid_natural_recovery:recovery": 1,
      },
    },
  });
});
