// An attack's follow-ups that turn out to have nobody to hit, on both surfaces.
import { combatantId } from "@dnd/battle-runtime";
import { Hp } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  keepsListedOrder,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  greataxeBarbarianAndOgres,
  hordeBreakerRangerAndOgres,
  monkAndHillGiant,
} from "./attack-sequence-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  MONK,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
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

const struck = [hits, keepsListedOrder, rollsTwos, declines];

const kills: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

/** The battle with this creature down to so many Hit Points. */
function withHitPoints(
  { session, sheets }: Battle,
  id: string,
  hitPoints: number,
): Battle {
  const creature = session.state.combatants.get(combatantId(id));
  if (creature === undefined) throw new Error(`${id} isn't in the battle.`);
  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(
          combatantId(id),
          Object.assign({ ...creature }, { hp: Hp(hitPoints) }),
        ),
      },
    }),
    sheets,
  };
}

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
    },
    {
      use: "Use Horde Breaker",
      weapon: "with Longsword",
      battle: hordeBreakerRangerAndOgres,
    },
  ])("$use", ({ use, weapon, battle }) => {
    const strike = (table: Table, answers: readonly Answer[]) =>
      table.act(
        ({ summary }) => summary.includes(weapon),
        [...answers, attacksFrom(OGRE, 5), ...struck],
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
          [attacksFrom(SECOND_OGRE, 5), ...struck, kills],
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
          struck,
        );
        await table.goesOn();
      });
    });
  });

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
