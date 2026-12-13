import { Result } from "effect";
import { expect, test } from "vitest";
import {
  creationHoleId,
  discoverCreationHoles,
  draftRevision,
  fillCreationHoles,
  parseCharacterDraft,
  type CreationFill,
} from "./index.ts";
import { draftFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";

function repeatedFeatRepairFixture() {
  const original = draftFor("fighter", 8);
  const choices = original.selections.choices;
  const firstIndex = choices.findIndex(
    (choice) =>
      choice.kind === "unitChoice" &&
      choice.source.unitId === "fighter_ability_score_improvement_l4" &&
      choice.source.choiceKey === "class_feature_feat_choice" &&
      choice.source.grantLevel === 8,
  );
  const selected = choices[firstIndex];
  if (selected?.kind !== "unitChoice") {
    throw new Error("Expected the Fighter's level 8 feat selection.");
  }

  const incomplete = { ...selected, options: [] };
  const missingUnitRefs = {
    ...selected,
    options: selected.options.map(({ optionId }) => ({ optionId })),
  };
  const submitted = {
    ...original,
    selections: {
      ...original.selections,
      choices: [
        ...choices.slice(0, firstIndex),
        incomplete,
        ...choices.slice(firstIndex + 1, firstIndex + 2),
        missingUnitRefs,
        ...choices.slice(firstIndex + 2),
        incomplete,
      ],
    },
  };
  const draft = Result.getOrThrow(parseCharacterDraft(submitted));
  const hole = discoverCreationHoles({ draft, unitLibrary }).find(
    (candidate) =>
      candidate.kind === "choice" &&
      candidate.source.tag === "unitChoice" &&
      candidate.source.unitId === selected.source.unitId &&
      candidate.source.choiceKey === selected.source.choiceKey &&
      candidate.source.grantLevel === selected.source.grantLevel,
  );
  if (hole === undefined) {
    throw new Error("Expected discovery to offer the incomplete choice again.");
  }
  const repair = {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: selected.options.map(({ optionId }) => optionId),
  } satisfies CreationFill;
  return { draft, original, repair, submitted };
}

test("replaces all incomplete selections for just one Unit choice occurrence", () => {
  const { draft, original, repair, submitted } = repeatedFeatRepairFixture();
  const result = fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [repair],
  });

  expect(result.tag).toBe("accepted");
  expect(result.draft).toEqual({
    ...original,
    revision: draft.revision + 1,
  });
  expect(result.holes.map(({ holeId }) => holeId)).not.toContain(repair.holeId);
  expect(result.finalization.tag).toBe("ready");
  expect(draft).toEqual(submitted);
});

test("preserves the parsed draft when a batch containing a valid repair is rejected", () => {
  const { draft, repair, submitted } = repeatedFeatRepairFixture();
  const invalidFill = {
    ...repair,
    holeId: creationHoleId("cc:draft:draft.alignment"),
  };
  const input = { draft, unitLibrary, expectedRevision: draft.revision };

  const invalid = fillCreationHoles({ ...input, fills: [repair, invalidFill] });
  expect(invalid).toMatchObject({
    tag: "rejected",
    issues: [{ code: "unknownHole", fillIndex: 1 }],
  });
  expect(invalid.draft).toBe(draft);

  const stale = fillCreationHoles({
    ...input,
    expectedRevision: draftRevision(draft.revision - 1),
    fills: [repair],
  });
  expect(stale).toMatchObject({
    tag: "rejected",
    issues: [{ code: "staleRevision" }],
  });
  expect(stale.draft).toBe(draft);
  expect(draft).toEqual(submitted);
});

test("rejects a noncanonical grant level when parsing a Unit choice source", () => {
  expect(
    parseCharacterDraft({
      draftId: "draft:noncanonical-grant-level",
      revision: 0,
      selections: {
        choices: [
          {
            kind: "unitChoice",
            source: {
              tag: "unitChoice",
              unitId: "fighter_ability_score_improvement_l4",
              choiceKey: "class_feature_feat_choice",
              grantLevel: "8",
            },
            options: [],
          },
        ],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { path: "$.selections.choices[0].source.grantLevel" },
  });
});
