// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// What every source that adds a die to a D20 Test checks on one decision: it
// answers an offer only on a roll its offer window covers (one that stands
// failed, or any roll), the roller's cost must allow it, and the number added
// must be a face of the source's die.

import type { DamageDieSize } from "@dnd/shared/types";
import { Match } from "effect";

import type { D20TestAddedDieOfferWindow } from "../unit-feature-execution-constants.ts";
import {
  d20TestUnavailableDecisionIssue,
  type D20TestSpendUnavailability,
} from "./d20-test-source-spend.ts";

/** What one source says when it refuses a decision. */
export type D20TestAddedDieMessages = {
  /** The roller has no cost to pay, or none left. */
  readonly unavailable: string;
  /** The roll as it stands is outside the source's offer window. */
  readonly notFailed: string;
  /** The number added is not a face of the die. */
  readonly dieRoll: string;
};

/**
 * Where a source that adds a die stands for one roll: the roller can add the
 * die, of this size, because it can pay or because this roll took the source
 * before a replay; or it cannot. Either way the source is offered on the
 * rolls its offer window covers, which a decline on a replay is checked
 * against.
 */
export type D20TestAddedDieSourceForRoll =
  | {
      readonly availability: "available";
      readonly dieSize: DamageDieSize;
      readonly offeredOn: D20TestAddedDieOfferWindow;
    }
  | {
      readonly availability: D20TestSpendUnavailability;
      readonly offeredOn: D20TestAddedDieOfferWindow;
    };

/**
 * Whether a roll as it stands is in a source's offer window: any roll, or
 * only one that stands failed.
 */
export function inOfferWindow(
  offeredOn: D20TestAddedDieOfferWindow,
  standsFailed: boolean,
): boolean {
  return Match.value(offeredOn).pipe(
    Match.when("failedD20Test", () => standsFailed),
    Match.when("anyD20Test", () => true),
    Match.exhaustive,
  );
}

/**
 * The issue with one added-die decision on a D20 Test as it stands, if any.
 * A source the roller never could pay for is refused first, as it offers
 * nothing. A roll outside the source's offer window answers no offer, so any
 * decision there, a decline too, is refused. In the window, a decline stands
 * when another roll of the subject spent what the roller had, since the
 * roller once had the choice.
 */
export function d20TestAddedDieDecisionIssue(input: {
  readonly source: D20TestAddedDieSourceForRoll;
  readonly standsFailed: boolean;
  readonly decision:
    | { readonly kind: "decline" }
    | { readonly kind: "addDie"; readonly dieRoll: number };
  readonly messages: D20TestAddedDieMessages;
}): string | null {
  const source = input.source;
  if (source.availability === "unavailable") return input.messages.unavailable;
  if (!inOfferWindow(source.offeredOn, input.standsFailed))
    return input.messages.notFailed;
  if (source.availability !== "available")
    return d20TestUnavailableDecisionIssue({
      availability: source.availability,
      decision: input.decision,
      unavailableMessage: input.messages.unavailable,
    });
  if (input.decision.kind === "decline") return null;
  const face = input.decision.dieRoll;
  return Number.isInteger(face) && face >= 1 && face <= source.dieSize
    ? null
    : input.messages.dieRoll;
}

/**
 * Whether a source is offered on the test as it stands: the roller can add
 * the die, and the roll is in the source's offer window.
 */
export function d20TestAddedDieOffered(input: {
  readonly source: D20TestAddedDieSourceForRoll;
  readonly standsFailed: boolean;
}): boolean {
  return (
    input.source.availability === "available" &&
    inOfferWindow(input.source.offeredOn, input.standsFailed)
  );
}
