import { test } from "vitest";

import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { expectClassLevelSheetsAgree } from "./class-level-path-sheet-comparison.test-support.ts";
import { unitLibrary } from "./test-support.test-support.ts";

test("Fresh Warlock 9 and 10 sheets agree on proficiency, skill bonuses and resource maximums whether the build was created directly or advanced from 8", () => {
  expectClassLevelSheetsAgree(warlockLevelPathScenario, unitLibrary, {
    resourceMaximums: {
      // Contact Patron casts Contact Other Plane once per Long Rest
      // (classes.md:9010-9014). Dark One's Own Luck has as many uses as the
      // Charisma modifier, +3 here (classes.md:9782-9786).
      // Magical Cunning works once per Long Rest (classes.md:9000).
      9: {
        "warlock_contact_patron:contact_other_plane": 1,
        warlock_dark_ones_own_luck: 3,
        "warlock_magical_cunning:recovery": 1,
      },
      10: {
        "warlock_contact_patron:contact_other_plane": 1,
        warlock_dark_ones_own_luck: 3,
        "warlock_magical_cunning:recovery": 1,
      },
    },
    // A Fiend Warlock 10 sheet holds the damage type Fiendish Resilience
    // resists (classes.md:9788-9790).
    sheetInputs: { 10: { fiendishResilience: { damageType: "fire" } } },
  });
});
