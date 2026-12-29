// How long a spell lasts whose Spell Slot decides both the time and whether it
// needs Concentration (Bestow Curse, Major Image).
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Match } from "effect";

import type { SpellSlotDurationExpiration } from "../../active-effect/types.ts";
import type { CombatantId } from "../../identity.ts";
import {
  isSpellCanonicalDurationValue,
  spellDurationChildCoordinates,
  spellDurationTicksFromCanonicalValue,
} from "./spell-mechanics-admission.ts";

/** One slot level's duration, before the caster's own identity joins it. */
type SlotDuration =
  | {
      readonly kind: "concentration" | "duration";
      readonly durationTicks: ElapsedTimeTicks;
    }
  | { readonly kind: "untilDispelled" };

const UNTIL_DISPELLED = canonicalStructuralKey({
  kind: "permanent",
  endsOn: ["dispel"],
});

/** What a duration of one slot level means, unless the battle can't run it. */
function slotDuration(
  duration: SpellMechanics["duration"],
): SlotDuration | undefined {
  if (canonicalStructuralKey(duration) === UNTIL_DISPELLED) {
    return { kind: "untilDispelled" };
  }
  if (spellDurationChildCoordinates(duration).length > 0) return undefined;
  if (duration.kind === "concentration") {
    return elapsingSlotDuration("concentration", duration.upTo);
  }
  return duration.kind === "timed"
    ? elapsingSlotDuration("duration", duration.value)
    : undefined;
}

function elapsingSlotDuration(
  kind: "concentration" | "duration",
  value: Parameters<typeof isSpellCanonicalDurationValue>[0],
): SlotDuration | undefined {
  return isSpellCanonicalDurationValue(value)
    ? { kind, durationTicks: spellDurationTicksFromCanonicalValue(value) }
    : undefined;
}

/** Whether the slot decides the duration, and the battle can run every tier. */
export function everySlotTierDurationIsSupported(
  duration: SpellMechanics["duration"],
): boolean {
  return (
    duration.kind === "slot_tiered" &&
    [duration.base, ...duration.tiers.map((tier) => tier.duration)].every(
      (tier) => slotDuration(tier) !== undefined,
    )
  );
}

/** When a casting whose slot gives it this duration ends. */
export function spellSlotDurationExpiration(
  duration: SpellMechanics["duration"],
  casterId: CombatantId,
): SpellSlotDurationExpiration | undefined {
  const lasting = slotDuration(duration);
  return lasting === undefined
    ? undefined
    : Match.value(lasting).pipe(
        Match.when({ kind: "concentration" }, ({ kind, durationTicks }) => ({
          kind,
          combatantId: casterId,
          durationTicks,
        })),
        Match.when({ kind: "duration" }, ({ kind, durationTicks }) => ({
          kind,
          durationTicks,
        })),
        Match.when({ kind: "untilDispelled" }, ({ kind }) => ({ kind })),
        Match.exhaustive,
      );
}
