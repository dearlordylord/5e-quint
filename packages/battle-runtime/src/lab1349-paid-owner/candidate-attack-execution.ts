import type { DamageRelationshipApplicationResolution } from "../battle-reducer/damage-relationship-decisions.ts";
import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  withCoreControl,
  type CoreAttackHitReturn,
  type NativeCoreReturn,
} from "../battle-core-wait.ts";
import { appendObjectOutcomeAccumulation } from "../battle-reducer/object-outcome-accumulation.ts";
import { continueWithObjectOutcomes } from "../battle-reducer/retained-object-outcomes.ts";
import type { RuleReactions } from "../battle-reducer/rule-reactions.ts";
import { optionalProperty } from "../optional-property.ts";

export type CandidateAttackDefenseReturn = {
  readonly native: NativeCoreReturn;
  readonly attackHit: CoreAttackHitReturn;
};

export type DamageApplicationRequest = {
  readonly kind: "applyDamage";
  readonly sourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly amount: number;
};

export type CandidateAttackRequest =
  | { readonly kind: "read"; readonly query: (state: BattleState) => unknown }
  | { readonly kind: "return"; readonly result: BattleResolutionResult }
  | {
      readonly kind: "awaitNativeWindow";
      readonly result: BattleResolutionResult;
    }
  | DamageApplicationRequest;

export function executeCandidateAttack(
  program: Generator<CandidateAttackRequest, BattleResolutionResult, unknown>,
  state: BattleState,
  applyDamage: (
    request: DamageApplicationRequest,
  ) => DamageRelationshipApplicationResolution,
  rules?: RuleReactions,
): BattleResolutionResult {
  function run(
    currentState: BattleState,
    step: ReturnType<typeof program.next>,
  ): BattleResolutionResult {
    while (!step.done) {
      const request = step.value;
      if (request.kind === "return") return request.result;
      if (request.kind === "read") {
        step = program.next(request.query(currentState));
        continue;
      }
      if (request.kind === "awaitNativeWindow") {
        const { result } = request;
        if (result.tag === "invalid") return result;
        if (result.tag === "needsHoles") {
          return withCoreControl(result, {
            kind: "corePause",
            pause: {
              ...optionalProperty("rules", rules),
              resume(native, attackHit) {
                if (attackHit === undefined)
                  return run(native.state, program.next(native));
                const returned: CandidateAttackDefenseReturn = {
                  native,
                  attackHit,
                };
                return continueWithObjectOutcomes(
                  run(native.state, program.next(returned)),
                  appendObjectOutcomeAccumulation(undefined, native),
                );
              },
            },
          });
        }
        currentState = result.state;
        step = program.next(result);
        continue;
      }
      const result = applyDamage(request);
      if (result.tag === "ok") currentState = result.state;
      step = program.next(result);
    }
    return step.value;
  }
  return run(state, program.next());
}
