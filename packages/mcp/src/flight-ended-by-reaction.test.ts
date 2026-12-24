// A Reaction's damage ends a flight: the Reaction and the move it interrupted
// finish, and then the table says how the creature falls.
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  declines,
  hits,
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

const takesFlight = (table: Table) =>
  table.act(({ label }) => label.includes("Draconic Flight"), []);

const dealsOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const losesConcentration: Answer = (hole) =>
  hole.kind === "concentrationSavingThrow"
    ? {
        value: {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: 2 },
        },
      }
    : undefined;

const falls: Answer = (hole) =>
  hole.kind === "grantedFlightEndDisposition"
    ? { value: { kind: "cannotStopFall", reactionSpellTargetFacts: [] } }
    : undefined;

const fellsIt = [hits, rollsTwos, declines, dealsOrdinaryDamage];

/** The only thing left to do is to say how the creature falls. */
async function onlyTheFallIsLeft(table: Table): Promise<void> {
  const acts = await table.acts();
  expect(acts).toHaveLength(1);
  const questions: Json[] = [];
  await table.act(() => true, [noting(questions), falls]);
  expect(questions.map(({ kind }) => kind)).toEqual([
    "grantedFlightEndDisposition",
  ]);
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
        [fliesAwayFrom(battle, DRAGONBORN, OGRE)],
      );
      const felled = await table.react(provoked, "opportunityAttack", fellsIt);
      expect(hitPointsOf(felled, DRAGONBORN)).toBe(0);
      await onlyTheFallIsLeft(table);
      await table.goesOn();
    });
  });

  it("ends in one fall when a second enemy could have struck too", async () => {
    const battle = dragonbornAnd("ogre", "second ogre");
    await Table.play(surface, battle, async (table) => {
      await takesFlight(table);
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [fliesAwayFrom(battle, DRAGONBORN, OGRE, SECOND_OGRE)],
      );
      const felled = await table.react(provoked, "opportunityAttack", fellsIt);
      expect(offeredCommands(felled)).toEqual([]);
      await onlyTheFallIsLeft(table);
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
        [fliesAwayFrom(battle, CASTER, OGRE, SECOND_OGRE)],
      );
      const struck = await table.react(provoked, "opportunityAttack", [
        hits,
        rollsTwos,
        losesConcentration,
      ]);
      expect(offeredCommands(struck)).toEqual(["opportunityAttack"]);
      await table.react(struck, "opportunityAttack", [misses]);
      await onlyTheFallIsLeft(table);
      await table.goesOn();
    });
  });

  it("ends in a fall when Retaliation fells the flying attacker", async () => {
    await Table.play(surface, dragonbornAnd("berserker"), async (table) => {
      await takesFlight(table);
      const hit = await table.act(
        ({ summary }) => summary.includes("Unarmed Strike"),
        [attacksFrom(BARBARIAN, 5), hits, rollsTwos, declines],
      );
      const felled = await table.react(hit, "retaliationAttack", [
        attacksFrom(DRAGONBORN, 5),
        ...fellsIt,
      ]);
      expect(hitPointsOf(felled, DRAGONBORN)).toBe(0);
      await onlyTheFallIsLeft(table);
      await table.goesOn();
    });
  });
});
