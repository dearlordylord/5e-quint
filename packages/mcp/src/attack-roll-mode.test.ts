// An attack roll whose question states its mode takes no other.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleAmong,
  HUNTED,
} from "./attack-roll-after-reaction-battle.test-support.ts";
import {
  greataxeBarbarianAndOgres,
  hordeBreakerRangerAndOgres,
} from "./attack-sequence-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  keepsListedOrder,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { berserkerAndOgre } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  type Json,
  OGRE,
  RANGER,
  SECOND_OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  choosesFire,
} from "./impossible-spell-battle.test-support.ts";

type Mode = "normal" | "advantage" | "disadvantage";
type Match = Parameters<Table["act"]>[0];

/** The roll comes to this total in this mode, whatever its question says. */
const rollsIn =
  (rollMode: Mode, total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? {
          value: {
            total,
            d20TestRoll:
              rollMode === "normal"
                ? { tag: "single", naturalD20: 10 }
                : { tag: "multiple", first: 10, second: 10, rollMode },
          },
        }
      : undefined;

const dodges: Match = ({ label }) => label === "Dodge";

/** The roll that is open now is refused in every mode but its own, and stays open. */
async function takesOnlyDisadvantage(
  table: Table,
  afterTheMiss: readonly Answer[] = [],
) {
  const open = await table.played("read_battle_state", {});
  const { holes } = open.operation.result.envelope.frontier;
  expect(holes).toMatchObject([
    { kind: "attackRoll", rollMode: "disadvantage" },
  ]);
  for (const mode of ["normal", "advantage"] as const) {
    await expect(table.settle(open, [rollsIn(mode, 25)])).rejects.toThrow(
      /roll mode/iu,
    );
    const kept = await table.played("read_battle_state", {});
    expect(kept.operation.result.envelope.frontier.holes).toEqual(holes);
  }
  const missed = await table.settle(open, [
    rollsIn("disadvantage", 5),
    ...afterTheMiss,
  ]);
  expect(missed.operation.result.result?.tag).toBe("resolved");
}

/** Takes the act up to its attack roll, which nobody answers yet. */
async function asksForRoll(
  table: Table,
  act: Match,
  answers: readonly Answer[],
) {
  await expect(table.act(act, answers)).rejects.toThrow("Nobody answers");
}

/** Each spell, its caster, and what the table answers after its miss. */
const SPELLS: readonly (readonly [
  string,
  "wizard" | "sorcerer",
  readonly Answer[],
])[] = [
  // The Evoker's Potent Cantrip deals half on a miss.
  ["Fire Bolt", "wizard", [rollsSpellDamage(2, 2)]],
  ["Scorching Ray", "wizard", []],
  [
    "Ice Knife",
    "wizard",
    [
      failsSave(HUNTED, {
        originAnchorId: HUNTED,
        affectedTargetIds: [HUNTED],
      }),
      rollsSpellDamage(2, 2),
    ],
  ],
  ["Chromatic Orb", "sorcerer", []],
];

const hitsOnce = (): Answer => {
  let hit = false;
  return (hole) => {
    const fill = hit ? undefined : rollsIn("normal", 25)(hole);
    hit ||= fill !== undefined;
    return fill;
  };
};

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

/** Names the second target, which the table places beside the first. */
function strikesBoth(placed: (hole: Json) => Json): Answer {
  let attack: unknown;
  return (hole) => {
    if (hole.acceptsDecline === true)
      return attacksFrom(SECOND_OGRE, 5, () => [
        { ...placed(hole), secondTargetId: SECOND_OGRE },
      ])({ ...hole, attack });
    attack ??= hole.attack;
    return attacksFrom(OGRE, 5)(hole);
  };
}

const FOLLOW_UPS: readonly {
  readonly use: string;
  readonly weapon: string;
  readonly battle: (...ogres: readonly string[]) => Battle;
  readonly placed: (hole: Json) => Json;
}[] = [
  {
    use: "Use Cleave",
    weapon: "with Greataxe",
    battle: greataxeBarbarianAndOgres,
    placed: () => ({
      kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
      attackerId: BARBARIAN,
      firstTargetId: OGRE,
    }),
  },
  {
    use: "Use Horde Breaker",
    weapon: "with Longsword",
    battle: hordeBreakerRangerAndOgres,
    placed: ({ procedureRef }) => ({
      kind: "hordeBreakerSecondTargetEligible",
      attackerId: RANGER,
      originalTargetId: OGRE,
      sourceProcedureRef: procedureRef,
    }),
  },
];

const ReadyHoleSchema = Schema.Struct({
  kind: Schema.Literal("readyDeclaration"),
  responseChoices: Schema.Array(JsonSchema),
});

const readiesAttack: Answer = (hole) =>
  Schema.is(ReadyHoleSchema)(hole)
    ? {
        value: {
          trigger: "The Ogre dodges",
          response: hole.responseChoices.find(({ kind }) => kind === "attack"),
        },
      }
    : undefined;

// .references/srd-5.2.1/rules-glossary.md, "Dodge": "Until the start of your next
// turn, any attack roll made against you has Disadvantage if you can see the
// attacker".
describe.each(SURFACES)(
  "an attack roll at a dodging target on the %s surface",
  (surface) => {
    it.each(SPELLS)(
      "%s takes only Disadvantage",
      async (spell, caster, afterTheMiss) => {
        const battle = battleAmong(["hunter", caster]);
        await Table.play(surface, battle, async (table) => {
          await table.act(dodges, []);
          await table.endTurn();
          await asksForRoll(table, castsSpell(spell), [
            ...(spell === "Chromatic Orb" ? [choosesFire] : []),
            castsAt(HUNTED, undefined, { distanceFeet: 30 }),
          ]);
          await takesOnlyDisadvantage(table, afterTheMiss);
          await table.goesOn();
        });
      },
    );

    it.each(FOLLOW_UPS)(
      "$use takes only Disadvantage",
      async ({ use, weapon, battle, placed }) => {
        await Table.play(surface, battle(OGRE, SECOND_OGRE), async (table) => {
          await table.endTurn();
          await table.endTurn();
          await table.act(dodges, []);
          await table.endTurn();
          await asksForRoll(table, ({ summary }) => summary.includes(weapon), [
            hitsOnce(),
            uses(use),
            strikesBoth(placed),
            keepsListedOrder,
            rollsTwos,
            declines,
          ]);
          await takesOnlyDisadvantage(table);
          await table.goesOn();
        });
      },
    );

    it("a readied weapon attack takes only Disadvantage", async () => {
      const battle = berserkerAndOgre("barbarian");
      await Table.play(surface, battle, async (table) => {
        await table.act(({ label }) => label === "Ready", [readiesAttack]);
        await table.endTurn();
        await table.act(dodges, []);
        const offered = await table.act(
          ({ label }) => label === "Report Ready Trigger",
          [],
        );
        await expect(
          table.react(offered, "releaseReadiedAttack", [attacksFrom(OGRE, 5)]),
        ).rejects.toThrow("Nobody answers");
        await takesOnlyDisadvantage(table);
        await table.goesOn();
      });
    });
  },
);
