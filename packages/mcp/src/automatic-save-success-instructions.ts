// A creature that succeeds on a save without rolling can still choose to fail
// it (SRD 5.2.1 "Saving Throws"; ASSUMPTIONS A153). Both surfaces say so.

/** A save's targets in targetAutomaticSuccesses. */
export const AUTOMATIC_SAVE_SUCCESS_INSTRUCTION =
  "Each target in targetAutomaticSuccesses succeeds on this saving throw without rolling, unless its player chooses to fail. Give its outcome succeeded true and withoutRoll true, with no d20TestRoll. For a failure its player chooses, give succeeded false and withoutRoll true, with no d20TestRoll.";

/** The selected creatures of Sleep's area in targetAutomaticSuccesses. */
export const AUTOMATIC_SLEEP_SAVE_SUCCESS_INSTRUCTION =
  "Each selected creature listed in targetAutomaticSuccesses succeeds without rolling. Keep it in affectedTargetIds. If it does not sleep or has Immunity to the Exhaustion condition, omit it from outcomes. Otherwise give its outcome succeeded true and withoutRoll true, with no d20TestRoll, unless its player chooses to fail: then give succeeded false and withoutRoll true, with no d20TestRoll.";

/** The attacker's save against a ward such as Sanctuary, with automaticSuccess true. */
export const AUTOMATIC_WARD_SAVE_SUCCESS_INSTRUCTION =
  "The creature in triggeringCombatantId succeeds on this saving throw without rolling, unless its player chooses to fail. Give succeeded true and withoutRoll true, with no d20TestRoll. For a failure its player chooses, give succeeded false and withoutRoll true, with no d20TestRoll, and its failedOutcome.";

/** What the regular surface says in the description of `fill`. */
export const AUTOMATIC_SUCCESS_FILL_INSTRUCTION =
  "When a savingThrowOutcome hole lists a target in targetAutomaticSuccesses, or a targetingSaveInterdictionOutcome hole has automaticSuccess true for its triggeringCombatantId, that creature succeeds on the saving throw without rolling, unless its player chooses to fail. Give its outcome succeeded true and withoutRoll true, with no d20TestRoll. For a failure its player chooses, give succeeded false and withoutRoll true, with no d20TestRoll, and failedOutcome for a ward's save.";
