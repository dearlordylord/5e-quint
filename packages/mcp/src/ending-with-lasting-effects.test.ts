// The table ends a battle while spells and features still run on its characters
// (ASSUMPTIONS.md A183).
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  keepsConcentration,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  FIGHTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  CLERIC,
  COCKATRICE,
  CROCODILE,
  DRUID,
  GHOUL,
  NOVICE,
  SORCERER,
  SPECTER,
  barbarian,
  battleAgainst,
  cleric,
  clericHolding,
  druid,
  fighter,
  fighterWithBolts,
  novice,
  sorcerer,
} from "./lasting-effects-battle.test-support.ts";

const NOTE = "The battle no longer tracks these effects; the table does.";

const LeftToTableSchema = Schema.optionalKey(
  Schema.Struct({
    note: Schema.Literal(NOTE),
    effects: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    hitPointsCut: Schema.optionalKey(
      Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    ),
    ammunitionLeft: Schema.optionalKey(
      Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    ),
    leftProne: Schema.optionalKey(
      Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    ),
  }),
);
const CheckpointSchema = Schema.Struct({
  checkpoint: Schema.Struct({
    combatants: Schema.Array(
      Schema.Struct({
        combatantId: Schema.String,
        hp: Schema.Number,
        maxHp: Schema.Number,
        conditions: Schema.Array(Schema.String),
      }),
    ),
  }),
});
const SheetSchema = Schema.Struct({
  hitPoints: Schema.Struct({
    current: Schema.Number,
    maximum: Schema.Number,
    state: Schema.Record(Schema.String, Schema.Unknown),
  }),
  spellSlots: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        spellLevel: Schema.Number,
        count: Schema.Number,
        expended: Schema.Number,
      }),
    ),
  ),
  resources: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});
const resultOf = (json: unknown): unknown =>
  Schema.decodeUnknownSync(
    Schema.Struct({ operation: Schema.Struct({ result: Schema.Unknown }) }),
  )(json).operation.result;

type Surface = (typeof SURFACES)[number];

const accepted = async (table: Table, name: string, args: Json) => {
  const { refused, text, json } = await table.call(name, args);
  if (refused) throw new Error(`${name}: ${text}`);
  return json;
};

const ends = async (table: Table) =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      leftToTable: LeftToTableSchema,
      characters: Schema.Array(
        Schema.Struct({
          session: Schema.Struct({ conditions: Schema.Array(Schema.String) }),
        }),
      ),
    }),
  )(resultOf(await accepted(table, "end_battle", {})));
const endBattle = async (table: Table) => (await ends(table)).leftToTable;

/** Takes the combatant out, and reads what the table is told and who is left. */
const removes = async (surface: Surface, table: Table, id: string) =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("combatantRemoved"),
        leftToTable: LeftToTableSchema,
      }),
      envelope: CheckpointSchema,
    }),
  )(
    resultOf(
      await accepted(
        table,
        surface === "chatgpt" ? "remove_combatant" : "battle_lifecycle",
        { operation: { kind: "removeCombatant", combatantId: id } },
      ),
    ),
  );

const sheetOf = async (table: Table, id: string) => {
  const { characters } = Schema.decodeUnknownSync(
    Schema.Struct({
      characters: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    }),
  )(resultOf(await accepted(table, "list_characters", {})));
  const sheet = characters.find(
    ({ characterId }) => characterId === `character:${id}`,
  );
  return Schema.decodeUnknownSync(SheetSchema)(sheet);
};

/** The sheet's level 1 slots, those that Font of Magic created included. */
const firstLevelSlots = async (table: Table, id: string) =>
  (await sheetOf(table, id)).spellSlots?.find(
    ({ spellLevel }) => spellLevel === 1,
  );

/** How many uses of Innate Sorcery and level 1 slots the sheet has spent. */
const spending = async (table: Table, id: string) => {
  const { spellSlots = [], resources } = await sheetOf(table, id);
  const innateSorcery = resources.find((resource) =>
    JSON.stringify(resource).includes("innate_sorcery"),
  );
  return {
    innateSorcery: innateSorcery?.expended,
    firstLevelSlots: spellSlots.find(({ spellLevel }) => spellLevel === 1)
      ?.expended,
  };
};

const rests = (
  surface: Surface,
  table: Table,
  id: string,
  rest: "short" | "long",
) => {
  const operation =
    rest === "short"
      ? { kind: "completeShortRest", restedTicks: ELAPSED_TIME_TICKS_PER_HOUR }
      : {
          kind: "completeLongRest",
          timing: { tag: "noPriorLongRest" },
          restedTicks: 8 * ELAPSED_TIME_TICKS_PER_HOUR,
        };
  return accepted(
    table,
    surface === "chatgpt"
      ? `complete_${rest}_rest`
      : "apply_character_session_operation",
    { characterId: `character:${id}`, operation },
  );
};

const nextBattle = (table: Table, id: string) =>
  table.played("start_battle", {
    battleId: "battle:next",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: `character:${id}`,
        combatantId: id,
        initiative: 20,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [],
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 5,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });

const choosesFire: Answer = (hole) =>
  hole.kind === "damageTypeChoice" ? { value: "fire" } : undefined;

const takesOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const endsAfterItsNextTurn = expect.stringMatching(
  /^until the end of .*'s next turn$/,
) as unknown;

const drainsTen: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [4, 6] }] } : undefined;

const seesGuardianAppear: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "unoccupiedSpaceOriginEmanationArea",
          areaId: "guardian",
          casterSightFacts: POINT_IN_PLAIN_VIEW,
        },
      }
    : undefined;

const FactRequestSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

const targetsAll =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "spellTargetList"
      ? {
          value: { targetIds },
          spatialFacts: targetIds.map((targetId) => ({
            kind: "spellTarget",
            targetId,
            ...Schema.decodeUnknownSync(FactRequestSchema)(hole)
              .spellTargetSpatialFactRequest,
          })),
        }
      : undefined;

const mergesEquipment: Answer = (hole) =>
  hole.kind === "wildShapeEquipmentDisposition" &&
  Array.isArray(hole.candidates)
    ? {
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: hole.candidates.map((item: unknown) => ({
            item,
            disposition: "merges",
          })),
        },
      }
    : undefined;

const drinksIt: Answer = (hole) =>
  hole.kind === "consumableRecipient"
    ? { value: { recipient: { kind: "drink" }, swallowed: true } }
    : undefined;

const uses =
  (label: string, answers: readonly Answer[] = []) =>
  (table: Table) =>
    table.act((act) => act.label === label, answers);

type LastingCase = {
  readonly name: string;
  readonly battle: () => Battle;
  readonly play: (table: Table) => Promise<unknown>;
  readonly effects: readonly Json[];
};

const on = (combatantId: string) => ({ combatantId });

const LASTING: readonly LastingCase[] = [
  {
    name: "Mage Armor",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: uses("Mage Armor", [castsAt(SORCERER)]),
    effects: [
      {
        name: "Mage Armor",
        on: on(SORCERER),
        from: on(SORCERER),
        timeLeft: "8 hours",
      },
    ],
  },
  {
    name: "Fire Shield",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: uses("Fire Shield", [choosesFire]),
    effects: [
      { name: "Fire Shield", on: on(SORCERER), timeLeft: "10 minutes" },
    ],
  },
  {
    name: "Innate Sorcery",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: uses("Innate Sorcery"),
    effects: [
      { name: "Innate Sorcery", on: on(SORCERER), timeLeft: "1 minute" },
    ],
  },
  {
    name: "a Concentration spell on oneself",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: uses("Blur"),
    effects: [
      {
        name: "Blur",
        on: on(SORCERER),
        concentration: true,
        timeLeft: "up to 1 minute, while Concentration lasts",
      },
    ],
  },
  {
    name: "a readied spell",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: (table) =>
      table.act(({ summary }) => summary === "Ready Fire Bolt for damage.", []),
    effects: [
      {
        name: "Readied Fire Bolt",
        on: on(SORCERER),
        concentration: true,
        timeLeft: "until the start of its caster's next turn",
      },
    ],
  },
  {
    name: "a Concentration spell on another character",
    battle: () => battleAgainst(OGRE, [cleric(), fighter()]),
    play: uses("Shield of Faith", [castsAt(FIGHTER)]),
    effects: [
      {
        name: "Shield of Faith",
        on: on(CLERIC),
        from: on(CLERIC),
        concentration: true,
        timeLeft: "while Concentration lasts",
      },
      {
        name: "Shield of Faith",
        on: on(FIGHTER),
        from: on(CLERIC),
        timeLeft: "while Concentration lasts",
      },
    ],
  },
  {
    name: "Guardian of Faith",
    battle: () => battleAgainst(OGRE, [cleric()]),
    play: uses("Guardian of Faith", [seesGuardianAppear]),
    effects: [
      { name: "Guardian of Faith", on: on(CLERIC), timeLeft: "8 hours" },
    ],
  },
  {
    name: "Death Ward",
    battle: () => battleAgainst(OGRE, [cleric(), fighter()]),
    play: uses("Death Ward", [castsAt(FIGHTER)]),
    effects: [
      {
        name: "Death Ward",
        on: on(FIGHTER),
        from: on(CLERIC),
        timeLeft: "8 hours",
      },
    ],
  },
  {
    name: "Rage",
    battle: () => battleAgainst(OGRE, [barbarian(20)]),
    play: uses("Rage", [declines]),
    effects: [
      {
        name: "Rage",
        on: on(BARBARIAN),
        timeLeft: expect.stringMatching(
          /^until the end of .*'s next turn, or up to 10 minutes if it is extended/,
        ) as unknown,
      },
    ],
  },
  {
    name: "a Wild Shape form",
    battle: () => battleAgainst(OGRE, [druid()]),
    play: uses("Wild Shape: Wolf", [mergesEquipment]),
    effects: [{ name: "Wild Shape", on: on(DRUID), timeLeft: "2 hours" }],
  },
  {
    name: "a Potion of Climbing",
    battle: () =>
      battleAgainst(OGRE, [clericHolding("magic_item_potion_of_climbing")]),
    play: uses("Use Held Potion", [drinksIt]),
    effects: [
      { name: "Potion of Climbing", on: on(CLERIC), timeLeft: "1 hour" },
    ],
  },
  {
    name: "a Potion of Invulnerability",
    battle: () =>
      battleAgainst(OGRE, [
        clericHolding("magic_item_potion_of_invulnerability"),
      ]),
    play: uses("Use Held Potion", [drinksIt]),
    effects: [
      {
        name: "Potion of Invulnerability",
        on: on(CLERIC),
        timeLeft: "1 minute",
      },
    ],
  },
  {
    name: "two effects at once",
    battle: () => battleAgainst(OGRE, [sorcerer()]),
    play: async (table) => {
      await uses("Innate Sorcery")(table);
      await uses("Mage Armor", [castsAt(SORCERER)])(table);
      await table.endTurn();
    },
    effects: [
      { name: "Innate Sorcery", on: on(SORCERER), timeLeft: "1 minute" },
      { name: "Mage Armor", on: on(SORCERER), timeLeft: "8 hours" },
    ],
  },
];

const reachesForGrapple =
  (grapplerId: string, targetId: string): Answer =>
  (hole) =>
    hole.label === "Grapple target"
      ? {
          value: targetId,
          spatialFacts: [
            { kind: "grappleTargetWithinReach", grapplerId, targetId },
          ],
        }
      : undefined;

const failsToEvadeGrapple: Answer = (hole) =>
  hole.kind === "grappleOutcome"
    ? { value: { succeeded: false, withoutRoll: true } }
    : undefined;

const PETRIFYING_BITE = {
  name: "Petrifying Bite",
  on: on(SORCERER),
  from: on(COCKATRICE),
  conditions: ["petrified"],
};

/** The Cockatrice bites, and the Sorcerer fails both saves. */
const isPetrified = async (table: Table) => {
  await table.act(casts("Petrifying Bite"), [
    attacksFrom(SORCERER, 5),
    hits,
    rollsTwos,
    failsSave(SORCERER),
  ]);
  await table.endTurn();
  await table.act(({ label }) => label === "End Turn", [failsSave(SORCERER)]);
};

const byName = (left: Json, right: Json) =>
  JSON.stringify([left.name, left.on]).localeCompare(
    JSON.stringify([right.name, right.on]),
  );

describe.each(SURFACES)(
  "a battle with lasting effects on the %s surface",
  (surface) => {
    it.each(LASTING)(
      "ends while $name lasts, and lists it",
      async ({ battle, play, effects }) => {
        await Table.play(surface, battle(), async (table) => {
          await play(table);
          const left = await endBattle(table);
          expect([...(left?.effects ?? [])].sort(byName)).toMatchObject(
            effects,
          );
          expect(left?.effects).toHaveLength(effects.length);
          expect(left).not.toHaveProperty("hitPointsCut");
        });
      },
    );

    it("lists nothing when nothing lasts", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [sorcerer()]),
        async (table) => {
          expect(await endBattle(table)).toBeUndefined();
        },
      );
    });

    it("says how much ammunition a character has left", async () => {
      await Table.play(surface, fighterWithBolts(), async (table) => {
        expect(await endBattle(table)).toMatchObject({
          effects: [],
          ammunitionLeft: [
            { on: on(FIGHTER), ammunition: "bolt", remaining: 20 },
          ],
        });
      });
    });

    // spells.md, "Aid": "Each target's Hit Point maximum and current Hit Points
    // increase by 5 for the duration." The sheet's maximum doesn't include it.
    it.each([
      ["at full Hit Points", undefined, undefined],
      ["at reduced Hit Points", 30, 35],
    ] as const)("Aid on a character %s", async (_when, currentHp, hp) => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [cleric(), fighter(currentHp)]),
        async (table) => {
          const aided = await uses("Aid", [targetsAll(FIGHTER)])(table);
          const left = await endBattle(table);
          expect(left?.effects).toMatchObject([
            { name: "Aid", on: on(FIGHTER), timeLeft: "8 hours" },
          ]);
          const { current, maximum } = (await sheetOf(table, FIGHTER))
            .hitPoints;
          expect(current).toBe(hp ?? maximum);
          expect(left?.hitPointsCut).toEqual(
            hp === undefined
              ? [
                  expect.objectContaining({
                    on: expect.objectContaining(on(FIGHTER)) as unknown,
                    from: hitPointsOf(aided, FIGHTER),
                    to: maximum,
                  }),
                ]
              : undefined,
          );
        },
      );
    });

    it("a character at 0 Hit Points leaves dying, with its spell listed", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [sorcerer(1)]),
        async (table) => {
          await uses("Mage Armor", [castsAt(SORCERER)])(table);
          await table.endTurn();
          await table.act(casts("Greatclub"), [
            attacksFrom(SORCERER, 5),
            hits,
            rollsTwos,
            takesOrdinaryDamage,
          ]);
          const { leftToTable, characters } = await ends(table);
          expect(leftToTable?.effects).toMatchObject([{ name: "Mage Armor" }]);
          expect(characters[0]?.session.conditions).toEqual([]);
          expect(leftToTable).not.toHaveProperty("leftProne");
          const { hitPoints } = await sheetOf(table, SORCERER);
          expect(hitPoints).toMatchObject({
            current: 0,
            state: { lifecycle: { tag: "unstable" } },
          });
        },
      );
    });

    // monsters-A-Z.md, Cockatrice, "Petrifying Bite": "the target has the
    // Petrified condition for 24 hours." The sheet has no clock to end it.
    it("a condition with a time limit, however long, is left to the table", async () => {
      await Table.play(
        surface,
        battleAgainst(COCKATRICE, [sorcerer()]),
        async (table) => {
          await isPetrified(table);
          const { leftToTable, characters } = await ends(table);
          expect(leftToTable?.effects).toMatchObject([
            { ...PETRIFYING_BITE, timeLeft: "23 hours 59 minutes" },
          ]);
          expect(leftToTable?.effects[0]).not.toHaveProperty("conditionsKept");
          expect(characters[0]?.session.conditions).toEqual([]);

          // It can act in the next battle.
          await nextBattle(table, SORCERER);
          await uses("Innate Sorcery")(table);
          expect((await endBattle(table))?.effects).toMatchObject([
            { name: "Innate Sorcery" },
          ]);
        },
      );
    });

    // rules-glossary.md, "Prone": "If your Speed is 0, you can't right
    // yourself." The sheet doesn't keep the Petrified that holds it.
    it("a Prone character is named, also while a listed condition holds it", async () => {
      await Table.play(
        surface,
        battleAgainst(COCKATRICE, [sorcerer(), fighter()]),
        async (table) => {
          await table.endTurn();
          await uses("Drop Prone")(table);
          await table.endTurn();
          await table.endTurn();
          await isPetrified(table);
          const { leftToTable, characters } = await ends(table);
          expect(leftToTable?.effects).toMatchObject([PETRIFYING_BITE]);
          expect(leftToTable?.leftProne).toMatchObject([on(SORCERER)]);
          expect(characters.map(({ session }) => session.conditions)).toEqual([
            [],
            [],
          ]);
        },
      );
    });

    it("a Prone character who leaves a battle that goes on is named", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [fighter(), cleric()]),
        async (table) => {
          await table.endTurn();
          await uses("Drop Prone")(table);
          const { result } = await removes(surface, table, FIGHTER);
          expect(result.leftToTable).toMatchObject({
            effects: [],
            leftProne: [on(FIGHTER)],
          });
          await table.goesOn();
        },
      );
    });

    it("a condition whose monster is removed is listed on its target", async () => {
      await Table.play(
        surface,
        battleAgainst(COCKATRICE, [sorcerer(), fighter()]),
        async (table) => {
          await isPetrified(table);
          const { result, envelope } = await removes(
            surface,
            table,
            COCKATRICE,
          );
          expect(result.leftToTable?.effects).toMatchObject([
            { ...PETRIFYING_BITE, timeLeft: "1 day" },
          ]);
          expect(
            envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === SORCERER,
            )?.conditions,
          ).toEqual([]);
          expect(await endBattle(table)).toBeUndefined();
        },
      );
    });

    // monsters-A-Z.md, Ghoul, "Claw": "the target has the Paralyzed condition
    // until the end of its next turn."
    it("a condition until the end of a turn is left to the table", async () => {
      await Table.play(
        surface,
        battleAgainst(GHOUL, [sorcerer()]),
        async (table) => {
          await table.act(casts("Claw"), [
            attacksFrom(SORCERER, 5),
            hits,
            rollsTwos,
            failsSave(SORCERER),
          ]);
          const { leftToTable, characters } = await ends(table);
          expect(leftToTable?.effects).toMatchObject([
            {
              name: "Claw",
              from: on(GHOUL),
              conditions: ["paralyzed"],
              timeLeft: endsAfterItsNextTurn,
            },
          ]);
          expect(leftToTable?.effects[0]).not.toHaveProperty("conditionsKept");
          expect(characters[0]?.session.conditions).toEqual([]);
        },
      );
    });

    it("removes one combatant and lists what ran on it, and the battle goes on", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [cleric(), fighter()]),
        async (table) => {
          await uses("Aid", [targetsAll(CLERIC, FIGHTER)])(table);
          await table.endTurn();
          const { result, envelope } = await removes(surface, table, CLERIC);
          // The Fighter's Aid goes with its caster, and is listed as well.
          expect(result.leftToTable?.effects).toMatchObject([
            { name: "Aid", on: on(CLERIC), timeLeft: "8 hours" },
            {
              name: "Aid",
              on: on(FIGHTER),
              from: on(CLERIC),
              timeLeft: "8 hours",
            },
          ]);
          expect(result.leftToTable?.hitPointsCut).toMatchObject([
            { on: on(CLERIC) },
            { on: on(FIGHTER) },
          ]);
          const { current, maximum } = (await sheetOf(table, CLERIC)).hitPoints;
          expect(current).toBe(maximum);

          const left = envelope.checkpoint.combatants.find(
            ({ combatantId }) => combatantId === FIGHTER,
          );
          expect(left?.hp).toBe(left?.maxHp);

          await table.goesOn();
          const aided = (await sheetOf(table, FIGHTER)).hitPoints;
          expect(aided.current).toBe(aided.maximum);
        },
      );
    });

    // The rules don't end Aid here, so it takes nothing back from a creature that
    // has no more than its own maximum.
    it("removing Aid's caster takes nothing from a wounded character", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [cleric(), sorcerer(5)]),
        async (table) => {
          await uses("Aid", [targetsAll(CLERIC, SORCERER)])(table);
          await table.endTurn();
          await uses("Blur")(table);
          await table.endTurn();
          await table.act(casts("Greatclub"), [
            attacksFrom(SORCERER, 5),
            hits,
            rollsTwos,
            takesOrdinaryDamage,
            keepsConcentration,
          ]);
          const { result, envelope } = await removes(surface, table, CLERIC);
          expect(
            envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === SORCERER,
            ),
          ).toMatchObject({ hp: 2, conditions: [] });
          expect(result.leftToTable?.effects).toMatchObject([
            { name: "Aid", on: on(CLERIC) },
            { name: "Aid", on: on(SORCERER), from: on(CLERIC) },
          ]);
          expect(result.leftToTable?.hitPointsCut).toMatchObject([
            { on: on(CLERIC) },
          ]);
          expect((await endBattle(table))?.effects).toMatchObject([
            { name: "Blur", concentration: true },
          ]);
        },
      );
    });

    // playing-the-game.md: "A creature dies if its Hit Point maximum reaches 0."
    // Aid still lasts, so it hasn't: the table is told what Aid's end will do.
    it.each([
      ["the battle ends", "standing", undefined, { from: 3, to: 1 }],
      ["the battle ends", "dying", 2, { from: 0, to: 0 }],
      ["Aid's caster is removed", "standing", undefined, { from: 3, to: 1 }],
      ["Aid's caster is removed", "dying", 2, { from: 0, to: 0 }],
    ] as const)(
      "a drained character that only Aid keeps alive lives on when %s (%s)",
      async (when, _state, currentHp, cut) => {
        await Table.play(
          surface,
          battleAgainst(SPECTER, [cleric(), novice(currentHp)]),
          async (table) => {
            await table.endTurn();
            await uses("Aid", [targetsAll(NOVICE)])(table);
            await table.endTurn();
            await table.endTurn();
            const drained = await table.act(casts("Life Drain"), [
              attacksFrom(NOVICE, 5),
              hits,
              drainsTen,
              takesOrdinaryDamage,
            ]);
            expect(hitPointsOf(drained, NOVICE)).toBe(cut.from);
            const left =
              when === "the battle ends"
                ? await endBattle(table)
                : (await removes(surface, table, CLERIC)).result.leftToTable;
            expect(left?.hitPointsCut).toMatchObject([
              { on: on(NOVICE), ...cut, diesWhenIncreaseEnds: true },
            ]);
            if (when !== "the battle ends") await endBattle(table);
            const { hitPoints } = await sheetOf(table, NOVICE);
            expect(hitPoints).toMatchObject({ current: cut.to, maximum: 1 });
            expect(JSON.stringify(hitPoints.state)).not.toContain("dead");
          },
        );
      },
    );

    it("lists what a removed caster gave to another", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [cleric(), fighter()]),
        async (table) => {
          await uses("Death Ward", [castsAt(FIGHTER)])(table);
          const { result } = await removes(surface, table, CLERIC);
          expect(result.leftToTable?.effects).toMatchObject([
            {
              name: "Death Ward",
              on: on(FIGHTER),
              from: on(CLERIC),
              timeLeft: "8 hours",
            },
          ]);
          expect(await endBattle(table)).toBeUndefined();
        },
      );
    });

    // monsters-A-Z.md, Crocodile, "Bite": "the target has the Grappled condition
    // (escape DC 12). While Grappled, the target has the Restrained condition."
    it.each([
      "the battle ends",
      "the target is removed",
      "the grappler is removed",
    ])("lists a monster's grapple when %s", async (when) => {
      await Table.play(
        surface,
        battleAgainst(CROCODILE, [sorcerer(), fighter()]),
        async (table) => {
          await table.act(casts("Bite"), [
            attacksFrom(SORCERER, 5),
            hits,
            rollsTwos,
            takesOrdinaryDamage,
          ]);
          const left =
            when === "the battle ends"
              ? await endBattle(table)
              : (
                  await removes(
                    surface,
                    table,
                    when === "the target is removed" ? SORCERER : CROCODILE,
                  )
                ).result.leftToTable;
          expect(left?.effects).toEqual([
            {
              name: "Bite",
              on: expect.objectContaining(on(SORCERER)) as unknown,
              from: expect.objectContaining(on(CROCODILE)) as unknown,
              timeLeft: "until the grapple ends",
              conditions: ["grappled", "restrained"],
            },
          ]);
        },
      );
    });

    it("lists a character's grapple on a monster", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [fighter()]),
        async (table) => {
          await table.act(casts("Grapple"), [
            reachesForGrapple(FIGHTER, OGRE),
            failsToEvadeGrapple,
          ]);
          expect((await endBattle(table))?.effects).toMatchObject([
            {
              name: "Grapple",
              on: on(OGRE),
              from: on(FIGHTER),
              timeLeft: "until the grapple ends",
              conditions: ["grappled"],
            },
          ]);
        },
      );
    });

    // classes.md, "Font of Magic": "Any spell slot you create with this feature
    // vanishes when you finish a Long Rest."
    it("a Sorcerer who spent one of the slots beside a created one ends the battle, and has the rest until a Long Rest", async () => {
      await Table.play(
        surface,
        battleAgainst(OGRE, [sorcerer()]),
        async (table) => {
          await endBattle(table);
          await accepted(
            table,
            surface === "chatgpt"
              ? "convert_font_of_magic_sorcery_points_to_spell_slot"
              : "apply_character_session_operation",
            {
              characterId: `character:${SORCERER}`,
              operation: {
                kind: "convertFontOfMagicSorceryPointsToSpellSlot",
                spellLevel: 1,
              },
            },
          );
          await nextBattle(table, SORCERER);
          await uses("Mage Armor", [castsAt(SORCERER)])(table);
          expect((await endBattle(table))?.effects).toMatchObject([
            { name: "Mage Armor" },
          ]);
          expect(await firstLevelSlots(table, SORCERER)).toEqual({
            spellLevel: 1,
            count: 5,
            expended: 1,
          });
          await rests(surface, table, SORCERER, "long");
          expect(await firstLevelSlots(table, SORCERER)).toEqual({
            spellLevel: 1,
            count: 4,
            expended: 0,
          });
        },
      );
    });

    it.each(["short", "long"] as const)(
      "a spent use and a spent slot stay spent into the next battle, after a %s rest",
      async (rest) => {
        await Table.play(
          surface,
          battleAgainst(OGRE, [sorcerer()]),
          async (table) => {
            await uses("Innate Sorcery")(table);
            await uses("Mage Armor", [castsAt(SORCERER)])(table);
            await endBattle(table);
            const spent = await spending(table, SORCERER);
            expect(spent).toEqual({ innateSorcery: 1, firstLevelSlots: 1 });

            await rests(surface, table, SORCERER, rest);
            expect(await spending(table, SORCERER)).toEqual(
              rest === "short"
                ? spent
                : { innateSorcery: 0, firstLevelSlots: 0 },
            );

            await nextBattle(table, SORCERER);
            await table.endTurn();
            expect(await endBattle(table)).toBeUndefined();
          },
        );
      },
    );
  },
);
