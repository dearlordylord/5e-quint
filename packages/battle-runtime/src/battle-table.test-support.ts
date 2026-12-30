import { submitToBattle } from "./battle-play.test-support.ts";
import { findHole } from "./battle-runtime.test-support.ts";
import type { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleSubject,
} from "./index.ts";

/**
 * Plays one transaction at a time, the way a host does, Reaction windows included.
 * Where no window opens, a new test takes `battle-play.test-support.ts`, which
 * also checks that the act is offered and that no question is dropped.
 */
export function battleTable(initial: BattleRuntimeSession) {
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  type Operation = Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["operation"];
  const attempt = (operation: Operation) =>
    submitToBattle(session, transaction, operation);
  const settle = (operation: Operation) => {
    const result = attempt(operation);
    if (result.tag !== "needsHoles")
      throw new Error(`Expected more holes, got ${JSON.stringify(result)}`);
    session = result.resolution.session;
    transaction = result.transaction;
    return result.resolution.envelope.frontier;
  };
  const end = (operation: Operation) => {
    const result = attempt(operation);
    if (result.tag !== "settled")
      throw new Error(`Expected the act to end, got ${result.tag}.`);
    session = result.session;
    transaction = null;
  };
  type Frontier = ReturnType<typeof settle>;
  return {
    state: () => session.state,
    answer: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      settle({ kind: "ordinarySubject", subject, fills }),
    /** The answer that ends the act: the battle asks nothing more. */
    finish: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      end({ kind: "ordinarySubject", subject, fills }),
    /** The decision that ends the act. */
    finishDecision: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => end({ kind: "interruptDecision", fill }),
    decide: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => settle({ kind: "interruptDecision", fill }),
    /** What the answer would do, which leaves the battle where it was. */
    tryAnswer: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      attempt({ kind: "ordinarySubject", subject, fills }),
    /** Why the table refuses a decision, which leaves the battle where it was. */
    refusal: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => {
      const result = attempt({ kind: "interruptDecision", fill });
      if (result.tag !== "invalid")
        throw new Error(`Expected a refusal, got ${result.tag}.`);
      return result.resolution.message;
    },
    hole: <Kind extends BattleHole["kind"]>(frontier: Frontier, kind: Kind) => {
      if (frontier.kind !== "holes")
        throw new Error(`Expected holes, got ${frontier.kind}.`);
      return findHole(frontier.holes, kind);
    },
  };
}
