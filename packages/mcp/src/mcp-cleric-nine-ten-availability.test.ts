import { describe, expect, test } from "vitest";

import {
  completeClassLevelPathDraft,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";

function applyClericProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:cleric-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_cleric",
          ...Array<string>(level - 1).fill("class_cleric"),
        ]),
      ],
    }),
  );
}

describe("MCP level 9 and 10 Cleric availability", () => {
  test("accepts a new Cleric 9 or 10 progression and not a Cleric 11 one", () => {
    for (const level of [9, 10])
      expect(applyClericProgression(level)).toMatchObject({
        result: { tag: "accepted" },
      });
    expect(applyClericProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test.each([9, 10] as const)(
    "finalizes a complete Cleric %i draft with the spells it chose",
    (level) => {
      const root = createMcpPlaySessionRoot();
      const draft = completeClassLevelPathDraft(
        clericLevelPathScenario,
        root.unitLibrary,
        level,
      );
      root.sessionStore.drafts.set(draft.draftId, draft);

      const finalized = handleToolCall(root, "finalize_character", {
        draftId: draft.draftId,
      });

      const chosen = createClassLevelPathBuild(
        clericLevelPathScenario,
        root.unitLibrary,
        level,
      ).spellcasting?.sources.map(
        ({ sourceUnitId, cantrips, preparedSpells }) => ({
          sourceUnitId,
          cantrips,
          preparedSpells,
        }),
      );
      expect(jsonContentPayload(finalized)).toMatchObject({
        finalization: {
          tag: "ready",
          build: { spellcasting: { sources: chosen } },
        },
      });
      expect(root.sessionStore.characters.size).toBe(1);
    },
  );
});
