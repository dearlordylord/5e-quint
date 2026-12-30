// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-teleport
// .references/srd-5.2.1/character-origins.md:261 (Goliath, Giant Ancestry):
// "you can use the chosen benefit a number of times equal to your Proficiency
// Bonus, and you regain all expended uses when you finish a Long Rest".
// character-origins.md:263 (Cloud's Jaunt): "As a Bonus Action, you magically
// teleport up to 30 feet to an unoccupied space you can see."
// rules-glossary.md, "Teleportation": "This transportation doesn't expend
// movement unless a rule tells you otherwise, and teleportation never provokes
// Opportunity Attacks."
// The table makes a Goliath Fighter 4 with the creation tools, spends a use on
// its sheet, and plays it against an Ogre: it teleports away from the Ogre in
// round 1, and walks away in round 2, which the Ogre's Opportunity Attack
// answers.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { hits, rollsTwos } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  PlayedSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const CLOUD = "cloud";
const OGRE = "ogre";
const GIANT_ANCESTRY = "species_goliath_giant_ancestry";
const TELEPORT_PROFILE = "unit-feature.giant-ancestry-teleport";
const USE_COUNT_PROFILE = "character-sheet.class-feature-use-count-resource";

const DestinationHoleSchema = Schema.Struct({
  kind: Schema.Literal("teleportDestination"),
  holeId: Schema.String,
  label: Schema.String,
  actorId: Schema.String,
  sourceProcedureRef: Schema.Unknown,
  destinationKind: Schema.String,
  maxDistanceFeet: Schema.Number,
});
type DestinationHole = typeof DestinationHoleSchema.Type;

const SheetSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({
          resources: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      }),
    }),
  }),
});

/** The Giant Ancestry uses as the Character Sheet counts them. */
async function sheetUses(table: Table, characterId: string) {
  const { json } = await table.call("inspect_character_session", {
    characterId,
  });
  return Schema.decodeUnknownSync(SheetSchema)(
    json,
  ).operation.result.detail.sheetProjection.resources.find(
    ({ unitId }) => unitId === GIANT_ANCESTRY,
  );
}

const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ code: Schema.String }),
    }),
  }),
});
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

/** What the tools say to a refused answer: its code, or the battle's reason. */
const refusalOf = (json: unknown): string =>
  Schema.is(RefusedSchema)(json)
    ? json.operation.result.details.code
    : Schema.decodeUnknownSync(InvalidSchema)(json).operation.result.result
        .message;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

async function cancelsOpenAction(table: Table): Promise<void> {
  const open = await table.call("read_battle_state", {});
  const { tool, arguments: cancel } = Schema.decodeUnknownSync(
    CancellationSchema,
  )(open.json).operation.result.actionCancellation;
  const cancelled = await table.call(tool, cancel);
  expect(cancelled.refused).toBe(false);
}

type Destination = {
  readonly kind?: string;
  readonly actorId?: string;
  readonly distanceFeet?: number;
  readonly magicSuppressionTransit?: readonly Json[];
};

/** The table's answer: the space the question asks for, `distanceFeet` away. */
function destination(hole: DestinationHole, answer: Destination = {}): Json {
  return {
    kind: "teleportDestination",
    holeId: hole.holeId,
    value: {
      kind: answer.kind ?? hole.destinationKind,
      actorId: answer.actorId ?? hole.actorId,
      sourceProcedureRef: hole.sourceProcedureRef,
      destinationId: "behind-the-boulder",
      distanceFeet: answer.distanceFeet ?? hole.maxDistanceFeet,
      magicSuppressionTransit: answer.magicSuppressionTransit ?? [],
    },
  };
}

const isJaunt = ({ initialHoles = [], readyCalls = [] }: Act) =>
  initialHoles.some((hole) => Schema.is(DestinationHoleSchema)(hole)) ||
  readyCalls.some(({ tool }) => tool === "teleport_with_feature");
type Act = Awaited<ReturnType<Table["acts"]>>[number];

/** A Cloud's Jaunt question that the table answers one try at a time. */
class JauntQuestion {
  readonly #table: Table;
  readonly #surface: Surface;
  readonly #subject: Json | undefined;
  readonly hole: DestinationHole;

  private constructor(
    table: Table,
    surface: Surface,
    subject: Json | undefined,
    hole: unknown,
  ) {
    this.#table = table;
    this.#surface = surface;
    this.#subject = subject;
    this.hole = Schema.decodeUnknownSync(DestinationHoleSchema)(hole);
  }

  /** Opens the question the act asks, as this surface does. */
  static async open(table: Table, surface: Surface): Promise<JauntQuestion> {
    const act = (await table.acts()).find(isJaunt);
    if (act === undefined) throw new Error("Cloud's Jaunt isn't offered.");
    if (surface === "regular") {
      const [hole] = act.initialHoles ?? [];
      return new JauntQuestion(table, surface, act.subject, hole);
    }
    const [ready] = act.readyCalls ?? [];
    if (ready === undefined) throw new Error("Cloud's Jaunt has no call.");
    const opened = await table.played(ready.tool, ready.arguments);
    const [hole] = opened.operation.result.envelope.frontier.holes ?? [];
    return new JauntQuestion(table, surface, undefined, hole);
  }

  async send(fills: readonly Json[]) {
    if (this.#surface === "regular")
      return this.#table.call("fill_battle_hole", {
        subject: this.#subject,
        ...(fills.length === 1 ? { fill: fills[0] } : { fills }),
      });
    return this.#table.call("provide_battle_input", {
      ...(fills.length === 1 ? { fill: fills[0] } : { fills }),
    });
  }

  async refused(answer: Destination): Promise<string> {
    const { refused, json } = await this.send([destination(this.hole, answer)]);
    if (!refused && !Schema.is(InvalidSchema)(json))
      throw new Error("The wrong destination was taken.");
    return refusalOf(json);
  }

  async answered(): Promise<Played> {
    const { refused, text, json } = await this.send([destination(this.hole)]);
    if (refused) throw new Error(text);
    const played = Schema.decodeUnknownSync(PlayedSchema)(json);
    expect(played.operation.result.result?.tag).toBe("resolved");
    return played;
  }
}

async function startsBattle(table: Table, characterId: string) {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:clouds-jaunt",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: CLOUD,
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
  if (refused) throw new Error(text);
}

const walksAway =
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

const spendsOnSheet = (table: Table, surface: Surface, characterId: string) =>
  table.call(
    surface === "chatgpt"
      ? "spend_limited_use"
      : "apply_character_session_operation",
    {
      characterId,
      operation: { kind: "spendLimitedUse", unitId: GIANT_ANCESTRY },
    },
  );

const goliath: CharacterWishes = {
  name: CLOUD,
  classPath: [
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
  ],
  abilityScores: { str: 14, dex: 13, con: 15, int: 8, wis: 12, cha: 10 },
  options: [
    "background_soldier",
    "species_goliath",
    "clouds_jaunt",
    "two_and_one:str:con",
  ],
};

describe.each(SURFACES)("Cloud's Jaunt on the %s surface", (surface) => {
  it(
    "the Goliath spends a use on its sheet, teleports away from the Ogre without an Opportunity Attack, and has no use left",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const cloud = await createsCharacter(table, goliath);
        // A Fighter 4 has a Proficiency Bonus of 2.
        const unspent = await sheetUses(table, cloud);
        expect(unspent).toMatchObject({ count: 2, expended: 0 });
        const spent = await spendsOnSheet(table, surface, cloud);
        expect(spent.refused).toBe(false);
        const afterSheet = await sheetUses(table, cloud);
        expect(afterSheet).toMatchObject({ expended: 1 });
        table.shows({
          unitId: GIANT_ANCESTRY,
          place: "sheet",
          profileIds: [USE_COUNT_PROFILE],
          withRecord: afterSheet,
          withoutRecord: unspent,
        });

        await startsBattle(table, cloud);
        const labels = (await table.acts())
          .filter(isJaunt)
          .map(({ label, summary }) => `${label}|${summary}`);
        expect(labels).toEqual([
          "Giant Ancestry: Cloud's Jaunt|Teleport up to 30 feet with Cloud's Jaunt as a Bonus Action.",
        ]);

        // Round 1: every wrong answer once, then the act is cancelled and
        // nothing is spent.
        const first = await JauntQuestion.open(table, surface);
        expect(first.hole).toMatchObject({
          actorId: CLOUD,
          destinationKind: "unoccupiedVisibleDestination",
          maxDistanceFeet: 30,
          label:
            "Cloud's Jaunt: an unoccupied space within 30 feet that the character can see, to teleport to",
        });
        const wrong: readonly (readonly [Destination, string])[] = [
          [
            { kind: "unoccupiedDestination" },
            "The destination must be the one that the question asks for.",
          ],
          [
            { actorId: OGRE },
            "The destination must be the one that the question asks for.",
          ],
          [
            { distanceFeet: 35 },
            "The destination must be another space within 30 feet.",
          ],
          [
            { distanceFeet: 0 },
            "The destination must be another space within 30 feet.",
          ],
          [
            {
              magicSuppressionTransit: [
                {
                  kind: "magicSuppressionTransit",
                  areaId: "no-field",
                  sourceCombatantId: OGRE,
                  originInsideAura: false,
                  destinationInsideAura: true,
                },
              ],
            },
            "magic-suppression emanation transit witness must reference one active aura.",
          ],
        ];
        for (const [answer, refusal] of wrong)
          expect(await first.refused(answer)).toBe(refusal);
        const twice = await first.send([
          destination(first.hole),
          destination(first.hole),
        ]);
        // The tools refuse two answers to one question before the battle sees them.
        expect(refusalOf(twice.json)).toBe("INVALID_ARGUMENTS");
        await cancelsOpenAction(table);

        // The teleport takes the Goliath away from the Ogre, which gets no
        // Opportunity Attack.
        const before = await table.played("read_battle_state", {});
        const jaunted = await (
          await JauntQuestion.open(table, surface)
        ).answered();
        expect(jaunted.operation.result.envelope.frontier.kind).toBe("acts");
        expect((await table.acts()).filter(isJaunt)).toEqual([]);
        table.actPlayed(GIANT_ANCESTRY, [TELEPORT_PROFILE]);
        await table.endTurn();
        await table.endTurn();

        // Round 2: no use is left. The Goliath walks away, and the Ogre's
        // Opportunity Attack hits it.
        expect((await table.acts()).filter(isJaunt)).toEqual([]);
        const cloudHp = Number(hitPointsOf(before, CLOUD));
        await table.act(
          ({ label }) => label === "Move",
          [walksAway([{ reactorId: OGRE, distanceFeet: 5 }])],
        );
        const struck = await takesWith(table, surface, "Greatclub", [
          hits,
          rollsTwos,
        ]);
        expect(Number(hitPointsOf(struck, CLOUD))).toBeLessThan(cloudHp);
        await table.goesOn();

        expect(await sheetUses(table, cloud)).toEqual({
          tag: "useCountResource",
          unitId: GIANT_ANCESTRY,
          count: 2,
          expended: 2,
        });
        const none = await spendsOnSheet(table, surface, cloud);
        expect(none.refused).toBe(true);
        expect(none.text).toContain("Giant Ancestry has no remaining uses.");
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
