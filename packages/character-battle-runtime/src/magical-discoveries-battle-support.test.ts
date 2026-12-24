import { expect, test } from "vitest";

import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { characterBuildClassSpellBattleSupport } from "./index.ts";
import { unitLibrary } from "./sdk-integration.test-support.ts";

// classes.md, College of Lore, "Magical Discoveries": the Bard always has the
// two chosen spells prepared, here Bless and Shield.
test("the sheet says that a battle doesn't offer a Bard's Magical Discoveries", () => {
  const build = createClassLevelPathBuild(
    bardLevelPathScenario,
    unitLibrary,
    10,
  );
  const notOffered = {
    tag: "notBattleOwned",
    reason: { kind: "noMatchingBattleProcedure" },
  };
  expect(
    characterBuildClassSpellBattleSupport({ build, unitLibrary }).filter(
      ({ spellId }) => ["bless", "shield"].includes(spellId),
    ),
  ).toEqual([
    { spellId: "bless", admission: notOffered },
    { spellId: "shield", admission: notOffered },
  ]);
});
