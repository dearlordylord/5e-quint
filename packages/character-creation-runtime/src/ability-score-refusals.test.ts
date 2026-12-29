import { describe, expect, test } from "vitest";
import { Result } from "effect";
import { abilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { abilityScoreFillIssues, fillCreationHoles } from "./fill-reducer.ts";
import { createCharacterDraft, discoverCreationHoles } from "./index.ts";
import { creationFillIndex, type CreationFill } from "./types.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok") throw new Error("Expected the SRD catalog.");
const unitLibrary = catalog.catalog;
const standard = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

function parsed(scores: typeof standard) {
  const result = abilityScoreAssignment(scores);
  if (Result.isFailure(result))
    throw new Error("Expected decodable ability scores.");
  return result.success;
}

const refusals = [
  {
    name: "over-budget point buy",
    method: "pointBuy",
    value: { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 },
    messages: ["Point-buy assignment costs 54 points; the limit is 27."],
  },
  {
    name: "both point-buy bounds",
    method: "pointBuy",
    value: { ...standard, str: 7, cha: 16 },
    messages: [
      "STR score 7 must be an integer from 8 to 15 for this generation method.",
      "CHA score 16 must be an integer from 8 to 15 for this generation method.",
    ],
  },
  {
    name: "missing and repeated standard-array values",
    method: "standardArray",
    value: { ...standard, dex: 15, con: 15 },
    messages: [
      "Standard array must use each of 15, 14, 13, 12, 10, 8 once. Missing values: 14, 13. Extra or repeated values: 15, 15.",
    ],
  },
] as const;

describe("ability score refusal and recovery", () => {
  for (const refusal of refusals) {
    test(refusal.name, () => {
      const draft = createCharacterDraft({ unitLibrary });
      const holes = discoverCreationHoles({ draft, unitLibrary });
      const hole = holes.find(
        (candidate) => candidate.kind === "abilityScores",
      );
      if (hole?.kind !== "abilityScores")
        throw new Error("Expected offered ability scores.");
      const fill: CreationFill = {
        kind: "abilityScores",
        holeId: hole.holeId,
        method: refusal.method,
        value: parsed(refusal.value),
      };
      const rejected = fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: [fill],
      });
      expect(rejected.tag).toBe("rejected");
      if (rejected.tag !== "rejected") throw new Error("Expected a refusal.");
      expect(rejected.issues).toEqual(
        refusal.messages.map((message) => ({
          tag: "illegalFill",
          code: "invalidAbilityScores",
          holeId: hole.holeId,
          fillIndex: creationFillIndex(0),
          message,
        })),
      );
      expect(rejected.draft).toEqual(draft);
      expect(rejected.holes).toEqual(holes);
      const corrected = fillCreationHoles({
        draft: rejected.draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: [{ ...fill, method: "standardArray", value: parsed(standard) }],
      });
      expect(corrected.tag).toBe("accepted");
      expect(corrected.draft.revision).toBe(draft.revision + 1);
    });
  }

  test("a refused assignment does not partially apply another valid fill in its batch", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const holes = discoverCreationHoles({ draft, unitLibrary });
    const ability = holes.find((hole) => hole.kind === "abilityScores");
    const progression = holes.find((hole) => hole.kind === "progression");
    if (
      ability?.kind !== "abilityScores" ||
      progression?.kind !== "progression"
    ) {
      throw new Error("Expected both initial creation choices.");
    }
    const [frontier] = progression.capabilities.classLevelFrontiers;
    if (frontier === undefined) throw new Error("Expected an offered class.");
    const rejected = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: [
        {
          kind: "progression",
          holeId: progression.holeId,
          classPath: [frontier.classUnitId],
        },
        {
          kind: "abilityScores",
          holeId: ability.holeId,
          method: "standardArray",
          value: parsed({ ...standard, dex: 15 }),
        },
      ],
    });
    expect(rejected.tag).toBe("rejected");
    if (rejected.tag !== "rejected")
      throw new Error("Expected an atomic refusal.");
    expect(rejected.issues).toMatchObject([
      { code: "invalidAbilityScores", fillIndex: 1 },
    ]);
    expect(rejected.draft).toEqual(draft);
    expect(rejected.holes).toEqual(holes);
  });

  test("distinguishes an unoffered method from invalid score values", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const hole = discoverCreationHoles({ draft, unitLibrary }).find(
      (candidate) => candidate.kind === "abilityScores",
    );
    if (hole?.kind !== "abilityScores")
      throw new Error("Expected ability scores.");
    expect(
      abilityScoreFillIssues(
        {
          kind: "abilityScores",
          holeId: hole.holeId,
          method: "pointBuy",
          value: parsed(standard),
        },
        creationFillIndex(0),
        { ...hole, methods: ["standardArray"] },
      ),
    ).toEqual([
      {
        tag: "illegalFill",
        code: "invalidAbilityScores",
        holeId: hole.holeId,
        fillIndex: creationFillIndex(0),
        message:
          "Ability score method pointBuy is not offered for this choice. Offered methods: standardArray.",
      },
    ]);
  });
});
