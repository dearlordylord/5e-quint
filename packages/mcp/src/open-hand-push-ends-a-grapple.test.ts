// Open Hand Technique's Push on a creature that the Monk holds.
// .references/srd-5.2.1/classes.md (Warrior of the Open Hand, Open Hand
// Technique), Push: "The target must succeed on a Strength saving throw or be
// pushed up to 15 feet away from you." rules-glossary.md:842 (Ending a Grapple):
// "The condition also ends if [...] the distance between the Grappled target and
// the grappler exceeds the grapple's range."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  hits,
  keepsListedOrder,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { createdBattle } from "./chosen-target-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const MONK = "monk";

const GrappleTargetSchema = Schema.Struct({
  label: Schema.Literal("Grapple target"),
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** The Monk grapples the Ogre with an Unarmed Strike. */
const monkGrapples = (table: Table): Promise<Played> =>
  table.act(
    ({ label }) => label === "Unarmed Strike (Grapple)",
    [
      (hole) =>
        Schema.is(GrappleTargetSchema)(hole)
          ? {
              value: OGRE,
              spatialFacts: [
                { ...hole.targetSpatialFactRequest, targetId: OGRE },
              ],
            }
          : undefined,
      (hole) =>
        hole.kind === "grappleOutcome"
          ? { value: { succeeded: false, withoutRoll: true } }
          : undefined,
    ],
  );

const ogreOf = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === OGRE,
  );

/** The Ogre fails its save and is pushed 15 feet away from the Monk. */
const isPushedFifteenFeet: Answer = (hole) =>
  hole.label === "Open Hand Technique Strength Saving Throw"
    ? {
        value: {
          outcomes: [{ targetId: OGRE, succeeded: false, withoutRoll: true }],
          openHandTechniquePush: {
            targetId: OGRE,
            disposition: {
              kind: "pushed",
              distanceFeet: 15,
              destinationId: "pushed-away",
              provokesOpportunityAttacks: false,
            },
          },
        },
      }
    : undefined;

const chooses =
  (label: string, value: string): Answer =>
  (hole) =>
    hole.label === label ? { value } : undefined;

describe.each(SURFACES)(
  "Open Hand Technique's Push on the %s surface",
  (surface) => {
    it("ends the Monk's grapple of the creature it pushes, then the Monk deflects a Javelin", async () => {
      await Table.play(surface, createdBattle(["monk"]), async (table) => {
        const grappled = await monkGrapples(table);
        expect(ogreOf(grappled)?.conditions).toContain("grappled");
        await table.act(
          ({ label }) => label === "Monk's Focus: Flurry of Blows",
          [],
        );
        const pushed = await table.act(
          ({ label }) => label.startsWith("Flurry of Blows"),
          [
            attacksFrom(OGRE, 5),
            hits,
            keepsListedOrder,
            chooses("Stunning Strike", "decline"),
            chooses("Open Hand Technique", "pushAwayOnFailedSave"),
            isPushedFifteenFeet,
            rollsTwos,
          ],
        );
        expect(ogreOf(pushed)?.conditions).not.toContain("grappled");
        await table.endTurn();
        const thrown = await table.act(
          ({ summary }) => summary.includes("with Javelin as a ranged attack"),
          [attacksFrom(MONK, 20), hits],
        );
        const deflected = await table.reduces(
          thrown,
          "attackDamageReduction",
          MONK,
          [10],
          [
            chooses(
              "Spend a Focus Point to redirect the reduced attack damage?",
              "decline",
            ),
            rollsTwos,
          ],
        );
        expect(hitPointsOf(deflected, MONK)).toBe(hitPointsOf(thrown, MONK));
        await table.goesOn();
      });
    });
  },
);
