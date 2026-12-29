// .references/srd-5.2.1/spells.md, "Plant Growth", played from the casting to
// the end of the battle, with a character that the tools make.
import { describe, expect, it } from "vitest";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  noting,
  rolls,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { movementSpentBy, movesBy } from "./movement-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const THICKET = "thicket";
const BRAMBLES = "brambles";

/** Two level 3 Spell Slots, and Shield from the Sage's Magic Initiate. */
const DRUID: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_druid",
    "class_druid",
    "class_druid",
    "class_druid",
    "class_druid",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
  options: [
    "species_human",
    "option_b",
    "background_sage",
    "two_and_one:wis:con",
    "subclass_druid_circle_of_the_land",
    "plant_growth",
  ],
  byQuestion: {
    origin_feat_magic_initiate_level_one_spell_choice: ["shield"],
  },
  finalize: {
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: [
      "stat_block_wolf",
      "stat_block_spider",
      "stat_block_baboon",
      "stat_block_rat",
      "stat_block_cat",
      "stat_block_weasel",
    ],
  },
};

/** The tools make the Druid, who goes before the Ogre. */
async function startsBattle(table: Table) {
  await table.played("start_battle", {
    battleId: "battle:plant-growth",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: await createsCharacter(table, DRUID),
        combatantId: CASTER,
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

const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table);
      await play(table);
    });

const overgrown =
  (areaId: string, kind = "movementCostArea"): Answer =>
  (hole) =>
    hole.kind === "spellAreaChoice" ? { value: { kind, areaId } } : undefined;

const castsPlantGrowth = (table: Table, area: Answer) =>
  table.act(castsSpell("Plant Growth"), [area]);

type Crossing = readonly [areaId: string, distanceFeet: number];

const isMove = ({ label }: { readonly label: string }) => label === "Move";

/** The acting creature walks, with these feet of its path inside each area. */
const walks = (
  table: Table,
  segment: Json,
  crossings: readonly Crossing[],
  asked: Json[] = [],
) =>
  table.act(isMove, [
    noting(asked),
    movesBy("movementCostArea", segment, ({ kind }) => ({
      kind,
      crossings: crossings.map(([areaId, distanceFeet]) => ({
        areaId,
        distanceFeet,
      })),
    })),
  ]);

const SAME_AREA =
  "Each movementCostArea crossing names a different area from the movement question.";

describe.each(SURFACES)("Plant Growth on the %s tools", (surface) => {
  it(
    "slows the Ogre and then its own caster, who casts Shield between the two",
    plays(surface, async (table) => {
      const questions: Json[] = [];
      await table.act(castsSpell("Plant Growth"), [
        noting(questions),
        overgrown(THICKET),
      ]);
      expect(questions).toMatchObject([
        {
          kind: "spellAreaChoice",
          area: { kind: "pointOriginSphere", radiusFeet: 100 },
          casterMayExcludeAreas: true,
        },
      ]);
      await table.endTurn();

      const asked: Json[] = [];
      await walks(table, { distanceFeet: 15 }, [[THICKET, 5]], asked);
      expect(asked).toMatchObject([
        {
          factRequests: [
            {
              kind: "movementCostArea",
              areas: [{ areaId: THICKET, feetPerFoot: 4 }],
            },
          ],
        },
      ]);
      // 10 feet outside, and 5 inside for 20.
      expect(await movementSpentBy(table, OGRE)).toBe(30);
      const unhurt = hitPointsOf(
        await table.played("read_battle_state", {}),
        CASTER,
      );
      const offered = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        rolls(15),
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const missed = await table.react(
        offered,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(missed, CASTER)).toBe(unhurt);
      await table.endTurn();

      await walks(
        table,
        { distanceFeet: 5, difficultTerrain: "tableTerrain" },
        [[THICKET, 5]],
      );
      expect(await movementSpentBy(table, CASTER)).toBe(25);
      await table.goesOn();
    }),
  );

  it(
    "overgrows a second area, and then has no slot for a third",
    plays(surface, async (table) => {
      await castsPlantGrowth(table, overgrown(THICKET));
      await table.endTurn();
      await table.endTurn();
      // The saved game keeps the thicket.
      await table.reopen();
      await refuses(
        table,
        castsPlantGrowth(table, overgrown(THICKET)),
        "A movement cost area must have a name no other one has.",
        "spellAreaChoice",
      );
      await cancelsAction(table);
      await castsPlantGrowth(table, overgrown(BRAMBLES));
      await walks(table, { distanceFeet: 7 }, [
        [THICKET, 4],
        [BRAMBLES, 2],
      ]);
      expect(await movementSpentBy(table, CASTER)).toBe(25);
      await table.endTurn();
      await table.endTurn();
      expect((await table.acts()).some(castsSpell("Plant Growth"))).toBe(false);
      await table.goesOn();
    }),
  );

  it(
    "refuses another kind of area, and can be called off",
    plays(surface, async (table) => {
      await refuses(
        table,
        castsPlantGrowth(
          table,
          overgrown(THICKET, "unanchoredPointOriginSphereArea"),
        ),
        "The spell's area is a movementCostArea with its areaId",
        "spellAreaChoice",
      );
      await cancelsAction(table);
      const walk: Json[] = [];
      await table.act(isMove, [
        noting(walk),
        (hole) =>
          hole.kind === "movement"
            ? {
                value: {
                  speedKind: "walk",
                  path: [
                    {
                      distanceFeet: 10,
                      activity: "ordinary",
                      difficultTerrain: "none",
                      movesCloserThroughDirectionalArea: false,
                      draggedGrappledTargetIds: [],
                    },
                  ],
                  provokedOpportunityAttacks: [],
                },
              }
            : undefined,
      ]);
      expect(walk).toMatchObject([{ factRequests: [] }]);
      expect(await movementSpentBy(table, CASTER)).toBe(10);
      await castsPlantGrowth(table, overgrown(THICKET));
      await table.goesOn();
    }),
  );

  it.each<readonly [string, number, readonly Crossing[], string]>([
    ["an area that nobody has overgrown", 5, [[BRAMBLES, 5]], SAME_AREA],
    [
      "one area twice",
      5,
      [
        [THICKET, 2],
        [THICKET, 2],
      ],
      SAME_AREA,
    ],
    [
      "more feet inside than the path has",
      5,
      [[THICKET, 6]],
      "can't be more than the path's distance",
    ],
    [
      "a walk that costs more than its Speed",
      10,
      [[THICKET, 10]],
      "Movement cost exceeds the combatant's remaining Movement.",
    ],
  ])("refuses %s, and can be called off", (_walk, feet, crossings, message) =>
    plays(surface, async (table) => {
      await castsPlantGrowth(table, overgrown(THICKET));
      await refuses(
        table,
        walks(table, { distanceFeet: feet }, crossings),
        message,
        "movement",
      );
      await cancelsAction(table);
      expect(await movementSpentBy(table, CASTER)).toBe(0);
      await walks(table, { distanceFeet: 5 }, [[THICKET, 5]]);
      expect(await movementSpentBy(table, CASTER)).toBe(20);
      await table.goesOn();
    })(),
  );
});

playsGoOnRecord(import.meta.filename);
