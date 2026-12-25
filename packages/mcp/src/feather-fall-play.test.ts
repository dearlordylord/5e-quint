// The spell that lets a creature fly ends, and the question what happens then
// names who could take a Reaction to the fall.
//
// .references/srd-5.2.1/spells.md, "Feather Fall": "you or a creature you can see
// within 60 feet of you falls"; "Fly": "When the spell ends, the target falls if
// it is still aloft unless it can stop the fall."
import { expect, it } from "vitest";
import { SECOND_CASTER } from "./cancelled-battle-action.test-support.ts";
import {
  fallsWhenFlyEnds,
  flyingWarlockSorcererAndOgre,
  slowsTheFaller,
} from "./caster-battles.test-support.ts";
import { castsAtWilling } from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  casts,
  offeredCommands,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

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
