// Cleave after a Reaction attack.
// .references/srd-5.2.1/equipment.md:98 (Cleave): "If you hit a creature with a
// melee attack roll using this weapon, you can make a melee attack roll with
// the weapon against a second creature within 5 feet of the first that is also
// within your reach. ... You can make this extra attack only once per turn."
// Nothing limits it to the attacker's own turn or to the Attack action, so an
// Opportunity Attack, a readied attack and Retaliation offer it.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { attacksSecond } from "./attack-facts-answers.test-support.ts";
import { greataxeBarbarianAndOgres } from "./attack-sequence-battle.test-support.ts";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { walksAwayFrom } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  cannotCancel,
  openQuestion,
  readiesAttack,
  refusal,
} from "./sanctuary-answers.test-support.ts";

const OGRE_HIT_POINTS = 68;
const NOT_BESIDE =
  "Weapon Mastery Cleave second target must be within 5 feet of the first target and within the attacker's reach.";

/** The Barbarian's Savage Attacker isn't used. */
const declinesSavageAttacker: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  String(hole.label).startsWith("Use Savage Attacker")
    ? { value: "decline" }
    : undefined;

const usesCleave: Answer = (hole) =>
  hole.label === "Use Cleave" ? { value: "use" } : undefined;

const DecisionSchema = Schema.Struct({
  label: Schema.Literal("Use Cleave"),
  choices: Schema.Array(Schema.String),
});

const ChoicesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          choices: Schema.Array(
            Schema.Struct({
              choice: Schema.optional(
                Schema.Struct({
                  subject: Schema.optional(
                    Schema.Struct({
                      command: Schema.String,
                      targetId: Schema.optional(Schema.String),
                    }),
                  ),
                }),
              ),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The creature the first offered Reaction attack of this kind is made on. */
function targetOf(offered: Played, command: string): string {
  const { choices } =
    Schema.decodeUnknownSync(ChoicesSchema)(offered).operation.result.envelope
      .frontier;
  const targetId = choices
    .map(({ choice }) => choice?.subject)
    .find((subject) => subject?.command === command)?.targetId;
  if (targetId === undefined) throw new Error(`${command} isn't offered.`);
  return targetId;
}

/**
 * The tools ask whether to use Cleave once the Reaction attack's damage is
 * dealt, refuse what isn't a choice, and let nobody cancel it.
 */
async function asksCleave(table: Table) {
  const { choices } = Schema.decodeUnknownSync(DecisionSchema)(
    await openQuestion(table),
  );
  expect(choices).toEqual(["use", "decline"]);
  expect(await refusal(table, { value: "maybe" })).toContain('"use"');
  await cannotCancel(table);
}

/**
 * The Barbarian uses Cleave and is asked for the second creature. The tools
 * refuse the first creature again, and a second creature without the fact
 * that it is within 5 feet of the first.
 */
async function cleaves(
  table: Table,
  first: string,
  second: string,
): Promise<Played> {
  await expect(
    table.settle(await table.played("read_battle_state", {}), [usesCleave]),
  ).rejects.toThrow("Nobody answers");
  const target = await openQuestion(table);
  for (const wrong of [
    attacksSecond(first)(target),
    attacksFrom(second, 5)(target),
  ]) {
    if (wrong === undefined) throw new Error("Expected Cleave's target.");
    expect(await refusal(table, wrong)).toBe(NOT_BESIDE);
  }
  return table.settle(await table.played("read_battle_state", {}), [
    attacksSecond(second),
    hits,
    ifAsked(declinesSavageAttacker),
    rollsTwos,
  ]);
}

/** Both Ogres took damage, and the Barbarian's Reaction is spent. */
function expectCleaved(struck: Played) {
  for (const id of [OGRE, SECOND_OGRE])
    expect(hitPointsOf(struck, id)).toBeLessThan(OGRE_HIT_POINTS);
  expect(reactionIsAvailable(struck, BARBARIAN)).toBe(false);
}

describe.each(SURFACES)(
  "Cleave after a Reaction attack on the %s surface",
  (surface) => {
    it(
      "an Opportunity Attack offers Cleave on the second Ogre",
      { timeout: 300_000 },
      async () => {
        await Table.play(
          surface,
          greataxeBarbarianAndOgres(OGRE, SECOND_OGRE),
          async (table) => {
            await table.endTurn();
            const left = await table.act(
              ({ label }) => label === "Move",
              [walksAwayFrom(BARBARIAN)],
            );
            await expect(
              table.react(left, "opportunityAttack", [
                attacksFrom(OGRE, 5),
                hits,
                declinesSavageAttacker,
                rollsTwos,
              ]),
            ).rejects.toThrow("Nobody answers");
            await asksCleave(table);
            expectCleaved(await cleaves(table, OGRE, SECOND_OGRE));
            await table.goesOn();
          },
        );
      },
    );

    it(
      "a readied attack offers Cleave on the other Ogre",
      { timeout: 300_000 },
      async () => {
        await Table.play(
          surface,
          greataxeBarbarianAndOgres(OGRE, SECOND_OGRE),
          async (table) => {
            await table.act(({ label }) => label === "Ready", [readiesAttack]);
            await table.endTurn();
            const offered = await table.act(
              ({ label }) => label === "Report Ready Trigger",
              [],
            );
            const first = targetOf(offered, "releaseReadiedAttack");
            const second = first === OGRE ? SECOND_OGRE : OGRE;
            await expect(
              table.react(offered, "releaseReadiedAttack", [
                attacksFrom(first, 5),
                hits,
                declinesSavageAttacker,
                rollsTwos,
              ]),
            ).rejects.toThrow("Nobody answers");
            await asksCleave(table);
            expectCleaved(await cleaves(table, first, second));
            await table.goesOn();
          },
        );
      },
    );

    it(
      "Retaliation offers Cleave on the second Ogre",
      { timeout: 300_000 },
      async () => {
        await Table.play(
          surface,
          greataxeBarbarianAndOgres(OGRE, SECOND_OGRE),
          async (table) => {
            await table.endTurn();
            const offered = await table.act(
              ({ summary }) => summary.includes("with Greatclub"),
              [attacksFrom(BARBARIAN, 5), hits, rollsTwos],
            );
            await expect(
              table.react(offered, "retaliationAttack", [
                attacksFrom(OGRE, 5),
                hits,
                declinesSavageAttacker,
                rollsTwos,
              ]),
            ).rejects.toThrow("Nobody answers");
            await asksCleave(table);
            expectCleaved(await cleaves(table, OGRE, SECOND_OGRE));
            await table.goesOn();
          },
        );
      },
    );
  },
);
