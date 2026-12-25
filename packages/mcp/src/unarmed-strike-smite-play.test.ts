import { describe, expect, it } from "vitest";
import {
  paladinSorcererAndOgre,
  says,
  SECOND_CASTER,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  hitPointsOf,
  offeredCommands,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { passesOnce } from "./reaction-pass.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

const OGRE_HIT_POINTS = 68;
// .references/srd-5.2.1/rules-glossary.md, "Unarmed Strike": "1 plus your
// Strength modifier". The Paladin's Strength is 18.
const STRIKE = 5;

/** Casts the first smite that is offered, and declines the others. */
const smitesOnce = (): Answer => {
  let cast = false;
  return (hole) => {
    if (hole.kind !== "triggeredUseDecision") return undefined;
    const value = cast ? "decline" : "use";
    cast = true;
    return { value };
  };
};

/** The Paladin hits the Ogre with an Unarmed Strike, and is asked the rest. */
const strikes = (table: Table, ...answers: readonly Answer[]) =>
  table.act(
    ({ summary }) => summary === "Take the Attack action with Unarmed Strike.",
    [attacksFrom(OGRE, 5), ...answers],
  );

/** Plays the Paladin's turn up to `end_battle`; returns what the Ogre lost. */
async function damageOf(
  surface: Surface,
  strike: (
    table: Table,
    battle: ReturnType<typeof paladinSorcererAndOgre>,
  ) => Promise<unknown>,
): Promise<number> {
  const battle = paladinSorcererAndOgre();
  let lost = Number.NaN;
  await Table.play(surface, battle, async (table) => {
    table.failOnUnaskedAnswers();
    await strike(table, battle);
    const seen = await table.played("read_battle_state", {});
    lost = OGRE_HIT_POINTS - (hitPointsOf(seen, OGRE) ?? Number.NaN);
    await table.goesOn();
  });
  return lost;
}

/** A Critical Hit, on a 20. */
const hitsCritically = says("attackRoll", {
  total: 28,
  d20TestRoll: { tag: "single", naturalD20: 20 },
});

describe.each(SURFACES)("a Paladin's Unarmed Strike on %s", (surface) => {
  it.each([
    ["hit", rolls(18)],
    ["Critical Hit", hitsCritically],
  ])("deals its fixed damage on a %s with no smite", async (_how, roll) => {
    expect(
      await damageOf(surface, (table) => strikes(table, roll, declines)),
    ).toBe(STRIKE);
  });

  it("deals its fixed damage when Counterspell stops the smite", async () => {
    const dealt = await damageOf(surface, async (table, battle) => {
      const offered = await strikes(
        table,
        hits,
        smitesOnce(),
        seesTheCasting(battle),
      );
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      await table.react(offered, "castTriggeredReactionSpell", [
        says("savingThrowOutcome", {
          outcomes: [
            {
              targetId: CASTER,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 2 },
            },
          ],
        }),
      ]);
    });
    expect(dealt).toBe(STRIKE);
  });

  // .references/srd-5.2.1/spells.md, "Divine Smite": "The target takes an extra
  // 2d8 Radiant damage from the attack." A Critical Hit doubles the dice.
  it.each([
    ["hit", hits, 4],
    ["Critical Hit", hitsCritically, 8],
  ])(
    "adds the dice of a smite cast on a %s to its fixed damage",
    async (_how, roll, dice) => {
      const dealt = await damageOf(surface, async (table, battle) => {
        const offered = await strikes(
          table,
          roll,
          smitesOnce(),
          seesTheCasting(battle),
        );
        expect(
          offered.operation.result.envelope.frontier.decisionHole
            ?.eligibleResponders,
        ).toEqual([SECOND_CASTER]);
        await passesOnce(table, surface, offered, [rollsTwos]);
      });
      expect(dealt).toBe(STRIKE + dice);
    },
  );
});
