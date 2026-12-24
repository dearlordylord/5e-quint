import assert from "node:assert/strict";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
  druidPreparedSpellPreference,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { jsonContentPayload } from "./tool-content.ts";

function applyDruidProgression(level: number) {
  const root = createMcpPlaySessionRoot();
  const draftId = `draft:druid-progression-${level}`;
  handleToolCall(root, "create_character_draft", { draftId });
  return jsonContentPayload(
    handleToolCall(root, "apply_character_creation_choices", {
      draftId,
      expectedRevision: 0,
      fills: [
        initialProgressionFill([
          "class_druid",
          ...Array<string>(level - 1).fill("class_druid"),
        ]),
      ],
    }),
  );
}

describe("MCP level 9 and 10 Druid availability", () => {
  test("accepts a new Druid 9 or 10 progression and not a Druid 11 one", () => {
    for (const level of [9, 10])
      expect(applyDruidProgression(level)).toMatchObject({
        result: { tag: "accepted" },
      });
    expect(applyDruidProgression(11)).toMatchObject({
      result: { tag: "rejected" },
    });
  });

  test.each([
    { level: 9, preparedSpellCount: 14 },
    { level: 10, preparedSpellCount: 15 },
  ])(
    "finalizes a complete Druid $level draft with its land and forms, and starts a battle with it",
    ({ level, preparedSpellCount }) => {
      const root = createMcpPlaySessionRoot();
      const draft = completeSupportedProgressionDraft({
        draftId: `draft:druid-${level}`,
        unitLibrary: root.unitLibrary,
        progression: testProgression(
          root.unitLibrary,
          unitId("class_druid"),
          level,
        ),
        preferredOptionIdsBySource: druidPreparedSpellPreference,
        standardArrayAssignment: druidLevelPathScenario.standardArrayAssignment,
      });
      root.sessionStore.drafts.set(draft.draftId, draft);

      const finalized = handleToolCall(root, "finalize_character", {
        draftId: draft.draftId,
        druidCircleLand: { land: "polar" },
        druidWildShapeKnownFormStatBlockIds:
          druidLevelEightKnownFormStatBlockIds,
      });

      expect(jsonContentPayload(finalized)).toMatchObject({
        finalization: {
          tag: "ready",
          build: {
            spellcasting: {
              sources: [
                {
                  preparedSpells: Object.values(druidPreparedSpellPreference)
                    .flat()
                    .slice(0, preparedSpellCount),
                },
              ],
            },
          },
        },
      });
      const characterId = characterIdFromDraftId(draft.draftId);
      const character = root.sessionStore.characters.get(characterId);
      assert(character?.tag === "available");
      expect(character.druidCircleLand).toEqual({ land: "polar" });
      expect(
        handleToolCall(root, "start_battle", {
          battleId: `battle:druid-${level}`,
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId,
              combatantId: "druid",
              ammunitionStocks: [],
              initiative: 20,
            },
          ],
        }),
      ).not.toHaveProperty("isError", true);
    },
  );
});
