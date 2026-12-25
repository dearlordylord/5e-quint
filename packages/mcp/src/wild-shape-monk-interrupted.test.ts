// A Monk / Druid made with the creation tools strikes from a Wild Shape form,
// and a Reaction ends the form at the hit. .references/srd-5.2.1/classes.md
// (Wild Shape): "You stay in that form for a number of hours equal to half your
// Druid level or until you use Wild Shape again, have the Incapacitated
// condition, or die." The strike goes on as the form made it (ASSUMPTIONS.md
// A190, A198).
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  hits,
  inTurn,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { SORCERER } from "./lasting-effects-battle.test-support.ts";
import { MONK, merges } from "./wild-shape-monk.test-support.ts";

const COMMON_OPTIONS = ["background_soldier", "species_human", "option_b"];

/** A Monk 2 / Druid 2 with a Shield, and a Sorcerer 1, against an Ogre. */
async function startsBattle(table: Table): Promise<void> {
  const monk = await createsCharacter(table, {
    name: MONK,
    classPath: ["class_monk", "class_monk", "class_druid", "class_druid"],
    abilityScores: { str: 8, dex: 15, con: 12, int: 10, wis: 14, cha: 13 },
    options: [
      ...COMMON_OPTIONS,
      "two_and_one:dex:con",
      "equipment_shield",
      "weapon_quarterstaff",
    ],
    finalize: {
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_wolf",
        "stat_block_spider",
        "stat_block_baboon",
        "stat_block_rat",
      ],
    },
  });
  const sorcerer = await createsCharacter(table, {
    name: SORCERER,
    classPath: ["class_sorcerer"],
    abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    options: [...COMMON_OPTIONS, "fire_bolt"],
  });
  const character = (
    characterId: string,
    combatantId: string,
    initiative: number,
  ): Json => ({
    kind: "characterSession",
    characterId,
    combatantId,
    initiative,
    ammunitionStocks: [],
  });
  await table.played("start_battle", {
    battleId: "battle:wild-shape-monk-interrupted",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(sorcerer, SORCERER, 20),
      character(monk, MONK, 15),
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

const labelled =
  (label: string) =>
  (act: { readonly label: string }): boolean =>
    act.label === label;

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});
const rollsHighest: Answer = (hole) =>
  Schema.is(DiceSchema)(hole)
    ? {
        value: hole.damageDice.groups.map(({ dice, dieSize }) => ({
          results: Array<number>(dice).fill(dieSize),
        })),
      }
    : undefined;

const BONUS_STRIKE = "Martial Arts Bonus Unarmed Strike";
const FLURRY = "Flurry of Blows Unarmed Strike";

const STRIKES = [
  { strike: BONUS_STRIKE, before: [] },
  { strike: FLURRY, before: ["Monk's Focus: Flurry of Blows"] },
] as const;

describe.each(SURFACES)(
  "a strike from a Wild Shape form whose Monk drops at the hit, on the %s surface",
  (surface) => {
    test.each(STRIKES)(
      "the $strike goes on as the form made it",
      async ({ strike, before }) => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table);
          await table.endTurn();
          // The Shield merges, or there would be no Bonus Unarmed Strike.
          await table.act(labelled("Wild Shape: Wolf"), [merges]);
          await table.endTurn();
          // 2d8 + 4 leave the Monk 9 Hit Points.
          await table.act(casts("Greatclub"), [
            attacksFrom(MONK, 5),
            hits,
            rollsHighest,
          ]);
          await table.endTurn();
          await table.act(
            ({ summary }) =>
              summary.startsWith("Ready Fire Bolt for an attack hit."),
            [],
          );
          await table.endTurn();
          for (const label of before) await table.act(labelled(label), []);

          // The Wolf (Str 14, Dex 15): 1d6 + 2. The Monk's own Dexterity is 17.
          const strikes = [attacksFrom(OGRE, 5), hits, rollsTwos, declines];
          const offered = await table.act(labelled(strike), strikes);
          expect(offeredCommands(offered)).toEqual(["releaseReadiedSpell"]);
          table.opensEveryGame();
          await table.reopen();
          const done = await table.react(offered, "releaseReadiedSpell", [
            inTurn(castsAt(MONK, undefined, { distanceFeet: 30 })),
            inTurn(hits),
            inTurn(rollsSpellDamage(10)),
            ...strikes,
          ]);
          expect(hitPointsOf(done, MONK)).toBe(0);
          expect(
            (hitPointsOf(offered, OGRE) ?? 0) - (hitPointsOf(done, OGRE) ?? 0),
          ).toBe(4);
          expect((await table.acts()).map(({ label }) => label)).toEqual([
            "End Turn",
          ]);
          await table.goesOn();
        });
      },
      180_000,
    );
  },
);
