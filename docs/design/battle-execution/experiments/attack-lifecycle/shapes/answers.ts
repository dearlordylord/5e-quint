// Shape A. At each step of an attack Core tells every rule one fact and the
// rule answers with a value. The answer is a query, so it cannot ask, roll or
// change anything. Core decides who goes first, asks, collects the cost and
// only then runs the effect.
import type { Attack, Dice, Procedure, World } from "../../ordered-hit/core";
import type { Combatant } from "../../composition-series/mastery-and-miss/mechanics";

type Query<A> = (world: World) => A;
type AttackRoll = Readonly<{
  attack: Attack;
  natural: number;
  total: number;
  hits: boolean;
}>;
type Damage = Readonly<{ source: string; target: string; amount: number }>;

// `may` is the rule text's "you can" and names who decides.
// Without it the thing must happen.
type Terms = Readonly<{ name: string; may?: string; cost?: "reaction" }>;
type Use = Terms & Readonly<{ effect: () => Procedure<void> }>;
type DamageUse = Terms & Readonly<{ adds: Dice }>;
type AttackUse = Terms & Readonly<{ attack: Attack }>;

type Steps = {
  modifier: [Attack, Readonly<{ name: string; adds: Dice }>];
  contest: [AttackRoll, Use];
  hit: [AttackRoll, Use | DamageUse | AttackUse];
  miss: [AttackRoll, Use];
  damaged: [Damage, Use];
};
export type Rules = {
  readonly [Step in keyof Steps]?: (
    fact: Steps[Step][0],
  ) => Query<Steps[Step][1] | undefined>;
};

// "you deal an extra 1d6 Force damage to the target whenever you hit it with an
// attack roll" (spells.md#L3240). The question is put at the hit, once.
export const huntersMark: Rules = {
  hit:
    ({ attack: { attacker, target } }) =>
    ({ creatures }) => {
      const { concentration, mark }: Combatant = creatures[attacker];
      if (concentration !== "Hunter's Mark" || mark !== target) return;
      return { name: "Hunter's Mark", adds: { count: 1, sides: 6 } };
    },
};
