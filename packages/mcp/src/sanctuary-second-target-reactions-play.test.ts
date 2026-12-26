// .references/srd-5.2.1/spells.md:4709 (Sanctuary): the attacker must "either
// choose a new target or lose the attack or spell." equipment.md:98 (Cleave):
// "You can make this extra attack only once per turn." classes.md:6823 (Horde
// Breaker): "Once on each of your turns".
// A Cleric wards the second Ogre, and the attacker fails the save. The attack
// that turns to a Warlock is answered with Hellish Rebuke, for which the ward's
// question asks the facts. A lost attack spends its use (ASSUMPTIONS.md A202):
// the turn's Extra Attack doesn't offer it again.
import { describe, expect, it } from "vitest";
import { attacks, attacksSecond } from "./attack-facts-answers.test-support.ts";
import {
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { losesTheAttack, wards } from "./sanctuary-answers.test-support.ts";
import {
  sanctuaryAndSecondTarget,
  turnsSecondTo,
} from "./sanctuary-second-target-battle.test-support.ts";

const REACTION_SPELL = "castTriggeredReactionSpell";
const USES = [
  { use: "Cleave", weapon: "with Greataxe", attacker: "barbarian" },
  { use: "Horde Breaker", weapon: "with Longsword", attacker: "ranger" },
] as const;

/** The attack hits the first Ogre, and no use is taken unless `more` takes it. */
const hitsFirstOgre = (...more: readonly Answer[]): readonly Answer[] => [
  ...more,
  attacks(OGRE, {}),
  hits,
  rollsTwos,
  ifAsked(keepsListedOrder),
];
/** Declines what a hit offers besides the use, which it doesn't answer. */
const declinesAllBut =
  (use: string): Answer =>
  (hole) =>
    hole.label === `Use ${use}` ? undefined : declines(hole);

/** The use turns on the warded Ogre, whose ward asks its save. */
const takesUse = (use: string): readonly Answer[] => [
  (hole) => (hole.label === `Use ${use}` ? { value: "use" } : undefined),
  attacksSecond(SECOND_OGRE),
];

describe.each(SURFACES)(
  "a second attack that Sanctuary turns or stops on the %s surface",
  (surface) => {
    it.each(USES)(
      "of $use meets the Warlock's Hellish Rebuke",
      { timeout: 300_000 },
      async ({ use, weapon, attacker }) => {
        await Table.play(
          surface,
          sanctuaryAndSecondTarget(use, WARLOCK),
          async (table) => {
            await table.act(casts("Sanctuary"), [wards(SECOND_OGRE)]);
            await table.endTurn();
            const hit = await table.act(
              ({ summary }) => summary.includes(weapon),
              [
                ...hitsFirstOgre(
                  ...takesUse(use),
                  turnsSecondTo(WARLOCK, reportsAsAsked),
                ),
                ifAsked(declinesAllBut(use)),
              ],
            );
            expect(offeredCommands(hit)).toContain(REACTION_SPELL);
            const rebuked = await table.passes(
              await table.react(hit, REACTION_SPELL, [
                failsSave(attacker),
                rollsSpellDamage(2, 2, 2, 2, 2, 2),
              ]),
              [],
            );
            expect(Number(hitPointsOf(rebuked, attacker))).toBeLessThan(
              Number(hitPointsOf(hit, attacker)),
            );
            await table.goesOn();
          },
        );
      },
    );

    it.each(USES)(
      "of $use is spent for the turn when it is lost",
      { timeout: 300_000 },
      async ({ use, weapon }) => {
        await Table.play(
          surface,
          sanctuaryAndSecondTarget(use),
          async (table) => {
            await table.act(casts("Sanctuary"), [wards(SECOND_OGRE)]);
            await table.endTurn();
            await table.act(
              ({ summary }) => summary.includes(weapon),
              [
                ...hitsFirstOgre(...takesUse(use), losesTheAttack),
                ifAsked(declinesAllBut(use)),
              ],
            );
            // Nothing answers the use: the Extra Attack doesn't offer it.
            await table.act(
              ({ summary }) => summary.includes(weapon),
              [...hitsFirstOgre(), ifAsked(declinesAllBut(use))],
            );
            await table.goesOn();
          },
        );
      },
    );
  },
);
