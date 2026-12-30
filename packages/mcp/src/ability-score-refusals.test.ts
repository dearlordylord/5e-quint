import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { CHATGPT_EXECUTION_TOOLS } from "./chatgpt/tool-surface.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";
import {
  CreationDraftOutputSchema,
  FillCreationHolesOutputSchema,
} from "./character-tool-output.ts";

const standard = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
const refusals = [
  {
    name: "point-buy total",
    method: "pointBuy",
    value: { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 },
    messages: ["Point-buy assignment costs 54 points; the limit is 27."],
  },
  {
    name: "named ability bounds",
    method: "pointBuy",
    value: { ...standard, str: 7, cha: 16 },
    messages: [
      "STR score 7 must be an integer from 8 to 15 for this generation method.",
      "CHA score 16 must be an integer from 8 to 15 for this generation method.",
    ],
  },
  {
    name: "missing and repeated values",
    method: "standardArray",
    value: { ...standard, dex: 15, con: 15 },
    messages: [
      "Standard array must use each of 15, 14, 13, 12, 10, 8 once. Missing values: 14, 13. Extra or repeated values: 15, 15.",
    ],
  },
] as const;

// Both surfaces retain these creation tools. Exercise their actual handlers,
// output decoding, unchanged revision and a corrected answer, not a formatter.
for (const surface of ["regular", "chatgpt"] as const) {
  describe(`${surface} ability score refusals`, () => {
    for (const refusal of refusals) {
      test(`${refusal.name} reaches the caller and permits correction`, () => {
        const root = createMcpPlaySessionRoot();
        const draftId = `ability-refusal-${surface}-${refusal.method}`;
        const createdResponse =
          surface === "regular"
            ? handleToolCall(root, "create_character_draft", { draftId })
            : CHATGPT_EXECUTION_TOOLS.create_character_draft.handle(root, {
                draftId,
              });
        const created = Schema.decodeUnknownSync(CreationDraftOutputSchema)(
          jsonContentPayload(createdResponse),
        );
        const hole = created.holes.find(
          (candidate) => candidate.kind === "abilityScores",
        );
        if (hole?.kind !== "abilityScores")
          throw new Error("Expected offered ability scores.");
        const fill = {
          kind: "abilityScores",
          holeId: hole.holeId,
          method: refusal.method,
          value: refusal.value,
        };
        const apply = (args: unknown) =>
          surface === "regular"
            ? handleToolCall(root, "apply_character_creation_choices", args)
            : CHATGPT_EXECUTION_TOOLS.apply_character_creation_choices.handle(
                root,
                args,
              );
        const rejectedResponse = apply({
          draftId,
          expectedRevision: 0,
          fills: [fill],
        });
        const rejected = Schema.decodeUnknownSync(
          FillCreationHolesOutputSchema,
        )(jsonContentPayload(rejectedResponse));
        expect(rejected.result.tag).toBe("rejected");
        if (rejected.result.tag !== "rejected")
          throw new Error("Expected a public refusal.");
        expect(rejected.result.issues).toEqual(
          refusal.messages.map((message) => ({
            tag: "illegalFill",
            code: "invalidAbilityScores",
            holeId: hole.holeId,
            fillIndex: 0,
            message,
          })),
        );
        expect(rejected.result.draft).toEqual(created.draft);
        expect(rejected.result.holes).toEqual(created.holes);
        expect(rejected.creationInputs).toEqual(created.creationInputs);
        const corrected = Schema.decodeUnknownSync(
          FillCreationHolesOutputSchema,
        )(
          jsonContentPayload(
            apply({
              draftId,
              expectedRevision: 0,
              fills: [{ ...fill, method: "standardArray", value: standard }],
            }),
          ),
        );
        expect(corrected.result.tag).toBe("accepted");
        expect(corrected.result.draft.revision).toBe(1);
      });
    }
  });
}
