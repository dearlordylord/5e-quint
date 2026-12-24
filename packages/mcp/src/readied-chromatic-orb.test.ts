import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  hits,
  inTurn,
  keepsConcentration,
  leapsTo,
  leapsToNobody,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  casterAgainst,
  orbHits,
} from "./impossible-spell-battle.test-support.ts";

// .references/srd-5.2.1/spells.md:979 (Chromatic Orb). A question inside a
// Reaction keeps the battle it returns, and the orb's answers are resolved from
// its first attack each time, so that battle can't have its damage yet.
describe.each(SURFACES)(
  "a readied Chromatic Orb on the %s surface",
  (surface) => {
    it.each([
      ["ends", leapsToNobody, 0],
      ["leaps on in", leapsTo(SECOND_OGRE, 30), 6],
    ] as const)(
      "%s the release of a readied orb, which spends the Reaction",
      async (_what, leap, leapDamage) => {
        await Table.play(
          surface,
          casterAgainst("sorcerer", [OGRE, SECOND_OGRE]),
          async (table) => {
            await table.act(
              ({ summary }) =>
                summary.startsWith("Ready Chromatic Orb for an attack hit."),
              [],
            );
            await table.endTurn();
            const offered = await table.act(
              ({ label, summary }) =>
                `${label} ${summary}`.includes("Greatclub"),
              [attacksFrom(CASTER, 5), hits, rollsTwos, keepsConcentration],
            );
            const released = await table.react(offered, "releaseReadiedSpell", [
              ...orbHits(OGRE),
              leap,
              inTurn(rollsSpellDamage(1, 2, 3)),
              rollsTwos,
              keepsConcentration,
            ]);
            expect(hitPointsOf(released, OGRE)).toBe(68 - 15);
            expect(hitPointsOf(released, SECOND_OGRE)).toBe(68 - leapDamage);
            expect(reactionIsAvailable(released, CASTER)).toBe(false);
            await table.goesOn();
          },
        );
      },
    );
  },
);
