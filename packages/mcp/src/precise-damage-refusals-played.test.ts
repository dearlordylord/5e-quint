// Wrong dice and nearby-enemy answers are corrected at the actual question,
// with tools-created characters, before both surfaces finish the battle.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  keepsConcentration,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import {
  actsUpTo,
  answersRest,
  refusal,
  rollsFor,
  wards,
} from "./lowering-dice-play.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";

const HERO = "hero";
const RESISTANCE = "Resistance damage reduction (1d4)";
const RAY = "Source damage roll penalty (1d8)";
const SCORES = { str: 8, dex: 12, con: 14, int: 10, wis: 15, cha: 13 };

async function starts(table: Table, wishes: CharacterWishes) {
  const characterId = await createsCharacter(table, wishes);
  return table.played("start_battle", {
    battleId: "battle:precise-damage-refusals",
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

async function ends(table: Table) {
  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
  const read = await table.call("read_battle_state", {});
  expect(read.refused, read.text).toBe(false);
  expect(read.json).toMatchObject({
    operation: {
      result: { envelope: null, session: { battleState: { tag: "none" } } },
    },
  });
}

async function wrongDice(table: Table, sides: 4 | 8) {
  const before = await table.played("read_battle_state", {});
  expect(await refusal(table, { value: [{ results: [sides + 1] }] })).toContain(
    `filled die roll ${sides + 1} is outside d${sides}`,
  );
  expect(await refusal(table, { value: [{ results: [1, 2] }] })).toContain(
    "filled dice count does not match current phase",
  );
  const after = await table.played("read_battle_state", {});
  expect(after.operation.result.envelope).toEqual(
    before.operation.result.envelope,
  );
}

const FeatureTargetSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});
const pointsAtOgre: Answer = (hole) =>
  hole.kind === "targetChoice" && Schema.is(FeatureTargetSchema)(hole)
    ? {
        value: OGRE,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, targetId: OGRE }],
      }
    : undefined;
const radiantSpark: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" &&
  hole.label === "Restore Hit Points, or deal Necrotic or Radiant damage"
    ? { value: "radiantDamage" }
    : undefined;

const FactsSchema = Schema.Struct({
  spatialFacts: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});
const withNearbyEnemies =
  (enemyIds: readonly string[]): Answer =>
  (hole) => {
    const fill = castsAt(OGRE, undefined, { distanceFeet: 30 })(hole);
    if (fill === undefined) return undefined;
    return {
      ...fill,
      spatialFacts: Schema.decodeUnknownSync(FactsSchema)(
        fill,
      ).spatialFacts.map((fact) =>
        fact.kind === "rangedAttackEnemyProximity"
          ? {
              ...fact,
              enemies: enemyIds.map((enemyId) => ({
                enemyId,
                distanceFeet: 5,
                enemyCanSeeAttacker: true,
              })),
            }
          : fact,
      ),
    };
  };

describe.each(SURFACES)(
  "precise damage refusals on the %s surface",
  (surface) => {
    it(
      "keeps Resistance's dice reason and accepts the corrected d4",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const started = await starts(table, {
            name: HERO,
            classPath: ["class_cleric", "class_cleric"],
            abilityScores: SCORES,
            options: [
              "background_acolyte",
              "species_human",
              "two_and_one:wis:cha",
              "resistance",
              "sacred_flame",
              "guidance",
            ],
          });
          await table.act(casts("Resistance"), wards(OGRE, "radiant"));
          await table.endTurn();
          await table.endTurn();
          expect(
            await actsUpTo(table, ({ label }) => label === "Divine Spark", [
              radiantSpark,
              pointsAtOgre,
              rollsFor("Healing or damage (1d8 + Wisdom modifier)", [6]),
              failsSave(OGRE),
            ]),
          ).toBe(RESISTANCE);
          await wrongDice(table, 4);
          const resolved = await answersRest(table, [
            rollsFor(RESISTANCE, [3]),
          ]);
          // Cleric 2: 6 + Wisdom 3, reduced by the corrected d4's 3.
          expect(hitPointsOf(resolved, OGRE)).toBe(
            Number(hitPointsOf(started, OGRE)) - 6,
          );
          await table.endTurn();
          await ends(table);
        });
      },
    );

    it(
      "keeps Ray of Enfeeblement's dice reason and accepts the corrected d8",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const started = await starts(table, {
            name: HERO,
            classPath: ["class_wizard", "class_wizard", "class_wizard"],
            abilityScores: {
              str: 8,
              dex: 14,
              con: 13,
              int: 15,
              wis: 12,
              cha: 10,
            },
            options: [
              "background_sage",
              "species_human",
              "ray_of_enfeeblement",
              "option_b",
            ],
            byQuestion: {
              "class_wizard:c:wizard_spellbook_choices": [
                "burning_hands",
                "chromatic_orb",
                "mage_armor",
                "magic_missile",
                "shield",
                "sleep",
                "detect_magic",
                "feather_fall",
                "ray_of_enfeeblement",
                "acid_arrow",
              ],
              "wizard_evocation_savant:c:wizard_spellbook_choices": [
                "scorching_ray",
                "shatter",
              ],
            },
          });
          await table.act(castsSpell("Ray of Enfeeblement"), [
            castsAtOnly(OGRE),
            failsSave(OGRE),
          ]);
          await table.endTurn();
          expect(
            await actsUpTo(
              table,
              ({ summary }) => summary.includes("Greatclub"),
              [
                attacksFrom(HERO, 5),
                hits,
                (hole) =>
                  "sourceDamageRollPenalty" in hole
                    ? undefined
                    : rollsTwos(hole),
              ],
            ),
          ).toBe(RAY);
          await wrongDice(table, 8);
          const resolved = await answersRest(table, [
            rollsFor(RAY, [3]),
            ifAsked(keepsConcentration),
          ]);
          // The Ogre's two d8s rolled 2 each, plus 4, less the corrected penalty 3.
          expect(hitPointsOf(resolved, HERO)).toBe(
            Number(hitPointsOf(started, HERO)) - 5,
          );
          await table.act(
            ({ label }) => label === "End Turn",
            [ifAsked(failsSave(OGRE))],
          );
          await ends(table);
        });
      },
    );

    it(
      "distinguishes repeated, self and unknown nearby enemies before correction",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const started = await starts(table, {
            name: HERO,
            classPath: ["class_sorcerer"],
            abilityScores: SCORES,
            options: ["background_soldier", "species_human", "fire_bolt"],
          });
          let open = await refuses(
            table,
            table.act(castsSpell("Fire Bolt"), [
              withNearbyEnemies([OGRE, OGRE]),
            ]),
            `Ranged attack enemy proximity list repeats combatant ${OGRE}.`,
          );
          const before = open.operation.result.envelope;
          open = await refuses(
            table,
            table.settle(open, [withNearbyEnemies([HERO])]),
            `Ranged attacker ${HERO} cannot be listed as its own nearby enemy.`,
          );
          expect(open.operation.result.envelope).toEqual(before);
          open = await refuses(
            table,
            table.settle(open, [withNearbyEnemies(["unknown-enemy"])]),
            "Ranged attack enemy proximity list names unknown combatant unknown-enemy.",
          );
          expect(open.operation.result.envelope).toEqual(before);
          const resolved = await table.settle(open, [
            withNearbyEnemies([]),
            hits,
            rollsSpellDamage(2),
          ]);
          expect(hitPointsOf(resolved, OGRE)).toBe(
            Number(hitPointsOf(started, OGRE)) - 2,
          );
          await table.endTurn();
          await ends(table);
        });
      },
    );
  },
);
