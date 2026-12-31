export type NonHitDamageRequest<Actor, Amount> = Readonly<{
  sourceId: Actor;
  targetId: Actor;
  amount: Amount;
}>;

export type AppliedNonHitDamage<Actor, Amount, State> = Readonly<{
  state: State;
  receipt: NonHitDamageRequest<Actor, Amount> & Readonly<{ hpLoss: Amount }>;
}>;

export type NonHitDamageHost<Actor, Amount, State, Result> = Readonly<{
  applyOnce: (
    request: NonHitDamageRequest<Actor, Amount>,
  ) => AppliedNonHitDamage<Actor, Amount, State> | undefined;
  withoutResponse: (
    applied: AppliedNonHitDamage<Actor, Amount, State>,
  ) => Result;
  respondToDamage: (
    applied: AppliedNonHitDamage<Actor, Amount, State>,
  ) => Result;
}>;

export function resolveNonHitDamage<
  Actor,
  Amount extends number,
  State,
  Result,
>(
  request: NonHitDamageRequest<Actor, Amount>,
  host: NonHitDamageHost<Actor, Amount, State, Result>,
): { tag: "resolved"; result: Result } | { tag: "rejected" } {
  const applied = host.applyOnce(request);
  if (applied === undefined) return { tag: "rejected" };
  return {
    tag: "resolved",
    result:
      applied.receipt.amount > 0
        ? host.respondToDamage(applied)
        : host.withoutResponse(applied),
  };
}
