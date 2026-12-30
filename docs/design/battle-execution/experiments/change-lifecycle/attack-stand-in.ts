// The least attack that lets the frozen sets run. The attack side is another
// worker's design (experiments/attack-lifecycle) and replaces this file. It
// calls the same Battle Runtime function as ordered-hit/core.ts.
import { resolveOrderedHit } from "../../../../../packages/battle-runtime/src/ordered-hit";
import {
  armorClass,
  begin,
  damage,
  effectsOn,
  isUnconscious,
  offerReaction,
  read,
  roll,
  rollDamage,
  spend,
  yesNo,
} from "./core";
import type { Damage, DamageType, Id, Procedure, World } from "./core";
import { shield } from "./rules";

type StepOf<P> =
  P extends Generator<infer Step, unknown, unknown> ? Step : never;
export type Strike = Readonly<{
  id: string;
  attacker: Id;
  target: Id;
  weapon: readonly [name: string, count: number, sides: number];
  type?: DamageType;
  bonus?: number;
  flat?: number;
  within5Feet?: boolean;
  shields?: boolean;
  instead?: Exclude<Damage["instead"], undefined>;
  then?: Exclude<Damage["then"], undefined>;
  rider?: Readonly<{ name: string; resolve: () => Procedure<void> }>;
}>;

const isRestrained = (world: World, id: Id) =>
  effectsOn(world, id).some(
    ({ rule }) =>
      typeof rule.gives === "object" && rule.gives.condition === "restrained",
  );

export function* strike({
  id,
  attacker,
  target,
  weapon: [name, count, sides],
  type = "slashing",
  bonus = 7,
  flat = 3,
  within5Feet = true,
  shields = false,
  instead,
  then,
  rider,
}: Strike): Procedure<void> {
  const mode = yield* read((world) => {
    const prone = !!world.creatures[target].prone;
    const advantage =
      isUnconscious(world, target) ||
      isRestrained(world, target) ||
      (prone && within5Feet);
    const disadvantage =
      isRestrained(world, attacker) || (prone && !within5Feet);
    if (advantage === disadvantage) return "normal";
    return advantage ? "advantage" : "disadvantage";
  });
  type Rolled = Readonly<{ total: number; natural: number }>;
  yield* resolveOrderedHit<StepOf<Procedure<void>>, Rolled, void>({
    *roll() {
      const dice = yield* roll(
        `${id} attack${mode === "normal" ? "" : ` (${mode})`}`,
        { count: mode === "normal" ? 1 : 2, sides: 20 },
      );
      const natural =
        mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
      return { natural, total: natural + bonus };
    },
    *wouldHit({ total }) {
      return yield* read((world) => total >= armorClass(world, target));
    },
    *defend() {
      if (!shields) return;
      yield* offerReaction(target, `${id} Shield?`, function* () {
        yield* spend(target, "slot");
        yield* begin(shield, {
          by: target,
          on: target,
          until: { edge: "start", turnOf: target },
        });
      });
    },
    *miss() {},
    *items({ natural }) {
      const critical = yield* read(
        (world) =>
          natural === 20 || (within5Feet && isUnconscious(world, target)),
      );
      return [
        {
          name: "damage",
          *resolve() {
            const rolled = yield* rollDamage(
              attacker,
              id,
              `${id} damage ${name}`,
              { count: critical ? 2 * count : count, sides },
            );
            yield* damage({
              label: id,
              source: attacker,
              target,
              dealt: { [type]: rolled + flat },
              critical,
              ...(instead && { instead }),
              ...(then && { then }),
            });
          },
        },
        ...(rider ? [rider] : []),
      ];
    },
    *order() {
      return (yield* yesNo(`${id} damage first?`)) ? [0, 1] : [1, 0];
    },
    *finish() {},
  });
}
