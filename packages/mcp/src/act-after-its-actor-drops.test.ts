import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  hits,
  inTurn,
  keepsConcentration,
  leapsTo,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  casterAndTwoOgres,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  WIZARD,
  casterAgainst,
  castsSpell,
  choosesFire,
  withLevelTwoSlot,
} from "./impossible-spell-battle.test-support.ts";
import {
  SORCERER,
  battleAgainst,
  fighter,
  sorcerer,
} from "./lasting-effects-battle.test-support.ts";

const RelationshipHoleSchema = Schema.Struct({
  kind: Schema.Literal("damageRelationshipDecisions"),
  questions: Schema.Array(Schema.Struct({ questionId: Schema.String })),
});

/** The Warlock is as near to itself, and sees itself, as Hellish Rebuke asks. */
const seesItself: Answer = (hole) =>
  Schema.is(RelationshipHoleSchema)(hole)
    ? {
        answers: hole.questions.map(({ questionId }) => ({
          questionId,
          answer: true,
        })),
      }
    : undefined;

/** Everybody is in range, and the caster nowhere but at itself. */
const aimsAt = (targetId: string): Answer =>
  castsAt(targetId, undefined, { distanceFeet: targetId === CASTER ? 0 : 30 });

/** Hits the Wizard, but not once Shield raises its Armor Class. */
const barelyHits = rolls(14);

type Spell = {
  readonly spell: string;
  readonly caster: Parameters<typeof casterAgainst>[0];
  readonly act: () => Parameters<Table["act"]>[0];
  readonly answers: () => readonly Answer[];
  readonly damage: number;
  /** What the Ogre loses when the Wizard casts Shield. */
  readonly pastShield: number;
};

/** The first attack is at the caster, the next at the Wizard, a third at the Ogre. */
const SPELLS: readonly Spell[] = [
  {
    spell: "Scorching Ray",
    caster: "sorcerer",
    act: () => castsSpell("Scorching Ray"),
    answers: () => [
      inTurn(aimsAt(CASTER), aimsAt(WIZARD), aimsAt(OGRE)),
      rollsSpellDamage(3, 3),
    ],
    damage: 6,
    pastShield: 6,
  },
  {
    spell: "Eldritch Blast",
    caster: "warlock",
    act: () => castsSpell("Eldritch Blast"),
    answers: () => [
      inTurn(aimsAt(CASTER), aimsAt(WIZARD)),
      seesItself,
      rollsSpellDamage(5),
    ],
    damage: 5,
    pastShield: 0,
  },
  {
    spell: "Chromatic Orb",
    caster: "sorcerer",
    act: () => withLevelTwoSlot("Chromatic Orb"),
    answers: () => [
      choosesFire,
      inTurn(aimsAt(CASTER), leapsTo(WIZARD, 30), leapsTo(OGRE, 30)),
      rollsSpellDamage(1, 1, 2, 3),
    ],
    damage: 7,
    pastShield: 0,
  },
];

const casterWithOneHitPoint = (caster: Spell["caster"]) =>
  withHitPoints(casterAgainst(caster, [OGRE, WIZARD]), CASTER, 1);

/** The turn of a creature that died in it is over, and the next one's starts. */
const nextTurnStarts = (table: Table) =>
  table.act(({ label }) => label === "Start Turn", []);

const lostBetween = (before: Played, after: Played, id: string) =>
  (hitPointsOf(before, id) ?? 0) - (hitPointsOf(after, id) ?? 0);

// ASSUMPTIONS.md A190. spells.md:4720 (Scorching Ray): "You hurl three fiery
// rays." rules-glossary.md:927 (Incapacitated): "You can't take any action,
// Bonus Action, or Reaction."
describe.each(SURFACES)(
  "an act whose actor drops to 0 Hit Points on the %s surface",
  (surface) => {
    describe.each(SPELLS)(
      "$spell that hits its own caster",
      ({ caster, act, answers, damage, pastShield }) => {
        /** Casts the spell until its second attack hits the Wizard. */
        const hitsTheWizard = async (table: Table) => {
          const given = [dealsOrdinaryDamage, barelyHits, ...answers()];
          const offered = await table.act(act(), given);
          expect(hitPointsOf(offered, CASTER)).toBe(0);
          return { given, offered };
        };

        it("goes on when Shield is declined, in a game opened again", async () => {
          await Table.playSaved(
            surface,
            casterWithOneHitPoint(caster),
            async (table) => {
              const { given, offered } = await hitsTheWizard(table);
              await table.reopen();
              const cast = await table.passes(offered, given);
              expect(lostBetween(offered, cast, WIZARD)).toBe(damage);
              expect(lostBetween(offered, cast, OGRE)).toBe(
                caster === "warlock" ? 0 : damage,
              );
              await table.goesOn();
            },
          );
        });

        it("goes on after Shield", async () => {
          await Table.play(
            surface,
            casterWithOneHitPoint(caster),
            async (table) => {
              const { given, offered } = await hitsTheWizard(table);
              const cast = await table.react(
                offered,
                "castTriggeredReactionSpell",
                given,
              );
              expect(lostBetween(offered, cast, WIZARD)).toBe(0);
              expect(lostBetween(offered, cast, OGRE)).toBe(pastShield);
              await table.goesOn();
            },
          );
        });
      },
    );

    it("leaves the caster to its Death Saving Throw on its next turn", async () => {
      await Table.play(
        surface,
        casterWithOneHitPoint("sorcerer"),
        async (table) => {
          const given = [
            dealsOrdinaryDamage,
            barelyHits,
            inTurn(aimsAt(CASTER), aimsAt(WIZARD), aimsAt(OGRE)),
            rollsSpellDamage(3, 3),
          ];
          await table.passes(
            await table.act(castsSpell("Scorching Ray"), given),
            given,
          );
          const endsTurn = async () => {
            const questions: Json[] = [];
            const saves: Answer = (hole) =>
              hole.kind === "deathSavingThrow" ? { value: 12 } : undefined;
            await table.act(
              ({ label }) => label === "End Turn",
              [noting(questions), saves],
            );
            return questions.map(({ kind }) => kind);
          };
          expect(await endsTurn()).toEqual([]);
          expect(await endsTurn()).toEqual([]);
          expect(await endsTurn()).toEqual(["deathSavingThrow"]);
          await table.goesOn();
        },
      );
    });

    it("goes on when the spell kills its caster outright", async () => {
      await Table.play(
        surface,
        casterWithOneHitPoint("sorcerer"),
        async (table) => {
          let acts = 0;
          // A level 3 slot hurls four rays. The second and the third hit the
          // Unconscious caster, each a Critical Hit that counts as two failed
          // Death Saving Throws.
          const given: readonly Answer[] = [
            dealsOrdinaryDamage,
            barelyHits,
            inTurn(
              aimsAt(CASTER),
              aimsAt(CASTER),
              aimsAt(CASTER),
              aimsAt(WIZARD),
            ),
            (hole) =>
              hole.critical === true
                ? rollsSpellDamage(3, 3, 3, 3)(hole)
                : rollsSpellDamage(3, 3)(hole),
          ];
          const offered = await table.act(
            (act) => castsSpell("Scorching Ray")(act) && ++acts === 2,
            given,
          );
          const cast = await table.passes(offered, given);
          expect(lostBetween(offered, cast, WIZARD)).toBe(6);
          await nextTurnStarts(table);
          await table.goesOn();
        },
      );
    });

    it("is a monster's hit, though a readied spell kills it", async () => {
      await Table.play(
        surface,
        withHitPoints(casterAndTwoOgres("Fire Bolt"), OGRE, 1),
        async (table) => {
          await table.act(
            ({ summary }) =>
              summary.startsWith("Ready Fire Bolt for an attack hit."),
            [],
          );
          await table.endTurn();
          const struck = [
            attacksFrom(CASTER, 5),
            hits,
            rollsTwos,
            keepsConcentration,
          ];
          const offered = await table.act(casts("Greatclub"), struck);
          const released = await table.react(offered, "releaseReadiedSpell", [
            castsAt(OGRE, undefined, { distanceFeet: 5 }),
            rollsSpellDamage(2, 2),
            ...struck,
          ]);
          expect(hitPointsOf(released, OGRE)).toBe(0);
          // 2d8 + 4 with the Greatclub.
          expect(lostBetween(offered, released, CASTER)).toBe(8);
          await nextTurnStarts(table);
          await table.goesOn();
        },
      );
    });

    // spells.md, Fire Shield: "whenever a creature within 5 feet of you hits you
    // with a melee attack roll, the shield erupts with flame."
    it("leaves a Fighter that Fire Shield drops no second attack", async () => {
      await Table.play(
        surface,
        withHitPoints(battleAgainst(OGRE, [sorcerer(), fighter()]), FIGHTER, 1),
        async (table) => {
          await table.act(castsSpell("Fire Shield"), [choosesFire]);
          await table.endTurn();
          const struck = await table.act(
            ({ summary }) => summary.includes("with Unarmed Strike"),
            [
              attacksFrom(SORCERER, 5),
              hits,
              rollsTwos,
              dealsOrdinaryDamage,
              keepsConcentration,
            ],
          );
          expect(hitPointsOf(struck, FIGHTER)).toBe(1);
          const burned = await table.act(
            () => true,
            [rollsSpellDamage(8, 8), dealsOrdinaryDamage],
          );
          expect(hitPointsOf(burned, FIGHTER)).toBe(0);
          expect((await table.acts()).map(({ label }) => label)).toEqual([
            "End Turn",
          ]);
          await table.goesOn();
        },
      );
    });
  },
);
