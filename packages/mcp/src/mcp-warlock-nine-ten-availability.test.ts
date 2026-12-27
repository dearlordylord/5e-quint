import assert from "node:assert/strict";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  completeClassLevelPathDraft,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { CreationDraftOutputSchema } from "./character-tool-output.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";

function applyWarlockProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:warlock-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_warlock",
          ...Array<string>(level - 1).fill("class_warlock"),
        ]),
      ],
    }),
  );
}

function completeWarlockDraft(level: 9 | 10) {
  const root = createMcpPlaySessionRoot();
  const draft = completeClassLevelPathDraft(
    warlockLevelPathScenario,
    root.unitLibrary,
    level,
  );
  root.sessionStore.drafts.set(draft.draftId, draft);
  const finalizationInput = Schema.decodeUnknownSync(CreationDraftOutputSchema)(
    jsonContentPayload(
      handleToolCall(root, "get_character_creation_choices", {
        draftId: draft.draftId,
      }),
    ),
  ).finalizationInput;
  const chosen = createClassLevelPathBuild(
    warlockLevelPathScenario,
    root.unitLibrary,
    level,
  ).spellcasting?.sources.map(({ sourceUnitId, cantrips, preparedSpells }) => ({
    sourceUnitId,
    cantrips,
    preparedSpells,
  }));
  return { root, draftId: draft.draftId, finalizationInput, chosen };
}

describe("MCP level 9 and 10 Warlock availability", () => {
  test("accepts a new Warlock 9 or 10 progression and not a Warlock 11 one", () => {
    for (const level of [9, 10])
      expect(applyWarlockProgression(level)).toMatchObject({
        result: { tag: "accepted" },
      });
    expect(applyWarlockProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test("finalizes a complete Warlock 9 draft with the spells it chose and no initialization choice", () => {
    const { root, draftId, finalizationInput, chosen } =
      completeWarlockDraft(9);
    expect(finalizationInput?.phase).toBe("ready");

    expect(
      jsonContentPayload(
        handleToolCall(root, "finalize_character", { draftId }),
      ),
    ).toMatchObject({
      finalization: {
        tag: "ready",
        build: { spellcasting: { sources: chosen } },
      },
    });
    expect(root.sessionStore.characters.size).toBe(1);
  });

  test("a complete Warlock 10 draft asks for the Fiendish Resilience damage type, other than Force, and finalizes with it", () => {
    const { root, draftId, finalizationInput, chosen } =
      completeWarlockDraft(10);
    assert(finalizationInput?.phase === "initializationRequired");
    expect(finalizationInput.requiredArguments).toEqual(["fiendishResilience"]);
    expect(
      JSON.stringify(finalizationInput.argumentsSchema.properties),
    ).not.toContain('"force"');

    expect(
      jsonContentPayload(
        handleToolCall(root, "finalize_character", { draftId }),
      ),
    ).toMatchObject({
      details: {
        code: "CHARACTER_INITIALIZATION_REQUIRED",
        missingArguments: ["fiendishResilience"],
      },
    });
    expect(root.sessionStore.characters.size).toBe(0);

    expect(
      jsonContentPayload(
        handleToolCall(root, "finalize_character", {
          draftId,
          fiendishResilience: { damageType: "fire" },
        }),
      ),
    ).toMatchObject({
      finalization: {
        tag: "ready",
        build: { spellcasting: { sources: chosen } },
      },
    });
    expect(root.sessionStore.characters.size).toBe(1);
  });
});
