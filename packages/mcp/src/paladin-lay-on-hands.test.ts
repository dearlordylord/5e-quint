// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.touch-healing-pool
// .references/srd-5.2.1/classes.md:5619-5625 (Paladin level 1, Lay On Hands):
// "You have a pool of healing power that replenishes when you finish a Long
// Rest. With that pool, you can restore a total number of Hit Points equal to
// five times your Paladin level." "As a Bonus Action, you can touch a creature
// (which could be yourself) and draw power from the pool of healing to restore
// a number of Hit Points to that creature, up to the maximum amount remaining in
// the pool." "You can also expend 5 Hit Points from the pool of healing power to
// remove the Poisoned condition from the creature; those points don't also
// restore Hit Points to the creature."
// monsters-A-Z.md:11714 (Merrow, Bite): "the target has the Poisoned condition
// until the end of the merrow's next turn."
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  createAndFinalizeOrcBarbarianOne,
  createAndFinalizeOrcPaladin,
  retainAcceptancePlaySessionAccess,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  attacksFrom,
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  ActSchema,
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

type Surface = (typeof SURFACES)[number];

const PALADIN = "paladin";
const BARBARIAN = "barbarian";
const MERROW = "merrow";
const PALADIN_DRAFT = "draft:lay-on-hands-paladin";
const BARBARIAN_DRAFT = "draft:lay-on-hands-barbarian";
const characterIdOf = (draft: string) =>
  `character:${encodeURIComponent(draft)}`;

const HealingPoolTouchHoleSchema = Schema.Struct({
  kind: Schema.Literal("healingPoolTouch"),
  holeId: Schema.String,
  healingPool: Schema.Struct({
    sourceProcedureRef: Schema.String,
    rangeFeet: Schema.Number,
    pointsRemaining: Schema.Number,
    conditionRemovals: Schema.Array(
      Schema.Struct({ condition: Schema.String, points: Schema.Number }),
    ),
  }),
  choices: Schema.Array(Schema.String),
});
type HealingPoolTouchHole = typeof HealingPoolTouchHoleSchema.Type;

const AttackSelectionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
    }),
  }),
});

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

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      characters: Schema.Array(
        Schema.Struct({
          characterId: Schema.String,
          session: Schema.Struct({
            resourceExpenditures: Schema.Array(JsonSchema),
          }),
        }),
      ),
    }),
  }),
});

// What a sheet operation answers about the Paladin it changed.
const SheetAnswerSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      character: Schema.Struct({
        resourceExpenditures: Schema.Array(JsonSchema),
      }),
    }),
  }),
});
const expendituresIn = (json: unknown) =>
  Schema.decodeUnknownSync(SheetAnswerSchema)(json).operation.result.character
    .resourceExpenditures;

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

type Touch = {
  readonly targetId: string;
  readonly hitPoints: number;
  readonly removeConditions?: readonly string[];
  /** The table's word that the creature is within this many feet. */
  readonly withinFeet?: number;
};

/** The table's answer to the Lay On Hands question. */
function touch(hole: HealingPoolTouchHole, answer: Touch): Json {
  return {
    kind: "healingPoolTouch",
    holeId: hole.holeId,
    value: {
      targetId: answer.targetId,
      hitPoints: answer.hitPoints,
      removeConditions: answer.removeConditions ?? [],
    },
    spatialFacts:
      answer.withinFeet === undefined
        ? []
        : [
            {
              kind: "unitFeatureTargetWithinRange",
              actorId: PALADIN,
              targetId: answer.targetId,
              sourceProcedureRef: hole.healingPool.sourceProcedureRef,
              rangeFeet: answer.withinFeet,
            },
          ],
  };
}

const layOnHands = ({ label }: typeof ActSchema.Type) =>
  label === "Lay On Hands";

const bite = ({ summary }: typeof ActSchema.Type) =>
  summary === "Take the Attack action with Bite.";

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

async function conditionsOf(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ConditionsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.conditions;
}

/** A Lay On Hands question that the table answers one try at a time. */
class TouchQuestion {
  readonly #table: Table;
  readonly #surface: Surface;
  readonly #subject: Json | undefined;
  readonly hole: HealingPoolTouchHole;

  private constructor(
    table: Table,
    surface: Surface,
    subject: Json | undefined,
    hole: unknown,
  ) {
    this.#table = table;
    this.#surface = surface;
    this.#subject = subject;
    this.hole = Schema.decodeUnknownSync(HealingPoolTouchHoleSchema)(hole);
  }

  /** Opens the question the act asks, as this surface does. */
  static async open(table: Table, surface: Surface): Promise<TouchQuestion> {
    const act = (await table.acts()).find(layOnHands);
    if (act === undefined) throw new Error("Lay On Hands isn't offered.");
    if (surface === "regular") {
      const [hole] = act.initialHoles ?? [];
      return new TouchQuestion(table, surface, act.subject, hole);
    }
    const [ready] = act.readyCalls ?? [];
    if (ready === undefined) throw new Error("Lay On Hands has no call.");
    const opened = await table.played(ready.tool, ready.arguments);
    const [hole] = opened.operation.result.envelope.frontier.holes ?? [];
    return new TouchQuestion(table, surface, undefined, hole);
  }

  async #send(answer: Touch) {
    const fill = touch(this.hole, answer);
    return this.#surface === "regular"
      ? this.#table.call("fill_battle_hole", { subject: this.#subject, fill })
      : this.#table.call("provide_battle_input", { fill });
  }

  /** The refusal of a wrong answer. */
  async refused(answer: Touch): Promise<string> {
    const { refused, text, json } = await this.#send(answer);
    if (refused) return text;
    return Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.result
      .message;
  }

  async answered(answer: Touch): Promise<Played> {
    const { refused, text, json } = await this.#send(answer);
    if (refused) throw new Error(text);
    const played = Schema.decodeUnknownSync(PlayedSchema)(json);
    expect(played.operation.result.result?.tag).toBe("resolved");
    return played;
  }
}

/** Makes the characters through the tools and starts the battle. */
async function startBattle(table: Table): Promise<void> {
  const { client, playSessionId } = table.connection;
  retainAcceptancePlaySessionAccess(client, { playSessionId });
  expect(
    await createAndFinalizeOrcPaladin(client, PALADIN_DRAFT, 3),
  ).toMatchObject({ finalization: { tag: "ready" } });
  expect(
    await createAndFinalizeOrcBarbarianOne(client, BARBARIAN_DRAFT),
  ).toMatchObject({ finalization: { tag: "ready" } });
  const characterSession = (draft: string, id: string, initiative: number) => ({
    kind: "characterSession",
    ammunitionStocks: [],
    characterId: characterIdOf(draft),
    combatantId: id,
    initiative,
  });
  const started = await table.call("start_battle", {
    battleId: "battle:lay-on-hands",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      characterSession(PALADIN_DRAFT, PALADIN, 20),
      {
        kind: "statBlock",
        ammunitionStocks: [],
        statBlockId: "stat_block_merrow",
        combatantId: MERROW,
        initiative: 10,
        admissionSource: { kind: "encounterParticipant" },
      },
      characterSession(BARBARIAN_DRAFT, BARBARIAN, 5),
    ],
  });
  if (started.refused) throw new Error(started.text);
}

async function cancelOpenAction(table: Table): Promise<void> {
  const open = await table.call("read_battle_state", {});
  const { tool, arguments: cancel } = Schema.decodeUnknownSync(
    CancellationSchema,
  )(open.json).operation.result.actionCancellation;
  const cancelled = await table.call(tool, cancel);
  expect(cancelled.refused).toBe(false);
}

describe.each(SURFACES)("Lay On Hands on the %s surface", (surface) => {
  it(
    "heals any amount the pool holds, ends Poisoned for 5 and keeps the spent pool on the sheet",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        await startBattle(table);
        const keys = (await table.acts()).map(
          ({ label, summary }) => `${label}|${summary}`,
        );
        expect(keys.filter((key) => key.startsWith("Lay On Hands|"))).toEqual([
          "Lay On Hands|Use Lay On Hands.",
        ]);

        // Round 1, the Paladin: every wrong answer once, then the act is
        // cancelled and nothing is spent.
        const first = await TouchQuestion.open(table, surface);
        // Paladin 3: five times 3.
        expect(first.hole.healingPool).toMatchObject({
          pointsRemaining: 15,
          rangeFeet: 5,
          conditionRemovals: [{ condition: "poisoned", points: 5 }],
        });
        expect([...first.hole.choices].sort()).toEqual(
          [BARBARIAN, MERROW, PALADIN].sort(),
        );
        for (const [answer, refusal] of [
          [{ targetId: BARBARIAN, hitPoints: 1 }, "within 5 feet"],
          [
            { targetId: BARBARIAN, hitPoints: 1, withinFeet: 10 },
            "within 5 feet",
          ],
          [
            { targetId: BARBARIAN, hitPoints: 16, withinFeet: 5 },
            "15 Hit Points left",
          ],
          [
            {
              targetId: BARBARIAN,
              hitPoints: 11,
              removeConditions: ["poisoned"],
              withinFeet: 5,
            },
            "15 Hit Points left",
          ],
          [{ targetId: PALADIN, hitPoints: 1 }, "missing"],
          [
            { targetId: PALADIN, hitPoints: 0, removeConditions: ["poisoned"] },
            "isn't Poisoned",
          ],
          [
            { targetId: PALADIN, hitPoints: 0, removeConditions: ["blinded"] },
            "can't end Blinded",
          ],
          [
            {
              targetId: PALADIN,
              hitPoints: 0,
              removeConditions: ["poisoned", "poisoned"],
            },
            "names Poisoned more than once",
          ],
          [{ targetId: PALADIN, hitPoints: 0 }, "at least 1"],
          [{ targetId: "nobody", hitPoints: 1 }, "isn't dead"],
        ] as const)
          expect(await first.refused(answer)).toContain(refusal);
        await cancelOpenAction(table);
        const reopened = await TouchQuestion.open(table, surface);
        expect(reopened.hole.healingPool.pointsRemaining).toBe(15);
        // Only the ChatGPT surface opens the question before it is answered.
        if (surface === "chatgpt") await cancelOpenAction(table);
        await table.endTurn();

        // The Merrow bites the Barbarian, who is Poisoned.
        const questions: Json[] = [];
        const bitten = await table.act(bite, [
          (hole) => {
            questions.push(hole);
            return undefined;
          },
          attacksFrom(BARBARIAN, 5),
          hits,
          rollsTwos,
          declines,
        ]);
        expect(await conditionsOf(table, BARBARIAN)).toContain("poisoned");
        const barbarianHp = hitPointsOf(bitten, BARBARIAN) ?? 0;
        const biteSelection = Schema.decodeUnknownSync(AttackSelectionSchema)(
          questions.find(({ kind }) => kind === "targetChoice"),
        ).attack.selection;
        await table.endTurn();
        await table.endTurn();

        // Round 2: the Paladin walks away, and the Merrow's Opportunity Attack
        // bites it.
        const provoked = await table.act(
          ({ label }) => label === "Move",
          [
            walksAway([
              { reactorId: MERROW, distanceFeet: 5, ...biteSelection },
            ]),
          ],
        );
        const struck = await table.react(provoked, "opportunityAttack", [
          attacksFrom(PALADIN, 5),
          hits,
          rollsTwos,
          declines,
        ]);
        const paladinHp = hitPointsOf(struck, PALADIN) ?? 0;
        expect(await conditionsOf(table, PALADIN)).toContain("poisoned");

        // 5 Hit Points, and 5 more that end Poisoned, for the Barbarian within
        // touch.
        const second = await TouchQuestion.open(table, surface);
        const healed = await second.answered({
          targetId: BARBARIAN,
          hitPoints: 5,
          removeConditions: ["poisoned"],
          withinFeet: 5,
        });
        expect(hitPointsOf(healed, BARBARIAN)).toBe(barbarianHp + 5);
        expect(await conditionsOf(table, BARBARIAN)).not.toContain("poisoned");
        expect((await table.acts()).find(layOnHands)).toBeUndefined();
        await table.endTurn();
        await table.endTurn();
        await table.endTurn();

        // Round 3: the Paladin touches itself with the 5 points left.
        const third = await TouchQuestion.open(table, surface);
        expect(third.hole.healingPool.pointsRemaining).toBe(5);
        expect(
          await third.refused({ targetId: PALADIN, hitPoints: 6 }),
        ).toContain("5 Hit Points left");
        const selfHealed = await third.answered({
          targetId: PALADIN,
          hitPoints: 5,
        });
        expect(hitPointsOf(selfHealed, PALADIN)).toBe(paladinHp + 5);
        await table.endTurn();

        // The battle ends, and the spent pool stays spent on the sheet.
        const ended = await table.call("end_battle", {});
        if (ended.refused) throw new Error(ended.text);
        const handedBack = Schema.decodeUnknownSync(EndedSchema)(
          ended.json,
        ).operation.result.characters.find(
          ({ characterId }) => characterId === characterIdOf(PALADIN_DRAFT),
        );
        expect(handedBack?.session.resourceExpenditures).toContainEqual({
          tag: "layOnHandsHealingPool",
          expended: 15,
        });

        // Out of battle the sheet operation finds the pool empty, and a Long
        // Rest refills it.
        const sheetTool = (chatgptTool: string) =>
          surface === "chatgpt"
            ? chatgptTool
            : "apply_character_session_operation";
        const layOnHandsOnTheBarbarian = {
          characterId: characterIdOf(PALADIN_DRAFT),
          operation: {
            kind: "applyLayOnHands",
            targetCharacterId: characterIdOf(BARBARIAN_DRAFT),
            restoreHp: 1,
            removePoisoned: false,
          },
        };
        const empty = await table.call(
          sheetTool("apply_lay_on_hands"),
          layOnHandsOnTheBarbarian,
        );
        expect(empty.text).toContain(
          "Lay On Hands cannot spend more healing pool than remains.",
        );
        const rested = await table.call(sheetTool("complete_long_rest"), {
          characterId: characterIdOf(PALADIN_DRAFT),
          operation: {
            kind: "completeLongRest",
            timing: { tag: "noPriorLongRest" },
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
          },
        });
        expect(rested.text).toContain("longRestCompleted");
        const refilled = await table.call(
          sheetTool("apply_lay_on_hands"),
          layOnHandsOnTheBarbarian,
        );
        expect(refilled.text).toContain("layOnHandsApplied");
        // The sheet spends the point that the Long Rest gave back.
        table.shows({
          unitId: "paladin_lay_on_hands",
          place: "sheet",
          profileIds: ["character-sheet.healing-resource-action"],
          withRecord: expendituresIn(refilled.json),
          withoutRecord: expendituresIn(rested.json),
        });
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
