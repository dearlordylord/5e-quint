import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { AcceptedOrdinaryAttack } from "./battle-reducer/attack-main.ts";
import type { ResumeInterruptContinuation } from "./battle-reducer/interrupt-lifecycle.ts";
import { resolveOrderedHit } from "./ordered-hit.ts";

type Defense = { readonly receive: (state: BattleState) => void };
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

function procedure(attack: AcceptedOrdinaryAttack) {
  let state = attack.state;
  return resolveOrderedHit<Defense, AcceptedOrdinaryAttack["roll"], Outcome>({
    roll: function* () {
      return attack.roll;
    },
    wouldHit: function* () {
      return attack.wouldHit(state);
    },
    defend: function* () {
      yield {
        receive: (returned) => {
          state = returned;
        },
      };
    },
    miss: function* () {
      return { state, hit: false };
    },
    items: function* () {
      return [];
    },
    order: function* () {
      return [];
    },
    finish: function* () {
      return { state, hit: true };
    },
  });
}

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
  const program = procedure(attack);
  const next = program.next();
  if (next.done) return finish(next.value, fills);
  const defense = attack.defend(attack.state);
  if (defense === null) {
    next.value.receive(attack.state);
    const done = program.next();
    if (!done.done)
      throw new Error("The attack opened another defense request.");
    return finish(done.value, fills);
  }
  const waiting: OrdinaryAttackExecution = {
    answer: () => {
      throw new Error("The attack still awaits its defense return.");
    },
    returnFromInterrupt: (returned) => {
      // Recreate the pure Core requests so answer-admission probes cannot advance a saved generator.
      const resumed = procedure(attack);
      const request = resumed.next();
      if (request.done)
        throw new Error("The accepted attack no longer requests defense.");
      request.value.receive(returned.state);
      const done = resumed.next();
      if (!done.done)
        throw new Error("The attack opened another defense request.");
      return finish(done.value, fills);
    },
  };
  return questions(defense, waiting);
}
