import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";

function applyBarbarianProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:barbarian-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_barbarian",
          ...Array<string>(level - 1).fill("class_barbarian"),
        ]),
      ],
    }),
  );
}

describe("MCP level 10 Barbarian availability", () => {
  test("accepts a new Barbarian 10 progression and not a Barbarian 11 one", () => {
    expect(applyBarbarianProgression(10)).toMatchObject({
      result: { tag: "accepted" },
    });
    expect(applyBarbarianProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test("finalizes a complete Barbarian 10 draft", () => {
    const root = createMcpPlaySessionRoot();
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:level-ten-barbarian",
      unitLibrary: root.unitLibrary,
      progression: testProgression(
        root.unitLibrary,
        unitId("class_barbarian"),
        10,
      ),
      standardArrayAssignment: {
        str: 14,
        dex: 13,
        con: 15,
        int: 8,
        wis: 12,
        cha: 10,
      },
    });
    root.sessionStore.drafts.set(draft.draftId, draft);

    const finalized = handleToolCall(root, "finalize_character", {
      draftId: draft.draftId,
    });

    expect(jsonContentPayload(finalized)).toMatchObject({
      finalization: { tag: "ready" },
    });
    expect(root.sessionStore.characters.size).toBe(1);
  });
});
