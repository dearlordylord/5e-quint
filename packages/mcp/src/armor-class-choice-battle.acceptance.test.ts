import { Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { characterId } from "@dnd/battle-runtime";
import { created } from "../../character-creation-runtime/src/new-class-level-gain.test-support.ts";
import { CHATGPT_LIFECYCLE_EXECUTION_TOOLS } from "./chatgpt/lifecycle-execution-tools.ts";
import { createMcpPlaySessionRoot, handleToolCall } from "./server.ts";
import { availableCharacterSession } from "./session-store.ts";

const heroId = "character:barbarian-sorcerer";
const classFeature = (unitId: string) => ({ kind: "class_feature", unitId });
const barbarian = classFeature("barbarian_unarmored_defense");

type Root = ReturnType<typeof createMcpPlaySessionRoot>;
type ToolResult = ReturnType<typeof handleToolCall>;

function toolResponse(result: ToolResult): unknown {
  const text = result.content[0]?.text;
  if (text === undefined) throw new Error("Expected a tool response.");
  return JSON.parse(text);
}

/** A Barbarian / Draconic Sorcerer and what the tools answer about it. */
function heroSession() {
  const root = createMcpPlaySessionRoot();
  const build = created(["barbarian", "sorcerer", "sorcerer", "sorcerer"]);
  root.sessionStore.characters.set(
    Result.getOrThrow(
      availableCharacterSession({
        characterId: characterId(heroId),
        build,
        currentHp: Hp(10),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary: root.unitLibrary,
      }),
    ),
  );
  const bonus = (score: number) => Math.floor((score - 10) / 2);
  const { dex, con } = build.abilityScores;
  const start = (...initialCombatants: readonly object[]) =>
    toolResponse(
      handleToolCall(root, "start_battle", {
        battleId: "battle:armor-class-choice",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants,
      }),
    );
  const hero = (armorClassBaseChoices?: object) => ({
    kind: "characterSession",
    ammunitionStocks: [],
    characterId: heroId,
    combatantId: "hero",
    initiative: 18,
    ...(armorClassBaseChoices === undefined ? {} : { armorClassBaseChoices }),
  });
  const rat = {
    kind: "statBlock",
    ammunitionStocks: [],
    statBlockId: "stat_block_rat",
    combatantId: "rat",
    initiative: 7,
    admissionSource: { kind: "encounterParticipant" },
  };
  return {
    hero,
    rat,
    root,
    start,
    barbarianArmorClass: 10 + bonus(dex) + bonus(con),
  };
}

const heroWithArmorClass = (armorClass: number) => ({
  envelope: {
    checkpoint: {
      combatants: expect.arrayContaining([
        expect.objectContaining({ combatantId: "hero", armorClass }),
      ]),
    },
  },
});

// SRD 5.2.1 character-creation.md "Multiclassing", "Armor Class".
test("start_battle names the formulas a character has when the choice is not one of them", () => {
  const { hero, rat, start } = heroSession();
  const monk = classFeature("monk_unarmored_defense");

  expect(
    JSON.stringify(
      start(
        hero({ kind: "byShieldUse", shielded: barbarian, unshielded: monk }),
        rat,
      ),
    ),
  ).toContain(
    "Selected Armor Class base formula is not available without a Shield; choose one of: default_unarmored, barbarian_unarmored_defense, sorcerer_draconic_resilience.",
  );
});

test.each([
  {
    tool: "battle_lifecycle",
    add: (root: Root, args: object) =>
      handleToolCall(root, "battle_lifecycle", args),
  },
  {
    tool: "ChatGPT's add_combatant",
    add: (root: Root, args: object) =>
      CHATGPT_LIFECYCLE_EXECUTION_TOOLS.add_combatant.handle(root, args),
  },
])(
  "a character with several Armor Class formulas joins a battle with its choice through $tool",
  ({ add }) => {
    const { hero, rat, root, start, barbarianArmorClass } = heroSession();
    start(rat);
    const combatant = hero({
      kind: "byShieldUse",
      shielded: barbarian,
      unshielded: barbarian,
    });

    expect(
      toolResponse(
        add(root, { operation: { kind: "addCombatant", combatant } }),
      ),
    ).toMatchObject(heroWithArmorClass(barbarianArmorClass));
  },
);
