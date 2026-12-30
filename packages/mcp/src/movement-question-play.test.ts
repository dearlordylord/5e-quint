// A movement question names each fact of the route that the engine can use, and
// each creature here moves by the question's own words.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { castsAt, failsSave } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  casterAgainst,
  MONSTER,
  touches,
} from "./nowhere-to-go-battle.test-support.ts";
import {
  crossesSpaceOf,
  goesAsDirected,
  landsSafely,
  movesBy,
} from "./movement-answers.test-support.ts";

const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              movement: Schema.Struct({ spentFeet: Schema.Number }),
            }),
          ),
        }),
      }),
    }),
  }),
});

async function movementSpentBy(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(CheckpointSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.movement.spentFeet;
}

const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;
const isMove = labelled("Move");

/** Answers only the self-altitude route the current movement question offers. */
const changesOwnAltitude = (distanceFeet: number, remainingFeet: number) =>
  movesBy(
    "controlledVerticalSuspensionMovement",
    { distanceFeet },
    ({
      maxAltitudeChangeFeet: _maximum,
      required: _required,
      selfAltitude,
      ...suspension
    }) => {
      expect(selfAltitude).toMatchObject({ remainingFeet });
      return {
        ...suspension,
        movementMode: "selfAltitude",
        altitudeChange: { direction: "up", distanceFeet },
      };
    },
  );

const answers =
  (kind: string, value: Json | readonly Json[]): Answer =>
  (hole) =>
    hole.kind === kind ? { value } : undefined;

/** The Evoker leaves every creature to the spell. */
const protectsNobody: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? { value: { targetIds: [] }, spatialFacts: [] }
    : undefined;

describe.each(SURFACES)("a movement question on the %s surface", (surface) => {
  /** The moves of a battle against two Ogres, up to its end. */
  const plays = (
    caster: Parameters<typeof casterAgainst>[0],
    game: (table: Table) => Promise<void>,
  ) =>
    Table.play(
      surface,
      casterAgainst(caster, "ogre", "ogre"),
      async (table) => {
        await game(table);
        await table.goesOn();
      },
    );

  // spells.md:3433: "jump up to 30 feet by spending 10 feet of movement."
  it("asks how a jumper lands", async () => {
    await plays("Jumper", async (table) => {
      await table.act(labelled("Jump"), [touches(CASTER)]);
      await table.act(casts("jump up to 30 feet"), [
        movesBy(
          "fixedCostMovementReplacement",
          { distanceFeet: 30 },
          landsSafely,
        ),
      ]);
      expect(await movementSpentBy(table, CASTER)).toBe(10);
    });
  });

  // spells.md:3490: "The target can move only by pushing or pulling against a
  // fixed object or surface within reach".
  it("asks what a levitating creature moves along", async () => {
    await plays("Levitator", async (table) => {
      await table.act(labelled("Levitate"), [
        castsAt(CASTER),
        answers("controlledVerticalSuspensionInitialRise", {
          distanceFeet: 10,
        }),
      ]);
      await table.act(isMove, [
        movesBy(
          "controlledVerticalSuspensionMovement",
          { activity: "climbing" },
          ({
            maxAltitudeChangeFeet,
            required: _required,
            selfAltitude: _selfAltitude,
            ...suspension
          }) => ({
            ...suspension,
            fixedObjectOrSurfaceWithinReach: true,
            altitudeChange: {
              direction: "up",
              distanceFeet: Math.min(10, Number(maxAltitudeChangeFeet)),
            },
          }),
        ),
      ]);
      expect(await movementSpentBy(table, CASTER)).toBe(20);
    });
  });

  // Levitate: changing your own altitude is part of your move, up to 20 feet.
  it("keeps one self-altitude budget across a recast and resets it next turn", async () => {
    await Table.open(surface, async (table) => {
      const characterId = await createsCharacter(table, {
        name: CASTER,
        classPath: [
          "class_sorcerer",
          "class_sorcerer",
          "class_sorcerer",
          "class_sorcerer",
          "class_sorcerer",
        ],
        abilityScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
        options: [
          "background_soldier",
          "species_human",
          "option_b",
          "two_and_one:cha:con",
          "levitate",
          "shield",
          "dispel_magic",
        ],
      });
      await table.played("start_battle", {
        battleId: "battle:levitate-turn-budget",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId,
            combatantId: CASTER,
            ammunitionStocks: [],
            initiative: 20,
          },
          ...[MONSTER, "second-monster"].map((combatantId, index) => ({
            kind: "statBlock",
            statBlockId: "stat_block_ogre",
            combatantId,
            ammunitionStocks: [],
            initiative: 10 - index,
            admissionSource: { kind: "encounterParticipant" },
          })),
        ],
      });
      const levitates = () =>
        table.act(castsSpell("Levitate"), [
          castsAt(CASTER),
          answers("controlledVerticalSuspensionInitialRise", {
            distanceFeet: 10,
          }),
        ]);
      await levitates();
      // A fresh caster turn leaves its Action available for the recast.
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.act(isMove, [changesOwnAltitude(15, 20)]);
      expect(await movementSpentBy(table, CASTER)).toBe(15);
      await levitates();
      // Replacing the spell occurrence must leave only five feet this turn.
      await table.act(isMove, [changesOwnAltitude(5, 5)]);
      expect(await movementSpentBy(table, CASTER)).toBe(20);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.act(isMove, [changesOwnAltitude(20, 20)]);
      expect(await movementSpentBy(table, CASTER)).toBe(20);
      await table.goesOn();
      expect(await accepted(table, "list_characters", {})).toMatchObject({
        characters: [
          {
            spellSlots: expect.arrayContaining([
              { spellLevel: 2, count: 3, expended: 2 },
            ]),
          },
        ],
      });
    });
  });

  // spells.md, "Gust of Wind": "must spend 2 feet of movement for every 1 foot
  // it moves when moving closer to you."
  it("names the wind that a creature walks against", async () => {
    await plays("Wind caster", async (table) => {
      await table.act(labelled("Gust of Wind"), [
        protectsNobody,
        answers("savingThrowOutcome", {
          area: {
            kind: "directionalPersistentAreaArea",
            originAnchorId: CASTER,
            affectedTargetIds: [],
            areaId: "wind",
            directionId: "north",
            creaturePushes: [],
          },
          outcomes: [],
        }),
      ]);
      await table.endTurn();
      await table.act(isMove, [
        movesBy(
          "directionalPersistentAreaMovement",
          { movesCloserThroughDirectionalArea: true },
          ({ areas }) => {
            const [area] = Schema.decodeUnknownSync(Schema.Tuple([JsonSchema]))(
              areas,
            );
            return area;
          },
        ),
      ]);
      expect(await movementSpentBy(table, MONSTER)).toBe(20);
    });
  });

  // spells.md:5145: "The area becomes Difficult Terrain for the duration."
  it("names the spell area that a creature walks into", async () => {
    await plays("Spike grower", async (table) => {
      await table.act(labelled("Spike Growth"), [
        answers("spellAreaChoice", {
          kind: "anchoredPointOriginSphereArea",
          areaId: "spikes",
          originAnchor: { kind: "tableSelectedPoint" },
        }),
      ]);
      await table.endTurn();
      const hurt = await table.act(isMove, [
        movesBy(
          "areaDifficultTerrain",
          { difficultTerrain: "areaDifficultTerrain" },
          ({ kind, sources }) => ({
            kind,
            sources: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
              sources,
            ).map((source) => ({ ...source, damageDistanceFeet: 10 })),
          }),
        ),
        // 2d4 Piercing damage for every 5 feet: asked twice, for 4 each time.
        answers("rolledDice", [{ results: [2, 2] }]),
      ]);
      expect(hitPointsOf(hurt, MONSTER)).toBe(68 - 8);
      expect(await movementSpentBy(table, MONSTER)).toBe(20);
    });
  });

  // playing-the-game.md:1013: "you can pass through the space of ... a creature
  // that has the Incapacitated condition".
  it("names the creature whose space another can cross", async () => {
    await plays("Bard", async (table) => {
      await table.act(labelled("Hypnotic Pattern"), [
        failsSave(MONSTER, {
          kind: "saveGatedAreaControlArea",
          originAnchorId: CASTER,
          affectedTargetIds: [MONSTER],
          cubeSideFeet: 30,
          affectedCreatureWitnesses: [
            { targetId: MONSTER, inCube: true, canSeePattern: true },
          ],
        }),
      ]);
      await table.act(isMove, [
        movesBy(
          "creatureSpaceTraversal",
          { difficultTerrain: "tableTerrain" },
          (request) => {
            expect(request.occupantIds).toEqual([MONSTER]);
            return crossesSpaceOf(MONSTER);
          },
        ),
      ]);
      expect(await movementSpentBy(table, CASTER)).toBe(20);
    });
  });

  // classes.md:5214: "you gain the ability to move along vertical surfaces and
  // across liquids on your turn without falling during the movement."
  it("asks a Monk of level 9 whether it runs up a wall", async () => {
    await plays("Monk", async (table) => {
      await table.act(isMove, [
        movesBy("acrobaticMovement", {}, ({ kind, paths }) => {
          expect(paths).toEqual(["alongVerticalSurface", "acrossLiquid"]);
          return {
            kind,
            paths: ["alongVerticalSurface"],
            withoutFallingDuringMovement: true,
          };
        }),
      ]);
      expect(await movementSpentBy(table, CASTER)).toBe(10);
    });
  });

  // spells.md:1133: "Each Charmed target must use as much of its movement as
  // possible to move in that direction on its next turn".
  it("names the direction that a caster chose for the walk", async () => {
    await plays("Commander", async (table) => {
      await table.act(labelled("Compulsion"), [
        touches(MONSTER),
        failsSave(MONSTER),
      ]);
      await table.act(labelled("Choose Movement Direction"), [
        answers("directedMoveDirectionChoice", { directionId: "north" }),
      ]);
      await table.endTurn();
      await table.act(casts("Directed Move"), [
        movesBy("directedMove", { distanceFeet: 40 }, goesAsDirected),
        failsSave(MONSTER),
      ]);
      expect(await movementSpentBy(table, MONSTER)).toBe(40);
    });
  });
});
