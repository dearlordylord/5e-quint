import { describe, expect, it } from "vitest";
import {
  castsAt,
  failsSave,
  hits,
  inTurn,
  leapsTo,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  FAMILIAR,
  WIZARD,
  casterAgainst,
  castsSpell,
  choosesFire,
  withFamiliarOf,
} from "./impossible-spell-battle.test-support.ts";

const battle = () =>
  withFamiliarOf(WIZARD, casterAgainst("sorcerer", [OGRE, WIZARD]));
const atTheFamiliar = castsAt(FAMILIAR, undefined, { distanceFeet: 30 });

/** The burst starts where the familiar was, and reaches these creatures. */
const burstReaching = (...affectedTargetIds: readonly string[]) => ({
  originAnchorId: FAMILIAR,
  affectedTargetIds,
});
const reachesNobody: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? { value: { area: burstReaching(), outcomes: [] } }
    : undefined;

// .references/srd-5.2.1/spells.md, "Find Familiar": "When the familiar drops to
// 0 Hit Points, it disappears."
describe.each(SURFACES)(
  "a spell whose hit drops a familiar on the %s surface",
  (surface) => {
    // .references/srd-5.2.1/spells.md:3268, "Ice Knife": "Hit or miss, the shard
    // then explodes. The target and each creature within 5 feet of it must
    // succeed on a Dexterity saving throw or take 2d6 Cold damage."
    it("Ice Knife still bursts where the familiar was, also after the game was saved", async () => {
      await Table.playSaved(surface, battle(), async (table) => {
        await expect(
          table.act(castsSpell("Ice Knife"), [
            atTheFamiliar,
            hits,
            rollsSpellDamage(5),
          ]),
        ).rejects.toThrow("Nobody answers");
        await table.reopen();
        const saving = await table.played("read_battle_state", {});
        const cast = await table.settle(saving, [
          failsSave(OGRE, burstReaching(OGRE)),
          rollsSpellDamage(3, 4),
        ]);
        expect(hitPointsOf(cast, FAMILIAR)).toBeUndefined();
        expect(hitPointsOf(cast, OGRE)).toBe(68 - 7);
        await table.goesOn();
      });
    });

    it("Ice Knife ends when nobody else is near the familiar", async () => {
      await Table.play(surface, battle(), async (table) => {
        const cast = await table.act(castsSpell("Ice Knife"), [
          atTheFamiliar,
          hits,
          rollsSpellDamage(5),
          reachesNobody,
        ]);
        expect(hitPointsOf(cast, FAMILIAR)).toBeUndefined();
        await table.goesOn();
      });
    });

    it("Chromatic Orb leaps on from the familiar", async () => {
      await Table.play(surface, battle(), async (table) => {
        const cast = await table.act(castsSpell("Chromatic Orb"), [
          choosesFire,
          leapsTo(OGRE, 5),
          atTheFamiliar,
          hits,
          inTurn(rollsSpellDamage(4, 4, 1), rollsSpellDamage(1, 2, 3)),
        ]);
        expect(hitPointsOf(cast, OGRE)).toBe(68 - 6);
        await table.goesOn();
      });
    });
  },
);
