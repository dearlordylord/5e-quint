import {
  createCharacterDraft,
  creationHoleId,
  discoverCreationHoles,
  fillCreationHoles,
  creationChoiceOptionId,
  exactChoiceCardinality,
  boundedChoiceCardinality,
} from "@dnd/character-creation-runtime";
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Match, Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { characterToolDefinitionsByName } from "./character-tool-definitions.ts";
import { CHATGPT_EXECUTION_TOOLS } from "./chatgpt/tool-surface.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";
import {
  CreationDraftOutputSchema,
  FillCreationHolesOutputSchema,
  FinalizeCharacterOutputSchema,
} from "./character-tool-output.ts";
import {
  creationInputGuidance,
  decodeFillCreationHolesArgs,
} from "./character-creation-fill-tool-input.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../test-support/json-schema.ts";

type CreationHole = (typeof CreationDraftOutputSchema.Type)["holes"][number];

function firstLevelProgressionFill(
  hole: Extract<CreationHole, { kind: "progression" }>,
) {
  const [frontier] = hole.capabilities.classLevelFrontiers;
  if (frontier === undefined)
    throw new Error("Expected a supported first class level");
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    classPath: [frontier.classUnitId],
  };
}

describe("creation input guidance", () => {
  test("a class path holds the levels of every listed class, at most 20", () => {
    const { unitLibrary } = createMcpPlaySessionRoot();
    const hole = discoverCreationHoles({
      draft: createCharacterDraft({ unitLibrary }),
      unitLibrary,
    }).find((candidate) => candidate.kind === "progression");
    if (hole === undefined) throw new Error("Expected a progression hole.");
    const acceptsLevels = (
      classLevelFrontiers: typeof hole.capabilities.classLevelFrontiers,
      levels: number,
    ) => {
      const [guidance] = creationInputGuidance([
        { ...hole, capabilities: { classLevelFrontiers } },
      ]);
      if (guidance === undefined)
        throw new Error("Expected progression guidance.");
      return createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(guidance.fillSchema, "progression fill"),
      )({
        kind: "progression",
        holeId: hole.holeId,
        classPath: Array.from(
          { length: levels },
          () => classLevelFrontiers[0]?.classUnitId,
        ),
      }).valid;
    };
    const { classLevelFrontiers } = hole.capabilities;
    // Limits of the test's own, so that a class gaining levels doesn't matter.
    const levelsEightAndTen = classLevelFrontiers
      .slice(0, 2)
      .map((frontier, index) => ({
        ...frontier,
        throughClassLevel: characterClassLevel(index === 0 ? 8 : 10),
      }));

    expect(acceptsLevels(classLevelFrontiers, 20)).toBe(true);
    expect(acceptsLevels(classLevelFrontiers, 21)).toBe(false);
    expect(acceptsLevels(levelsEightAndTen, 18)).toBe(true);
    expect(acceptsLevels(levelsEightAndTen, 19)).toBe(false);
  });

  test("empty option sets distinguish optional and impossible choices", () => {
    const holeId = creationHoleId("cc:draft:draft.languages");
    const optional = boundedChoiceCardinality({ min: 0, max: 1 });
    const required = exactChoiceCardinality(1);
    if (optional === undefined || required === undefined)
      throw new Error("Expected canonical cardinalities");
    for (const [cardinality, valid] of [
      [optional, true],
      [required, false],
    ] as const) {
      const guidance = creationInputGuidance([
        {
          kind: "choice",
          holeId,
          source: { tag: "draft", path: "draft.languages" },
          cardinality,
          options: [],
        },
      ])[0];
      if (guidance === undefined)
        throw new Error("Expected empty-options contract");
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(guidance.fillSchema, "empty-options fill"),
      );
      expect(validate({ kind: "choice", holeId, optionIds: [] }).valid).toBe(
        valid,
      );
    }
  });
  test("multi-choice guidance rejects repeated options at a legal count", () => {
    const holeId = creationHoleId("cc:draft:draft.languages");
    const cardinality = exactChoiceCardinality(2);
    if (cardinality === undefined)
      throw new Error("Expected two-choice cardinality");
    const guidance = creationInputGuidance([
      {
        kind: "choice",
        holeId,
        source: { tag: "draft", path: "draft.languages" },
        cardinality,
        options: [
          {
            optionId: creationChoiceOptionId("synthetic-first"),
            label: "Synthetic First",
          },
          {
            optionId: creationChoiceOptionId("synthetic-second"),
            label: "Synthetic Second",
          },
        ],
      },
    ])[0];
    if (guidance === undefined)
      throw new Error("Expected multi-choice contract");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "multi-choice fill"),
    );
    expect(
      validate({
        kind: "choice",
        holeId,
        optionIds: ["synthetic-first", "synthetic-second"],
      }).valid,
    ).toBe(true);
    expect(
      validate({
        kind: "choice",
        holeId,
        optionIds: ["synthetic-first", "synthetic-first"],
      }).valid,
    ).toBe(false);
  });
  test("the Eldritch Invocations question says which invocation it leaves out", () => {
    const { unitLibrary } = createMcpPlaySessionRoot();
    const draft = createCharacterDraft({ unitLibrary });
    const progression = discoverCreationHoles({ draft, unitLibrary }).find(
      (hole) => hole.kind === "progression",
    );
    if (progression === undefined)
      throw new Error("Expected a progression hole.");
    const { holes } = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: [
        {
          kind: "progression",
          holeId: progression.holeId,
          classPath: [unitId("class_warlock")],
        },
      ],
    });

    expect(
      creationInputGuidance(holes).filter(({ instructions }) =>
        instructions.includes(
          "Lessons of the First Ones (Warlock level 2+) isn't offered",
        ),
      ),
    ).toEqual([
      expect.objectContaining({
        holeId: expect.stringContaining("eldritch_invocations"),
      }),
    ]);
  });
  test("a Sorcerer's Metamagic question and level gain name the options that run for few spells", () => {
    const { unitLibrary } = createMcpPlaySessionRoot();
    const draft = createCharacterDraft({ unitLibrary });
    const progression = discoverCreationHoles({ draft, unitLibrary }).find(
      (candidate) => candidate.kind === "progression",
    );
    if (progression === undefined)
      throw new Error("Expected a progression hole.");
    const { holes } = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: [
        {
          kind: "progression",
          holeId: progression.holeId,
          classPath: [unitId("class_sorcerer"), unitId("class_sorcerer")],
        },
      ],
    });
    const sentence =
      "Distant Spell for Light, Extended Spell for Enlarge/Reduce";
    expect(
      creationInputGuidance(holes).filter(({ instructions }) =>
        instructions.includes(sentence),
      ),
    ).toEqual([
      expect.objectContaining({ holeId: expect.stringContaining("metamagic") }),
    ]);
    for (const { inputSchema } of [
      characterToolDefinitionsByName.apply_character_session_operation,
      CHATGPT_EXECUTION_TOOLS.advance_class_level.definition,
    ])
      expect(JSON.stringify(inputSchema)).toContain(sentence);
  });
  test("current choices publish complete decoder-compatible fill contracts on every continuation", () => {
    const root = createMcpPlaySessionRoot();
    const draftId = "synthetic-guidance-draft";
    const created = Schema.decodeUnknownSync(CreationDraftOutputSchema)(
      jsonContentPayload(
        handleToolCall(root, "create_character_draft", { draftId }),
      ),
    );
    const discovered = Schema.decodeUnknownSync(CreationDraftOutputSchema)(
      jsonContentPayload(
        handleToolCall(root, "get_character_creation_choices", { draftId }),
      ),
    );
    expect(discovered.creationInputs).toEqual(created.creationInputs);
    for (const hole of created.holes) {
      const guidance = created.creationInputs.find(
        (input) => input.holeId === hole.holeId,
      );
      expect(guidance).toBeDefined();
      if (guidance === undefined)
        throw new Error("Expected current input contract");
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(guidance.fillSchema, "creation fill"),
      );
      const fill = Match.value(hole).pipe(
        Match.when({ kind: "choice" }, (choice) => ({
          kind: choice.kind,
          holeId: choice.holeId,
          optionIds: choice.options
            .slice(
              0,
              choice.cardinality.tag === "exactly"
                ? choice.cardinality.count
                : choice.cardinality.min,
            )
            .map((option) => option.optionId),
        })),
        Match.when({ kind: "abilityScores" }, (abilityScores) => ({
          kind: abilityScores.kind,
          holeId: abilityScores.holeId,
          method: "standardArray",
          value: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
        })),
        Match.when({ kind: "progression" }, firstLevelProgressionFill),
        Match.exhaustive,
      );
      expect(validate(fill).valid).toBe(true);
      if (hole.kind === "choice") {
        const firstOption = hole.options[0];
        if (firstOption !== undefined) {
          expect(
            validate({
              ...fill,
              optionIds: Array.from(
                {
                  length:
                    (hole.cardinality.tag === "exactly"
                      ? hole.cardinality.count
                      : hole.cardinality.max) + 1,
                },
                () => firstOption.optionId,
              ),
            }).valid,
          ).toBe(false);
        }
        expect(
          validate({ ...fill, optionIds: ["synthetic-unavailable-option"] })
            .valid,
        ).toBe(false);
      } else if (hole.kind === "abilityScores") {
        expect(
          validate({ ...fill, method: "synthetic-unavailable-method" }).valid,
        ).toBe(false);
      } else {
        expect(validate({ ...fill, classPath: [] }).valid).toBe(false);
        expect(
          validate({ ...fill, classPath: ["synthetic-unavailable-class"] })
            .valid,
        ).toBe(false);
      }

      expect(validate({ ...fill, kind: undefined }).valid).toBe(false);
      expect(
        validate({ ...fill, holeId: "cc:draft:draft.syntheticWrongHole" })
          .valid,
      ).toBe(false);
      expect(
        Result.isSuccess(
          decodeFillCreationHolesArgs(
            { draftId, expectedRevision: 0, fills: [fill] },
            "apply_character_creation_choices",
          ),
        ),
      ).toBe(true);
    }
    const progression = created.holes.find(
      (hole) => hole.kind === "progression",
    );
    if (progression === undefined)
      throw new Error("Expected initial progression hole");
    const applied = Schema.decodeUnknownSync(FillCreationHolesOutputSchema)(
      jsonContentPayload(
        handleToolCall(root, "apply_character_creation_choices", {
          draftId,
          expectedRevision: 0,
          fills: [firstLevelProgressionFill(progression)],
        }),
      ),
    );
    expect(applied.result.tag).toBe("accepted");
    expect(applied.creationInputs).not.toEqual(created.creationInputs);
    expect(applied.creationInputs.map((input) => input.holeId)).toEqual(
      applied.result.holes.map((hole) => hole.holeId),
    );
    const rejected = Schema.decodeUnknownSync(FillCreationHolesOutputSchema)(
      jsonContentPayload(
        handleToolCall(root, "apply_character_creation_choices", {
          draftId,
          expectedRevision: 999,
          fills: [],
        }),
      ),
    );
    expect(rejected.result.tag).toBe("rejected");
    expect(rejected.creationInputs).toEqual(applied.creationInputs);
    const finalized = Schema.decodeUnknownSync(FinalizeCharacterOutputSchema)(
      jsonContentPayload(
        handleToolCall(root, "finalize_character", { draftId }),
      ),
    );
    expect(finalized.creationInputs).toEqual(applied.creationInputs);
  });
});
