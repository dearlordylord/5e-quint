import { characterClassLevel } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  parseCharacterDraft,
  type CharacterChoiceSelection,
  type CreationFill,
} from "./index.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok") throw new Error("Expected the SRD Unit catalog.");
const unitLibrary = catalog.catalog;

const partialCantrips = {
  kind: "unitChoice",
  source: {
    tag: "unitChoice",
    unitId: "class_bard",
    choiceKey: "class_cantrip_choices",
  },
  options: [{ optionId: "minor_illusion" }],
};
const sorcererCantrips = {
  ...partialCantrips,
  source: { ...partialCantrips.source, unitId: "class_sorcerer" },
};
const bardSkills = {
  ...partialCantrips,
  source: {
    ...partialCantrips.source,
    choiceKey: "class_skill_proficiency_choice",
  },
  options: [{ optionId: "perception" }],
};
const loadout = {
  kind: "loadout",
  source: { tag: "loadout", equipmentUnitId: "weapon_dagger", slot: "weapon" },
  options: [{ optionId: "weapon_dagger" }],
};
const replacementCantrips = ["vicious_mockery", "mage_hand"];

function replacementFixture() {
  const draft = Result.getOrThrow(
    parseCharacterDraft({
      draftId: "draft:unit-choice-replacement",
      revision: 5,
      selections: {
        progression: { startingClass: "class_bard", advancements: [] },
        choices: [
          sorcererCantrips,
          partialCantrips,
          bardSkills,
          { ...partialCantrips, options: [] },
          partialCantrips,
          loadout,
        ],
      },
    }),
  );
  const holes = discoverCreationHoles({ draft, unitLibrary });
  const hole = holes.find(
    ({ source }) =>
      source.tag === "unitChoice" &&
      source.unitId === partialCantrips.source.unitId &&
      source.choiceKey === partialCantrips.source.choiceKey,
  );
  if (hole?.kind !== "choice" || hole.source.tag !== "unitChoice") {
    throw new Error(
      "Expected discovery to reopen the incomplete cantrip choice.",
    );
  }
  const fill = {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: replacementCantrips.map(creationChoiceOptionId),
  } satisfies CreationFill;
  return { draft, holes, source: hole.source, fill };
}

test("repairs a Unit choice at its first position and preserves other selections in order", () => {
  const { draft: parsedDraft, source, fill } = replacementFixture();
  const otherGrant = {
    kind: "unitChoice",
    source: { ...source, grantLevel: characterClassLevel(4) },
    options: [],
  } satisfies CharacterChoiceSelection;
  const draft = {
    ...parsedDraft,
    selections: {
      ...parsedDraft.selections,
      choices: [...parsedDraft.selections.choices, otherGrant],
    },
  };
  const before = structuredClone(draft);

  const result = fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [fill],
  });

  expect(result.tag).toBe("accepted");
  expect(result.draft).toEqual({
    ...before,
    revision: before.revision + 1,
    selections: {
      ...before.selections,
      choices: [
        sorcererCantrips,
        {
          kind: "unitChoice",
          source,
          options: replacementCantrips.map((spellId) => ({
            optionId: spellId,
            unitRef: { unitId: spellId },
          })),
        },
        bardSkills,
        loadout,
        otherGrant,
      ],
    },
  });
  expect(result.holes.map(({ holeId }) => holeId)).not.toContain(fill.holeId);
  expect(draft).toEqual(before);
});

test("a rejected batch leaves all incomplete selections and the draft revision intact", () => {
  const { draft, holes, fill } = replacementFixture();
  const before = structuredClone(draft);

  const result = fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [fill, fill],
  });

  expect(result).toMatchObject({
    tag: "rejected",
    issues: [{ code: "duplicateFill", fillIndex: 1, holeId: fill.holeId }],
  });
  expect(result.draft).toBe(draft);
  expect(result.holes).toEqual(holes);
  expect(draft).toEqual(before);
});
