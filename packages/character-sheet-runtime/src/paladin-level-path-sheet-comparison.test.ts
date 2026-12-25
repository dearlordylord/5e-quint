import { test } from "vitest";

import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Paladin 9 to 11 sheets agree on proficiency bonus and resource maximums whether created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(paladinLevelPathScenario, unitLibrary, {
    comparedThrough: 11,
    resourceMaximums: {
      // SRD 5.2.1 Paladin table: 2 Channel Divinity uses, 3 from level 11
      // ("You gain an additional use when you reach Paladin level 11"). Lay On Hands holds
      // five Hit Points per Paladin level. Paladin's Smite and Faithful Steed
      // each cast their spell once without a slot.
      9: {
        paladin_channel_divinity: 2,
        paladin_lay_on_hands: 45,
        "paladin_faithful_steed:find_steed": 1,
        "paladin_paladins_smite:divine_smite": 1,
      },
      10: {
        paladin_channel_divinity: 2,
        paladin_lay_on_hands: 50,
        "paladin_faithful_steed:find_steed": 1,
        "paladin_paladins_smite:divine_smite": 1,
      },
      11: {
        paladin_channel_divinity: 3,
        paladin_lay_on_hands: 55,
        "paladin_faithful_steed:find_steed": 1,
        "paladin_paladins_smite:divine_smite": 1,
      },
    },
  });
});
