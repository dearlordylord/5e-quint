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
  DRUID,
  GHOUL,
  SORCERER,
  barbarian,
  battleAgainst,
  cleric,
  druid,
  fighter,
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
  }),
);
const CheckpointSchema = Schema.Struct({
  checkpoint: Schema.Struct({
    combatants: Schema.Array(
      Schema.Struct({
        combatantId: Schema.String,
        hp: Schema.Number,
        maxHp: Schema.Number,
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
      Schema.Struct({ spellLevel: Schema.Number, expended: Schema.Number }),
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

const removes = async (surface: Surface, table: Table, id: string) =>
  accepted(
    table,
    surface === "chatgpt" ? "remove_combatant" : "battle_lifecycle",
    { operation: { kind: "removeCombatant", combatantId: id } },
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
        timeLeft: expect.stringContaining("up to 10 minutes") as unknown,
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
          expect(characters[0]?.session.conditions).toEqual(["prone"]);
          const { hitPoints } = await sheetOf(table, SORCERER);
          expect(hitPoints).toMatchObject({
            current: 0,
            state: { lifecycle: { tag: "unstable" } },
          });
        },
      );
    });

    // monsters-A-Z.md, Cockatrice, "Petrifying Bite": "the target has the
    // Petrified condition for 24 hours."
    it("a Petrified character keeps the condition on its sheet", async () => {
      await Table.play(
        surface,
        battleAgainst(COCKATRICE, [sorcerer()]),
        async (table) => {
          await table.act(casts("Petrifying Bite"), [
            attacksFrom(SORCERER, 5),
            hits,
            rollsTwos,
            failsSave(SORCERER),
          ]);
          await table.endTurn();
          await table.act(
            ({ label }) => label === "End Turn",
            [failsSave(SORCERER)],
          );
          const { leftToTable, characters } = await ends(table);
          expect(leftToTable?.effects).toMatchObject([
            {
              name: "Petrifying Bite",
              on: on(SORCERER),
              from: on(COCKATRICE),
              timeLeft: "23 hours 59 minutes",
              conditions: ["petrified"],
              conditionsKept: ["petrified"],
            },
          ]);
          expect(characters[0]?.session.conditions).toEqual(["petrified"]);

          await rests(surface, table, SORCERER, "long");
          await nextBattle(table, SORCERER);
          await table.endTurn();
          expect(await endBattle(table)).toBeUndefined();
        },
      );
    });

    // monsters-A-Z.md, Ghoul, "Claw": "the target has the Paralyzed condition
    // until the end of its next turn." Nothing outside the battle would end it.
    it("a condition that is over within a minute is only listed", async () => {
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
            { name: "Claw", from: on(GHOUL), conditions: ["paralyzed"] },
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
          const { result, envelope } = Schema.decodeUnknownSync(
            Schema.Struct({
              result: Schema.Struct({
                tag: Schema.String,
                leftToTable: LeftToTableSchema,
              }),
              envelope: CheckpointSchema,
            }),
          )(resultOf(await removes(surface, table, CLERIC)));
          expect(result).toMatchObject({
            tag: "combatantRemoved",
            leftToTable: {
              effects: [{ name: "Aid", on: on(CLERIC), timeLeft: "8 hours" }],
              hitPointsCut: [{ on: on(CLERIC) }],
            },
          });
          const { current, maximum } = (await sheetOf(table, CLERIC)).hitPoints;
          expect(current).toBe(maximum);

          // The Fighter's Aid went with its caster.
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
