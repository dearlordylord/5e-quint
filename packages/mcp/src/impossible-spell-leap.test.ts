import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  castsAt,
  failsSave,
  hits,
  inTurn,
  leapsTo,
  leapsToNobody,
  noting,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  WIZARD,
  casterAgainst,
  castsSpell,
  choosesFire,
  orbHits,
  refuses,
} from "./impossible-spell-battle.test-support.ts";

const NoLeapTargetHoleSchema = Schema.Struct({
  noLeapTargetRequest: Schema.Struct({
    kind: Schema.Literal("noSpellLeapTargetWithinRange"),
    previousTargetId: Schema.String,
    rangeFeet: Schema.Literal(30),
  }),
});

/** The spell's second act: a level 5 caster has slots of levels 1 to 3. */
const withLevelTwoSlot = (spell: string) => {
  let slotLevel = 0;
  return (act: { readonly summary: string }) =>
    castsSpell(spell)(act) && ++slotLevel === 2;
};

// .references/srd-5.2.1/spells.md:979 (Chromatic Orb): "the orb leaps to a
// different target of your choice within 30 feet of the target."
describe.each(SURFACES)(
  "Chromatic Orb leaps with nobody near on the %s surface",
  (surface) => {
    it("ends with the damage it dealt, though the caster is still a choice", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE]),
        async (table) => {
          const questions: Json[] = [];
          const cast = await table.act(castsSpell("Chromatic Orb"), [
            noting(questions),
            ...orbHits(OGRE),
            leapsToNobody,
          ]);
          const [leap, nobody] = questions.slice(-2);
          expect(leap).toMatchObject({
            kind: "targetChoice",
            choices: [CASTER],
          });
          expect(Schema.is(NoLeapTargetHoleSchema)(nobody)).toBe(true);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 15);
          expect((await table.acts()).some(castsSpell("Chromatic Orb"))).toBe(
            false,
          );
          await table.goesOn();
        },
      );
    });

    it("leaves the question open for a fact that is wrong, and for a leap to the caster", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE]),
        async (table) => {
          const wrong: Answer = (hole) =>
            Schema.is(NoLeapTargetHoleSchema)(hole)
              ? {
                  spatialFacts: [
                    { ...hole.noLeapTargetRequest, previousTargetId: CASTER },
                  ],
                }
              : undefined;
          const open = await refuses(
            table,
            table.act(castsSpell("Chromatic Orb"), [...orbHits(OGRE), wrong]),
            "noLeapTargetRequest",
            "targetSpatialFacts",
          );
          const cast = await table.settle(open, [
            leapsTo(CASTER, 0),
            hits,
            rollsSpellDamage(1, 2, 3),
          ]);
          expect(hitPointsOf(cast, CASTER)).toBe(
            (hitPointsOf(open, CASTER) ?? 0) - 6,
          );
          await table.goesOn();
        },
      );
    });

    it("isn't asked about when everybody was hit", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE]),
        async (table) => {
          const questions: Json[] = [];
          const cast = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            noting(questions),
            choosesFire,
            inTurn(
              castsAt(OGRE, undefined, { distanceFeet: 20 }),
              leapsTo(CASTER, 0),
            ),
            hits,
            rollsSpellDamage(1, 1, 2, 3),
          ]);
          expect(
            questions.filter(({ kind }) => kind === "targetChoice"),
          ).toHaveLength(2);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 7);
          await table.goesOn();
        },
      );
    });

    it("takes a creature near the last target that is out of the spell's own range", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE, SECOND_OGRE]),
        async (table) => {
          const cast = await table.act(castsSpell("Chromatic Orb"), [
            choosesFire,
            inTurn(
              castsAt(OGRE, undefined, { distanceFeet: 85 }),
              leapsTo(SECOND_OGRE, 110),
            ),
            hits,
            rollsSpellDamage(1, 1, 2),
          ]);
          expect(hitPointsOf(cast, SECOND_OGRE)).toBe(68 - 4);
          await table.goesOn();
        },
      );
    });

    it("leaves the Reactions to the hit and to the damage", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [WARLOCK, WIZARD]),
        async (table) => {
          const shielded = await table.act(
            castsSpell("Chromatic Orb"),
            orbHits(WIZARD),
          );
          const cast = await table.react(
            shielded,
            "castTriggeredReactionSpell",
            [hits, rollsSpellDamage(4, 4, 7), leapsToNobody],
          );
          expect(hitPointsOf(cast, WIZARD)).toBe(
            (hitPointsOf(shielded, WIZARD) ?? 0) - 15,
          );
          // The Sorcerer's turn, the Warlock's and the Wizard's.
          await table.endTurn();
          await table.endTurn();
          await table.endTurn();

          const rebuked = await table.act(castsSpell("Chromatic Orb"), [
            ...orbHits(WARLOCK, reportsAsAsked),
            leapsToNobody,
          ]);
          const done = await table.react(
            rebuked,
            "castTriggeredReactionSpell",
            [failsSave(CASTER), rollsSpellDamage(2, 2, 2, 2)],
          );
          expect(hitPointsOf(done, CASTER)).toBe(
            (hitPointsOf(rebuked, CASTER) ?? 0) - 8,
          );
          await table.goesOn();
        },
      );
    });
  },
);
