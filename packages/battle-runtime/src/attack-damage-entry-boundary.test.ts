import { afterEach, beforeEach, expect, vi } from "vitest";
import * as damageEvents from "./battle-reducer/attack-damage-events.ts";
import { goblinId } from "./battle-runtime.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
// Reuse the exact two existing scenes and their independent expectations.
import "./orb-elementals-dodge.mbt.test.ts";
import "./battle-runtime-uncanny-dodge-and-damage-reductions.test.ts";

const boundReduction =
  damageEvents.attackDamageEventForTargetAfterPendingReductions;
const amount = damageEvents.attackDamageEventAmountBeforeTargetAdjustments;
const takenByTarget = damageEvents.attackDamageEventTakenByTarget;
type ReductionInput = Parameters<typeof boundReduction>;
const accepted = new Map<
  ReductionInput[2],
  { event: ReductionInput[0]; reductions: ReductionInput[1] }
>();
let observedReduction = false;
let observedTarget = false;
afterEach(() => {
  expect(observedReduction).toBe(true);
  expect(observedTarget).toBe(true);
});

beforeEach(() => {
  accepted.clear();
  observedReduction = false;
  observedTarget = false;
  vi.spyOn(
    damageEvents,
    "attackDamageEventForTargetAfterPendingReductions",
  ).mockImplementation((event, reductions, recipientId) => {
    const admitted = reductions.filter(
      ({ reactorId }) => reactorId === recipientId,
    );
    accepted.delete(recipientId);
    if (admitted.length > 0) {
      observedReduction = true;
      accepted.set(recipientId, { event, reductions: admitted });
      const otherRecipient =
        recipientId === spellTargetId ? spellCasterId : goblinId;
      const once = damageEvents.attackDamageEventAfterPendingReductions(
        event,
        admitted,
      );
      const other = boundReduction(event, admitted, otherRecipient);
      // The public event -> event API accepts an already reduced event.
      const twice = boundReduction(once, admitted, recipientId);
      expect(amount(once)).toBe(
        amount(boundReduction(event, admitted, recipientId)),
      );
      expect(amount(once)).toBeLessThan(amount(event));
      expect(amount(other)).toBe(amount(event));
      expect(amount(twice)).toBeLessThan(amount(once));
      console.info("J raw API boundary on accepted reductions", {
        recipientId,
        otherRecipient,
        incoming: Number(amount(event)),
        once: Number(amount(once)),
        foreignRecipient: Number(amount(other)),
        twice: Number(amount(twice)),
      });
    }
    // The probes are pure values. The real game receives the original result.
    return boundReduction(event, reductions, recipientId);
  });
  vi.spyOn(damageEvents, "attackDamageEventTakenByTarget").mockImplementation(
    (state, target, event) => {
      const raw = accepted.get(target.combatantId);
      const correct = takenByTarget(state, target, event);
      if (raw !== undefined) {
        observedTarget = true;
        // Both bypasses are well-typed calls of the actual production APIs.
        const skipped = takenByTarget(state, target, raw.event);
        const twiceEvent = boundReduction(
          damageEvents.attackDamageEventAfterPendingReductions(
            raw.event,
            raw.reductions,
          ),
          raw.reductions,
          target.combatantId,
        );
        const repeated = takenByTarget(state, target, twiceEvent);
        expect(skipped.damageAmount).toBeGreaterThan(correct.damageAmount);
        expect(repeated.damageAmount).toBeLessThan(correct.damageAmount);
        console.info("J target calculation permits omission and repetition", {
          recipientId: target.combatantId,
          correct: Number(correct.damageAmount),
          skipped: Number(skipped.damageAmount),
          repeated: Number(repeated.damageAmount),
        });
      }
      return correct;
    },
  );
});
