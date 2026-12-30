import { test } from "vitest";

import { sorcererLevelPathScenario } from "../../character-creation-runtime/src/sorcerer-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Sorcerer 9 and 10 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(sorcererLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      9: {
        sorcerer_font_of_magic: 9,
        sorcerer_innate_sorcery: 2,
        "sorcerer_sorcerous_restoration:recovery": 1,
      },
      10: {
        sorcerer_font_of_magic: 10,
        sorcerer_innate_sorcery: 2,
        "sorcerer_sorcerous_restoration:recovery": 1,
      },
    },
  });
});
