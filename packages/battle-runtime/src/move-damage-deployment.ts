import { Result } from "effect";
import type {
  BattleDamageResult,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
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

const boundRoute: unique symbol = Symbol("boundRoute");

/**
 * Who applies the damage of a Move: this runtime, or the implementation that
 * the Move was admitted with. Every step that can apply such damage takes one,
 * and only this module builds them, so that no step can lose the choice.
 */
export type MoveDamageRoute = (
  | Readonly<{ tag: "native" }>
  | Readonly<{
      tag: "selected";
      implementationId: string;
      callee: MoveDamageCallee;
    }>
) & { readonly [boundRoute]: true };

export type SelectedMoveDamageRoute = Extract<
  MoveDamageRoute,
  { readonly tag: "selected" }
>;

export const NATIVE_MOVE_DAMAGE: MoveDamageRoute = {
  tag: "native",
  [boundRoute]: true,
};

/** The route of an implementation that a Move names, or the native one. */
export function bindMoveDamageRoute(
  implementationId: string | undefined,
  dependencies: MoveDamageDependencies | undefined,
): Result.Result<MoveDamageRoute, string> {
  if (implementationId === undefined) return Result.succeed(NATIVE_MOVE_DAMAGE);
  const callee = dependencies?.get(implementationId);
  return callee === undefined
    ? Result.fail("The selected Move damage dependency is unavailable.")
    : Result.succeed({
        tag: "selected",
        implementationId,
        callee,
        [boundRoute]: true,
      });
}

/** The deployment that gives a saved Move its route again. */
export function moveDamageDeploymentOf(
  route: MoveDamageRoute,
): MoveDamageDeployment | undefined {
  return route.tag === "native"
    ? undefined
    : {
        implementationId: route.implementationId,
        dependencies: new Map([[route.implementationId, route.callee]]),
      };
}

export function isOrdinaryMove(subject: BattleSubject): boolean {
  return subject.tag === "runtimeCommand" && subject.command === "move";
}

/**
 * The route of one subject in the transaction of a Move. A Reaction to the Move
 * is not the Move: the movement it makes keeps the native damage.
 */
export function moveDamageRouteOf(
  subject: BattleSubject,
  pinned: MoveDamageRoute,
): MoveDamageRoute {
  return isOrdinaryMove(subject) ? pinned : NATIVE_MOVE_DAMAGE;
}
