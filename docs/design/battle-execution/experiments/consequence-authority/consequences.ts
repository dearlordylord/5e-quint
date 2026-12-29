import { applyDamage, read } from "../ordered-hit/core";
import type {
  DamageInput,
  Hit,
  Procedure,
  ResolveHitDamage,
} from "../ordered-hit/core";

type Application<Result> =
  | Readonly<{ kind: "applied"; result: Result }>
  | Readonly<{ kind: "alreadyApplied" }>;
type Response<Result> = (result: Result) => Procedure<unknown>;

function* applyAndRespond<Result>(
  apply: Procedure<Application<Result>>,
  responses: readonly Response<Result>[],
): Procedure<Application<Result>> {
  const application = yield* apply;
  if (application.kind === "applied") {
    for (const respond of responses) yield* respond(application.result);
  }
  return application;
}

type ProposedDamage = DamageInput & Readonly<{ hit?: Hit }>;
export type DamageResult = ProposedDamage & Readonly<{ loss: number }>;
export type DamageResponse = Response<DamageResult>;

// The fixture host supplies this binding. A Unit gets only the bound call.
export function bindFixtureDamage(
  occurrence: string,
  participants: Pick<DamageInput, "source" | "target">,
  responses: readonly DamageResponse[],
) {
  const { source, target } = participants;

  function* apply({
    source: proposedSource,
    target: proposedTarget,
    amount,
    hit,
  }: ProposedDamage): Procedure<Application<DamageResult>> {
    if (
      proposedSource !== source ||
      proposedTarget !== target ||
      (hit !== undefined &&
        (hit.attack.attacker !== source || hit.attack.target !== target))
    ) {
      throw new Error("Damage does not match the admitted participants.");
    }
    if (yield* read(({ losses }) => Object.hasOwn(losses, occurrence))) {
      return { kind: "alreadyApplied" };
    }
    const loss = yield* applyDamage({ id: occurrence, source, target, amount });
    const result = { source, target, amount, loss };
    return {
      kind: "applied",
      result: hit === undefined ? result : { ...result, hit },
    };
  }

  const hit: ResolveHitDamage = (damage, owed) =>
    applyAndRespond(apply(damage), [
      (result) => owed(result.loss),
      ...responses,
    ]);

  return {
    hit,
    damage: ({ source, target, amount }: DamageInput) =>
      applyAndRespond(apply({ source, target, amount }), responses),
  };
}
