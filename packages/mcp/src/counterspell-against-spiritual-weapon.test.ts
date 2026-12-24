import { describe, expect, it } from "vitest";
import {
  clericAndSorcerer,
  SECOND_CASTER,
  says,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  type Battle,
  CASTER,
  Table,
  casts,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { notTaken } from "./nowhere-to-go-battle.test-support.ts";

/** The Cleric's save against Counterspell. */
const saves = (succeeded: boolean) =>
  says("savingThrowOutcome", {
    outcomes: [
      {
        targetId: CASTER,
        succeeded,
        d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
      },
    ],
  });

/**
 * The Sorcerer sees the Cleric cast, the force gets its place, and the Cleric
 * makes no attack with it.
 */
async function forceAppears(table: Table, battle: Battle) {
  await expect(
    table.act(
      ({ label }) => label === "Spiritual Weapon",
      [seesTheCasting(battle)],
    ),
  ).rejects.toThrow("Nobody answers");
  const seen = await table.played("read_battle_state", {});
  const offered = await table.settle(seen, [
    says("spatialMeleeSpellAttackProxyPosition", {
      mode: "cast",
      positionId: "above-the-altar",
      distanceFromCasterFeet: 30,
    }),
    notTaken("targetChoice"),
  ]);
  expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
  return offered;
}

const concentrates = async (table: Table) =>
  (await table.acts()).some(casts("End Concentration"));

// .references/srd-5.2.1/spells.md, "Counterspell": "You attempt to interrupt a
// creature in the process of casting a spell." Whether the force attacks makes no
// difference. Only the regular surface offers Counterspell against a cast that
// isn't a Reaction.
describe("Counterspell against a Spiritual Weapon that makes no attack", () => {
  it.each([
    ["fails, and the force appears", true],
    ["succeeds, and no force appears", false],
  ])("is offered and %s", async (_how, succeeded) => {
    const battle = clericAndSorcerer();
    await Table.play("regular", battle, async (table) => {
      const offered = await forceAppears(table, battle);
      await table.react(offered, "castTriggeredReactionSpell", [
        ({ kind }) =>
          kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined,
        saves(succeeded),
      ]);
      expect(await concentrates(table)).toBe(succeeded);
      if (succeeded) await table.act(casts("End Concentration"), []);
      await table.goesOn();
    });
  });

  it("is offered and declined, and the force appears", async () => {
    const battle = clericAndSorcerer();
    await Table.play("regular", battle, async (table) => {
      const offered = await forceAppears(table, battle);
      const { decisionHole, replaySubject } =
        offered.operation.result.envelope.frontier;
      await table.answer(replaySubject, {
        kind: "interruptDecision",
        holeId: decisionHole?.holeId,
        value: { kind: "decline", responderId: SECOND_CASTER },
      });
      expect(await concentrates(table)).toBe(true);
      await table.act(casts("End Concentration"), []);
      await table.goesOn();
    });
  });
});
