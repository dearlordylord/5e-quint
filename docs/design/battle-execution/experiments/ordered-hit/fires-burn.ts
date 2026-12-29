import { read, update, yesNo } from "./core";
import type { Rules } from "./core";

export function firesBurn(poolGrant: symbol): Rules {
  // Registered on weapon attacks for the Goliath who chose this Giant Ancestry.
  return {
    *damage({ attack: { id, attacker } }) {
      const uses = yield* read(
        ({ creatures }) => creatures[attacker].fireBurnUses ?? 0,
      );
      if (uses <= 0 || !(yield* yesNo(`${id} Fire's Burn?`))) return;
      yield* update(attacker, (creature) => ({
        ...creature,
        fireBurnUses: uses - 1,
      }));
      return {
        source: {
          name: "Fire's Burn",
          poolGrant,
          dice: { count: 1, sides: 10 },
        },
      };
    },
  };
}
