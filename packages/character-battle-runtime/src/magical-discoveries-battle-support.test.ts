import { expect, test } from "vitest";

import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { characterBuildClassSpellBattleSupport } from "./index.ts";
import { unitLibrary } from "./sdk-integration.test-support.ts";

// classes.md, College of Lore, "Magical Discoveries": the Bard always has the
// two chosen spells prepared, here Bless and Shield.
test("the sheet reports battle support for a Bard's selected Magical Discoveries", () => {
  const build = createClassLevelPathBuild(
    bardLevelPathScenario,
    unitLibrary,
    10,
  );
  expect(
    characterBuildClassSpellBattleSupport({ build, unitLibrary }).filter(
      ({ spellId }) => ["bless", "shield"].includes(spellId),
    ),
  ).toEqual([
    { spellId: "bless", admission: { tag: "admitted" } },
    { spellId: "shield", admission: { tag: "admitted" } },
  ]);
});
