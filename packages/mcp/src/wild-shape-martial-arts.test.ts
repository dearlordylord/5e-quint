// .references/srd-5.2.1/classes.md:3580 (Wild Shape): "Your game statistics are
// replaced by the Beast's stat block, but you retain your creature type; Hit
// Points; Hit Point Dice; Intelligence, Wisdom, and Charisma scores; class
// features; languages; and feats." classes.md:5139-5143 (Martial Arts): "You
// can make an Unarmed Strike as a Bonus Action." "You can roll 1d6 in place of
// the normal damage of your Unarmed Strike or Monk weapons." "You can use your
// Dexterity modifier instead of your Strength modifier for the attack and
// damage rolls of your Unarmed Strikes and Monk weapons."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  declines,
  failsSave,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { refuses } from "./impossible-spell-battle.test-support.ts";
import {
  MONK,
  dealsDamageFirst,
  druidMonkBattle,
  failsWithoutRoll,
  merges,
  takes,
  walk,
} from "./wild-shape-monk.test-support.ts";

const labelled =
  (label: string) =>
  (act: { readonly label: string }): boolean =>
    act.label === label;

const strikesWith =
  (damageType: "bludgeoning" | "force") =>
  ({ summary }: { readonly summary: string }) =>
    summary === `Take the Attack action with Unarmed Strike (${damageType}).`;

/** The damage roll of a strike, with these faces. */
const rollsFaces =
  (...faces: readonly number[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice" ? { value: [{ results: faces }] } : undefined;

const hpOf = (played: Parameters<typeof hitPointsOf>[0], id: string) =>
  Number(hitPointsOf(played, id));

const AttackRollSchema = Schema.Struct({
  kind: Schema.Literal("attackRoll"),
  attackBonus: Schema.Number,
  attack: Schema.Struct({ kind: Schema.String }),
});

/** The attack roll question among `questions`. */
function attackRoll(questions: readonly Json[]) {
  return Schema.decodeUnknownSync(AttackRollSchema)(
    questions.find(({ kind }) => kind === "attackRoll"),
  );
}

const DamageDiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});

/** The dice of each damage roll question among `questions`. */
const damageDice = (questions: readonly Json[]) =>
  questions
    .filter(({ kind }) => kind === "rolledDice")
    .map((hole) => Schema.decodeUnknownSync(DamageDiceSchema)(hole).damageDice);

const AttackSelectionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

function attackSelection(questions: readonly Json[]): Json {
  const question = questions.find(({ kind }) => kind === "targetChoice");
  return Schema.decodeUnknownSync(AttackSelectionSchema)(question).attack
    .selection;
}

const labels = (questions: readonly Json[]) =>
  questions.map(({ label }) => label);

/** Takes back the open act, as the battle state offers. */
async function cancelsAct(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  const args = Schema.decodeUnknownSync(
    Schema.Struct({
      operation: Schema.Struct({
        result: Schema.Struct({
          actionCancellation: Schema.Struct({
            kind: Schema.Literal("available"),
            arguments: JsonSchema,
          }),
        }),
      }),
    }),
  )(json).operation.result.actionCancellation.arguments;
  const cancelled = await table.call("cancel_battle_action", args);
  expect(cancelled.refused, cancelled.text).toBe(false);
}

// The Monk 6's Martial Arts die is a d8 (classes.md, Monk Features table). The
// Spider (Str 2, Dex 14, CR 0, PB +2, animals.md:5822) strikes with Dexterity:
// +2 + 2 = +4 to hit, 1d8 + 2 damage.
describe.each(SURFACES)(
  "a Monk in Spider form on the %s surface",
  (surface) => {
    it("strikes with the Martial Arts die and Dexterity, makes an Opportunity Attack, and gets Flurry of Blows, Stunning Strike and the Open Hand Technique", async () => {
      await Table.play(
        surface,
        druidMonkBattle(OGRE, "stat_block_ogre"),
        async (table) => {
          await table.act(labelled("Wild Shape: Spider"), [merges]);
          const start = await table.played("read_battle_state", {});
          let ogreHp = hpOf(start, OGRE);

          // A strike out of reach is refused, and the act is taken back.
          await refuses(
            table,
            table.act(strikesWith("force"), [attacksFrom(OGRE, 10), hits]),
            "Attack target is outside the selected attack's supported target constraint.",
          );
          await cancelsAct(table);

          // The Force strike: the d8 question refuses a 9 and two dice.
          const questions: Json[] = [];
          const before = [
            noting(questions),
            attacksFrom(OGRE, 5),
            hits,
            dealsDamageFirst,
            declines,
          ];
          let open = await refuses(
            table,
            table.act(strikesWith("force"), [...before, rollsFaces(9)]),
            "filled die roll 9 is outside d8",
            "rolledDice",
          );
          open = await refuses(
            table,
            table.settle(open, [...before, rollsFaces(2, 2)]),
            "filled dice count does not match current phase",
            "rolledDice",
          );
          const struck = await table.settle(open, [...before, rollsFaces(2)]);
          expect(attackRoll(questions)).toMatchObject({
            attackBonus: 4,
            attack: { kind: "unarmedStrike" },
          });
          expect(damageDice(questions).at(-1)).toEqual({
            groups: [{ dice: 1, dieSize: 8 }],
          });
          expect(labels(questions)).toContain("Stunning Strike");
          expect(hpOf(struck, OGRE)).toBe(ogreHp - 4);
          ogreHp -= 4;

          // The Bite is no Monk weapon: it keeps the Spider's own damage, 1
          // Piercing and 1d4 Poison, rolled as 2.
          const bite: Json[] = [];
          const bitten = await table.act(
            ({ summary }) => summary === "Take the Attack action with Bite.",
            [noting(bite), attacksFrom(OGRE, 5), hits, rollsTwos, declines],
          );
          expect(attackRoll(bite).attack.kind).toBe("statBlockAttack");
          expect(damageDice(bite)).toEqual([
            { groups: [{ dice: 1, dieSize: 4 }] },
          ]);
          expect(labels(bite)).not.toContain("Stunning Strike");
          expect(hpOf(bitten, OGRE)).toBe(ogreHp - 3);
          ogreHp -= 3;
          await table.endTurn();

          // The Ogre walks away. A Reaction in the middle: the Spider's
          // Opportunity Attack with its Martial Arts Unarmed Strike.
          const provoked = await table.act(labelled("Move"), [
            walk([
              {
                reactorId: MONK,
                distanceFeet: 5,
                ...attackSelection(questions),
              },
            ]),
          ]);
          const reaction: Json[] = [];
          const answered = await table.react(provoked, "opportunityAttack", [
            noting(reaction),
            attacksFrom(OGRE, 5),
            hits,
            dealsDamageFirst,
            rollsTwos,
            declines,
          ]);
          expect(attackRoll(reaction).attackBonus).toBe(4);
          expect(hpOf(answered, OGRE)).toBe(ogreHp - 4);
          ogreHp -= 4;
          await table.endTurn();

          // Flurry of Blows: two strikes, each with its choice of Force. The first
          // stuns and topples the Ogre.
          await table.act(labelled("Move"), [walk([])]);
          const strikes = (await table.acts()).map(({ label }) => label);
          expect(strikes).toContain(
            "Martial Arts Bonus Unarmed Strike (force)",
          );
          await table.act(labelled("Monk's Focus: Flurry of Blows"), []);
          const flurry = (await table.acts())
            .map(({ label }) => label)
            .filter((label) => label.startsWith("Flurry of Blows"));
          expect(flurry).toEqual([
            "Flurry of Blows Unarmed Strike (bludgeoning)",
            "Flurry of Blows Unarmed Strike (force)",
          ]);
          // The Stunned Ogre fails the Dexterity save of the Open Hand
          // Technique without a roll, so a rolled failure is refused.
          const first: Json[] = [];
          const flurryHit = [
            noting(first),
            attacksFrom(OGRE, 5),
            hits,
            dealsDamageFirst,
            rollsTwos,
            takes("Stunning Strike"),
            takes("Open Hand Technique", "applyConditionOnFailedSave"),
          ];
          const unrolled = await refuses(
            table,
            table.act(labelled("Flurry of Blows Unarmed Strike (force)"), [
              ...flurryHit,
              failsSave(OGRE),
            ]),
            `${OGRE} automatically fails this saving throw; its outcome is a failure without a roll.`,
            "savingThrowOutcome",
          );
          const toppled = await table.settle(unrolled, [
            ...flurryHit,
            failsWithoutRoll(OGRE),
            failsSave(OGRE),
          ]);
          expect(labels(first)).toEqual(
            expect.arrayContaining(["Stunning Strike", "Open Hand Technique"]),
          );
          expect(attackRoll(first).attackBonus).toBe(4);
          expect(hpOf(toppled, OGRE)).toBe(ogreHp - 4);
          const conditions =
            toppled.operation.result.envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === OGRE,
            )?.conditions;
          expect(conditions).toEqual(
            expect.arrayContaining(["stunned", "prone"]),
          );
          await table.act(
            labelled("Flurry of Blows Unarmed Strike (bludgeoning)"),
            [attacksFrom(OGRE, 5), hits, dealsDamageFirst, rollsTwos, declines],
          );

          // The Stunned Ogre's turn passes. Leaving the form takes a Bonus
          // Action, so the Monk leaves it on the next turn, and the battle ends.
          await table.endTurn();
          await table.endTurn();
          await table.act(labelled("Wild Shape"), []);
          await table.goesOn();
        },
      );
    }, 180_000);
  },
);
