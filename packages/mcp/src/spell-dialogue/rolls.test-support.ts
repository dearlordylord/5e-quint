// The table's answers to a request for a roll: any roll is a true answer.
import type { BattleFill } from "@dnd/battle-runtime";
import { d20Roll, DieRollResult } from "@dnd/shared/types";
import { anything, type Asked } from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

const HIGH_DIE = 18;
const LOW_DIE = 2;
const HIGH_TOTAL = 25;
const LOW_TOTAL = 2;

export function d20Test(
  high: boolean,
  rollMode: "normal" | "advantage" | "disadvantage" | undefined,
) {
  const die = d20Roll(high ? HIGH_DIE : LOW_DIE);
  return rollMode === "advantage" || rollMode === "disadvantage"
    ? ({ tag: "multiple", first: die, second: die, rollMode } as const)
    : ({ tag: "single", naturalD20: die } as const);
}

export const attackRoll = (question: Asked<"attackRoll">): Handling =>
  anything(
    [true, false].map((hit): BattleFill => {
      const enemy =
        "relationshipFactRequest" in question
          ? question.relationshipFactRequest
          : undefined;
      return {
        kind: "attackRoll",
        holeId: question.holeId,
        value: {
          total: hit ? HIGH_TOTAL : LOW_TOTAL,
          d20TestRoll: d20Test(hit, question.rollMode),
        },
        ...(enemy === undefined
          ? {}
          : { relationshipFacts: [{ ...enemy, targetIsEnemy: true }] }),
      };
    }),
  );

type Dice = Asked<"rolledDice">;
type DiceGroup = { readonly dice: number; readonly dieSize: number };

/** The dice the question states, or else those its label names. */
function diceOf(question: Dice): readonly DiceGroup[] {
  if ("damageDice" in question) return question.damageDice.groups;
  if ("allocatedDamageDice" in question)
    return question.allocatedDamageDice.groups;
  if ("movableZone" in question) return [question.movableZone.damage.expr];
  return [...question.label.matchAll(/(\d+)d(\d+)/g)].map((match) => ({
    dice: Number(match[1]),
    dieSize: Number(match[2]),
  }));
}

/** Every die shows a two: two equal dice make some damage leap. */
export function rolledDice(question: Dice): Handling {
  const [first, ...others] = diceOf(question).map(({ dice }) => ({
    results: Array.from({ length: dice }, () => DieRollResult(2)),
  }));
  return anything(
    first === undefined
      ? []
      : [
          {
            kind: "rolledDice",
            holeId: question.holeId,
            value: [first, ...others],
          },
        ],
  );
}

export const concentrationSavingThrow = (
  question: Asked<"concentrationSavingThrow">,
): Handling =>
  anything(
    [true, false].map((succeeded) => ({
      kind: "concentrationSavingThrow",
      holeId: question.holeId,
      value: {
        succeeded,
        d20TestRoll: d20Test(succeeded, question.rollMode),
      },
    })),
  );

export const abilityCheck = (question: Asked<"abilityCheck">): Handling =>
  anything(
    [true, false].map((passed) => ({
      kind: "abilityCheck",
      holeId: question.holeId,
      value: {
        total: passed ? HIGH_TOTAL : LOW_TOTAL,
        d20TestRoll: d20Test(passed, question.rollMode),
      },
    })),
  );
