// .references/srd-5.2.1/classes.md:5714, Radiant Strikes: "When you hit a target
// with an attack roll using a Melee weapon or an Unarmed Strike, the target takes
// an extra 1d8 Radiant damage." classes.md:3580, Wild Shape: "you retain your ...
// class features". So a Paladin 11 / Druid 2 adds the d8 to its Wolf's Unarmed
// Strike, and not to the Wolf's Bite, which is neither.
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { attacksFrom, hits } from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const HERO = "hero";

const paladinDruid = (table: Table) =>
  createsCharacter(table, {
    name: "radiant-wolf",
    classPath: [
      "class_paladin",
      ...Array.from({ length: 10 }, () => "class_paladin"),
      "class_druid",
      "class_druid",
    ],
    abilityScores: { str: 15, dex: 10, con: 12, int: 8, wis: 13, cha: 14 },
    options: [
      "background_soldier",
      "species_human",
      "option_b",
      "weapon_longsword",
      "subclass_paladin_oath_of_devotion",
      "feat_ability_score_improvement",
      "ability_score:cha:+2:max20",
      "two_and_one:str:con",
    ],
    finalize: {
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_rat",
        "stat_block_riding_horse",
        "stat_block_spider",
        "stat_block_wolf",
      ],
    },
  });

const mergesEquipment: Answer = (hole) =>
  hole.kind === "wildShapeEquipmentDisposition"
    ? {
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: (hole.candidates as readonly unknown[]).map((item) => ({
            item,
            disposition: "merges",
          })),
        },
      }
    : undefined;

const hitsCritically: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 28, d20TestRoll: { tag: "single", naturalD20: 20 } } }
    : undefined;

/** Every damage die shows 2. */
const rollsTwos: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? {
        value: (
          hole.damageDice as { groups: readonly { dice: number }[] }
        ).groups.map(({ dice }) => ({
          results: Array.from({ length: dice }, () => 2),
        })),
      }
    : undefined;

describe.each(SURFACES)(
  "Radiant Strikes in a Wild Shape form on the %s surface",
  (surface) => {
    it(
      "adds the d8 to the Wolf's Unarmed Strike and not to its Bite",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const characterId = await paladinDruid(table);
          await table.played("start_battle", {
            battleId: "battle:radiant-wolf",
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
          await table.act(
            ({ label }) => label === "Wild Shape: Wolf",
            [mergesEquipment],
          );
          const strikes = async (attack: string, roll: Answer) => {
            const before = await table.played("read_battle_state", {});
            const after = await table.act(
              casts(`Attack action with ${attack}`),
              [attacksFrom(OGRE, 5), roll, rollsTwos],
            );
            return (
              (hitPointsOf(before, OGRE) ?? 0) - (hitPointsOf(after, OGRE) ?? 0)
            );
          };
          // The Wolf's Unarmed Strike deals a fixed 3.
          expect(await strikes("Unarmed Strike", hits)).toBe(3 + 2);
          expect(await strikes("Unarmed Strike", hitsCritically)).toBe(3 + 4);
          await table.endTurn();
          await table.endTurn();
          // The Bite's 1d6 + 2.
          expect(await strikes("Bite", hits)).toBe(2 + 2);
          await table.endTurn();
          await table.goesOn();
        });
      },
    );
  },
);
