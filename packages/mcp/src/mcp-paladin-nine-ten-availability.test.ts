import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { paladinPreparedSpellPreference } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";

function applyPaladinProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:paladin-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_paladin",
          ...Array<string>(level - 1).fill("class_paladin"),
        ]),
      ],
    }),
  );
}

describe("MCP level 9 and 10 Paladin availability", () => {
  test("accepts a new Paladin 9 or 10 progression and not a Paladin 11 one", () => {
    for (const level of [9, 10])
      expect(applyPaladinProgression(level)).toMatchObject({
        result: { tag: "accepted" },
      });
    expect(applyPaladinProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test.each([9, 10])("finalizes a complete Paladin %i draft", (level) => {
    const root = createMcpPlaySessionRoot();
    const draft = completeSupportedProgressionDraft({
      draftId: `draft:paladin-${level}`,
      unitLibrary: root.unitLibrary,
      progression: testProgression(
        root.unitLibrary,
        unitId("class_paladin"),
        level,
      ),
      preferredOptionIdsBySource: paladinPreparedSpellPreference,
      standardArrayAssignment: {
        // The default choices raise Strength twice; 20 is its cap.
        str: 13,
        dex: 10,
        con: 15,
        int: 8,
        wis: 12,
        cha: 14,
      },
    });
    root.sessionStore.drafts.set(draft.draftId, draft);

    const finalized = handleToolCall(root, "finalize_character", {
      draftId: draft.draftId,
    });

    expect(jsonContentPayload(finalized)).toMatchObject({
      finalization: {
        tag: "ready",
        build: {
          spellcasting: {
            sources: [
              {
                preparedSpells: Object.values(
                  paladinPreparedSpellPreference,
                ).flat(),
              },
            ],
          },
        },
      },
    });
    expect(root.sessionStore.characters.size).toBe(1);
  });
});
