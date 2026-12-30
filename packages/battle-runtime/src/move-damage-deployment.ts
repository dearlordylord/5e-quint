import { Result } from "effect";
import type { BattleDamageResult } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import type {
  NonHitDamageHost,
  NonHitDamageRequest,
} from "./non-hit-damage.ts";

type Amount = BattleDamageResult["amount"];
export type MoveDamageRequest = NonHitDamageRequest<CombatantId, Amount>;

/** Stands for something of the host's that a callee may pass on, not read. */
export class HeldByHost<Kind extends "state" | "result"> {
  readonly #kind: Kind;
  constructor(kind: Kind) {
    this.#kind = kind;
  }
}
export type MoveDamageAnswer = HeldByHost<"result">;
export type MoveDamageHost = NonHitDamageHost<
  CombatantId,
  Amount,
  HeldByHost<"state">,
  MoveDamageAnswer
>;
export type MoveDamageCallee = (
  request: MoveDamageRequest,
  host: MoveDamageHost,
) => { tag: "resolved"; result: MoveDamageAnswer } | { tag: "rejected" };

export type MoveDamageDependencies = ReadonlyMap<string, MoveDamageCallee>;

export type MoveDamageDeployment = Readonly<{
  implementationId: string;
  dependencies: MoveDamageDependencies;
}>;

type SelectedMoveDamage = Readonly<{
  implementationId: string;
  callee: MoveDamageCallee;
}>;

/**
 * Who applies the damage of a Move: this runtime, or the implementation that
 * the Move was admitted with. Every step that can apply such damage takes one.
 * Its private field and constructor leave `bind` as the only way to a selected
 * route, and a copy of a route is not a route.
 */
export class MoveDamageRoute {
  readonly #selected: SelectedMoveDamage | undefined;

  private constructor(selected: SelectedMoveDamage | undefined) {
    this.#selected = selected;
  }

  static readonly native = new MoveDamageRoute(undefined);

  /** The route of an implementation that a Move names, or the native one. */
  static bind(
    implementationId: string | undefined,
    dependencies: MoveDamageDependencies | undefined,
  ): Result.Result<MoveDamageRoute, string> {
    if (implementationId === undefined)
      return Result.succeed(MoveDamageRoute.native);
    const callee = dependencies?.get(implementationId);
    return callee === undefined
      ? Result.fail("The selected Move damage dependency is unavailable.")
      : Result.succeed(new MoveDamageRoute({ implementationId, callee }));
  }

  get selected(): SelectedMoveDamage | undefined {
    return this.#selected;
  }

  /** The deployment that gives a saved Move this route again. */
  get deployment(): MoveDamageDeployment | undefined {
    const selected = this.#selected;
    return selected === undefined
      ? undefined
      : {
          implementationId: selected.implementationId,
          dependencies: new Map([[selected.implementationId, selected.callee]]),
        };
  }

  /**
   * The route of one subject in the transaction of a Move. A Reaction to the
   * Move is not the Move: the movement it makes keeps the native damage.
   */
  of(subject: BattleSubject): MoveDamageRoute {
    return isOrdinaryMove(subject) ? this : MoveDamageRoute.native;
  }
}

export function isOrdinaryMove(subject: BattleSubject): boolean {
  return subject.tag === "runtimeCommand" && subject.command === "move";
}
