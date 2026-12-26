// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-damage-taken
// .references/srd-5.2.1/character-origins.md:261 (Goliath, Giant Ancestry):
// "you can use the chosen benefit a number of times equal to your Proficiency
// Bonus, and you regain all expended uses when you finish a Long Rest".
// character-origins.md:271 (Stone's Endurance): "When you take damage, you can
// take a Reaction to roll 1d12. Add your Constitution modifier to the number
// rolled and reduce the damage by that total."
// The table makes a Goliath Fighter 3 with the creation tools and plays it
// against an Ogre, whose Greatclub hits it each round.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Json } from "./damage-reaction-prepared-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import { merges } from "./wild-shape-monk.test-support.ts";

const STONE = "stone";
const OGRE = "ogre";
const GIANT_ANCESTRY = "species_goliath_giant_ancestry";
const DAMAGE_TAKEN_PROFILE = "unit-feature.giant-ancestry-damage-taken";
const USE_COUNT_PROFILE = "character-sheet.class-feature-use-count-resource";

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

const LeftToTableSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({
          benefitsLeftToTable: Schema.Array(
            Schema.Struct({
              benefit: Schema.String,
              instruction: Schema.String,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function startsBattle(table: Table) {
  const stone = await createsCharacter(table, {
    name: STONE,
    classPath: ["class_fighter", "class_fighter", "class_fighter"],
    abilityScores: { str: 14, dex: 13, con: 15, int: 8, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_goliath",
      "stones_endurance",
      "two_and_one:str:con",
    ],
  });
  const unspentUses = await sheetUses(table, stone);
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:stones-endurance",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: stone,
        combatantId: STONE,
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
  return { stone, unspentUses };
}

const greatclub = ({ summary }: { readonly summary: string }) =>
  summary.includes("with Greatclub");

/** The Ogre's turn comes, and its Greatclub hits the Goliath, every die a 2. */
async function ogreHits(table: Table): Promise<Played> {
  await table.endTurn();
  return table.act(greatclub, [attacksFrom(STONE, 5), hits, rollsTwos]);
}

/** The reduction of the damage the battle offers to the Goliath, if any. */
const offeredTo = (played: Played) => {
  const { decisionHole, choices = [] } =
    played.operation.result.envelope.frontier;
  return decisionHole?.eligibleResponders?.includes(STONE) === true
    ? choices
        .map(({ choice }) => choice)
        .filter((choice) => choice?.modifier?.kind === "damageRollReduction")
    : [];
};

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

const FrontierSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({ kind: Schema.String }),
      }),
    }),
  }),
});

/**
 * Each wrong answer is refused, and the Reaction stays offered: a 1d12 roll
 * of 13, two dice, the Reaction of a creature it isn't offered to, a
 * procedure the Goliath doesn't own, and another kind of reduction.
 */
async function refusesWrongAnswers(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
): Promise<readonly string[]> {
  const { decisionHole } = offered.operation.result.envelope.frontier;
  const [choice] = offeredTo(offered);
  if (decisionHole === undefined || choice?.modifier === undefined)
    throw new Error("Stone's Endurance isn't offered.");
  const codes: string[] = [];
  const { procedureRef } = choice.modifier;
  const wrongAnswers: readonly {
    readonly responderId: string;
    readonly results: readonly number[];
    readonly procedureRef: unknown;
    readonly modifierKind: string;
  }[] = [
    {
      responderId: STONE,
      results: [13],
      procedureRef,
      modifierKind: "damageRollReduction",
    },
    {
      responderId: STONE,
      results: [1, 2],
      procedureRef,
      modifierKind: "damageRollReduction",
    },
    {
      responderId: OGRE,
      results: [1],
      procedureRef,
      modifierKind: "damageRollReduction",
    },
    {
      responderId: STONE,
      results: [1],
      procedureRef: "procedure:not-owned",
      modifierKind: "damageRollReduction",
    },
    {
      responderId: STONE,
      results: [1],
      procedureRef,
      modifierKind: "attackDamageReduction",
    },
  ];
  for (const wrong of wrongAnswers) {
    const fill: Json = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: wrong.responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: wrong.procedureRef,
          modifierKind: wrong.modifierKind,
          fills: (choice.initialHoles ?? []).map(({ kind, holeId }) => ({
            kind,
            holeId,
            value: [{ results: [...wrong.results] }],
          })),
        },
      },
    };
    const { json } =
      surface === "chatgpt"
        ? await table.call("reduce_damage_roll", { fill })
        : await table.tries(fill);
    codes.push(refusalOf(json));
    const { json: state } = await table.call("read_battle_state", {});
    expect(
      Schema.decodeUnknownSync(FrontierSchema)(state).operation.result.envelope
        .frontier.kind,
    ).toBe("interruptDecision");
  }
  return codes;
}

const WRONG_ROLL =
  "Reaction modifier roll must provide one valid reduction die result.";

/** Why the open act can't be cancelled any more, as the tools say. */
async function cancellationOf(table: Table): Promise<string | undefined> {
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  expect(text).not.toContain("expectedSelectionId");
  return /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
}

describe.each(SURFACES)("Stone's Endurance on the %s surface", (surface) => {
  it(
    "the Goliath's Reaction reduces the damage it takes until no use is left",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const { stone, unspentUses } = await startsBattle(table);
        // A Fighter 3 has a Proficiency Bonus of 2.
        expect(unspentUses).toMatchObject({ count: 2, expended: 0 });
        const start = Number(
          hitPointsOf(await table.played("read_battle_state", {}), STONE),
        );

        // Round 1: the Greatclub's damage is rolled, and the Goliath may react.
        const first = await ogreHits(table);
        const [offer] = offeredTo(first);
        expect(offer?.initialHoles).toMatchObject([
          {
            label:
              "Stone's Endurance: the 1d12 roll alone; the battle adds the Constitution modifier (3) and reduces this damage by the total",
          },
        ]);
        expect(await refusesWrongAnswers(table, surface, first)).toEqual([
          WRONG_ROLL,
          WRONG_ROLL,
          "Interrupt decision responder is not eligible for the pending interrupt checkpoint.",
          "INVALID_ARGUMENTS",
          // A ChatGPT host reduces an attack's damage with another tool.
          surface === "chatgpt"
            ? "CHATGPT_TOOL_OPERATION_MISMATCH"
            : "Interrupt choice is not admitted for the pending interrupt checkpoint.",
        ]);
        expect(await cancellationOf(table)).toBe("interruptDecision");
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: "battle-action-selection:1",
        });
        expect(cancelled.refused).toBe(true);
        const reduced = await table.reduces(
          first,
          "damageRollReduction",
          STONE,
          [1],
          [],
        );
        // 2 + 2 + 4 Bludgeoning damage, less 1 and the Constitution modifier
        // of 3 (15, and 1 from the Soldier background), not the Proficiency
        // Bonus of 2.
        const afterReduced = Number(hitPointsOf(reduced, STONE));
        expect(start - afterReduced).toBe(8 - 1 - 3);
        expect(reactionIsAvailable(reduced, STONE)).toBe(false);
        await table.endTurn();

        // Round 2: the Goliath declines, and takes all of the damage.
        const second = await ogreHits(table);
        expect(offeredTo(second)).toHaveLength(1);
        const declined = await table.passesOnce(second, []);
        const afterDeclined = Number(hitPointsOf(declined, STONE));
        expect(afterReduced - afterDeclined).toBe(8);
        await table.endTurn();

        // Round 3: a roll of 12 reduces the damage to 0.
        const third = await ogreHits(table);
        const stopped = await table.reduces(
          third,
          "damageRollReduction",
          STONE,
          [12],
          [],
        );
        expect(hitPointsOf(stopped, STONE)).toBe(afterDeclined);
        await table.endTurn();

        // Round 4: no use is left, so the battle offers no Reaction.
        const fourth = await ogreHits(table);
        expect(fourth.operation.result.envelope.frontier.kind).toBe("acts");
        expect(afterDeclined - Number(hitPointsOf(fourth, STONE))).toBe(8);

        table.shows({
          unitId: GIANT_ANCESTRY,
          place: "battle",
          profileIds: [DAMAGE_TAKEN_PROFILE],
          withRecord: `${start - afterReduced} damage`,
          withoutRecord: `${afterReduced - afterDeclined} damage`,
        });
        await table.goesOn();

        const spentUses = await sheetUses(table, stone);
        expect(spentUses).toEqual({
          tag: "useCountResource",
          unitId: GIANT_ANCESTRY,
          count: 2,
          expended: 2,
        });
        table.shows({
          unitId: GIANT_ANCESTRY,
          place: "sheet",
          profileIds: [USE_COUNT_PROFILE],
          withRecord: spentUses,
          withoutRecord: unspentUses,
        });
        const tried = await table.call(
          surface === "chatgpt"
            ? "spend_limited_use"
            : "apply_character_session_operation",
          {
            characterId: stone,
            operation: { kind: "spendLimitedUse", unitId: GIANT_ANCESTRY },
          },
        );
        expect(tried.refused).toBe(true);
        expect(tried.text).toContain(
          "Giant Ancestry is used in a battle, as a Reaction to the rolled damage of a weapon or stat block attack that hits the character: the Character Sheet can't spend its uses outside one.",
        );
      });
    },
  );

  // classes.md, Wild Shape, "Game Statistics": a form keeps no species trait.
  // The inspection of the sheet says that the table applies the benefit on
  // other damage.
  it(
    "a Wild Shape form takes no Stone's Endurance, and the sheet says who applies it on other damage",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const druid = await createsCharacter(table, {
          name: STONE,
          classPath: ["class_druid", "class_druid"],
          abilityScores: {
            str: 13,
            dex: 14,
            con: 12,
            int: 10,
            wis: 15,
            cha: 8,
          },
          options: [
            "background_soldier",
            "species_goliath",
            "stones_endurance",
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
        const { json } = await table.call("inspect_character_session", {
          characterId: druid,
        });
        const [left] =
          Schema.decodeUnknownSync(LeftToTableSchema)(json).operation.result
            .detail.sheetProjection.benefitsLeftToTable;
        expect(left?.benefit).toBe("Stone's Endurance");
        expect(left?.instruction).toContain(
          "A Battle offers this benefit once the rolled damage of a weapon or stat block attack that hits the character is known",
        );
        const { refused, text } = await table.call("start_battle", {
          battleId: "battle:stones-endurance-wild-shape",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId: druid,
              combatantId: STONE,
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
        const shaped = await table.act(
          ({ label }) => label === "Wild Shape: Wolf",
          [merges],
        );
        const bitten = await ogreHits(table);
        expect(bitten.operation.result.envelope.frontier.kind).toBe("acts");
        // The Wolf takes all of the Greatclub's 8 damage, less the Temporary
        // Hit Points of the form: "equal to your Druid level" (classes.md).
        expect(
          Number(hitPointsOf(shaped, STONE)) -
            Number(hitPointsOf(bitten, STONE)),
        ).toBe(8 - 2);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
