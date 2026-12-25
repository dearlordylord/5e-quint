// A Paladin and a Druid made with the creation tools hit with an attack whose
// own damage has no dice, in a game that is saved and opened again while the
// table decides what the hit spends. .references/srd-5.2.1/rules-glossary.md:1497
// (Unarmed Strike): "Bludgeoning damage equal to 1 plus your Strength modifier".
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  inTurn,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  ifAsked,
  type Json,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { merges } from "./wild-shape-monk.test-support.ts";

const HERO = "hero";
const OGRE_HIT_POINTS = 68;

/** The character beside an Ogre, on its turn. */
async function startsBesideOgre(
  table: Table,
  character: Omit<Parameters<typeof createsCharacter>[1], "name">,
): Promise<void> {
  const characterId = await createsCharacter(table, {
    name: HERO,
    ...character,
  });
  await table.played("start_battle", {
    battleId: "battle:fixed-damage",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: HERO,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const chooses =
  (value: string): Answer =>
  (hole) =>
    hole.kind === "triggeredUseDecision" ? { value } : undefined;

const isUndecided = "The table hasn't decided.";

/**
 * Hits the Ogre, saves the game at the hit's first decision, opens it again and
 * decides; returns what the Ogre lost, once the battle has ended.
 */
async function lostTo(
  table: Table,
  attack: string,
  decisions: readonly Answer[],
): Promise<number> {
  const waits = (hole: Json) => {
    if (hole.kind === "triggeredUseDecision") throw new Error(isUndecided);
    return undefined;
  };
  await expect(
    table.act(
      ({ summary }) =>
        summary.startsWith(`Take the Attack action with ${attack}`),
      [ifAsked(waits), attacksFrom(OGRE, 5), hits],
    ),
  ).rejects.toThrow(isUndecided);
  await table.reopen();
  const played = await table.settle(
    await table.played("read_battle_state", {}),
    decisions,
  );
  await table.goesOn();
  return OGRE_HIT_POINTS - (hitPointsOf(played, OGRE) ?? Number.NaN);
}

const PALADIN = {
  classPath: ["class_paladin", "class_paladin"],
  abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  options: ["background_soldier", "species_human", "two_and_one:str:con"],
} as const;

/** A Druid 7 with Primal Strike, who knows these forms. */
const DRUID = {
  classPath: ["class_druid", ...Array<string>(6).fill("class_druid")],
  abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
  options: ["background_soldier", "species_human", "primal_strike"],
  finalize: {
    druidWildShapeKnownFormStatBlockIds: [
      "stat_block_rat",
      "stat_block_wolf",
      "stat_block_spider",
      "stat_block_cat",
      "stat_block_frog",
      "stat_block_weasel",
    ],
    druidCircleLand: { land: "arid" },
  },
} as const;

describe.each(SURFACES)(
  "a hit without damage dice on the %s surface",
  (surface) => {
    // Strength 17: 1 + 3. spells.md:1882 (Divine Smite): "The target takes an
    // extra 2d8 Radiant damage from the attack", twos here.
    it.each([
      ["declines every smite", [chooses("decline")], 4],
      [
        "casts Divine Smite",
        [inTurn(chooses("use")), ifAsked(chooses("decline")), rollsTwos],
        8,
      ],
    ] as const)(
      "a Paladin's Unarmed Strike when the Paladin %s",
      async (_what, decisions, lost) => {
        await Table.openSaved(surface, async (table) => {
          await startsBesideOgre(table, PALADIN);
          expect(await lostTo(table, "Unarmed Strike", decisions)).toBe(lost);
        });
      },
      180_000,
    );

    // classes.md:3612 (Primal Strike): "you can cause the target to take an
    // extra 1d8". animals.md:5313 (Rat, Bite): "1 Piercing damage". The Wolf has
    // Strength 14.
    it.each([
      ["Rat", "Bite", 1],
      ["Wolf", "Unarmed Strike", 3],
    ])(
      "a Druid's %s form with its %s when the Druid declines Primal Strike",
      async (form, attack, lost) => {
        await Table.openSaved(surface, async (table) => {
          await startsBesideOgre(table, DRUID);
          await table.act(
            ({ label }) => label === `Wild Shape: ${form}`,
            [merges],
          );
          expect(await lostTo(table, attack, [chooses("decline")])).toBe(lost);
        });
      },
      180_000,
    );
  },
);
