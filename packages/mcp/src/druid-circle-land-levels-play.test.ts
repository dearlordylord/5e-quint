// RAW: .references/srd-5.2.1/classes.md:4412, "Level 3: Circle of the Land
// Spells": "you have the spells listed for your Druid level and lower
// prepared." The rows are classes.md:4414-4527.
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { SURFACES, Table } from "./damage-reaction-table.test-support.ts";

const ROWS = {
  polar: [
    "fog_cloud",
    "hold_person",
    "ray_of_frost",
    "sleet_storm",
    "ice_storm",
    "cone_of_cold",
  ],
  temperate: [
    "misty_step",
    "shocking_grasp",
    "sleep",
    "lightning_bolt",
    "freedom_of_movement",
    "tree_stride",
  ],
  tropical: [
    "acid_splash",
    "ray_of_sickness",
    "web",
    "stinking_cloud",
    "polymorph",
    "insect_plague",
  ],
  arid: [
    "blur",
    "burning_hands",
    "fire_bolt",
    "fireball",
    "blight",
    "wall_of_stone",
  ],
} as const;
/** The Circle Spells that no battle can cast. */
const OUTSIDE_BATTLE: readonly string[] = [
  "wall_of_stone",
  "tree_stride",
  "polymorph",
];
const FORMS = [
  "rat",
  "riding_horse",
  "spider",
  "wolf",
  "cat",
  "frog",
  "lizard",
  "weasel",
].map((form) => `stat_block_${form}`);

const LandSheetSchema = Schema.Struct({
  detail: Schema.Struct({
    sheetProjection: Schema.Struct({
      druidCircleLand: Schema.Unknown,
      classSpellBattleSupport: Schema.Array(
        Schema.Struct({
          spellId: Schema.String,
          tag: Schema.String,
          nextStep: Schema.String,
        }),
      ),
    }),
  }),
});
const sheetOf = async (table: Table, characterId: string) =>
  Schema.decodeUnknownSync(LandSheetSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  ).detail.sheetProjection;

const landDruid = (
  table: Table,
  classPath: readonly [string, ...string[]],
  forms: number,
) =>
  createsCharacter(table, {
    name: "druid",
    classPath,
    abilityScores: { str: 8, dex: 14, con: 12, int: 10, wis: 15, cha: 13 },
    options: [
      "background_soldier",
      "species_human",
      "subclass_druid_circle_of_the_land",
      "option_b",
      "feat_ability_score_improvement",
      // Fog Cloud and Ice Storm are chosen, and the polar land prepares them.
      "fog_cloud",
      "ice_storm",
    ],
    finalize: {
      druidCircleLand: { land: "arid" },
      druidWildShapeKnownFormStatBlockIds: FORMS.slice(0, forms),
    },
  });

describe.each(SURFACES)(
  "Circle Spells by level on the %s surface",
  (surface) => {
    test(
      "a Druid 9 has every row of each land it takes, and sees which spells a battle can't cast",
      { timeout: 120_000 },
      () =>
        Table.open(surface, async (table) => {
          const druid = await landDruid(
            table,
            ["class_druid", ...Array<string>(8).fill("class_druid")],
            8,
          );
          for (const land of [
            "polar",
            "temperate",
            "tropical",
            "arid",
          ] as const) {
            await accepted(
              table,
              surface === "chatgpt"
                ? "complete_long_rest"
                : "apply_character_session_operation",
              {
                characterId: druid,
                operation: {
                  kind: "completeLongRest",
                  timing: { tag: "noPriorLongRest" },
                  restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
                  druidCircleLandChoice: land,
                },
              },
            );
            const sheet = await sheetOf(table, druid);
            expect(sheet.druidCircleLand).toEqual({
              land,
              spellIds: ROWS[land],
            });
            for (const spellId of ROWS[land]) {
              expect(
                sheet.classSpellBattleSupport
                  .filter((spell) => spell.spellId === spellId)
                  .map(({ nextStep }) => nextStep),
                spellId,
              ).toEqual([
                OUTSIDE_BATTLE.includes(spellId)
                  ? "planWithoutBattleCasting"
                  : "discoverBattleActs",
              ]);
            }
          }
        }),
    );

    test(
      "a Druid 5 / Fighter 4 has the rows of its Druid level, not of its character level",
      { timeout: 120_000 },
      () =>
        Table.open(surface, async (table) => {
          const druid = await landDruid(
            table,
            [
              "class_druid",
              ...Array<string>(4).fill("class_druid"),
              ...Array<string>(4).fill("class_fighter"),
            ],
            6,
          );
          expect((await sheetOf(table, druid)).druidCircleLand).toEqual({
            land: "arid",
            spellIds: ROWS.arid.slice(0, 4),
          });
        }),
    );
  },
);
