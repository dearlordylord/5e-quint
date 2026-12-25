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

function applyBardProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:bard-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_bard",
          ...Array<string>(level - 1).fill("class_bard"),
        ]),
      ],
    }),
  );
}

describe("MCP level 10 Bard availability", () => {
  test("accepts a new Bard 10 progression and not a Bard 11 one", () => {
    expect(applyBardProgression(10)).toMatchObject({
      result: { tag: "accepted" },
    });
    expect(applyBardProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test("finalizes a complete Bard 10 draft", () => {
    const root = createMcpPlaySessionRoot();
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:level-ten-bard",
      unitLibrary: root.unitLibrary,
      progression: testProgression(root.unitLibrary, unitId("class_bard"), 10),
      standardArrayAssignment: {
        str: 8,
        dex: 14,
        con: 13,
        int: 10,
        wis: 12,
        cha: 15,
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
