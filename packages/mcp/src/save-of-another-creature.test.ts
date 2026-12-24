import { describe, expect, it } from "vitest";
import {
  BALOR,
  says,
  sorcererOgreAndBalor,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  inTurn,
  keepsConcentration,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";

const INVALID = '"tag":"invalid"';

/** Fireball around the Ogre, which catches these creatures. */
const fireballAt = (...affectedTargetIds: readonly string[]) => ({
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: OGRE },
  affectedTargetIds,
  objectIgnitionFacts: [],
});

// .references/srd-5.2.1/monsters-A-Z.md, "Balor": "Legendary Resistance (3/Day).
// If the balor fails a saving throw, it can choose to succeed instead." A save
// that the question didn't ask for must be refused before that choice is.
describe.each(SURFACES)(
  "a save that names another creature on the %s surface",
  (surface) => {
    it("is refused for a spell with one target, and the target's save is taken", async () => {
      await Table.play(surface, sorcererOgreAndBalor(), async (table) => {
        const open = await refuses(
          table,
          table.act(castsSpell("Levitate"), [
            castsAt(OGRE, undefined, { distanceFeet: 30 }),
            inTurn(failsSave(BALOR)),
          ]),
          INVALID,
          "savingThrowOutcome",
        );
        const cast = await table.settle(open, [
          failsSave(OGRE),
          says("controlledVerticalSuspensionInitialRise", { distanceFeet: 5 }),
        ]);
        expect(hitPointsOf(cast, OGRE)).toBe(68);
        await table.act(casts("End Concentration"), []);
        await table.goesOn();
      });
    });

    it.each([
      ["without its area", undefined],
      ["with an area that leaves that creature out", fireballAt(OGRE)],
    ])(
      "is refused for a readied Fireball %s, and the true save is taken",
      async (_how, area) => {
        await Table.play(surface, sorcererOgreAndBalor(), async (table) => {
          await table.act(
            ({ summary }) =>
              summary.startsWith("Ready Fireball for an attack hit."),
            [],
          );
          await table.endTurn();
          const offered = await table.act(casts("Greatclub"), [
            attacksFrom(CASTER, 5),
            hits,
            rollsTwos,
            keepsConcentration,
          ]);
          expect(offeredCommands(offered)).toContain("releaseReadiedSpell");
          const open = await refuses(
            table,
            table.react(offered, "releaseReadiedSpell", [
              inTurn(failsSave(BALOR, area)),
            ]),
            INVALID,
            "savingThrowOutcome",
          );
          const released = await table.settle(open, [
            failsSave(OGRE, fireballAt(OGRE)),
            rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
            rollsTwos,
            keepsConcentration,
          ]);
          expect(hitPointsOf(released, OGRE)).toBe(68 - 16);
          await table.goesOn();
        });
      },
    );
  },
);
