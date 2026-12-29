import type { DamageRelationshipApplicationResolution } from "../battle-reducer/damage-relationship-decisions.ts";
import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";

export type DamageApplicationRequest = {
  readonly kind: "applyDamage";
  readonly sourceLabel: string;
  readonly sourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly amount: number;
};

export type CandidateAttackRequest =
  | { readonly kind: "read"; readonly query: (state: BattleState) => unknown }
  | { readonly kind: "return"; readonly result: BattleResolutionResult }
  | DamageApplicationRequest;

export function executeCandidateAttack(
  program: Generator<CandidateAttackRequest, BattleResolutionResult, unknown>,
  state: BattleState,
  applyDamage: (
    request: DamageApplicationRequest,
  ) => DamageRelationshipApplicationResolution,
): BattleResolutionResult {
  let step = program.next();
  while (!step.done) {
    const request = step.value;
    if (request.kind === "return") return request.result;
    step = program.next(
      request.kind === "read" ? request.query(state) : applyDamage(request),
    );
  }
  return step.value;
}
