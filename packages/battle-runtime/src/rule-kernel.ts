// The laws of published rules, without a battle. Given a proposed event and who
// has which rule, this says who may answer and what their answer begins. It
// keeps nothing between two calls and knows no rule by name.
import type { Rule, RuleGift, Who } from "./rule-words.ts";

/** A creature that has a rule now. */
export type RuleInForce<Id> = { readonly rule: string; readonly on: Id };
export type ProposedHit<Id> = {
  readonly kind: "attack_hit";
  readonly attacker: Id;
  readonly target: Id;
};
/** What is true for a time, as values that the battle keeps as its own. */
export type RuleBegun<Id> = {
  readonly on: Id;
  readonly untilStartOfNextTurnOf: Id;
  readonly states: readonly RuleGift[];
};

export type RuleKernel = {
  /** Whether this rule is published, so that nothing else may decide for it. */
  readonly publishes: (rule: string) => boolean;
  /** What this creature's answer to the event begins, if the rule has one. */
  readonly answer: <Id>(
    event: ProposedHit<Id>,
    inForce: RuleInForce<Id>,
  ) => readonly RuleBegun<Id>[] | undefined;
};

export function ruleKernel(rules: readonly Rule[]): RuleKernel {
  const published = new Map(rules.map((rule) => [rule.id, rule]));
  if (published.size !== rules.length)
    throw new Error("A rule is published twice.");
  return {
    publishes: (rule) => published.has(rule),
    answer(event, { rule, on }) {
      const [clause] = published.get(rule)?.statements ?? [];
      if (
        clause === undefined ||
        clause.event.kind !== event.kind ||
        !accepts(clause.event.attacker, event.attacker, on) ||
        !accepts(clause.event.target, event.target, on)
      )
        return undefined;
      return clause.do.map(({ statements }) => ({
        on,
        untilStartOfNextTurnOf: on,
        states: statements,
      }));
    },
  };
}

function accepts<Id>(who: Who, id: Id, me: Id): boolean {
  return who === "anyone" || (who === "me") === (id === me);
}
