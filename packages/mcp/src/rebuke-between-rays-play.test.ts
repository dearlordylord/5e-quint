// Each ray of Scorching Ray is an attack of its own, and the Warlock that it
// hurts is asked for Hellish Rebuke before the next one is rolled.
//
// .references/srd-5.2.1/playing-the-game.md:697: "a Reaction takes place
// immediately after its trigger unless the Reaction's description says
// otherwise." ASSUMPTIONS.md A190: the rays that are left still strike.
import { describe, expect, it } from "vitest";
import {
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  castsAt,
  dealsOrdinaryDamage,
  failsSave,
  hits,
  inTurn,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { withHitPoints } from "./damage-reaction-battle.test-support.ts";
import {
  CASTER,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { confirmsEachRelationship } from "./impossible-spell-battle.test-support.ts";
import {
  REBUKE,
  responders,
  sorcererAndTwoWarlocks,
} from "./sorcerer-and-two-warlocks.test-support.ts";

/** Two rays at the first Warlock, and the last at the second. */
const aimsThreeRays = () =>
  inTurn(
    ...[SECOND_CASTER, SECOND_CASTER, THIRD_CASTER].map((id) =>
      castsAt(id, reportsAsAsked, { distanceFeet: 30 }),
    ),
  );

describe.each(SURFACES)("on the %s surface", (surface) => {
  it.each([
    { what: "hurts", hitPoints: 20, left: 16, warlockLoses: 4 },
    // The drop gives the Warlock Dark One's Blessing's Temporary Hit Points
    // before the second ray, which takes its 2 from them.
    { what: "drops", hitPoints: 1, left: 0, warlockLoses: 2 },
  ])(
    "a Rebuke that $what the Sorcerer comes after its first ray, and the others still strike",
    async ({ hitPoints, left, warlockLoses }) => {
      const battle = withHitPoints(sorcererAndTwoWarlocks(), CASTER, hitPoints);
      // Saves the game after each call, and opens it again between the rays.
      await Table.playSaved(surface, battle, async (table) => {
        const start = await table.played("read_battle_state", {});
        const lost = (played: typeof start, id: string) =>
          Number(hitPointsOf(start, id)) - Number(hitPointsOf(played, id));
        const struck = await table.act(casts("Scorching Ray"), [
          aimsThreeRays(),
          hits,
          rollsSpellDamage(1, 1),
        ]);
        expect(responders(struck)).toEqual([SECOND_CASTER]);
        expect(lost(struck, SECOND_CASTER)).toBe(2);
        await table.reopen();
        const last = await table.react(struck, REBUKE, [
          failsSave(CASTER),
          inTurn(
            rollsSpellDamage(1, 1, 1, 1),
            rollsSpellDamage(1, 1),
            rollsSpellDamage(1, 1),
          ),
          hits,
          // The Sorcerer is an Orc, and the Warlock has Dark One's Blessing.
          ifAsked(dealsOrdinaryDamage),
          ifAsked(confirmsEachRelationship),
        ]);
        expect(hitPointsOf(last, CASTER)).toBe(left);
        expect(lost(last, SECOND_CASTER)).toBe(warlockLoses);
        expect(lost(last, THIRD_CASTER)).toBe(2);
        expect(responders(last)).toEqual([THIRD_CASTER]);
        const passed = await table.passesOnce(last, []);
        expect(offeredCommands(passed)).toEqual([]);
        await table.goesOn();
      });
    },
    180_000,
  );
});
