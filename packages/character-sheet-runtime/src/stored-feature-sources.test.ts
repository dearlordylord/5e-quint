import { Hp } from "@dnd/shared/types";
import { expect, test } from "vitest";

import { bardCreationAtLevel } from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import {
  characterSheetId,
  createFreshCharacterSheet,
  parseCharacterSheet,
  retainCharacterSheet,
} from "./index.ts";
import { requireSuccess, unitLibrary } from "./test-support.test-support.ts";

test("restoring a Bard derives source-scoped chosen spell access from creation", () => {
  const build = bardCreationAtLevel(6, unitLibrary).build;
  const sheet = requireSuccess(
    createFreshCharacterSheet({
      build,
      characterId: characterSheetId("character:retained-bard-spells"),
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
  const chosen = (candidate: typeof build) =>
    candidate.features.filter(
      ({ kind }) => kind === "selectedPreparedSpellAccess",
    );
  const save = requireSuccess(retainCharacterSheet({ sheet, unitLibrary }));
  expect(save.sheet.build).not.toHaveProperty("features");
  const restored = requireSuccess(
    parseCharacterSheet(JSON.parse(JSON.stringify(save)), unitLibrary),
  );
  expect(chosen(build)).not.toHaveLength(0);
  expect(chosen(restored.build)).toEqual(chosen(build));
});
