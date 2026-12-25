// An attack's follow-ups that turn out to have nobody to hit, on both surfaces.
import { describe, expect, it } from "vitest";
import { rangerId } from "../../character-battle-runtime/src/ranger-hunter-sdk.test-support.ts";
import { alsoHurts, attacks } from "./attack-facts-answers.test-support.ts";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  declines,
  hits,
  keepsConcentration,
  keepsListedOrder,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { withHitPoints } from "./damage-reaction-battle.test-support.ts";
import {
  greataxeBarbarianAndOgres,
  hordeBreakerRangerAndOgres,
  hunterOgreAndBerserker,
  monkAndHillGiant,
} from "./attack-sequence-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  MONK,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
  spendableOf,
} from "./damage-reaction-table.test-support.ts";

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

/** Finds nobody within reach, as the target question says that it may be told. */
const findsNobody: Answer = (hole) =>
  hole.kind === "targetChoice" && hole.acceptsDecline === true
    ? { kind: "unitFeatureDecision", value: "decline" }
    : undefined;

const struck = [hits, rollsTwos, declines];

const labels = (questions: readonly Json[]) =>
  questions.map(({ label }) => label);

// equipment.md, Cleave: "a second creature within 5 feet of the first that is
// also within your reach." classes.md, Horde Breaker: "a different creature that
// is within 5 feet of the original target".
describe.each(SURFACES)("a second attack on the %s surface", (surface) => {
  describe.each([
    {
      use: "Use Cleave",
      weapon: "with Greataxe",
      battle: greataxeBarbarianAndOgres,
      alsoAsked: [],
    },
    {
      use: "Use Horde Breaker",
      weapon: "with Longsword",
      battle: hordeBreakerRangerAndOgres,
      // The Ranger's hit has several uses, and it puts them in order.
      alsoAsked: [keepsListedOrder],
    },
  ])("$use", ({ use, weapon, battle, alsoAsked }) => {
    const strike = (table: Table, answers: readonly Answer[]) =>
      table.act(
        ({ summary }) => summary.includes(weapon),
        [...answers, attacksFrom(OGRE, 5), ...struck, ...alsoAsked],
      );

    it("isn't offered with nobody else in the battle", async () => {
      await Table.play(surface, battle(OGRE), async (table) => {
        const questions: Json[] = [];
        await strike(table, [noting(questions)]);
        expect(labels(questions)).toContain("Attack target");
        expect(labels(questions)).not.toContain(use);
        await table.goesOn();
      });
    });

    it("isn't offered when the only other creature is dead", async () => {
      const wounded = withHitPoints(battle(OGRE, SECOND_OGRE), SECOND_OGRE, 1);
      await Table.play(surface, wounded, async (table) => {
        const killed = await table.act(
          ({ summary }) => summary.includes(weapon),
          [
            attacksFrom(SECOND_OGRE, 5),
            ...struck,
            ...alsoAsked,
            dealsOrdinaryDamage,
          ],
        );
        expect(hitPointsOf(killed, SECOND_OGRE)).toBe(0);
        const questions: Json[] = [];
        await strike(table, [noting(questions)]);
        expect(labels(questions)).toContain("Attack target");
        expect(labels(questions)).not.toContain(use);
        await table.goesOn();
      });
    });

    it("is declined, unspent, when the second creature is too far away", async () => {
      await Table.play(surface, battle(OGRE, SECOND_OGRE), async (table) => {
        const ended = await strike(table, [uses(use), findsNobody]);
        const { turn } = ended.operation.result.envelope.checkpoint;
        expect(turn.weaponMasteryCleaveAttackersUsedThisTurn).toEqual([]);
        expect(turn.huntersPreyHordeBreakerUsedThisTurn).toEqual([]);

        const questions: Json[] = [];
        await strike(table, [noting(questions)]);
        expect(labels(questions)).toContain(use);
        await table.goesOn();
      });
    });

    it("keeps its question open for a target without the facts that place it", async () => {
      await Table.play(surface, battle(OGRE, SECOND_OGRE), async (table) => {
        const questions: Json[] = [];
        const guesses: Answer = (hole) =>
          hole.acceptsDecline === true ? { value: SECOND_OGRE } : undefined;
        await expect(
          strike(table, [noting(questions), uses(use), guesses]),
        ).rejects.toThrow();

        const target = questions.at(-1);
        await table.settle(
          await table.answer(undefined, {
            kind: "unitFeatureDecision",
            holeId: target?.holeId,
            value: "decline",
          }),
          [],
        );
        await table.goesOn();
      });
    });
  });

  // classes.md:6835 (Superior Hunter's Prey): "Once per turn when you deal damage
  // to a creature marked by your Hunter's Mark, you can also deal that spell's
  // extra damage to a different creature that you can see within 30 feet of the
  // first creature." No damage was dealt, so the turn's use is left.
  it.each([{ retaliates: false }, { retaliates: true }])(
    "Superior Hunter's Prey is left for the next hit when nobody is within 30 feet, Retaliation taken: $retaliates",
    async ({ retaliates }) => {
      await Table.play(surface, hunterOgreAndBerserker(), async (table) => {
        const marked = await table.act(casts("Hunter's Mark"), [
          castsAt(BARBARIAN),
        ]);
        const strike = (...answers: readonly Answer[]) =>
          table.act(
            ({ summary }) => summary.includes("with Longsword"),
            [
              uses("Deal the mark’s extra damage to another creature?"),
              ...answers,
              attacks(BARBARIAN, {}),
              hits,
              rollsTwos,
              declines,
            ],
          );

        const alone = await strike(findsNobody);
        expect(hitPointsOf(alone, OGRE)).toBe(hitPointsOf(marked, OGRE));
        if (retaliates)
          await table.react(alone, "retaliationAttack", [
            attacksFrom(rangerId, 5),
            hits,
            rollsTwos,
            ifAsked(declines),
            ifAsked(keepsConcentration),
          ]);
        else await table.passes(alone, []);

        const joined = await strike(alsoHurts(OGRE, 30), rollsSpellDamage(2));
        const both = await table.passes(joined, []);
        expect(hitPointsOf(both, OGRE)).toBe(
          Number(hitPointsOf(marked, OGRE)) - 2,
        );
        await table.goesOn();
      });
    },
  );

  // classes.md, Deflect Attacks: "choose a creature you can see within 5 feet of
  // yourself if the attack was a melee attack".
  it("Deflect Attacks keeps its Focus Point when nobody is within 5 feet", async () => {
    await Table.play(surface, monkAndHillGiant(), async (table) => {
      const offered = await table.act(
        ({ summary }) => summary.includes("with Tree Club"),
        [attacksFrom(MONK, 10), hits],
      );
      const questions: Json[] = [];
      const kept = await table.reduces(
        offered,
        "attackDamageReduction",
        MONK,
        [10],
        [
          noting(questions),
          uses("Spend a Focus Point to redirect the reduced attack damage?"),
          findsNobody,
          rollsTwos,
        ],
      );
      expect(labels(questions)).toContain(
        "Attack damage reduction redirect target",
      );
      expect(spendableOf(kept, MONK)).toEqual(spendableOf(offered, MONK));
      expect(reactionIsAvailable(kept, MONK)).toBe(false);
      await table.goesOn();
    });
  });
});
