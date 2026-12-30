// SRD 5.2.1 spells.md:1877 (Divine Smite) and spells.md, Ensnaring Strike:
// each is cast with a Bonus Action "immediately after hitting" with a weapon.
// classes.md, Hunter's Prey, Horde Breaker: the extra attack is made with the
// same weapon, so its hit offers the spell too (#1539). The Sorcerer sees the
// casting and can Counterspell it. The table answers only what the tools ask,
// to end_battle.
import { describe, expect, it } from "vitest";
import { attacks, attacksSecond } from "./attack-facts-answers.test-support.ts";
import { hordeBreakerRanger } from "./attack-sequence-battle.test-support.ts";
import {
  SECOND_CASTER,
  casterSheet,
  says,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  OGRE,
  RANGER,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import {
  answersRest,
  cannotCancel,
  leavesOpen,
  openQuestion,
  refusal,
} from "./lowering-dice-play.test-support.ts";

const ENSNARING =
  "Cast Ensnaring Strike (Level 1 Spell Slot) on the creature this hit struck";

const battle = () =>
  battleOf({
    battleIdText: "battle:horde-breaker-ensnaring",
    characters: [
      hordeBreakerRanger(),
      casterSheet("class_sorcerer", SECOND_CASTER, 15),
    ],
    monsters: [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)],
  });

/**
 * Declines each use of the first hit, then leaves Horde Breaker's questions
 * from its spell on open: the play stops at that question.
 */
const declinesUntilHordeBreaker = (): Answer => {
  let hordeBreaker = false;
  return (hole) => {
    if (hole.label === "Use Horde Breaker") {
      hordeBreaker = true;
      return { value: "use" };
    }
    return hordeBreaker ? undefined : declines(hole);
  };
};

/** Horde Breaker's roll is a Critical Hit, on a 20; the first hit is not. */
const hordeBreakerRolls =
  (critical: boolean): Answer =>
  (hole) =>
    hole.kind === "attackRoll" && hole.label === "Horde Breaker attack roll"
      ? {
          value: critical
            ? { total: 28, d20TestRoll: { tag: "single", naturalD20: 20 } }
            : { total: 25, d20TestRoll: { tag: "single", naturalD20: 15 } },
        }
      : undefined;

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

describe.each(SURFACES)(
  "Ensnaring Strike at Horde Breaker's hit, on the %s surface",
  (surface) => {
    it.each([
      { how: "a hit", critical: false, counter: false },
      { how: "a Critical Hit", critical: true, counter: true },
    ])(
      "is offered on $how, with Counterspell's window on its casting",
      async ({ critical, counter }) => {
        await Table.playSaved(surface, battle(), async (table) => {
          const label = await leavesOpen(
            table,
            table.act(
              ({ summary }) => summary.includes("with Longsword"),
              [
                hordeBreakerRolls(critical),
                attacksSecond(SECOND_OGRE),
                attacks(OGRE, {}),
                hits,
                ifAsked(keepsListedOrder),
                rollsTwos,
                declinesUntilHordeBreaker(),
              ],
            ),
          );
          expect(label).toBe(ENSNARING);
          expect(await refusal(table, { value: "maybe" })).toEqual(
            expect.any(String),
          );
          await cannotCancel(table, "acceptedOutcome");
          await table.reopen();
          expect((await openQuestion(table)).label).toBe(ENSNARING);
          const before = await table.played("read_battle_state", {});
          const offered = await answersRest(table, [
            uses(ENSNARING),
            seesTheCasting,
          ]);
          expect(
            offered.operation.result.envelope.frontier.decisionHole
              ?.eligibleResponders,
          ).toEqual([SECOND_CASTER]);
          const settled = counter
            ? await table.react(offered, "castTriggeredReactionSpell", [
                says("savingThrowOutcome", {
                  outcomes: [
                    {
                      targetId: RANGER,
                      succeeded: false,
                      d20TestRoll: { tag: "single", naturalD20: 2 },
                    },
                  ],
                }),
                declines,
                rollsTwos,
              ])
            : await table.passesOnce(offered, [
                failsSave(SECOND_OGRE),
                declines,
                rollsTwos,
              ]);
          expect(hitPointsOf(settled, SECOND_OGRE)).toBeLessThan(
            hitPointsOf(before, SECOND_OGRE) ?? 0,
          );
          await table.goesOn();
        });
      },
      600_000,
    );
  },
);
