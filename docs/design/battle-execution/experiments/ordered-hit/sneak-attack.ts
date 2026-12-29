import { apply, read, yesNo } from "./core";
import type { Rules } from "./core";

export function sneakAttack(poolGrant: symbol, diceCount: number): Rules {
  // Registered for a qualifying ranged weapon attack with Advantage.
  return {
    *damage(hit) {
      const { id } = hit.attack;
      const available = yield* read((world) => world.turn !== world.sneakUsed);
      if (!available || !(yield* yesNo(`${id} Sneak Attack?`))) return;
      return {
        source: {
          poolGrant,
          name: "Sneak Attack",
          dice: { count: diceCount, sides: 6 },
        },
        *afterDamage() {
          yield* apply((world) => [
            { ...world, sneakUsed: world.turn },
            undefined,
          ]);
        },
      };
    },
  };
}
