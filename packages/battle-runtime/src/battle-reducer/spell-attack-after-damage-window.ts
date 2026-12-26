import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  BattleAfterDamageEvent,
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  maybeOpenInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import type { BattleDeferredMarkedSecondaryDamage } from "./marked-secondary-damage.ts";

/** The reactions to a resolved spell attack's damage, or the resolved cast. */
export function openSpellAttackAfterDamageWindow(after: {
  readonly input: {
    readonly subject: BattleSubject;
    readonly handledInterruptTrigger?: BattleInterruptTrigger | undefined;
  };
  readonly state: BattleState;
  readonly primaryEvent: BattleAfterDamageEvent;
  readonly deferredMarkedSecondary:
    | BattleDeferredMarkedSecondaryDamage
    | undefined;
  /** The creatures the hit pushed (Repelling Blast). */
  readonly shovePushes: readonly BattleShovePushOutcome[];
}): BattleResolutionResult {
  const { input, state, primaryEvent, shovePushes } = after;
  // The sequence keeps the pushes for the result after a Reaction's window.
  if (after.deferredMarkedSecondary !== undefined || shovePushes.length > 0) {
    return openAfterDamageSequenceInterruptWindow({
      state,
      subject: input.subject,
      events: [primaryEvent],
      ...optionalProperty(
        "deferredMarkedSecondary",
        after.deferredMarkedSecondary,
      ),
      ...nonEmptyArrayProperty("shovePushesBeforeDamage", shovePushes),
      objectDamages: [],
      objectIgnitions: [],
      droppedObjects: [],
      handledInterruptTrigger: input.handledInterruptTrigger,
    });
  }
  return (
    maybeOpenInterruptWindow(
      state,
      {
        trigger: "afterDamage",
        ...primaryEvent,
        continuation: { kind: "resolved", subject: input.subject },
      },
      input.handledInterruptTrigger,
    ) ?? {
      tag: "resolved",
      state,
      snapshot: snapshotBattle(state),
    }
  );
}
