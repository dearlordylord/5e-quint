// The spell that lets a creature fly ends, and the question what happens then
// names who could take a Reaction to the fall.
//
// .references/srd-5.2.1/spells.md, "Feather Fall": "you or a creature you can see
// within 60 feet of you falls"; "Fly": "When the spell ends, the target falls if
// it is still aloft unless it can stop the fall."
import { describe, expect, it } from "vitest";
import {
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  fallsWhenItEndsFly,
  fallsWhenFlyEnds,
  flyingWarlockAndTwoSorcerers,
  flyingWarlockSorcererAndOgre,
  slowsTheFaller,
} from "./caster-battles.test-support.ts";
import {
  castsAtWilling,
  landsFor,
} from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { respondersOffered } from "./reaction-pass.test-support.ts";

it.each(SURFACES)(
  "a creature whose Fly ends is slowed by Feather Fall on the %s surface",
  async (surface) => {
    await Table.play(surface, flyingWarlockSorcererAndOgre(), async (table) => {
      await table.act(casts("Use Fly."), [castsAtWilling(CASTER)]);
      const offered = await fallsWhenFlyEnds(table);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const slowed = await table.react(offered, "castTriggeredReactionSpell", [
        slowsTheFaller,
      ]);
      expect(reactionIsAvailable(slowed, SECOND_CASTER)).toBe(false);
      await table.goesOn();
    });
  },
);

const FEATHER_FALL = "castTriggeredReactionSpell";
const twoWithFeatherFall = () => flyingWarlockAndTwoSorcerers("levitate");

/** The spell brings the Warlock down. */
const lands = (table: Table) =>
  table.act(casts("Resolve the fall landing"), []);

// spells.md, "Feather Fall": "Reaction, which you take when you or a creature you
// can see within 60 feet of you falls". Each of the two may take its own.
describe.each(SURFACES)(
  "a Warlock ends its Fly in sight of two with Feather Fall on the %s surface",
  (surface) => {
    it.each([
      [SECOND_CASTER, THIRD_CASTER],
      [THIRD_CASTER, SECOND_CASTER],
    ])("%s declines, then %s, and it falls", async (first, other) => {
      await Table.play(surface, twoWithFeatherFall(), async (table) => {
        const offered = await fallsWhenItEndsFly(table);
        expect(respondersOffered(offered)).toEqual([
          SECOND_CASTER,
          THIRD_CASTER,
        ]);
        const left = await table.declinesFor(offered, first);
        expect(respondersOffered(left)).toEqual([other]);
        const fell = await table.declinesFor(left, other);
        expect(offeredCommands(fell)).toEqual([]);
        expect(reactionIsAvailable(fell, first)).toBe(true);
        expect(reactionIsAvailable(fell, other)).toBe(true);
        const landed = await table.act(casts("Resolve the fall landing"), [
          landsFor(9),
        ]);
        expect(hitPointsOf(landed, CASTER)).toBe(
          Number(hitPointsOf(fell, CASTER)) - 9,
        );
        await table.goesOn();
      });
    });

    it.each([
      [SECOND_CASTER, THIRD_CASTER],
      [THIRD_CASTER, SECOND_CASTER],
    ])("%s declines, and %s slows it", async (first, other) => {
      await Table.play(surface, twoWithFeatherFall(), async (table) => {
        const offered = await fallsWhenItEndsFly(table);
        const left = await table.declinesFor(offered, first);
        const slowed = await table.react(left, FEATHER_FALL, [slowsTheFaller]);
        expect(offeredCommands(slowed)).toEqual([]);
        expect(reactionIsAvailable(slowed, first)).toBe(true);
        expect(reactionIsAvailable(slowed, other)).toBe(false);
        await lands(table);
        await table.goesOn();
      });
    });

    it("the first slows it, and the other declines", async () => {
      await Table.play(surface, twoWithFeatherFall(), async (table) => {
        const offered = await fallsWhenItEndsFly(table);
        const slowed = await table.react(offered, FEATHER_FALL, [
          slowsTheFaller,
        ]);
        expect(respondersOffered(slowed)).toEqual([THIRD_CASTER]);
        const done = await table.declinesFor(slowed, THIRD_CASTER);
        expect(reactionIsAvailable(done, SECOND_CASTER)).toBe(false);
        expect(reactionIsAvailable(done, THIRD_CASTER)).toBe(true);
        await lands(table);
        await table.goesOn();
      });
    });
  },
);

it("a saved game opens again while each of the two is offered Feather Fall", async () => {
  await Table.playSaved("regular", twoWithFeatherFall(), async (table) => {
    const offered = await fallsWhenItEndsFly(table);
    await table.reopen();
    const left = await table.declinesFor(offered, SECOND_CASTER);
    expect(respondersOffered(left)).toEqual([THIRD_CASTER]);
    await table.reopen();
    const slowed = await table.react(left, FEATHER_FALL, [slowsTheFaller]);
    expect(reactionIsAvailable(slowed, THIRD_CASTER)).toBe(false);
    await table.reopen();
    await lands(table);
    await table.goesOn();
  });
});
