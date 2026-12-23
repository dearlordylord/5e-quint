import assert from "node:assert/strict";

import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { decodeStartBattleArgs } from "./start-battle-tool-input.ts";

describe("start battle tool input", () => {
  test("requires explicit Initiative mode and companion admissions", () => {
    expect(
      Result.isFailure(
        decodeStartBattleArgs({
          battleId: "battle-with-implicit-empty-state",
          initialCombatants: [
            {
              kind: "statBlock",
              statBlockId: "stat_block_goblin",
              combatantId: "goblin-a",
              initiative: 14,
              ammunitionStocks: [],
              admissionSource: { kind: "encounterParticipant" },
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  test("rejects omitted ammunition stock instead of treating it as empty", () => {
    const decoded = decodeStartBattleArgs({
      battleId: "battle-with-omitted-ammunition",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin",
          combatantId: "goblin-a",
          initiative: 14,
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("decodes a battle roster without encounter-wide relationship partitions", () => {
    const decoded = decodeStartBattleArgs({
      battleId: "battle-with-rule-local-relationships",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin",
          combatantId: "goblin-a",
          initiative: 14,
          ammunitionStocks: [],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });

    expect(Result.isSuccess(decoded)).toBe(true);
    if (Result.isFailure(decoded)) return;
    expect(decoded.success.initialCombatants[0]).not.toHaveProperty("side");
  });

  test("preserves Character and companion ammunition at the typed roster boundary", () => {
    const decoded = decodeStartBattleArgs({
      battleId: "battle-with-character-and-companion-ammunition",
      initiativeMode: "direct",
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: "character-with-ammunition",
          combatantId: "character-combatant-with-ammunition",
          initiative: 16,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 7 }],
        },
      ],
      companionAdmissions: [
        {
          ownerCharacterId: "character-with-ammunition",
          companionCombatantId: "companion-with-ammunition",
          initiative: 15,
          positionId: "companion-starting-position",
          ammunitionStocks: [{ ammunition: "bolt", remaining: 4 }],
        },
      ],
    });

    expect(Result.isSuccess(decoded)).toBe(true);
    if (Result.isFailure(decoded)) return;
    expect(decoded.success).toEqual({
      battleId: "battle-with-character-and-companion-ammunition",
      initiativeMode: "direct",
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: "character-with-ammunition",
          combatantId: "character-combatant-with-ammunition",
          initiative: 16,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 7 }],
        },
      ],
      companionAdmissions: [
        {
          ownerCharacterId: "character-with-ammunition",
          companionCombatantId: "companion-with-ammunition",
          initiative: 15,
          positionId: "companion-starting-position",
          ammunitionStocks: [{ ammunition: "bolt", remaining: 4 }],
        },
      ],
    });
  });

  test("takes a character's magic ammunition by its template variant only", () => {
    const magicArrows = {
      ammunition: "arrow",
      remaining: 3,
      magicVariantId: "magic_item_ammunition_plus_1",
    };
    const rosterWith = (combatant: Record<string, unknown>) =>
      decodeStartBattleArgs({
        battleId: "battle-with-magic-arrows",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            combatantId: "archer",
            initiative: 16,
            ammunitionStocks: [
              { ammunition: "arrow", remaining: 7 },
              magicArrows,
            ],
            ...combatant,
          },
        ],
      });

    const character = rosterWith({
      kind: "characterSession",
      characterId: "archer-character",
    });
    assert(Result.isSuccess(character));
    expect(character.success.initialCombatants[0]?.ammunitionStocks).toEqual([
      { ammunition: "arrow", remaining: 7 },
      magicArrows,
    ]);

    // A Stat Block creature fires nonmagical ammunition only.
    expect(
      Result.isFailure(
        rosterWith({
          kind: "statBlock",
          statBlockId: "stat_block_skeleton",
          admissionSource: { kind: "encounterParticipant" },
        }),
      ),
    ).toBe(true);
  });

  test.each([
    [
      "character session",
      {
        kind: "characterSession",
        characterId: "character-a",
        combatantId: "character-combatant-a",
        initiative: 16,
        ammunitionStocks: [],
        side: "party",
      },
    ],
    [
      "Stat Block",
      {
        kind: "statBlock",
        statBlockId: "stat_block_goblin",
        combatantId: "goblin-a",
        initiative: 14,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
        side: "opposition",
      },
    ],
  ] as const)("rejects legacy side on the %s branch", (_label, combatant) => {
    const decoded = decodeStartBattleArgs({
      battleId: "battle-without-global-relationships",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [combatant],
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });
});
