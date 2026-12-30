// A Reaction's damage ends a flight: the Reaction and the move it interrupted
// finish, and then the table says how the creature falls and what it takes.
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  declines,
  hits,
  landsFor,
  losesConcentration,
  misses,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  dragonbornAnd,
  fliesAwayFrom,
  flyCasterAndTwoOgres,
} from "./attack-sequence-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  DRAGONBORN,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";

const takesFlight = (table: Table) =>
  table.act(({ label }) => label.includes("Draconic Flight"), []);

const falls: Answer = (hole) =>
  hole.kind === "grantedFlightEndDisposition"
    ? { value: { kind: "cannotStopFall", reactionSpellTargetFacts: [] } }
    : undefined;

const fellsIt = [hits, rollsTwos, declines, dealsOrdinaryDamage];

/** The only thing left to do, which asks this one question. */
async function takesTheOneAct(
  table: Table,
  question: string,
  answer: Answer,
): Promise<Played> {
  expect(await table.acts()).toHaveLength(1);
  const questions: Json[] = [];
  const played = await table.act(() => true, [noting(questions), answer]);
  expect(questions.map(({ kind }) => kind)).toEqual([question]);
  return played;
}

/**
 * All that is left to do is to say that the creature falls, and then what the
 * fall deals to it.
 */
async function fallsAndLands(table: Table, damage: number): Promise<Played> {
  await takesTheOneAct(table, "grantedFlightEndDisposition", falls);
  return takesTheOneAct(table, "fallDamageLanding", landsFor(damage));
}

// rules-glossary.md, Flying: "While flying, you fall if you have the
// Incapacitated or Prone condition". character-origins.md, Draconic Flight:
// the wings last "until you retract the wings (no action required) or have the
// Incapacitated condition".
describe.each(SURFACES)("a flight on the %s surface", (surface) => {
  it("ends in a fall when an Opportunity Attack fells the flier", async () => {
    const battle = dragonbornAnd("ogre");
    await Table.play(surface, battle, async (table) => {
      await takesFlight(table);
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [fliesAwayFrom(OGRE)],
      );
      const felled = await table.react(provoked, "opportunityAttack", [
        hits,
        rollsTwos,
        dealsOrdinaryDamage,
      ]);
      expect(hitPointsOf(felled, DRAGONBORN)).toBe(0);
      expect(hitPointsOf(await fallsAndLands(table, 7), DRAGONBORN)).toBe(0);
      await table.goesOn();
    });
  });

  it("ends in one fall when a second enemy could have struck too", async () => {
    const battle = dragonbornAnd("ogre", "second ogre");
    await Table.play(surface, battle, async (table) => {
      await takesFlight(table);
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [fliesAwayFrom(OGRE, SECOND_OGRE)],
      );
      const felled = await table.react(provoked, "opportunityAttack", [
        hits,
        rollsTwos,
        dealsOrdinaryDamage,
      ]);
      expect(offeredCommands(felled)).toEqual([]);
      expect(hitPointsOf(await fallsAndLands(table, 7), DRAGONBORN)).toBe(0);
      await table.goesOn();
    });
  });

  // spells.md, Fly: "When the spell ends, the target falls if it is still aloft".
  // The caster stays up until both attacks it provoked are over (A160).
  it("ends in a fall when an Opportunity Attack breaks the Concentration on Fly", async () => {
    const battle = flyCasterAndTwoOgres();
    await Table.play(surface, battle, async (table) => {
      await table.act(casts("Use Fly."), [castsAt(CASTER)]);
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [fliesAwayFrom(OGRE, SECOND_OGRE)],
      );
      const struck = await table.react(provoked, "opportunityAttack", [
        hits,
        rollsTwos,
        losesConcentration,
      ]);
      expect([...new Set(offeredCommands(struck))]).toEqual([
        "opportunityAttack",
      ]);
      await table.react(struck, "opportunityAttack", [misses]);
      const landed = await fallsAndLands(table, 7);
      // rules-glossary.md, "Falling [Hazard]": the damage comes at the end of the fall.
      expect(hitPointsOf(landed, CASTER)).toBe(
        Number(hitPointsOf(struck, CASTER)) - 7,
      );
      await table.goesOn();
    });
  });

  it("ends in a fall when Retaliation fells the flying attacker", async () => {
    await Table.play(surface, dragonbornAnd("berserker"), async (table) => {
      await takesFlight(table);
      const hit = await table.act(
        ({ summary }) => summary.includes("Unarmed Strike"),
        [attacksFrom(BARBARIAN, 5), hits],
      );
      const felled = await table.react(hit, "retaliationAttack", [
        attacksFrom(DRAGONBORN, 5),
        ...fellsIt,
      ]);
      expect(hitPointsOf(felled, DRAGONBORN)).toBe(0);
      expect(hitPointsOf(await fallsAndLands(table, 7), DRAGONBORN)).toBe(0);
      await table.goesOn();
    });
  });
});
