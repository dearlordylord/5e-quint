import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { jsonContentPayload } from "./tool-content.ts";

import { decodeFillCreationHolesArgs } from "./character-creation-fill-tool-input.ts";

describe("character creation fill tool input", () => {
  test("reports arguments rejected by the boundary schema", () => {
    expect(
      Result.isFailure(
        decodeFillCreationHolesArgs(null, "apply_character_creation_choices"),
      ),
    ).toBe(true);
  });
  test("reports independent malformed fills at both array indices", () => {
    const result = decodeFillCreationHolesArgs(
      {
        draftId: "synthetic-draft",
        expectedRevision: 0,
        fills: [
          { kind: "choice", holeId: 42, optionIds: [] },
          { kind: "choice", holeId: "synthetic-hole", optionIds: [42] },
        ],
      },
      "apply_character_creation_choices",
    );
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(jsonContentPayload(result.failure)).toMatchObject({
      details: {
        code: "INVALID_ARGUMENTS",
        message: expect.stringContaining('["fills"][0]["holeId"]'),
      },
    });
    expect(jsonContentPayload(result.failure)).toMatchObject({
      details: {
        message: expect.stringContaining('["fills"][1]["optionIds"][0]'),
      },
    });
  });

  test("reports independent semantic hole-id failures after shape validation", () => {
    const result = decodeFillCreationHolesArgs(
      {
        draftId: "synthetic-draft",
        expectedRevision: 0,
        fills: [
          { kind: "choice", holeId: "synthetic-invalid-a", optionIds: [] },
          { kind: "choice", holeId: "synthetic-invalid-b", optionIds: [] },
        ],
      },
      "apply_character_creation_choices",
    );
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(jsonContentPayload(result.failure)).toMatchObject({
      details: {
        code: "INVALID_FILLS",
        issues: [
          { details: { code: "INVALID_FIELD", field: "fills[0].holeId" } },
          { details: { code: "INVALID_FIELD", field: "fills[1].holeId" } },
        ],
      },
    });
  });
});
