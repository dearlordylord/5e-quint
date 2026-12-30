// Checked by tsc only. Each marked use must fail to compile. The last three do
// compile and are the ones a reviewer has to catch.
import { resolveAttack, set } from "../attack";
import type { Attack, Rules } from "../attack";
import { yesNo } from "../../ordered-hit/core";

const dice = { count: 1, sides: 6 };

export const refused: readonly Rules[] = [
  {
    // @ts-expect-error An answer cannot ask. Only an effect can.
    hit: () => () => yesNo("swing Shield?"),
  },
  {
    // @ts-expect-error A cost needs a creature that can decline it.
    miss: () => () => ({ name: "Free", cost: ["reaction"], *effect() {} }),
  },
  {
    // @ts-expect-error A miss has no damage roll to join.
    miss: () => () => ({ name: "Rider", damage: { adds: dice } }),
  },
  {
    // @ts-expect-error Nobody can be asked when a spell ends by itself.
    did: () => () => ({ name: "Ward", may: "target", *effect() {} }),
  },
  {
    // @ts-expect-error Hit Points change only through damage and healing.
    hit: () => () => set("target", { hp: 0 }),
  },
];

export const accepted = (attack: Attack): readonly Rules[] => [
  {
    // An old value: Shield of a creature whose AC changed since the question.
    contest:
      () =>
      ({ creatures }) => {
        const { ac } = creatures.target;
        return {
          name: "Stale Shield",
          may: "target",
          *effect() {
            yield* set("target", { ac: ac + 5 });
          },
        };
      },
  },
  {
    // An extra attack hidden in an effect. Core cannot keep it after damage.
    hit: () => () => ({
      name: "Early Cleave",
      may: "striker",
      *effect() {
        yield* resolveAttack(attack);
      },
    }),
  },
  {
    // A question inside the effect of something that must happen.
    miss: () => () => ({
      name: "Graze",
      *effect() {
        yield* yesNo("swing Graze?");
      },
    }),
  },
];
