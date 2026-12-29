// SRD 5.2.1 spells.md, "Animate Dead". The tools make a Wizard 9 and start a
// battle with an Ogre. The Wizard casts for ten turns, and what it makes acts on
// its own turns: as the Wizard orders with a Bonus Action, or Dodging.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  attacksFrom,
  dealsOrdinaryDamage,
  hits,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  refusesEach,
  type WrongAnswers,
} from "./wrong-answers.test-support.ts";

const WIZARD = "wizard";
/** A Wizard 1, whose body a Zombie can be made from. */
const APPRENTICE = "apprentice";
const SKELETON = "skeleton";
const SECOND_SKELETON = "second-skeleton";
const ZOMBIE = "zombie";
const OGRES_HIT_POINTS = 68;
const castingAt = (progress: "Start" | "Continue", level: number) =>
  `${progress} casting Animate Dead at level ${level} with this turn's Magic action.`;
const FINISH = "Use Animate Dead.";
const ORDERS = "Order Your Creatures";

/** The tools make the Wizard, and the battle starts with it and an Ogre. */
async function startsBattle(
  table: Table,
  { withApprentice = false } = {},
): Promise<void> {
  await createsCaster(table, "wizard9", {
    name: WIZARD,
    alsoPrefers: ["animate_dead", "shield"],
  });
  if (withApprentice)
    await createsCaster(table, "wizard", { name: APPRENTICE, alsoPrefers: [] });
  const character = (name: string, initiative: number) => ({
    kind: "characterSession",
    characterId: `character:draft%3A${name}`,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:animate-dead",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(WIZARD, 20),
      ...(withApprentice ? [character(APPRENTICE, 5)] : []),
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

const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);

/** The others end their turns, until the Wizard is offered this. */
async function untilOffered(table: Table, act: string): Promise<void> {
  do await table.endTurn();
  while (!(await summaries(table)).some((summary) => summary.includes(act)));
}

const rollsEights: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [8, 8] }] } : undefined;

/** The Ogre kills the Apprentice on its turn. */
async function losesApprentice(table: Table): Promise<void> {
  await untilOffered(table, "Greatclub");
  // 2d8 (16) plus 4 is more than twice the Apprentice's Hit Points.
  await table.act(casts("Greatclub"), [
    attacksFrom(APPRENTICE, 5),
    hits,
    rollsEights,
    dealsOrdinaryDamage,
  ]);
}

/** The Ogre's blow would hit the Wizard, whose Shield turns it. */
async function turnsABlow(table: Table): Promise<void> {
  await untilOffered(table, "Greatclub");
  const hit = await table.act(casts("Greatclub"), [
    attacksFrom(WIZARD, 5),
    rolls(15),
  ]);
  const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
  expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));
  expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
}

/**
 * The Magic actions of ten turns, after which the spell can be finished. What
 * `meanwhile` plays comes after the first.
 */
async function castsForTenTurns(
  table: Table,
  level: number,
  meanwhile: (table: Table) => Promise<void> = async () => {},
): Promise<void> {
  await table.act(casts(castingAt("Start", level)), []);
  await meanwhile(table);
  for (let turn = 2; turn <= 10; turn += 1) {
    expect(await summaries(table)).not.toContain(FINISH);
    await untilOffered(table, castingAt("Continue", level));
    await table.act(casts(castingAt("Continue", level)), []);
  }
}

const RemainsHoleSchema = Schema.Struct({
  kind: Schema.Literal("reanimatedCreatures"),
  rangeFeet: Schema.Number,
  forms: Schema.Array(
    Schema.Struct({
      formOrdinal: Schema.Number,
      remains: Schema.String,
      ammunitionKinds: Schema.Array(Schema.String),
    }),
  ),
  bodyChoices: Schema.Array(Schema.String),
});
type RemainsHole = typeof RemainsHoleSchema.Type;
type Remains = "bones" | "corpse";

const formOf = ({ forms }: RemainsHole, remains: Remains) => {
  const form = forms.find((candidate) => candidate.remains === remains);
  if (form === undefined) throw new Error(`No form is made from ${remains}.`);
  return form;
};

/** A creature made from remains as far off as the spell reaches. */
const madeFrom = (
  hole: RemainsHole,
  combatantId: string,
  remains: Remains,
): Json => {
  const { formOrdinal, ammunitionKinds } = formOf(hole, remains);
  const [body] = remains === "corpse" ? hole.bodyChoices : [];
  return {
    combatantId,
    formOrdinal,
    remains:
      body === undefined
        ? { kind: "otherRemains" }
        : { kind: "combatantBody", combatantId: body },
    distanceFeet: hole.rangeFeet,
    ammunitionStocks: ammunitionKinds.map((ammunition) => ({
      ammunition,
      remaining: 20,
    })),
  };
};

const makes =
  (value: (hole: RemainsHole) => Json): Answer =>
  (hole) =>
    Schema.is(RemainsHoleSchema)(hole) ? { value: value(hole) } : undefined;

/** Rolls 10 for the Initiative of each form made. */
const rollsTenFor = (hole: RemainsHole, ...remains: readonly Remains[]) =>
  remains.map((kind) => ({
    formOrdinal: formOf(hole, kind).formOrdinal,
    d20: 10,
  }));

const oneSkeleton = (hole: RemainsHole, creature: Json = {}): Json => ({
  creatures: [{ ...madeFrom(hole, SKELETON, "bones"), ...creature }],
  initiativeRolls: rollsTenFor(hole, "bones"),
});
const makesASkeleton = makes(oneSkeleton);

const orders =
  (
    ids: readonly string[],
    until: "nextTurn" | "untilComplete",
    distanceFeet = 60,
  ): Answer =>
  (hole) =>
    hole.kind === "summonedCreatureOrders"
      ? {
          value: {
            creatures: ids.map((combatantId) => ({
              combatantId,
              distanceFeet,
            })),
            orders: until,
          },
        }
      : undefined;

const ONE_OF_ITS_OWN =
  "must be one of the hole's choices, within its distance of the summoner";
const WRONG_ORDERS: WrongAnswers = [
  [orders([SKELETON], "nextTurn", 65), ONE_OF_ITS_OWN],
  [orders([OGRE], "nextTurn"), ONE_OF_ITS_OWN],
  [orders([SKELETON, SKELETON], "nextTurn"), "gets the orders once"],
  [orders([], "nextTurn"), "INVALID_ARGUMENTS"],
];

const WRONG_CREATURES: WrongAnswers = [
  [
    makes((hole) => oneSkeleton(hole, { distanceFeet: 15 })),
    "must be within 10 feet of the caster",
  ],
  [
    makes((hole) => oneSkeleton(hole, { combatantId: OGRE })),
    "has the new creature's id",
  ],
  [
    makes((hole) => oneSkeleton(hole, { ammunitionStocks: [] })),
    "The creature needs an explicit arrow ammunition stock",
  ],
  [
    makes((hole) => oneSkeleton(hole, { formOrdinal: 3 })),
    "must be one of the spell's forms",
  ],
  [
    makes((hole) =>
      oneSkeleton(hole, {
        remains: { kind: "combatantBody", combatantId: OGRE },
      }),
    ),
    "is a corpse, not a pile of bones",
  ],
  [
    makes((hole) => ({
      creatures: [
        {
          ...madeFrom(hole, ZOMBIE, "corpse"),
          remains: { kind: "combatantBody", combatantId: OGRE },
        },
      ],
      initiativeRolls: rollsTenFor(hole, "corpse"),
    })),
    "must be one of the hole's bodies",
  ],
  [
    makes((hole) => ({
      ...oneSkeleton(hole),
      initiativeRolls: rollsTenFor(hole, "corpse"),
    })),
    "Roll Initiative once for each form",
  ],
  [
    makes((hole) => ({
      creatures: [1, 2, 3, 4].map((ordinal) =>
        madeFrom(hole, `${SKELETON}-${ordinal}`, "bones"),
      ),
      initiativeRolls: rollsTenFor(hole, "bones"),
    })),
    "makes at most 3 creatures",
  ],
  [
    makes((hole) => ({
      creatures: [
        madeFrom(hole, SKELETON, "bones"),
        madeFrom(hole, SKELETON, "bones"),
      ],
      initiativeRolls: rollsTenFor(hole, "bones"),
    })),
    "must have its own id",
  ],
  [
    makes((hole) => ({
      creatures: [
        madeFrom(hole, ZOMBIE, "corpse"),
        madeFrom(hole, "second-zombie", "corpse"),
      ],
      initiativeRolls: rollsTenFor(hole, "corpse"),
    })),
    "must have its own remains",
  ],
  [
    makes((hole) => ({ ...oneSkeleton(hole), creatures: [] })),
    "INVALID_ARGUMENTS",
  ],
];

/** The Skeleton or the Zombie hits the Ogre, with twos on its damage dice. */
const hitsTheOgre = (table: Table, attack: string) =>
  table.act(casts(attack), [attacksFrom(OGRE, 5), hits, rollsTwos]);

describe.each(SURFACES)(
  "Animate Dead on the %s surface",
  { timeout: 120_000 },
  (surface) => {
    it("makes a Skeleton that attacks when ordered and else Dodges", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        const starts = (await table.acts()).filter(casts("Animate Dead"));
        expect(starts.map(({ summary }) => summary)).toEqual(
          [3, 4, 5].map((level) => castingAt("Start", level)),
        );
        await castsForTenTurns(table, 3, turnsABlow);
        await table.act(casts(FINISH), [makesASkeleton]);
        await table.act(casts(ORDERS), [orders([SKELETON], "nextTurn")]);
        expect((await table.acts()).some(casts(ORDERS))).toBe(false);

        // Its 13 comes before the Ogre's 10.
        await table.endTurn();
        // 1d6 (2) plus 3.
        const struck = await hitsTheOgre(table, "Shortsword");
        expect(hitPointsOf(struck, OGRE)).toBe(OGRES_HIT_POINTS - 5);

        await untilOffered(table, ORDERS);
        await table.endTurn();
        // The order was for one turn, so on this one it Dodges by itself.
        expect((await table.acts()).map(({ label }) => label)).toEqual([
          "Move",
          "End Turn",
        ]);
        await table.goesOn();
      });
    });

    it("makes a Zombie from the body of a creature that died, beside two Skeletons", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, { withApprentice: true });
        await losesApprentice(table);
        await untilOffered(table, castingAt("Start", 4));
        await castsForTenTurns(table, 4);
        const made = await table.act(casts(FINISH), [
          makes((hole) => {
            expect(hole.bodyChoices).toEqual([APPRENTICE]);
            return {
              creatures: [
                madeFrom(hole, SKELETON, "bones"),
                madeFrom(hole, SECOND_SKELETON, "bones"),
                madeFrom(hole, ZOMBIE, "corpse"),
              ],
              initiativeRolls: rollsTenFor(hole, "bones", "corpse"),
            };
          }),
        ]);
        expect(
          [SKELETON, SECOND_SKELETON, ZOMBIE].map((id) =>
            hitPointsOf(made, id),
          ),
        ).toEqual([13, 13, 15]);
        await table.act(casts(ORDERS), [
          orders([SKELETON, ZOMBIE], "untilComplete"),
        ]);
        await untilOffered(table, "Slam");
        // 1d8 (2) plus 1.
        const struck = await hitsTheOgre(table, "Slam");
        expect(hitPointsOf(struck, OGRE)).toBe(OGRES_HIT_POINTS - 3);
        // The general order still stands a round later.
        await table.endTurn();
        await untilOffered(table, "Slam");
        await table.goesOn();
      });
    });

    it("refuses each wrong answer, and either question can be cancelled", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, { withApprentice: true });
        await losesApprentice(table);
        await untilOffered(table, castingAt("Start", 4));
        await castsForTenTurns(table, 4);
        const cancels = async (act: string) => {
          await cancelsAction(table);
          expect((await table.acts()).some(casts(act))).toBe(true);
        };
        await refusesEach(table, FINISH, WRONG_CREATURES);
        await cancels(FINISH);
        await table.act(casts(FINISH), [makesASkeleton]);
        await refusesEach(table, ORDERS, WRONG_ORDERS);
        await cancels(ORDERS);
        await table.goesOn();
      });
    });
  },
);

playsGoOnRecord(import.meta.filename);
