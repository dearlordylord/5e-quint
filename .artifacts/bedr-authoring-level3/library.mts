import { Schema as S } from "effect";

const Pool = S.Struct({ source: S.String, faces: S.Literals([6, 8]) });
const Save = S.Struct({
  ability: S.Literals(["dex", "str"]),
  onFailure: S.Literals(["prone", "blinded"]),
});
const Part = S.Struct({
  pool: Pool,
  scope: S.Literals(["cast", "attack"]),
  options: S.Array(
    S.Literals(["acid", "cold", "fire", "lightning", "poison", "thunder"]),
  ),
});
const Offer = S.Struct({ from: Pool, cost: S.Number, after: S.Array(Save) });
const Plan = S.Struct({
  parts: S.Array(Part),
  before: S.Array(Offer),
  repeatOn: S.optional(Pool),
});
export type Plan = typeof Plan.Type;
export const decode = S.decodeUnknownSync(Plan, { onExcessProperty: "error" });
export function pool(source: string, faces: 6 | 8) {
  const ref = { source, faces };
  return {
    choose: (
      scope: typeof Part.Type.scope,
      ...options: typeof Part.Type.options
    ): typeof Part.Type => ({ pool: ref, scope, options }),
    pay: (
      cost: number,
      ...after: typeof Offer.Type.after
    ): typeof Offer.Type => ({ from: ref, cost, after }),
    repeatOnPair: () => ref,
  };
}
export function save(
  ability: typeof Save.Type.ability,
  onFailure: typeof Save.Type.onFailure,
) {
  return { ability, onFailure };
}
