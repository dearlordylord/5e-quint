// Tactical Master in a Reaction attack.
// .references/srd-5.2.1/classes.md:4842 (Tactical Master): "When you attack with
// a weapon whose mastery property you can use, you can replace that property
// with the Push, Sap, or Slow property for that attack." equipment.md:92: a
// mastery property "is usable only by a character who has a feature, such as
// Weapon Mastery, that unlocks the property for the character." Neither limits
// it to the Attack action, so an Opportunity Attack and a readied attack offer it.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  tacticalMasterAndBerserker,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  FIGHTER,
  SURFACES,
  Table,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  cannotCancel,
  openQuestion,
  readiesAttack,
  refusal,
} from "./sanctuary-answers.test-support.ts";

const TACTICAL_MASTER = "Tactical Master mastery replacement";

/** The Champion's Heroic Warrior asks at the start of its turn. */
const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

const replacesWith =
  (value: string): Answer =>
  (hole) =>
    hole.label === TACTICAL_MASTER ? { value } : undefined;

const QuestionSchema = Schema.Struct({
  label: Schema.Literal(TACTICAL_MASTER),
  choices: Schema.Array(Schema.String),
});

/** The tools ask the Tactical Master question before the roll and refuse what isn't a choice. */
async function asksTacticalMaster(table: Table) {
  const question = Schema.decodeUnknownSync(QuestionSchema)(
    await openQuestion(table),
  );
  expect(question.choices).toEqual(
    expect.arrayContaining(["push", "sap", "slow"]),
  );
  for (const value of ["graze", "topple"])
    expect(await refusal(table, { value })).toContain('Expected "use"');
  expect(await refusal(table, { value: "use" })).toBe(
    "Tactical Master replacement choice is not one of the supported mastery options.",
  );
  await cannotCancel(table);
}

const speedOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.movement.speedFeet;

/** The hit and its damage; the Fighter's Savage Attacker isn't used. */
const declinesSavageAttacker: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  String(hole.label).startsWith("Use Savage Attacker")
    ? { value: "decline" }
    : undefined;
const afterTheHit: readonly Answer[] = [
  hits,
  declinesSavageAttacker,
  rollsTwos,
];
const usesSlow: Answer = (hole) =>
  hole.label === "Use Slow" ? { value: "use" } : undefined;

/** The Berserker ends its turn, and the table ends the battle. */
async function endsBattle(table: Table): Promise<void> {
  await table.act(({ label }) => label === "End Turn", [declinesInspiration]);
  const { refused, text } = await table.call("end_battle", {});
  if (refused) throw new Error(`end_battle: ${text}`);
}

/** The Fighter ends its turn; the Berserker walks away from it. */
async function berserkerWalksAway(table: Table): Promise<Played> {
  await table.act(({ label }) => label === "Start Turn", [declinesInspiration]);
  await table.endTurn();
  return table.act(({ label }) => label === "Move", [walksAwayFrom(FIGHTER)]);
}

describe.each(SURFACES)(
  "Tactical Master in a Reaction attack on the %s surface",
  (surface) => {
    it(
      "an Opportunity Attack asks for the replacement and Slows the Berserker",
      { timeout: 300_000 },
      async () => {
        await Table.play(
          surface,
          tacticalMasterAndBerserker(),
          async (table) => {
            const left = await berserkerWalksAway(table);
            const before = speedOf(left, BARBARIAN);
            await expect(
              table.react(left, "opportunityAttack", [
                attacksFrom(BARBARIAN, 5),
              ]),
            ).rejects.toThrow("Nobody answers");
            await asksTacticalMaster(table);
            const struck = await table.settle(
              await table.played("read_battle_state", {}),
              [replacesWith("slow"), ...afterTheHit],
            );
            expect(reactionIsAvailable(struck, FIGHTER)).toBe(false);
            const walked = await table.passes(struck, [usesSlow]);
            expect(speedOf(walked, BARBARIAN)).toBe(Number(before) - 10);
            await endsBattle(table);
          },
        );
      },
    );

    it(
      "a readied attack asks for the replacement and Slows the Berserker, who retaliates",
      { timeout: 300_000 },
      async () => {
        await Table.play(
          surface,
          tacticalMasterAndBerserker(),
          async (table) => {
            await table.act(
              ({ label }) => label === "Start Turn",
              [declinesInspiration],
            );
            await table.act(({ label }) => label === "Ready", [readiesAttack]);
            await table.endTurn();
            const offered = await table.act(
              ({ label }) => label === "Report Ready Trigger",
              [],
            );
            await expect(
              table.react(offered, "releaseReadiedAttack", [
                attacksFrom(BARBARIAN, 5),
              ]),
            ).rejects.toThrow("Nobody answers");
            await asksTacticalMaster(table);
            const struck = await table.settle(
              await table.played("read_battle_state", {}),
              [replacesWith("slow"), ...afterTheHit],
            );
            const before = speedOf(struck, BARBARIAN);
            const retaliated = await table.react(struck, "retaliationAttack", [
              attacksFrom(FIGHTER, 5),
              // Without Sap's Disadvantage, the Berserker can use Brutal Strike.
              (hole) =>
                hole.label === "Use Brutal Strike"
                  ? { value: "decline" }
                  : undefined,
              ...afterTheHit,
              usesSlow,
            ]);
            expect(reactionIsAvailable(retaliated, BARBARIAN)).toBe(false);
            expect(speedOf(retaliated, BARBARIAN)).toBe(Number(before) - 10);
            expect(reactionIsAvailable(struck, FIGHTER)).toBe(false);
            await endsBattle(table);
          },
        );
      },
    );
  },
);
