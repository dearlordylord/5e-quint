// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-retaliatory-damage
// .references/srd-5.2.1/character-origins.md:261 (Goliath, Giant Ancestry):
// "you can use the chosen benefit a number of times equal to your Proficiency
// Bonus, and you regain all expended uses when you finish a Long Rest".
// character-origins.md:273 (Storm's Thunder): "When you take damage from a
// creature within 60 feet of you, you can take a Reaction to deal 1d8 Thunder
// damage to that creature."
// The table makes a Goliath Fighter 4 with the creation tools and plays it
// against an Ogre, whose Greatclub hits it each round.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  hits,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Json } from "./damage-reaction-prepared-answers.test-support.ts";
import {
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { failsSave } from "./damage-saving-throw-answers.test-support.ts";
import { rollsFor } from "./lowering-dice-play.test-support.ts";
import { ifAsked } from "./damage-reaction-prepared-answers.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import { merges } from "./wild-shape-monk.test-support.ts";

const STORM = "storm";
const OGRE = "ogre";
const CLERIC = "cleric";
const GALE = "gale";
const GIANT_ANCESTRY = "species_goliath_giant_ancestry";
const RETALIATORY_PROFILE = "unit-feature.giant-ancestry-retaliatory-damage";
const USE_COUNT_PROFILE = "character-sheet.class-feature-use-count-resource";
const THUNDER_ROLL =
  "Storm's Thunder: the 1d8 roll of the Thunder damage to the creature that dealt this damage";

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

async function startsBattle(table: Table, characterId: string, id: string) {
  const { refused, text } = await table.call("start_battle", {
    battleId: id,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: STORM,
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

/** The Ogre makes the Wisdom save that Sanctuary asks of it. */
const passesSanctuary = ifAsked((hole) =>
  hole.kind === "targetingSaveInterdictionOutcome"
    ? {
        value: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: 19 },
        },
      }
    : undefined,
);

const greatclub = ({ summary }: { readonly summary: string }) =>
  summary.includes("with Greatclub");

/** The Ogre's turn comes, and its Greatclub hits the Goliath, every die a 2. */
async function ogreHits(table: Table): Promise<Played> {
  await table.endTurn();
  return table.act(greatclub, [attacksFrom(STORM, 5), hits, rollsTwos]);
}

/** The Storm's Thunder the battle offers to a Goliath, if any. */
const offeredTo = (played: Played, goliathId = STORM) => {
  const { decisionHole, choices = [] } =
    played.operation.result.envelope.frontier;
  return decisionHole?.eligibleResponders?.includes(goliathId) === true
    ? choices
        .map(({ choice }) => choice)
        .filter((choice) => choice?.subject?.command === "retaliationDamage")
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

type WrongChoice = {
  readonly responderId: string;
  readonly results?: readonly number[];
  readonly procedureRef: unknown;
  readonly kind: string;
  /** The question its roll claims to answer, when not the one asked. */
  readonly holeId?: string;
  /** The ChatGPT tool it is sent with. */
  readonly tool?: string;
};

/** Sends a choice of the Reaction that may be wrong, and returns what the tools say. */
async function triesChoice(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
  wrong: WrongChoice,
): Promise<string> {
  const { decisionHole } = offered.operation.result.envelope.frontier;
  const [choice] = offeredTo(offered);
  if (decisionHole === undefined) throw new Error("No Reaction is offered.");
  const { results } = wrong;
  const fill: Json = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId: wrong.responderId,
      choice: {
        kind: wrong.kind,
        procedureRef: wrong.procedureRef,
        fills:
          results === undefined
            ? []
            : (choice?.initialHoles ?? []).map(({ kind, holeId }) => ({
                kind,
                holeId: wrong.holeId ?? holeId,
                value: [{ results: [...results] }],
              })),
      },
    },
  };
  const { json } =
    surface === "chatgpt"
      ? await table.call(wrong.tool ?? "deal_reaction_damage", { fill })
      : await table.tries(fill);
  return refusalOf(json);
}

/** The kind of question the battle waits on. */
async function frontierKind(table: Table): Promise<string> {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(FrontierSchema)(json).operation.result
    .envelope.frontier.kind;
}

const BindingsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              origin: Schema.Struct({
                execution: Schema.optionalKey(
                  Schema.Struct({
                    procedureBindings: Schema.Array(
                      Schema.Struct({ procedureRef: Schema.String }),
                    ),
                  }),
                ),
              }),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** Another procedure of the Goliath than its Storm's Thunder. */
async function otherProcedureOfGoliath(table: Table, procedureRef: unknown) {
  const { json } = await table.call("read_battle_state", {});
  const other = Schema.decodeUnknownSync(BindingsSchema)(json)
    .operation.result.envelope.checkpoint.combatants.find(
      ({ combatantId }) => combatantId === STORM,
    )
    ?.origin.execution?.procedureBindings.find(
      (binding) => binding.procedureRef !== procedureRef,
    )?.procedureRef;
  if (other === undefined) throw new Error("The Goliath has one procedure.");
  return other;
}

/**
 * Each wrong choice is refused, and the Reaction stays offered: a 1d8 roll of
 * 9 sent with the choice, a roll that answers no question of it, the Reaction of a creature it isn't offered to, a
 * procedure the battle doesn't know, another procedure of the Goliath, and the
 * choice of another Reaction.
 */
async function refusesWrongChoices(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
): Promise<readonly string[]> {
  const procedureRef = offeredTo(offered)[0]?.subject?.procedureRef;
  if (procedureRef === undefined)
    throw new Error("Storm's Thunder isn't offered.");
  const kind = "retaliationDamage";
  const wrongChoices: readonly WrongChoice[] = [
    { responderId: STORM, results: [9], procedureRef, kind },
    {
      responderId: STORM,
      results: [5],
      holeId: "no-such-question",
      procedureRef,
      kind,
    },
    { responderId: OGRE, procedureRef, kind },
    { responderId: STORM, procedureRef: "procedure:not-owned", kind },
    {
      responderId: STORM,
      procedureRef: await otherProcedureOfGoliath(table, procedureRef),
      kind,
    },
    surface === "chatgpt"
      ? { responderId: STORM, procedureRef, kind, tool: "reduce_damage_roll" }
      : {
          responderId: STORM,
          procedureRef,
          kind: "castTriggeredReactionSpell",
        },
  ];
  const codes: string[] = [];
  for (const wrong of wrongChoices) {
    codes.push(await triesChoice(table, surface, offered, wrong));
    expect(await frontierKind(table)).toBe("interruptDecision");
  }
  return codes;
}

/** Each wrong roll is refused, and the roll is asked again: a 9, and two dice. */
async function refusesWrongRolls(
  table: Table,
  selected: Played,
): Promise<readonly string[]> {
  const [hole] = selected.operation.result.envelope.frontier.holes ?? [];
  if (hole === undefined) throw new Error("No roll is asked.");
  expect(hole.label).toBe(THUNDER_ROLL);
  const codes: string[] = [];
  for (const results of [[9], [1, 2]]) {
    const { json } = await table.tries({
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [{ results }],
    });
    codes.push(refusalOf(json));
    expect(await frontierKind(table)).toBe("holes");
  }
  return codes;
}

const WRONG_ROLL = "Storm's Thunder needs one roll of its 1d8.";

/** Takes Storm's Thunder as each surface does, and answers nothing yet. */
async function selectsThunder(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
  goliathId = STORM,
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  const procedureRef = offeredTo(offered, goliathId)[0]?.subject?.procedureRef;
  if (decisionHole === undefined || procedureRef === undefined)
    throw new Error("Storm's Thunder isn't offered.");
  if (surface === "chatgpt") {
    const ready = offered.chatGptBattleOperations?.readyCalls?.find(
      ({ tool }) => tool === "deal_reaction_damage",
    );
    if (ready === undefined) throw new Error("No call takes Storm's Thunder.");
    return table.played(ready.tool, ready.arguments);
  }
  return table.answer(replaySubject, {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId: goliathId,
      choice: { kind: "retaliationDamage", procedureRef, fills: [] },
    },
  });
}

/** Why the open act can't be cancelled any more, as the tools say. */
async function cancellationOf(table: Table): Promise<string | undefined> {
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  expect(text).not.toContain("expectedSelectionId");
  return /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
}

const goliath = (
  classPath: readonly [string, ...string[]],
  finalize?: Json,
): CharacterWishes => ({
  name: STORM,
  classPath,
  abilityScores: { str: 14, dex: 13, con: 15, int: 8, wis: 12, cha: 10 },
  options: [
    "background_soldier",
    "species_goliath",
    "storms_thunder",
    "two_and_one:str:con",
  ],
  ...(finalize === undefined ? {} : { finalize }),
});

describe.each(SURFACES)("Storm's Thunder on the %s surface", (surface) => {
  it(
    "the Goliath's Reaction deals Thunder damage to the Ogre until no use is left",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const storm = await createsCharacter(
          table,
          goliath([
            "class_fighter",
            "class_fighter",
            "class_fighter",
            "class_fighter",
          ]),
        );
        const unspentUses = await sheetUses(table, storm);
        // A Fighter 4 has a Proficiency Bonus of 2, and enough Hit Points for
        // four hits of the Greatclub.
        expect(unspentUses).toMatchObject({ count: 2, expended: 0 });
        await startsBattle(table, storm, "battle:storms-thunder");
        const start = Number(
          hitPointsOf(await table.played("read_battle_state", {}), OGRE),
        );

        // Round 1: the Greatclub deals its damage, and the Goliath may react.
        const first = await ogreHits(table);
        const [offer] = offeredTo(first);
        expect(offer?.initialHoles).toMatchObject([{ label: THUNDER_ROLL }]);
        expect(await refusesWrongChoices(table, surface, first)).toEqual([
          // A ChatGPT host sends the roll after the choice.
          surface === "chatgpt" ? "INVALID_ARGUMENTS" : WRONG_ROLL,
          surface === "chatgpt"
            ? "INVALID_ARGUMENTS"
            : "Fills must answer the questions of Storm's Thunder's damage.",
          "Interrupt decision responder is not eligible for the pending interrupt checkpoint.",
          "INVALID_ARGUMENTS",
          "Interrupt choice is not admitted for the pending interrupt checkpoint.",
          surface === "chatgpt"
            ? "CHATGPT_TOOL_OPERATION_MISMATCH"
            : "Interrupt choice is not admitted for the pending interrupt checkpoint.",
        ]);
        expect(await cancellationOf(table)).toBe("interruptDecision");
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: "battle-action-selection:1",
        });
        expect(cancelled.refused).toBe(true);
        const selected = await selectsThunder(table, surface, first);
        expect(await refusesWrongRolls(table, selected)).toEqual([
          WRONG_ROLL,
          WRONG_ROLL,
        ]);
        const thundered = await table.settle(selected, [
          rollsFor(THUNDER_ROLL, [5]),
        ]);
        const afterThunder = Number(hitPointsOf(thundered, OGRE));
        expect(start - afterThunder).toBe(5);
        expect(reactionIsAvailable(thundered, STORM)).toBe(false);
        await table.endTurn();

        // Round 2: the Goliath declines, and the Ogre takes no damage.
        const second = await ogreHits(table);
        expect(offeredTo(second)).toHaveLength(1);
        const declined = await table.passesOnce(second, []);
        expect(Number(hitPointsOf(declined, OGRE))).toBe(afterThunder);
        await table.endTurn();

        // Round 3: a roll of 8 spends the last use.
        const third = await ogreHits(table);
        const again = await table.settle(
          await selectsThunder(table, surface, third),
          [rollsFor(THUNDER_ROLL, [8])],
        );
        const afterAgain = Number(hitPointsOf(again, OGRE));
        expect(afterThunder - afterAgain).toBe(8);
        await table.endTurn();

        // Round 4: no use is left, so the battle offers no Reaction.
        const fourth = await ogreHits(table);
        expect(fourth.operation.result.envelope.frontier.kind).toBe("acts");
        expect(reactionIsAvailable(fourth, STORM)).toBe(true);
        expect(Number(hitPointsOf(fourth, OGRE))).toBe(afterAgain);

        table.shows({
          unitId: GIANT_ANCESTRY,
          place: "battle",
          profileIds: [RETALIATORY_PROFILE],
          withRecord: `${start - afterThunder} Thunder damage to the Ogre`,
          withoutRecord: "no damage to the Ogre",
        });
        await table.goesOn();

        const spentUses = await sheetUses(table, storm);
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
            characterId: storm,
            operation: { kind: "spendLimitedUse", unitId: GIANT_ANCESTRY },
          },
        );
        expect(tried.refused).toBe(true);
        expect(tried.text).toContain(
          "Giant Ancestry is used in a battle, as a Reaction when a creature within 60 feet damages the character: the Character Sheet can't spend its uses outside one.",
        );
      });
    },
  );

  // The Thunder is damage from a creature too, so the Goliath it hits may
  // answer with its own.
  it(
    "a second Goliath answers the first one's hit, and the first answers that Thunder",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const fighter = goliath([
          "class_fighter",
          "class_fighter",
          "class_fighter",
        ]);
        const storm = await createsCharacter(table, fighter);
        const gale = await createsCharacter(table, { ...fighter, name: GALE });
        await table.played("start_battle", {
          battleId: "battle:storms-thunder-two-goliaths",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId: storm,
              combatantId: STORM,
              initiative: 20,
              ammunitionStocks: [],
            },
            {
              kind: "characterSession",
              characterId: gale,
              combatantId: GALE,
              initiative: 10,
              ammunitionStocks: [],
            },
          ],
        });
        const struck = await table.act(
          ({ summary }) => summary.includes("with Unarmed Strike"),
          [attacksFrom(GALE, 5), hits],
        );
        const answered = await table.settle(
          await selectsThunder(table, surface, struck, GALE),
          [rollsFor(THUNDER_ROLL, [5])],
        );
        expect(offeredTo(answered)).toHaveLength(1);
        const returned = await table.settle(
          await selectsThunder(table, surface, answered),
          [rollsFor(THUNDER_ROLL, [8])],
        );
        const lost = (id: string) =>
          Number(hitPointsOf(struck, id)) - Number(hitPointsOf(returned, id));
        // Gale's Thunder costs the first Goliath 5, and its answer costs Gale 8.
        expect(lost(STORM)).toBe(5);
        expect(lost(GALE)).toBe(8);
        expect(reactionIsAvailable(returned, STORM)).toBe(false);
        expect(reactionIsAvailable(returned, GALE)).toBe(false);
        await table.goesOn();
      });
    },
  );

  // spells.md, Sanctuary: "The spell ends if the warded creature makes an
  // attack roll, casts a spell, or deals damage."
  it(
    "the Thunder is damage the Goliath deals, so it ends the Goliath's Sanctuary",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const storm = await createsCharacter(
          table,
          goliath(["class_fighter", "class_fighter", "class_fighter"]),
        );
        const cleric = await createsCharacter(table, {
          name: CLERIC,
          classPath: ["class_cleric"],
          abilityScores: {
            str: 10,
            dex: 12,
            con: 13,
            int: 8,
            wis: 15,
            cha: 14,
          },
          options: ["background_soldier", "species_human", "sanctuary"],
        });
        await table.played("start_battle", {
          battleId: "battle:storms-thunder-sanctuary",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId: cleric,
              combatantId: CLERIC,
              initiative: 30,
              ammunitionStocks: [],
            },
            {
              kind: "characterSession",
              characterId: storm,
              combatantId: STORM,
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
        const warded = async () =>
          (await table.call("read_battle_state", {})).text.includes(
            "targetingSaveInterdiction",
          );
        await table.act(casts("Sanctuary"), [touches(STORM)]);
        await table.endTurn();
        await table.endTurn();
        const struck = await table.act(greatclub, [
          attacksFrom(STORM, 5),
          passesSanctuary,
          hits,
          rollsTwos,
        ]);
        expect(await warded()).toBe(true);
        await table.settle(await selectsThunder(table, surface, struck), [
          rollsFor(THUNDER_ROLL, [5]),
        ]);
        expect(await warded()).toBe(false);
        await table.goesOn();
      });
    },
  );

  // "from a creature within 60 feet of you": the table reports how far the
  // Ogre throws its Javelin from.
  it(
    "a Javelin thrown from 60 feet offers the Reaction, and from 65 feet doesn't",
    { timeout: 300_000 },
    async () => {
      for (const [distanceFeet, offers] of [
        [60, 1],
        [65, 0],
      ] as const) {
        await Table.open(surface, async (table) => {
          const storm = await createsCharacter(
            table,
            goliath(["class_fighter", "class_fighter", "class_fighter"]),
          );
          await startsBattle(
            table,
            storm,
            `battle:storms-thunder-${distanceFeet}`,
          );
          await table.endTurn();
          const before = Number(
            hitPointsOf(await table.played("read_battle_state", {}), STORM),
          );
          const thrown = await table.act(
            ({ summary }) =>
              summary.includes("with Javelin as a ranged attack"),
            [attacksFrom(STORM, distanceFeet), hits, rollsTwos],
          );
          expect(before - Number(hitPointsOf(thrown, STORM))).toBe(8);
          expect(offeredTo(thrown)).toHaveLength(offers);
          if (offers === 1) await table.passesOnce(thrown, []);
          await table.goesOn();
        });
      }
    },
  );

  // A spell's target question reports no distance, so the battle asks the
  // table whether the caster is within 60 feet: a report says it is, and no
  // report says it isn't.
  it(
    "Sacred Flame from a Cleric the table reports within 60 feet offers the Reaction, and from one it doesn't report offers none",
    { timeout: 300_000 },
    async () => {
      for (const [reports, offers] of [
        [reportsAsAsked, 1],
        [() => [], 0],
      ] as const) {
        await Table.open(surface, async (table) => {
          const storm = await createsCharacter(
            table,
            goliath(["class_fighter", "class_fighter", "class_fighter"]),
          );
          const cleric = await createsCharacter(table, {
            name: CLERIC,
            classPath: ["class_cleric"],
            abilityScores: {
              str: 10,
              dex: 12,
              con: 13,
              int: 8,
              wis: 15,
              cha: 14,
            },
            options: ["background_soldier", "species_human", "sacred_flame"],
          });
          const started = await table.played("start_battle", {
            battleId: `battle:storms-thunder-sacred-flame-${offers}`,
            initiativeMode: "direct",
            companionAdmissions: [],
            initialCombatants: [
              {
                kind: "characterSession",
                characterId: cleric,
                combatantId: CLERIC,
                initiative: 20,
                ammunitionStocks: [],
              },
              {
                kind: "characterSession",
                characterId: storm,
                combatantId: STORM,
                initiative: 10,
                ammunitionStocks: [],
              },
            ],
          });
          const burned = await table.act(casts("Sacred Flame"), [
            castsAt(STORM, reports),
            failsSave(STORM),
            rollsSpellDamage(3),
          ]);
          // Sacred Flame: 1d8 Radiant damage on a failed save (spells.md).
          expect(
            Number(hitPointsOf(started, STORM)) -
              Number(hitPointsOf(burned, STORM)),
          ).toBe(3);
          expect(offeredTo(burned)).toHaveLength(offers);
          if (offers === 1) {
            const thundered = await table.settle(
              await selectsThunder(table, surface, burned),
              [rollsFor(THUNDER_ROLL, [4])],
            );
            expect(
              Number(hitPointsOf(started, CLERIC)) -
                Number(hitPointsOf(thundered, CLERIC)),
            ).toBe(4);
          }
          await table.goesOn();
        });
      }
    },
  );

  // classes.md, Wild Shape, "Game Statistics": a form keeps no species trait.
  // The inspection of the sheet says that the table applies the benefit on
  // other damage.
  it(
    "a Wild Shape form takes no Storm's Thunder, and the sheet says who applies it on other damage",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const druid = await createsCharacter(
          table,
          goliath(["class_druid", "class_druid"], {
            druidWildShapeKnownFormStatBlockIds: [
              "stat_block_rat",
              "stat_block_riding_horse",
              "stat_block_spider",
              "stat_block_wolf",
            ],
          }),
        );
        const { json } = await table.call("inspect_character_session", {
          characterId: druid,
        });
        const [left] =
          Schema.decodeUnknownSync(LeftToTableSchema)(json).operation.result
            .detail.sheetProjection.benefitsLeftToTable;
        expect(left?.benefit).toBe("Storm's Thunder");
        expect(left?.instruction).toContain(
          "A Battle offers this benefit when a creature within 60 feet damages the character with an attack, or with a spell as it is cast",
        );
        await startsBattle(table, druid, "battle:storms-thunder-wild-shape");
        const shaped = await table.act(
          ({ label }) => label === "Wild Shape: Wolf",
          [merges],
        );
        const ogreBefore = Number(hitPointsOf(shaped, OGRE));
        const bitten = await ogreHits(table);
        expect(bitten.operation.result.envelope.frontier.kind).toBe("acts");
        expect(reactionIsAvailable(bitten, STORM)).toBe(true);
        expect(Number(hitPointsOf(bitten, OGRE))).toBe(ogreBefore);
        // The Wolf takes all of the Greatclub's 8 damage, less the Temporary
        // Hit Points of the form: "equal to your Druid level" (classes.md).
        expect(
          Number(hitPointsOf(shaped, STORM)) -
            Number(hitPointsOf(bitten, STORM)),
        ).toBe(8 - 2);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
