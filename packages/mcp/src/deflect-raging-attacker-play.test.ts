// classes.md:252 (Rage): "Make an attack roll against an enemy." A raging
// attacker's target question asks whether the target is its enemy.
// classes.md:5180 (Deflect Attacks): "If you reduce the damage to 0, you can
// expend 1 Focus Point to redirect some of the attack's force. If you do so,
// choose a creature you can see within 5 feet of yourself if the attack was a
// melee attack". The Monk chooses that creature, so nothing asks whether it is
// the attacker's enemy.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { barbarianMonkAndOgre } from "./attack-sequence-battle.test-support.ts";
import {
  attacksFrom,
  declines,
  failsSave,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  MONK,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
  spendableOf,
} from "./damage-reaction-table.test-support.ts";
import {
  answersRest,
  leavesOpen,
  openQuestion,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";
import { redirectsAt } from "./spell-target-answers.test-support.ts";

const REDIRECT = "Spend a Focus Point to redirect the reduced attack damage?";
const REDIRECT_TARGET = "Attack damage reduction redirect target";

const EnemyRequestSchema = Schema.Struct({
  relationshipFactRequest: JsonSchema,
});
/** The attacker's target is its enemy, which the question has to ask. */
const attacksEnemy =
  (targetId: string): Answer =>
  (hole) => {
    const fill = attacksFrom(targetId, 5)(hole);
    if (fill === undefined) return undefined;
    const { relationshipFactRequest: request } =
      Schema.decodeUnknownSync(EnemyRequestSchema)(hole);
    return {
      ...fill,
      relationshipFacts: [{ ...request, targetId, targetIsEnemy: true }],
    };
  };

const redirects: Answer = (hole) =>
  hole.label === REDIRECT ? { value: "use" } : undefined;

const PoolsSchema = Schema.Struct({
  resources: Schema.NonEmptyArray(
    Schema.Struct({ usesRemaining: Schema.Number }),
  ),
});
/** The Focus Points left, the Monk's first pool. */
const focusPointsOf = (played: Played) =>
  Schema.decodeUnknownSync(PoolsSchema)(spendableOf(played, MONK)).resources[0]
    .usesRemaining;

/** The raging Barbarian hits the Monk, who may lower the damage. */
async function ragingHit(table: Table) {
  await table.act(casts("Rage"), [declines]);
  return table.act(
    ({ summary }) => summary.includes("with Greataxe"),
    [attacksEnemy(MONK), hits, declines],
  );
}

describe.each(SURFACES)(
  "Deflect Attacks against a raging Barbarian on the %s surface",
  (surface) => {
    it.each([
      // 8 on the dice and the Monk's Dexterity modifier of 3, which Rage halves.
      ["the attacker", BARBARIAN, 5],
      ["another creature", OGRE, 11],
    ])("sends the force at %s", async (_whom, targetId, damage) => {
      await Table.play(surface, barbarianMonkAndOgre(), async (table) => {
        const struck = await ragingHit(table);
        const questions: Json[] = [];
        const deflected = await table.reduces(
          struck,
          "attackDamageReduction",
          MONK,
          [10],
          [
            noting(questions),
            redirects,
            redirectsAt(MONK, targetId),
            failsSave(targetId),
            rollsFor("Attack damage reduction redirected damage", [4, 4]),
            rollsTwos,
            ifAsked(declines),
          ],
        );
        const target = questions.find(({ label }) => label === REDIRECT_TARGET);
        expect(target).not.toHaveProperty("relationshipFactRequest");
        expect(hitPointsOf(deflected, MONK)).toBe(hitPointsOf(struck, MONK));
        expect(
          Number(hitPointsOf(struck, targetId)) -
            Number(hitPointsOf(deflected, targetId)),
        ).toBe(damage);
        expect(focusPointsOf(struck) - focusPointsOf(deflected)).toBe(1);
        expect(reactionIsAvailable(deflected, MONK)).toBe(false);
        await table.goesOn();
      });
    });

    it("refuses the attacker's enemy fact for the redirect, and goes on", async () => {
      await Table.play(surface, barbarianMonkAndOgre(), async (table) => {
        const struck = await ragingHit(table);
        const open = await leavesOpen(
          table,
          table.reduces(
            struck,
            "attackDamageReduction",
            MONK,
            [10],
            [redirects, rollsTwos, ifAsked(declines)],
          ),
        );
        expect(open).toBe(REDIRECT_TARGET);
        const { kind, holeId, label } = await openQuestion(table);
        const { json } = await table.tries({
          kind,
          holeId,
          ...redirectsAt(MONK, BARBARIAN)({ label }),
          relationshipFacts: [
            // refused-fact: only the attack's own target takes this fact.
            {
              kind: "attackRollTargetIsEnemy",
              attackerId: BARBARIAN,
              targetId: BARBARIAN,
              targetIsEnemy: false,
            },
          ],
        });
        expect(JSON.stringify(json)).toContain(
          "Attack damage redirect target relationship facts do not match a requested target decision.",
        );
        expect((await openQuestion(table)).holeId).toBe(holeId);
        await answersRest(table, [
          redirectsAt(MONK, BARBARIAN),
          failsSave(BARBARIAN),
          rollsFor("Attack damage reduction redirected damage", [4, 4]),
          ifAsked(declines),
        ]);
        await table.goesOn();
      });
    });
  },
);
