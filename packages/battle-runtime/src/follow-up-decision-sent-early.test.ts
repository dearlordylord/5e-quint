// The decision to use Cleave or Horde Breaker comes after the first attack's dice.
// One kept from before the first attack's own dice made the battle ask for
// that die (Resistance's d4, spells.md:4632; Ray of Enfeeblement's d8,
// spells.md:4499) again after every right roll, with no way to cancel the act.
import { describe, expect, test } from "vitest";
import {
  FOLLOW_UP_DECISION_AHEAD_OF_REACTION_MESSAGE,
  FOLLOW_UP_DECISION_NOT_ASKED_MESSAGE,
} from "./battle-runtime-stray-answer.ts";
import {
  FIRST,
  SECOND,
  THIRD,
  followUpBattle,
  followUpTable,
} from "./follow-up-attack-table.test-support.ts";
import type { BattleFill } from "./index.ts";

type Table = ReturnType<typeof followUpTable>;

const FIRST_DAMAGE = "weapon_greataxe damage (1d12+3-slashing)";
const FIRST_DIE = `Resistance die of ${FIRST}`;
const RAY = "Ray die of the first attack";

const NOT_ASKED = {
  tag: "refused",
  message: FOLLOW_UP_DECISION_NOT_ASKED_MESSAGE,
};
const AHEAD_OF_REACTION = {
  tag: "refused",
  message: FOLLOW_UP_DECISION_AHEAD_OF_REACTION_MESSAGE,
};
const SETTLED = { tag: "settled" };

const lossesOf = (table: Table) => [FIRST, SECOND, THIRD].map(table.lost);

const isDecision = ({ kind }: BattleFill) => kind === "unitFeatureDecision";
function decisionIn(answers: readonly BattleFill[]): BattleFill {
  const decision = answers.find(isDecision);
  if (decision === undefined) throw new Error("Expected the decision.");
  return decision;
}

const USES = ["Cleave", "Horde Breaker"] as const;
const DICE = [
  { die: "Resistance", asked: FIRST_DIE, effects: { wards: [FIRST, SECOND] } },
  { die: "Ray of Enfeeblement", asked: RAY, effects: { ray: true } },
] as const;

describe.each(USES)("%s's decision sent early", (use) => {
  describe.each(DICE)("before the $die die", ({ asked, effects }) => {
    test.each([
      { declines: [], reopens: false },
      { declines: [use], reopens: false },
      { declines: [], reopens: true },
    ] as const)(
      "is refused, and the right answers go on (declines: $declines, reopens: $reopens)",
      (script) => {
        const session = followUpBattle({ uses: [use], ...effects });
        const calm = followUpTable(session, script);
        const early = decisionIn(calm.playTo().answers);

        const table = followUpTable(session, script);
        table.playTo(FIRST_DAMAGE);
        const damage = table.answer();
        expect(table.send(early)).toEqual(NOT_ASKED);
        expect(table.send(damage, early)).toEqual(NOT_ASKED);
        expect(table.asks()).toBe(FIRST_DAMAGE);
        table.playTo(asked);
        const die = table.answer();
        expect(table.send(early)).toEqual(NOT_ASKED);
        // In one message too. The Ray's die names its hit, so with it the act
        // can end, and nothing is kept.
        if (asked === FIRST_DIE)
          expect(table.send(early, die)).toEqual(NOT_ASKED);
        expect(table.asks()).toBe(asked);
        table.playTo();
        expect(lossesOf(table)).toEqual(lossesOf(calm));
      },
    );
  });
});

const WARDS = { wards: [FIRST, SECOND, THIRD] };
describe.each([
  { uses: ["Cleave"] },
  { uses: ["Horde Breaker"] },
  { uses: ["Cleave", "Horde Breaker"] },
] as const)("the decisions of $uses in their turn", ({ uses }) => {
  test.each([
    {},
    WARDS,
    { ray: true },
    { ray: true, ...WARDS },
    { concentrating: [FIRST] },
    { concentrating: [FIRST, SECOND, THIRD] },
  ] as const)(
    "are taken with every other answer in one message (%o)",
    (effects) => {
      const session = followUpBattle({ uses, ...effects });
      const calm = followUpTable(session);
      const { answers } = calm.playTo();
      expect(answers.filter(isDecision)).toHaveLength(uses.length);

      const atOnce = followUpTable(session);
      expect(atOnce.send(...answers)).toEqual(SETTLED);
      expect(lossesOf(atOnce)).toEqual(lossesOf(calm));
    },
  );
});

describe.each([false, true])(
  "with a Reaction on the way (reopens: %s)",
  (reopens) => {
    const answersAround = (spell: "shield" | "hellish_rebuke") => {
      const session = followUpBattle({
        uses: ["Cleave"],
        reactor: { id: FIRST, reaction: spell },
        wards: [FIRST, SECOND],
      });
      const calm = followUpTable(session);
      const before = calm.playTo().answers;
      calm.declines();
      const after = calm.playTo().answers;
      return { session, calm, before, after };
    };

    test("Cleave's decision can come with the damage that Hellish Rebuke answers", () => {
      const { session, calm, before, after } = answersAround("hellish_rebuke");
      const table = followUpTable(session, { reopens });
      expect(table.send(...before, decisionIn(after))).toEqual({
        tag: "taken",
      });
      expect(table.isAtWindow()).toBe(true);
      table.declines();
      expect(table.send(...after.filter((fill) => !isDecision(fill)))).toEqual(
        SETTLED,
      );
      expect(lossesOf(table)).toEqual(lossesOf(calm));
    });

    test.each(["shield", "hellish_rebuke"] as const)(
      "Cleave's decision is taken with the other answers after %s",
      (spell) => {
        const { session, calm, before, after } = answersAround(spell);

        const table = followUpTable(session, { reopens });
        if (spell === "shield")
          expect(table.send(...before, decisionIn(after))).toEqual(
            AHEAD_OF_REACTION,
          );
        expect(table.send(...before)).toEqual({ tag: "taken" });
        expect(table.isAtWindow()).toBe(true);
        table.declines();
        expect(table.send(...after)).toEqual(SETTLED);
        expect(lossesOf(table)).toEqual(lossesOf(calm));
      },
    );

    test.each(DICE)(
      "Cleave after an Opportunity Attack: early it is refused, in its turn it is taken (die: $die)",
      ({ asked, effects }) => {
        const session = followUpBattle({
          uses: ["Cleave"],
          provokes: true,
          ...effects,
        });
        const provoked = () => {
          const table = followUpTable(session, {
            reopens,
            subject: { tag: "runtimeCommand", actorId: FIRST, command: "move" },
          });
          table.playTo();
          table.takesOpportunityAttack();
          return table;
        };
        const calm = provoked();
        const { answers } = calm.playTo();

        const table = provoked();
        table.playTo(asked);
        expect(table.send(decisionIn(answers))).toEqual(NOT_ASKED);
        table.playTo();
        expect(lossesOf(table)).toEqual(lossesOf(calm));

        const atOnce = provoked();
        expect(atOnce.send(...answers)).toEqual(SETTLED);
        expect(lossesOf(atOnce)).toEqual(lossesOf(calm));
      },
    );
  },
);
