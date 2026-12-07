import { describe, expect, it } from "vitest";
import { Result, Schema } from "effect";
import {
  ChatGptBattleHoleArgsSchema,
  chatGptBattleHoleInputSchema,
} from "./chatgpt/battle-execution-schema.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../test-support/json-schema.ts";
import {
  decodeFillCreationHolesArgs,
  FillCreationHolesArgsSchema,
} from "./character-creation-fill-tool-input.ts";
import { workflowGuide } from "./workflow-guide.ts";

describe("documented Saving Throw input", () => {
  it("passes the advertised input schema and actual decoder with the example's natural roll", () => {
    const fill: unknown = JSON.parse(
      workflowGuide("chatgpt").acceptedInputs.savingThrowOutcomeFill,
    );
    const args = { fill };
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(ChatGptBattleHoleArgsSchema)(args),
      ),
    ).toBe(true);
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(chatGptBattleHoleInputSchema(), "provide_battle_input"),
    );
    expect(validate(args).valid).toBe(true);
  });
});

const creationExampleKeys = [
  "choiceFill",
  "progressionFill",
  "abilityScoresFill",
] as const;
const battleExampleKeys = [
  "characterAttackTargetChoiceFill",
  "statBlockAttackTargetChoiceFill",
  "spellTargetAllocationFill",
  "attackRollFill",
  "savingThrowOutcomeFill",
  "rolledDiceFill",
] as const;

for (const surface of ["regular", "chatgpt"] as const) {
  describe(`${surface} workflow input examples`, () => {
    const examples = workflowGuide(surface).acceptedInputs;
    it.each(creationExampleKeys)(
      "%s is JSON accepted by the creation boundary",
      (key) => {
        const fill: unknown = JSON.parse(examples[key]);
        expect(
          decodeFillCreationHolesArgs(
            { draftId: "draft", expectedRevision: 0, fills: [fill] },
            "apply_character_creation_choices",
          ),
        ).toMatchObject({ _tag: "Success" });
        expect(
          Schema.decodeUnknownResult(FillCreationHolesArgsSchema)({
            draftId: "example-draft",
            expectedRevision: 0,
            fills: [fill],
          }),
        ).toMatchObject({ _tag: "Success" });
      },
    );
    it.each(battleExampleKeys)(
      "%s is JSON accepted by the Battle boundary",
      (key) => {
        const fill: unknown = JSON.parse(examples[key]);
        expect(
          Schema.decodeUnknownResult(ChatGptBattleHoleArgsSchema)({ fill }),
        ).toMatchObject({ _tag: "Success" });
        const validate = createDraft2020JsonSchemaValidator().getValidator(
          requireJsonSchema(
            chatGptBattleHoleInputSchema(),
            "provide_battle_input",
          ),
        );
        expect(validate({ fill }).valid).toBe(true);
      },
    );
  });
}
