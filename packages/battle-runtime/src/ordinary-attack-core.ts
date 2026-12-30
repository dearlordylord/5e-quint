import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { AcceptedOrdinaryAttack } from "./battle-reducer/attack-main.ts";
import type { ResumeInterruptContinuation } from "./battle-reducer/interrupt-lifecycle.ts";

type Outcome = { readonly state: BattleState; readonly hit: boolean };
export type OrdinaryAttackExecution = {
  readonly answer: (fills: readonly BattleFill[]) => BattleResolutionResult;
  readonly returnFromInterrupt?: ResumeInterruptContinuation;
};

const execution = Symbol("ordinaryAttackExecution");
type ExecutedResult = BattleResolutionResult & {
  readonly [execution]?: OrdinaryAttackExecution;
};

export function ordinaryAttackExecutionOf(
  result: object,
): OrdinaryAttackExecution | undefined {
  return (result as ExecutedResult)[execution];
}

export function carryOrdinaryAttackExecution<T extends object>(
  source: object,
  target: T,
): T {
  const owned = ordinaryAttackExecutionOf(source);
  return owned === undefined ? target : { ...target, [execution]: owned };
}

export function withoutOrdinaryAttackExecution<T extends object>(result: T): T {
  if (!(execution in result)) return result;
  const published = { ...result };
  Reflect.deleteProperty(published, execution);
  return published;
}

function questions(
  result: BattleResolutionResult,
  owned: OrdinaryAttackExecution,
): BattleResolutionResult {
  if (result.tag !== "needsHoles") return result;
  const pending: ExecutedResult = {
    ...result,
    [execution]: Object.freeze(owned),
  };
  return pending;
}

// The isolated native comparator keeps the frozen D2 call and restore contract.
export function startOrdinaryAttackCore(
  attack: AcceptedOrdinaryAttack,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const finish = ({ state, hit }: Outcome, answers: readonly BattleFill[]) => {
    const owned: OrdinaryAttackExecution = {
      answer: (next) => questions(attack.finish(state, next, hit), owned),
    };
    return questions(attack.finish(state, answers, hit), owned);
  };
  if (!attack.wouldHit(attack.state))
    return finish({ state: attack.state, hit: false }, fills);
  const defense = attack.defend(attack.state);
  if (defense === null)
    return finish(
      { state: attack.state, hit: attack.wouldHit(attack.state) },
      fills,
    );
  const waiting: OrdinaryAttackExecution = {
    answer: () => {
      throw new Error("The attack still awaits its defense return.");
    },
    returnFromInterrupt: (returned) => {
      return finish(
        { state: returned.state, hit: attack.wouldHit(returned.state) },
        fills,
      );
    },
  };
  return questions(defense, waiting);
}
