import { expect } from "vitest";
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

export const REACTION_SPELL = "castTriggeredReactionSpell";

/** The Reaction spells that the creature is offered, with their questions. */
export const spellsOf = (offered: Played, responderId: string) =>
  (offered.operation.result.envelope.frontier.choices ?? []).flatMap(
    ({ choice }) =>
      choice?.subject?.command === REACTION_SPELL &&
      choice.subject.reactorId === responderId
        ? [choice]
        : [],
  );
export type OfferedSpell = ReturnType<typeof spellsOf>[number];

/** The decision to cast it, which answers each question listed with it. */
export function castingOf(
  offered: Played,
  responderId: string,
  answers: readonly Answer[],
  choice: OfferedSpell | undefined = spellsOf(offered, responderId)[0],
): Json {
  if (choice === undefined) throw new Error(`${responderId} isn't offered it.`);
  const { decisionHole } = offered.operation.result.envelope.frontier;
  const fills = (choice.initialHoles ?? []).flatMap((hole) =>
    answers.flatMap((answer) => {
      const fill = answer(hole);
      return fill === undefined
        ? []
        : [{ kind: hole.kind, holeId: hole.holeId, ...fill }];
    }),
  );
  expect(fills).toHaveLength(answers.length);
  const procedureRef = choice.subject?.procedureRef;
  return {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: { kind: REACTION_SPELL, procedureRef, fills },
    },
  };
}
