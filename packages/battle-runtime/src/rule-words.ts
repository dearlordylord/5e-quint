// The words of a published rule that Battle Runtime can carry today. A rule
// file with any other word does not decode, unless its publisher names the
// places that Runtime leaves out.
import { Schema } from "effect";

const Who = Schema.Literals(["me", "another", "anyone"]);
/** Whom a place of a pattern accepts. `me` has the rule. */
export type Who = typeof Who.Type;

const ArmorClassGift = Schema.Struct({
  kind: Schema.Literal("give"),
  effect: Schema.Struct({
    kind: Schema.Literal("modify_ac"),
    bonus: Schema.Int,
  }),
});
const Begin = Schema.Struct({
  kind: Schema.Literal("begin"),
  on: Schema.Literal("me"),
  lasts: Schema.Struct({
    kind: Schema.Literal("until_start_of_next_turn"),
    of: Schema.Literal("me"),
  }),
  statements: Schema.NonEmptyArray(ArmorClassGift),
});
const Answer = Schema.Struct({
  kind: Schema.Literal("before"),
  event: Schema.Struct({
    kind: Schema.Literal("attack_hit"),
    attacker: Who,
    target: Who,
    weapon: Schema.Literal("any"),
  }),
  may: Schema.Struct({
    by: Schema.Literal("me"),
    pay: Schema.Tuple([Schema.Literal("reaction"), Schema.Literal("casting")]),
  }),
  do: Schema.NonEmptyArray(Begin),
});
const RuleSchema = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  srd: Schema.NonEmptyArray(
    Schema.Struct({ at: Schema.String, quote: Schema.String }),
  ),
  omits: Schema.Array(Schema.String),
  spell: Schema.Struct({
    level: Schema.Int,
    time: Schema.Literal("reaction"),
  }),
  // One answer, because Runtime names a chosen Reaction by its procedure alone.
  statements: Schema.Tuple([Answer]),
});
export type Rule = typeof RuleSchema.Type;
export type RuleGift = typeof ArmorClassGift.Type;

const decode = Schema.decodeUnknownSync(RuleSchema, {
  onExcessProperty: "error",
});

/** The document without the array items at these places. */
function leavingOut(
  document: unknown,
  places: readonly string[],
  at = "",
): unknown {
  if (Array.isArray(document))
    return document.flatMap((item: unknown, index) =>
      places.includes(`${at}/${index}`)
        ? []
        : [leavingOut(item, places, `${at}/${index}`)],
    );
  if (typeof document !== "object" || document === null) return document;
  return Object.fromEntries(
    Object.entries(document).map(([key, value]) => [
      key,
      leavingOut(value, places, `${at}/${key}`),
    ]),
  );
}

/**
 * The rule in a file, without the places that Runtime can't carry. Each of them
 * must be named, and must really be a place that does not decode.
 */
export function publishedRule(
  document: unknown,
  leftOut: readonly string[] = [],
): Rule {
  const rule = decode(leavingOut(document, leftOut));
  for (const place of leftOut) {
    const others = leftOut.filter((one) => one !== place);
    if (Schema.is(RuleSchema)(leavingOut(document, others)))
      throw new Error(`Runtime can carry ${rule.name} ${place}.`);
  }
  return rule;
}
