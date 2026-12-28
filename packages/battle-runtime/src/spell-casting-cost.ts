import { Match } from "effect";
import type { SpellInvocationRef } from "./battle-subjects.ts";

/**
 * What one casting of a spell spends, in the tools' words. Nothing for a
 * casting without a cost, and for a Stat Block's.
 */
export function spellCastingCost(
  invocation: SpellInvocationRef,
): string | undefined {
  return Match.value(invocation).pipe(
    Match.when(
      { tag: "spellSlot" },
      ({ slotLevel, slotPool }) =>
        `Level ${slotLevel} ${slotPool === "pactMagic" ? "Pact Slot" : "Spell Slot"}`,
    ),
    Match.when(
      { tag: "spellAccessFreeCast" },
      () => "Free casting, no Spell Slot",
    ),
    Match.when(
      { tag: "heldItemCharges" },
      ({ castLevel }) => `Level ${castLevel} from the item's charges`,
    ),
    Match.orElse(() => undefined),
  );
}
