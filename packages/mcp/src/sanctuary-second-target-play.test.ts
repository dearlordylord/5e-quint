// .references/srd-5.2.1/spells.md:4709 (Sanctuary): "any creature who targets
// the warded creature with an attack roll or a damaging spell must succeed on a
// Wisdom saving throw or either choose a new target or lose the attack or
// spell." equipment.md:98 (Cleave): "a second creature within 5 feet of the
// first that is also within your reach". classes.md:6823 (Horde Breaker): "a
// different creature that is within 5 feet of the original target, that is
// within the weapon's range, and that you haven't attacked this turn."
// A Cleric wards the second Ogre. The attacker hits the first Ogre and turns
// Cleave or Horde Breaker on the warded one, and saves first. The new target it
// may take is one the use could take (ASSUMPTIONS.md A202).
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { attacks, attacksSecond } from "./attack-facts-answers.test-support.ts";
import {
  declines,
  hits,
  keepsListedOrder,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  FAILS_WITHOUT_OUTCOME,
  cannotCancel,
  losesTheAttack,
  openQuestion,
  passesTheSave,
  refusal,
  sanctuaryQuestion,
  wards,
} from "./sanctuary-answers.test-support.ts";
import {
  WIZARD,
  sanctuaryAndSecondTarget,
  secondTargetTurnsTo,
  turnsSecondTo,
} from "./sanctuary-second-target-battle.test-support.ts";

const USES = [
  { use: "Cleave", weapon: "with Greataxe" },
  { use: "Horde Breaker", weapon: "with Longsword" },
] as const;

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

const ArmorClassSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              armorClass: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});
async function armorClassOf(table: Table, id: string): Promise<number> {
  const { json } = await table.call("read_battle_state", {});
  const found = Schema.decodeUnknownSync(ArmorClassSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  if (found === undefined) throw new Error(`${id} isn't in the battle.`);
  return found.armorClass;
}

const hp = (played: Played, id: string) => Number(hitPointsOf(played, id));

/**
 * The Cleric wards the second Ogre. The attacker hits the first Ogre, takes the
 * use and names the warded Ogre, and the ward asks its save. Each wrong answer
 * is refused, and the question stays open.
 */
async function secondAttackAtWarded(
  table: Table,
  surface: (typeof SURFACES)[number],
  { use, weapon }: (typeof USES)[number],
) {
  await table.act(casts("Sanctuary"), [wards(SECOND_OGRE)]);
  await table.endTurn();
  await expect(
    table.act(
      ({ summary }) => summary.includes(weapon),
      [
        uses(`Use ${use}`),
        attacksSecond(SECOND_OGRE),
        attacks(OGRE, {}),
        hits,
        rollsTwos,
        ifAsked(keepsListedOrder),
        ifAsked(declines),
      ],
    ),
  ).rejects.toThrow("Nobody answers");
  const ward = await openQuestion(table);
  const { choices } = sanctuaryQuestion(ward);
  expect(choices).toContain(WIZARD);
  expect(choices).not.toContain(SECOND_OGRE);
  expect(choices).not.toContain(OGRE);
  expect(
    await refusal(table, secondTargetTurnsTo(ward, SECOND_OGRE)),
  ).toContain("isn't one of the creatures");
  expect(
    await refusal(table, secondTargetTurnsTo(ward, WIZARD, false)),
  ).toContain(`${use} second target must be`);
  if (surface === "chatgpt") {
    // The input schema asks the same fact of each new target.
    const { text } = await table.call("read_battle_state", {});
    expect(text).toContain(`"secondTargetId":{"const":"${WIZARD}"}`);
  }
  expect(await refusal(table, FAILS_WITHOUT_OUTCOME)).toContain(
    "needs failedOutcome: a new target",
  );
  // The hit on the first Ogre stands, so the act can't be taken back.
  await cannotCancel(table);
  return table.played("read_battle_state", {});
}

describe.each(SURFACES)(
  "Sanctuary against a second target's attack on the %s surface",
  (surface) => {
    describe.each(USES)("of $use", (use) => {
      it("a failed save loses the attack", { timeout: 300_000 }, async () => {
        await Table.play(
          surface,
          sanctuaryAndSecondTarget(use.use),
          async (table) => {
            const before = await secondAttackAtWarded(table, surface, use);
            const after = await table.settle(before, [losesTheAttack]);
            for (const id of [SECOND_OGRE, WIZARD]) {
              expect(hp(after, id)).toBe(hp(before, id));
            }
            await table.goesOn();
          },
        );
      });

      it(
        "a passed save lets the attack hit the warded Ogre",
        { timeout: 300_000 },
        async () => {
          await Table.play(
            surface,
            sanctuaryAndSecondTarget(use.use),
            async (table) => {
              const before = await secondAttackAtWarded(table, surface, use);
              const after = await table.settle(before, [
                passesTheSave,
                hits,
                rollsTwos,
                ifAsked(keepsListedOrder),
                ifAsked(declines),
              ]);
              expect(hp(after, SECOND_OGRE)).toBeLessThan(
                hp(before, SECOND_OGRE),
              );
              expect(hp(after, WIZARD)).toBe(hp(before, WIZARD));
              await table.goesOn();
            },
          );
        },
      );

      it(
        "a failed save turns the attack to the Wizard, whose Shield turns the hit",
        { timeout: 300_000 },
        async () => {
          await Table.play(
            surface,
            sanctuaryAndSecondTarget(use.use),
            async (table) => {
              const before = await secondAttackAtWarded(table, surface, use);
              // The roll hits the Wizard's Armor Class, and misses it with Shield.
              const hit = await table.settle(before, [
                turnsSecondTo(WIZARD),
                rolls(await armorClassOf(table, WIZARD)),
              ]);
              expect(offeredCommands(hit)).toContain(
                "castTriggeredReactionSpell",
              );
              const shielded = await table.react(
                hit,
                "castTriggeredReactionSpell",
                [],
              );
              for (const id of [SECOND_OGRE, WIZARD]) {
                expect(hp(shielded, id)).toBe(hp(before, id));
              }
              expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
              await table.goesOn();
            },
          );
        },
      );
    });
  },
);
