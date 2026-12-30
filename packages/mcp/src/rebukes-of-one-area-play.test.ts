// One Burning Hands burns two Warlocks. The first one's Hellish Rebuke can kill
// the Sorcerer before the second is asked for its own.
//
// .references/srd-5.2.1/spells.md:3134, "Hellish Rebuke": "The creature that
// damaged you is momentarily surrounded by green flames. It makes a Dexterity
// saving throw". ASSUMPTIONS.md A73, A88: the dead make no saves and are no
// target; a dying creature is still alive.
import { describe, expect, it } from "vitest";
import {
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  dealsOrdinaryDamage,
  failsSave,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { withHitPoints } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { confirmsEachRelationship } from "./impossible-spell-battle.test-support.ts";
import {
  REBUKE,
  responders,
  sorcererAndTwoWarlocks,
} from "./sorcerer-and-two-warlocks.test-support.ts";

/** The Cone catches both Warlocks, who fail and see the Sorcerer beside them. */
const catchesBoth: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            originAnchorId: CASTER,
            affectedTargetIds: [SECOND_CASTER, THIRD_CASTER],
          },
          outcomes: [SECOND_CASTER, THIRD_CASTER].map((targetId) => ({
            targetId,
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
          })),
        },
        spatialFacts: reportsAsAsked(hole),
      }
    : undefined;

describe.each(SURFACES)("on the %s surface", (surface) => {
  /** The Sorcerer, down to 1 Hit Point, burns both for 3. */
  const burnsBoth = (table: Table) =>
    table.act(casts("Burning Hands"), [catchesBoth, rollsSpellDamage(1, 1, 1)]);
  /** A Pact Magic slot of level 3 makes it four d10s. */
  const rebukes = (table: Table, offered: Played, die: number) =>
    table.react(offered, REBUKE, [
      failsSave(CASTER),
      rollsSpellDamage(die, die, die, die),
      // The Sorcerer is an Orc, and the Warlock has Dark One's Blessing.
      ifAsked(dealsOrdinaryDamage),
      ifAsked(confirmsEachRelationship),
    ]);

  it("the second Warlock isn't asked to rebuke the dead", async () => {
    await Table.play(
      surface,
      withHitPoints(sorcererAndTwoWarlocks(), CASTER, 1),
      async (table) => {
        const burned = await burnsBoth(table);
        expect(responders(burned)).toEqual([SECOND_CASTER]);
        const killed = await rebukes(table, burned, 10);
        expect(offeredCommands(killed)).toEqual([]);
        expect(hitPointsOf(killed, CASTER)).toBe(0);
        expect(reactionIsAvailable(killed, SECOND_CASTER)).toBe(false);
        expect(reactionIsAvailable(killed, THIRD_CASTER)).toBe(true);
        // The Sorcerer died on its turn, so the next creature's begins.
        await table.act(({ summary }) => summary === "Use Start Turn.", []);
        await table.goesOn();
      },
    );
  });

  it("the second Warlock is asked when the Sorcerer is only dying", async () => {
    await Table.play(
      surface,
      withHitPoints(sorcererAndTwoWarlocks(), CASTER, 1),
      async (table) => {
        const burned = await burnsBoth(table);
        const dropped = await rebukes(table, burned, 1);
        expect(hitPointsOf(dropped, CASTER)).toBe(0);
        expect(responders(dropped)).toEqual([THIRD_CASTER]);
        expect(offeredCommands(dropped)).toContain(REBUKE);
        const passed = await table.passesOnce(dropped, []);
        expect(offeredCommands(passed)).toEqual([]);
        expect(reactionIsAvailable(passed, THIRD_CASTER)).toBe(true);
        await table.goesOn();
      },
    );
  });
});
