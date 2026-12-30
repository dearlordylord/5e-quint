// Characters that the tools make to use a magic item, and the battle they use it
// in, against one enemy.
import { expect } from "vitest";

import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  OGRE,
  type SURFACES,
  type Table,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";
import { characterIdOf } from "./magic-items-between-battles.test-support.ts";

export const RAKSHASA = "rakshasa";
type Enemy = typeof WARLOCK | typeof OGRE | typeof RAKSHASA;

const COMMON = ["background_soldier", "species_human", "option_b"];
export const levelFiveFighter = (name: string): CharacterWishes => ({
  name,
  classPath: [
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
  ],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: [...COMMON, "two_and_one:str:con"],
});
/** A Warlock of level 5 with Hellish Rebuke. */
const WARLOCK_WISHES: CharacterWishes = {
  name: WARLOCK,
  classPath: [
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [...COMMON, "two_and_one:cha:con", "hellish_rebuke"],
};

/** The tools make the enemy, if it is a character. */
export async function createsEnemy(table: Table, enemy: Enemy): Promise<void> {
  if (enemy === WARLOCK) await createsCharacter(table, WARLOCK_WISHES);
}

/** The character acts first in a battle against the enemy. */
export async function fights(
  table: Table,
  {
    battleId,
    who,
    enemy,
  }: Record<"battleId" | "who", string> & {
    readonly enemy: Enemy;
  },
): Promise<void> {
  await table.played("start_battle", {
    battleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: characterIdOf(who),
        combatantId: who,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        ...(enemy === WARLOCK
          ? { kind: "characterSession", characterId: characterIdOf(WARLOCK) }
          : {
              kind: "statBlock",
              statBlockId: `stat_block_${enemy}`,
              admissionSource: { kind: "encounterParticipant" },
            }),
        combatantId: enemy,
        initiative: 10,
        ammunitionStocks: [],
      },
    ],
  });
}

type EndTurn = Awaited<ReturnType<Table["acts"]>>[number] | undefined;

/** Neither the turn nor the battle ends while the act has an open question. */
export async function battleWaits(
  surface: (typeof SURFACES)[number],
  table: Table,
  endTurn: EndTurn,
): Promise<void> {
  const [ready] = endTurn?.readyCalls ?? [];
  const ended =
    surface === "chatgpt" && ready !== undefined
      ? await table.call(ready.tool, ready.arguments)
      : await table.call("resolve_battle_act", { subject: endTurn?.subject });
  expect(ended.refused).toBe(true);
  // While the act is open, a ChatGPT host has no key for another one.
  expect(ended.text).toContain(
    surface === "chatgpt"
      ? "BATTLE_ACT_KEY_NOT_AVAILABLE"
      : "BATTLE_FILLS_PENDING",
  );
  const ending = await table.call("end_battle", {});
  expect(ending.refused).toBe(true);
  expect(ending.text).toContain("BATTLE_FILLS_PENDING");
}
