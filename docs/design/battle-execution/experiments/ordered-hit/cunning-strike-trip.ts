import { yesNo } from "./core";
import type { Rules } from "./core";
import { proneOnFailedSave } from "./rules";

export function cunningStrikeTrip(
  poolGrant: symbol,
  facts: { holder: string; dc: number; targetIsLargeOrSmaller: boolean },
): Rules {
  return {
    damageDieCost: {
      poolGrant,
      count: 1,
      *choose(hit) {
        const { id } = hit.attack;
        if (!facts.targetIsLargeOrSmaller || !(yield* yesNo(`${id} Trip?`)))
          return;
        return function* () {
          yield* proneOnFailedSave(
            hit,
            `Trip Dexterity DC ${facts.dc}`,
            facts.holder,
          );
        };
      },
    },
  };
}
