import type {
  BattleDamageResult,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import type {
  NonHitDamageHost,
  NonHitDamageRequest,
} from "./non-hit-damage.ts";

type Amount = BattleDamageResult["amount"];
type MoveDamageRequest = NonHitDamageRequest<CombatantId, Amount>;
export type MoveDamageHost = NonHitDamageHost<
  CombatantId,
  Amount,
  BattleState,
  BattleResolutionResult
>;
export type MoveDamageCallee = (
  request: MoveDamageRequest,
  host: MoveDamageHost,
) => { tag: "resolved"; result: BattleResolutionResult } | { tag: "rejected" };

export type MoveDamageDependencies = ReadonlyMap<string, MoveDamageCallee>;

export type MoveDamageDeployment = Readonly<{
  implementationId: string;
  dependencies: MoveDamageDependencies;
}>;
