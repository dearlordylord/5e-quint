import { describe, expect, it } from "vitest";
import {
  BARD,
  CLERIC,
  battleAmong,
  HUNTED,
} from "./attack-roll-after-reaction-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  inTurn,
  keepsConcentration,
  keepsListedOrder,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  CASTER,
  FIGHTER,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  choosesFire,
} from "./impossible-spell-battle.test-support.ts";
import { placesForce } from "./nowhere-to-go-battle.test-support.ts";

/** Hits every creature here, but not with a Shield or a d8 less. */
const BARELY = rolls(18);

const attackModes = (questions: readonly Json[]) =>
  questions
    .filter(({ kind }) => kind === "attackRoll")
    .map(({ rollMode }) => rollMode ?? "normal");

const at = (targetId: string) =>
  castsAt(targetId, undefined, { distanceFeet: 30 });

/** Everybody but the first target is spared from Ice Knife's burst. */
const burstCatches =
  (targetId: string): Answer =>
  (hole) =>
    failsSave(targetId, {
      originAnchorId: targetId,
      affectedTargetIds: [targetId],
    })(hole);

/** The spectral force strikes this creature, which the table puts in its reach. */
const forceStrikes =
  (casterId: string, targetId: string): Answer =>
  (hole) =>
    hole.kind === "targetChoice"
      ? {
          value: targetId,
          spatialFacts: [
            {
              kind: "spatialMeleeSpellAttackProxyTargetWithinReach",
              casterId,
              targetId,
              sourceProcedureRef: hole.procedureRef,
              forcePositionId: "beside-the-hunter",
              reachFeet: 5,
            },
          ],
        }
      : undefined;

/**
 * One attack roll, whose hit someone can react to, and what a miss deals: the
 * Evoker's Potent Cantrip halves a cantrip's damage.
 */
const SINGLE_ATTACKS = [
  ["Fire Bolt", "wizard", [2, 2], 2],
  ["Ray of Frost", "wizard", [2, 2], 2],
  ["Chill Touch", "wizard", [2, 2], 2],
  ["Ray of Sickness", "wizard", [2, 2], 0],
  ["Chromatic Orb", "sorcerer", [2, 3, 4], 0],
  ["Guiding Bolt", "cleric", [2, 2, 2, 2], 0],
] as const;

/** Several attack rolls against the same creature. */
const SEQUENCES = [
  ["Scorching Ray", "wizard", [2, 2], 3],
  ["Eldritch Blast", "warlock", [2], 2],
] as const;

/** The turns go round once, which ends what the spell left on its target. */
async function goesOnAfterARound(table: Table): Promise<void> {
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
  await table.goesOn();
}

describe.each(SURFACES)(
  "an attack roll after a Reaction to its hit on the %s surface",
  (surface) => {
    // classes.md:6831 (Multiattack Defense): "When a creature hits you with an
    // attack roll, that creature has Disadvantage on all other attack rolls
    // against you this turn." The roll that hit isn't one of them.
    it.each(SINGLE_ATTACKS)(
      "%s hits a Hunter when the Bard keeps its Cutting Words",
      async (spell, caster, dice) => {
        const battle = battleAmong([caster, "hunter", "bard"]);
        await Table.play(surface, battle, async (table) => {
          const answers = [
            choosesFire,
            at(HUNTED),
            BARELY,
            rollsSpellDamage(...dice),
            declines,
          ];
          const hit = await table.act(castsSpell(spell), answers);
          const { frontier } = hit.operation.result.envelope;
          expect(frontier.decisionHole).toMatchObject({
            trigger: "attackHit",
            eligibleResponders: [BARD],
          });
          const struck = await table.passes(hit, answers);
          expect(struck.operation.result.result?.tag).toBe("resolved");
          expect(Number(hitPointsOf(struck, HUNTED))).toBeLessThan(
            Number(hitPointsOf(hit, HUNTED)),
          );
          await goesOnAfterARound(table);
        });
      },
    );

    it.each(SINGLE_ATTACKS)(
      "%s misses a Hunter when Cutting Words lowers its roll",
      async (spell, caster, dice, missDamage) => {
        const battle = battleAmong([caster, "hunter", "bard"]);
        await Table.play(surface, battle, async (table) => {
          const answers = [
            choosesFire,
            at(HUNTED),
            BARELY,
            rollsSpellDamage(...dice),
            declines,
          ];
          const hit = await table.act(castsSpell(spell), answers);
          const missed = await table.reduces(
            hit,
            "attackRollReduction",
            BARD,
            [8],
            answers,
          );
          expect(missed.operation.result.result?.tag).toBe("resolved");
          expect(hitPointsOf(missed, HUNTED)).toBe(
            Number(hitPointsOf(hit, HUNTED)) - missDamage,
          );
          await goesOnAfterARound(table);
        });
      },
    );

    it.each(SEQUENCES)(
      "%s has Disadvantage after its first hit on a Hunter",
      async (spell, caster, dice, count) => {
        const battle = battleAmong([caster, "hunter", "bard"]);
        await Table.play(surface, battle, async (table) => {
          const questions: Json[] = [];
          const answers = [
            noting(questions),
            at(HUNTED),
            BARELY,
            rollsSpellDamage(...dice),
          ];
          const hit = await table.act(castsSpell(spell), answers);
          const struck = await table.passes(hit, answers);
          expect(struck.operation.result.result?.tag).toBe("resolved");
          expect(attackModes(questions)).toEqual([
            "normal",
            ...Array<string>(count - 1).fill("disadvantage"),
          ]);
          await table.goesOn();
        });
      },
    );

    // The first attack doesn't hit, so nothing gives the next Disadvantage.
    it.each(SEQUENCES)(
      "%s has no Disadvantage after Cutting Words turned its first hit into a miss",
      async (spell, caster, dice) => {
        const battle = battleAmong([caster, "hunter", "bard"]);
        await Table.play(surface, battle, async (table) => {
          const questions: Json[] = [];
          const answers = [
            noting(questions),
            at(HUNTED),
            BARELY,
            rollsSpellDamage(...dice),
          ];
          const hit = await table.act(castsSpell(spell), answers);
          const next = await table.reduces(
            hit,
            "attackRollReduction",
            BARD,
            [8],
            answers,
          );
          expect(attackModes(questions).slice(0, 2)).toEqual([
            "normal",
            "normal",
          ]);
          const done = await table.passes(next, answers);
          expect(done.operation.result.result?.tag).toBe("resolved");
          await table.goesOn();
        });
      },
    );

    // spells.md (Shield): "a +5 bonus to AC, including against the triggering
    // attack".
    it("Scorching Ray has no Disadvantage after Shield turned its first hit into a miss", async () => {
      const battle = battleAmong(["wizard", "shieldedHunter"]);
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const answers = [
          noting(questions),
          at(HUNTED),
          rolls(15),
          rollsSpellDamage(2, 2),
        ];
        const hit = await table.act(castsSpell("Scorching Ray"), answers);
        const missed = await table.react(
          hit,
          "castTriggeredReactionSpell",
          answers,
        );
        expect(missed.operation.result.result?.tag).toBe("resolved");
        expect(attackModes(questions)).toEqual(["normal", "normal", "normal"]);
        expect(hitPointsOf(missed, HUNTED)).toBe(hitPointsOf(hit, HUNTED));
        await table.goesOn();
      });
    });

    it("a weapon attack has no Disadvantage after Shield turned the one before it into a miss", async () => {
      const battle = battleAmong(["fighter", "shieldedHunter"]);
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const answers = [
          noting(questions),
          attacksFrom(HUNTED, 5),
          rolls(15),
          keepsListedOrder,
          rollsTwos,
          declines,
        ];
        const strikes = ({ summary }: { readonly summary: string }) =>
          summary.includes("with Unarmed Strike");
        const hit = await table.act(strikes, answers);
        await table.react(hit, "castTriggeredReactionSpell", answers);
        const again = await table.act(strikes, answers);
        expect(again.operation.result.result?.tag).toBe("resolved");
        expect(attackModes(questions)).toEqual(["normal", "normal"]);
        await table.goesOn();
      });
    });

    it("a weapon attack has Disadvantage after one that hit a Hunter who kept its Shield", async () => {
      const battle = battleAmong(["fighter", "shieldedHunter"]);
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const answers = [
          noting(questions),
          attacksFrom(HUNTED, 5),
          rolls(15),
          keepsListedOrder,
          rollsTwos,
          declines,
        ];
        const strikes = ({ summary }: { readonly summary: string }) =>
          summary.includes("with Unarmed Strike");
        await table.passes(await table.act(strikes, answers), answers);
        await table.passes(await table.act(strikes, answers), answers);
        expect(attackModes(questions)).toEqual(["normal", "disadvantage"]);
        await table.goesOn();
      });
    });

    it("Ice Knife hits and bursts when the Bard keeps its Cutting Words", async () => {
      const battle = battleAmong(["wizard", "hunter", "bard"]);
      await Table.play(surface, battle, async (table) => {
        const answers = [
          at(HUNTED),
          BARELY,
          burstCatches(HUNTED),
          inTurn(rollsSpellDamage(2), rollsSpellDamage(2, 2)),
        ];
        const hit = await table.act(castsSpell("Ice Knife"), answers);
        const struck = await table.passes(hit, answers);
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(Number(hitPointsOf(struck, HUNTED))).toBeLessThan(
          Number(hitPointsOf(hit, HUNTED)),
        );
        await table.goesOn();
      });
    });

    it("Spiritual Weapon hits when the Bard keeps its Cutting Words", async () => {
      const battle = battleAmong(["cleric", "hunter", "bard"]);
      await Table.play(surface, battle, async (table) => {
        const answers = [
          placesForce("beside-the-hunter"),
          forceStrikes(CLERIC, HUNTED),
          BARELY,
          rollsSpellDamage(2),
        ];
        const hit = await table.act(castsSpell("Spiritual Weapon"), answers);
        const struck = await table.passes(hit, answers);
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(Number(hitPointsOf(struck, HUNTED))).toBeLessThan(
          Number(hitPointsOf(hit, HUNTED)),
        );
        await table.act(casts("End Concentration"), []);
        await table.goesOn();
      });
    });

    // spells.md (Guiding Bolt): "the next attack roll made against it before the
    // end of your next turn has Advantage". The roll that had it has used it up.
    it.each([undefined, "wizard"] as const)(
      "Fire Bolt keeps the Advantage of Guiding Bolt, with Heroic Inspiration of %s",
      async (inspired) => {
        const battle = battleAmong(
          ["cleric", "wizard", "fighter", "bard"],
          inspired,
        );
        await Table.play(surface, battle, async (table) => {
          const guided = [at(FIGHTER), BARELY, rollsSpellDamage(2, 2, 2, 2)];
          await table.passes(
            await table.act(castsSpell("Guiding Bolt"), guided),
            guided,
          );
          await table.endTurn();
          const questions: Json[] = [];
          const bolt = [
            noting(questions),
            at(FIGHTER),
            rerollsOneDie,
            rollsSpellDamage(2, 2),
          ];
          const hit = await table.act(castsSpell("Fire Bolt"), bolt);
          expect(
            hit.operation.result.envelope.frontier.decisionHole?.trigger,
          ).toBe("attackHit");
          const struck = await table.passes(hit, bolt);
          expect(struck.operation.result.result?.tag).toBe("resolved");
          expect(new Set(attackModes(questions))).toEqual(
            new Set(["advantage"]),
          );
          await table.goesOn();
        });
      },
    );

    it("a weapon attack keeps the Advantage that its rerolled die had", async () => {
      const battle = battleAmong(
        ["cleric", "fighter", "wizard", "bard"],
        "fighter",
      );
      await Table.play(surface, battle, async (table) => {
        const guided = [at(CASTER), BARELY, rollsSpellDamage(2, 2, 2, 2)];
        await table.passes(
          await table.act(castsSpell("Guiding Bolt"), guided),
          guided,
        );
        await table.endTurn();
        const answers = [
          attacksFrom(CASTER, 5),
          rerollsOneDie,
          keepsListedOrder,
          rollsTwos,
          declines,
        ];
        const hit = await table.act(
          ({ summary }) => summary.includes("with Unarmed Strike"),
          answers,
        );
        expect(
          hit.operation.result.envelope.frontier.decisionHole?.trigger,
        ).toBe("attackHit");
        const struck = await table.passes(hit, answers);
        expect(struck.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // The Fighter dodges, and the Advantage of Guiding Bolt cancels that. After
    // the hit only the Disadvantage is left, and the roll was made without it.
    describe("at a dodging target with Guiding Bolt's Advantage", () => {
      const dodgesAndIsGuided = async (table: Table, targetId: string) => {
        await table.act(({ label }) => label === "Dodge", []);
        await table.endTurn();
        const guided = [at(targetId), BARELY, rollsSpellDamage(2, 2, 2, 2)];
        await table.passes(
          await table.act(castsSpell("Guiding Bolt"), guided),
          guided,
        );
        await table.endTurn();
      };

      /** The hit is dealt after its Reactions, and every question was for a normal roll. */
      const hitsNormally = async (
        table: Table,
        targetId: string,
        act: Parameters<Table["act"]>[0],
        answers: readonly Answer[],
      ) => {
        const questions: Json[] = [];
        const noted = [noting(questions), ...answers];
        const hit = await table.act(act, noted);
        expect(
          hit.operation.result.envelope.frontier.decisionHole?.trigger,
        ).toBe("attackHit");
        const struck = await table.passes(hit, noted);
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(new Set(attackModes(questions))).toEqual(new Set(["normal"]));
        expect(Number(hitPointsOf(struck, targetId))).toBeLessThan(
          Number(hitPointsOf(hit, targetId)),
        );
        await table.goesOn();
      };

      it.each([undefined, "wizard"] as const)(
        "Fire Bolt keeps its normal roll, with Heroic Inspiration of %s",
        async (inspired) => {
          const battle = battleAmong(
            ["fighter", "cleric", "wizard", "bard"],
            inspired,
          );
          await Table.play(surface, battle, async (table) => {
            await dodgesAndIsGuided(table, FIGHTER);
            await hitsNormally(table, FIGHTER, castsSpell("Fire Bolt"), [
              at(FIGHTER),
              rerollsSingleDie,
              rollsSpellDamage(2, 2),
            ]);
          });
        },
      );

      it.each([undefined, "fighter"] as const)(
        "a weapon attack keeps its normal roll, with Heroic Inspiration of %s",
        async (inspired) => {
          const battle = battleAmong(
            ["wizard", "cleric", "fighter", "bard"],
            inspired,
          );
          await Table.play(surface, battle, async (table) => {
            await dodgesAndIsGuided(table, CASTER);
            const strikes = ({ summary }: { readonly summary: string }) =>
              summary.includes("with Unarmed Strike");
            await hitsNormally(table, CASTER, strikes, [
              attacksFrom(CASTER, 5),
              rerollsSingleDie,
              keepsListedOrder,
              rollsTwos,
              declines,
              keepsConcentration,
            ]);
          });
        },
      );
    });
  },
);

/** Hits, and rolls again with Heroic Inspiration where it is offered. */
const rerollsSingleDie: Answer = (hole) => {
  const roll = BARELY(hole);
  if (roll === undefined || hole.heroicInspirationRerolls === undefined)
    return roll;
  return {
    value: {
      ...(roll.value as Json),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: "heroic_inspiration_reroll",
          replacement: {
            total: 19,
            d20TestRoll: { tag: "single", naturalD20: 11 },
          },
        },
      ],
    },
  };
};

/** Misses, and hits with Heroic Inspiration's new die where it is offered. */
const rerollsOneDie: Answer = (hole) => {
  if (hole.kind !== "attackRoll") return undefined;
  if (hole.heroicInspirationRerolls === undefined) return rolls(18)(hole);
  return {
    value: {
      ...(rolls(18)(hole)?.value as Json),
      d20TestRerolls: [
        {
          kind: "rerollRolledDie",
          effectKind: "heroic_inspiration_reroll",
          replacement: {
            die: "first",
            result: {
              total: 20,
              d20TestRoll: {
                tag: "multiple",
                first: 12,
                second: 10,
                rollMode: "advantage",
              },
            },
          },
        },
      ],
    },
  };
};
