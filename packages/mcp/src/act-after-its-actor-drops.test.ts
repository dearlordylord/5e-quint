import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  hits,
  inTurn,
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

/** Everybody is in range, and the caster nowhere but at itself. */
const aimsAt = (targetId: string): Answer =>
  castsAt(targetId, undefined, { distanceFeet: targetId === CASTER ? 0 : 30 });

/** Hits the Wizard, but not once Shield raises its Armor Class. */
const barelyHits = rolls(14);

type Spell = {
  readonly spell: string;
  readonly caster: Parameters<typeof casterAgainst>[0];
  readonly act: () => Parameters<Table["act"]>[0];
  /** Until the second attack hits the Wizard. */
  readonly answers: () => readonly Answer[];
  /** After the Wizard's Shield, or without it. */
  readonly pastShieldAnswers: () => readonly Answer[];
  readonly unshieldedAnswers: () => readonly Answer[];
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
    pastShieldAnswers: () => [barelyHits, rollsSpellDamage(3, 3)],
    unshieldedAnswers: () => [barelyHits, rollsSpellDamage(3, 3)],
    damage: 6,
    pastShield: 6,
  },
  {
    spell: "Eldritch Blast",
    caster: "warlock",
    act: () => castsSpell("Eldritch Blast"),
    answers: () => [
      inTurn(aimsAt(CASTER), aimsAt(WIZARD)),
      rollsSpellDamage(5),
    ],
    pastShieldAnswers: () => [],
    unshieldedAnswers: () => [rollsSpellDamage(5)],
    damage: 5,
    pastShield: 0,
  },
  {
    spell: "Chromatic Orb",
    caster: "sorcerer",
    act: () => withLevelTwoSlot("Chromatic Orb"),
    answers: () => [
      choosesFire,
      inTurn(aimsAt(CASTER), leapsTo(WIZARD, 30)),
      rollsSpellDamage(1, 1, 2, 3),
    ],
    pastShieldAnswers: () => [],
    unshieldedAnswers: () => [
      barelyHits,
      leapsTo(OGRE, 30),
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
      ({
        caster,
        act,
        answers,
        pastShieldAnswers,
        unshieldedAnswers,
        damage,
        pastShield,
      }) => {
        /** Casts the spell until its second attack hits the Wizard. */
        const hitsTheWizard = async (table: Table) => {
          const offered = await table.act(act(), [
            dealsOrdinaryDamage,
            barelyHits,
            ...answers(),
          ]);
          expect(hitPointsOf(offered, CASTER)).toBe(0);
          return offered;
        };

        it("goes on when Shield is declined, in a game opened again", async () => {
          await Table.playSaved(
            surface,
            casterWithOneHitPoint(caster),
            async (table) => {
              const offered = await hitsTheWizard(table);
              await table.reopen();
              const cast = await table.passes(offered, unshieldedAnswers());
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
              const offered = await hitsTheWizard(table);
              const cast = await table.react(
                offered,
                "castTriggeredReactionSpell",
                pastShieldAnswers(),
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
          await table.passes(
            await table.act(castsSpell("Scorching Ray"), [
              dealsOrdinaryDamage,
              barelyHits,
              inTurn(aimsAt(CASTER), aimsAt(WIZARD), aimsAt(OGRE)),
              rollsSpellDamage(3, 3),
            ]),
            [barelyHits, rollsSpellDamage(3, 3)],
          );
          const endsTurn = async (answers: readonly Answer[]) => {
            const questions: Json[] = [];
            await table.act(
              ({ label }) => label === "End Turn",
              [noting(questions), ...answers],
            );
            return questions.map(({ kind }) => kind);
          };
          const saves: Answer = (hole) =>
            hole.kind === "deathSavingThrow" ? { value: 12 } : undefined;
          expect(await endsTurn([])).toEqual([]);
          expect(await endsTurn([])).toEqual([]);
          expect(await endsTurn([saves])).toEqual(["deathSavingThrow"]);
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
          const rollsDamage: Answer = (hole) =>
            hole.critical === true
              ? rollsSpellDamage(3, 3, 3, 3)(hole)
              : rollsSpellDamage(3, 3)(hole);
          const given: readonly Answer[] = [
            dealsOrdinaryDamage,
            barelyHits,
            inTurn(
              aimsAt(CASTER),
              aimsAt(CASTER),
              aimsAt(CASTER),
              aimsAt(WIZARD),
            ),
            rollsDamage,
          ];
          const offered = await table.act(
            (act) => castsSpell("Scorching Ray")(act) && ++acts === 2,
            given,
          );
          const cast = await table.passes(offered, [rollsDamage]);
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
          const offered = await table.act(casts("Greatclub"), [
            attacksFrom(CASTER, 5),
            hits,
          ]);
          const released = await table.react(offered, "releaseReadiedSpell", [
            castsAt(OGRE, undefined, { distanceFeet: 5 }),
            rollsSpellDamage(2, 2),
            hits,
            rollsTwos,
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
            [attacksFrom(SORCERER, 5), hits],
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
