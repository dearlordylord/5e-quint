// The answers that a play prepares for the questions it expects.
import { Schema } from "effect";
import { expect } from "vitest";
import { expectOnlyNamedFacts } from "./facts-a-question-names.test-support.ts";

export type Json = Readonly<Record<string, unknown>>;

/** What the table answers to a question, or nothing if it isn't asked that. */
export type Answer = {
  (hole: Json): Json | undefined;
  /** Whether it still waits for its question. By default, until it is used once. */
  readonly isWaiting?: () => boolean;
  /** The kind of a fact that it says though no question asks for it. */
  readonly volunteers?: string;
};

/** An answer to a question that needn't come. */
export const ifAsked = (answer: Answer): Answer =>
  Object.assign((hole: Json) => answer(hole), { isWaiting: () => false });

/** An answer with a fact that no question asks for, to show that it is refused. */
export const volunteering = (fact: string, answer: Answer): Answer =>
  Object.assign((hole: Json) => answer(hole), { volunteers: fact });

/** No answer satisfies a question for a damage roll without dice. */
function expectDiceToRoll(holes: readonly Json[]): void {
  const withoutDice = holes.filter(Schema.is(NoDiceToRollSchema));
  expect(withoutDice, "asks to roll no dice").toEqual([]);
}

const NoDiceToRollSchema = Schema.Struct({
  damageDice: Schema.Struct({ groups: Schema.Tuple([]) }),
});

export class PreparedAnswers {
  readonly #answers: readonly Answer[];
  readonly #used = new Set<Answer>();
  readonly #asked: unknown[] = [];

  constructor(answers: readonly Answer[]) {
    this.#answers = answers;
  }

  to(holes: readonly Json[]): Json {
    expectDiceToRoll(holes);
    for (const hole of holes) {
      for (const answer of this.#answers) {
        const fill = answer(hole);
        if (fill !== undefined) {
          expectOnlyNamedFacts(hole, fill, answer.volunteers);
          this.#used.add(answer);
          this.#asked.push(hole.kind);
          return { kind: hole.kind, holeId: hole.holeId, ...fill };
        }
      }
    }
    throw new Error(`Nobody answers ${JSON.stringify(holes)}`);
  }

  expectAllAsked(): void {
    const unasked = this.#answers.flatMap((answer, index) =>
      (answer.isWaiting?.() ?? !this.#used.has(answer)) ? [index + 1] : [],
    );
    if (unasked.length > 0)
      throw new Error(
        `Nobody asked for answer ${unasked.join(", ")} of ${this.#answers.length}, only for ${this.#asked.join(", ")}`,
      );
  }
}
