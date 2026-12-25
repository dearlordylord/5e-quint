// .references/srd-5.2.1/spells.md:4709 (Sanctuary): "any creature who targets
// the warded creature with an attack roll or a damaging spell must succeed on a
// Wisdom saving throw or either choose a new target or lose the attack or
// spell."
// rules-glossary.md, "Grappling": a body part that holds a creature can't be
// used "to target another creature unless it ends the grapple" (ASSUMPTIONS
// A128). monsters-A-Z.md, Crocodile, "Bite": "If the target is a Medium or
// smaller creature, it has the Grappled condition (escape DC 12). While
// Grappled, the target has the Restrained condition."
// The table makes a Cleric and a Fighter with the creation tools and plays a
// Crocodile against them. When the Crocodile fails the save, the new targets
// it is offered are the ones its Bite can take: never the Crocodile itself,
// and nobody else while its jaws hold a creature.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  misses,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { ActSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import {
  losesTheAttack,
  newTarget,
  sanctuaryQuestion,
  throwsAt,
  turnsTo,
  wards,
} from "./sanctuary-answers.test-support.ts";

const CLERIC = "cleric";
const FIGHTER = "fighter";
const CROCODILE = "crocodile";

async function startsBattle(table: Table) {
  const cleric = await createsCharacter(table, {
    name: CLERIC,
    classPath: ["class_cleric"],
    abilityScores: { str: 8, dex: 12, con: 14, int: 10, wis: 15, cha: 13 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:cha",
      "sanctuary",
      "bless",
      "cure_wounds",
      "guiding_bolt",
    ],
  });
  const fighter = await createsCharacter(table, {
    name: FIGHTER,
    classPath: ["class_fighter"],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: ["background_soldier", "species_human", "two_and_one:str:con"],
  });
  const character = (
    characterId: string,
    name: string,
    initiative: number,
  ) => ({
    kind: "characterSession",
    characterId,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:sanctuary-new-target",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "statBlock",
        statBlockId: "stat_block_crocodile",
        combatantId: CROCODILE,
        initiative: 20,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      character(cleric, CLERIC, 15),
      character(fighter, FIGHTER, 10),
    ],
  });
  if (refused) throw new Error(text);
}

const bite = ({ summary }: typeof ActSchema.Type) =>
  summary === "Take the Attack action with Bite.";

const walks =
  (provokedOpportunityAttacks: readonly Json[]): Answer =>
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
            provokedOpportunityAttacks,
          },
        }
      : undefined;
const throwsJavelin = ({ summary }: typeof ActSchema.Type) =>
  summary === "Take the Attack action by throwing Javelin.";

const moves = ({ label }: typeof ActSchema.Type) => label === "Move";

const QuestionSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      }),
    }),
  }),
});
async function openQuestion(table: Table): Promise<Json> {
  const { json } = await table.call("read_battle_state", {});
  const [hole] =
    Schema.decodeUnknownSync(OpenSchema)(json).operation.result.envelope
      .frontier.holes;
  if (!Schema.is(QuestionSchema)(hole)) throw new Error("No question is open.");
  return hole;
}

const InvalidSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
    }),
  }),
});
const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ message: Schema.String }),
    }),
  }),
});

/** Gives a wrong answer to the open question; the question stays open. */
async function refusal(table: Table, fill: Json): Promise<string> {
  const { kind, holeId } = Schema.decodeUnknownSync(QuestionSchema)(
    await openQuestion(table),
  );
  const { json, refused } = await table.tries({ kind, holeId, ...fill });
  expect(
    Schema.decodeUnknownSync(QuestionSchema)(await openQuestion(table)).holeId,
  ).toBe(holeId);
  return refused
    ? Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.details
        .message
    : Schema.decodeUnknownSync(InvalidSchema)(json).operation.result.result
        .message;
}

const ConditionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
            }),
          ),
        }),
      }),
    }),
  }),
});
async function conditionsOf(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ConditionsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.conditions;
}

describe.each(SURFACES)("Sanctuary on the %s surface", (surface) => {
  it(
    "offers the Crocodile only the new targets its Bite can take",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);

        // Round 1: the Crocodile's Bite misses the Fighter.
        await table.act(bite, [attacksFrom(FIGHTER, 5), misses]);
        await table.endTurn();

        // The Cleric wards itself.
        await table.act(casts("Sanctuary"), [wards(CLERIC)]);
        await table.endTurn();

        // The Fighter walks away, and the Crocodile's Opportunity Attack misses.
        const provoked = await table.act(moves, [
          walks([{ reactorId: CROCODILE, distanceFeet: 5 }]),
        ]);
        await table.react(provoked, "opportunityAttack", [misses]);
        await table.endTurn();

        // Round 2: the Crocodile follows and bites the warded Cleric. It fails
        // the save, and only the Fighter can take the Bite instead.
        await table.act(moves, [walks([])]);
        await expect(table.act(bite, [attacksFrom(CLERIC, 5)])).rejects.toThrow(
          "Nobody answers",
        );
        const warded = await openQuestion(table);
        expect(sanctuaryQuestion(warded).choices).toEqual([FIGHTER]);
        expect(await refusal(table, newTarget(warded, CROCODILE, 5))).toContain(
          "isn't one of the creatures",
        );
        expect(await refusal(table, newTarget(warded, CLERIC, 5))).toContain(
          "isn't one of the creatures",
        );
        await table.settle(await table.played("read_battle_state", {}), [
          turnsTo(FIGHTER, 5),
          hits,
          rollsTwos,
        ]);
        expect(await conditionsOf(table, FIGHTER)).toContain("grappled");
        await table.endTurn();

        // The Cleric wards the Fighter too.
        await table.act(casts("Sanctuary"), [wards(FIGHTER)]);
        await table.endTurn();
        await table.endTurn();

        // Round 3: the jaws hold the Fighter, so the Bite can take nobody else.
        const held: Json[] = [];
        await expect(
          table.act(bite, [noting(held), attacksFrom(FIGHTER, 5)]),
        ).rejects.toThrow("Nobody answers");
        expect(
          held.find(({ kind }) => kind === "targetChoice")?.choices,
        ).toEqual([FIGHTER]);
        const holding = await openQuestion(table);
        expect(sanctuaryQuestion(holding).choices).toEqual([]);
        expect(await refusal(table, newTarget(holding, CLERIC, 5))).toContain(
          "isn't one of the creatures",
        );
        await table.settle(await table.played("read_battle_state", {}), [
          losesTheAttack,
        ]);
        await table.goesOn();
      });
    },
  );

  // The ward's question can't ask where a thrown weapon lands: the throw's own
  // question already did.
  it("asks for the save against a thrown weapon", async () => {
    await Table.open(surface, async (table) => {
      await startsBattle(table);
      await table.endTurn();
      await table.act(casts("Sanctuary"), [wards(CROCODILE)]);
      await table.endTurn();
      await expect(
        table.act(throwsJavelin, [throwsAt(CROCODILE, 20)]),
      ).rejects.toThrow("Nobody answers");
      expect(sanctuaryQuestion(await openQuestion(table)).choices).toEqual([
        CLERIC,
      ]);
      await table.settle(await table.played("read_battle_state", {}), [
        losesTheAttack,
      ]);
      await table.goesOn();
    });
  });
});
