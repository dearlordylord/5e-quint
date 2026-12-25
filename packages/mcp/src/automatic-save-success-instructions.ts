// A creature that succeeds on a save without rolling can still choose to fail
// it (SRD 5.2.1 "Saving Throws"; ASSUMPTIONS A153, A164). The ChatGPT surface
// gives the sentence for the open hole; the regular surface gives all of them
// in the description of `fill`.

const ROLLS_NOTHING = "Neither answer has a d20TestRoll.";
const SUCCESS = "give its outcome succeeded true and withoutRoll true";
const FAILURE =
  "Whoever plays it can choose to fail: give succeeded false and withoutRoll true";
const SLEEP_EXEMPTION =
  "if it does not sleep or has Immunity to the Exhaustion condition, omit it from outcomes";

export const AUTOMATIC_SAVE_SUCCESS_INSTRUCTION = `Each target in targetAutomaticSuccesses succeeds on this saving throw without rolling: ${SUCCESS}. ${FAILURE}. ${ROLLS_NOTHING}`;

export const AUTOMATIC_SLEEP_SAVE_SUCCESS_INSTRUCTION = `Each selected creature listed in targetAutomaticSuccesses succeeds without rolling. Keep it in affectedTargetIds, and ${SLEEP_EXEMPTION}. Otherwise ${SUCCESS}. ${FAILURE}. ${ROLLS_NOTHING}`;

export const AUTOMATIC_WARD_SAVE_SUCCESS_INSTRUCTION = `The creature in triggeringCombatantId succeeds on this saving throw without rolling: ${SUCCESS}. ${FAILURE}, with its failedOutcome. ${ROLLS_NOTHING}`;

export const AUTOMATIC_SUCCESS_FILL_INSTRUCTION = `A creature in hole.targetAutomaticSuccesses, and the triggeringCombatantId of a hole with automaticSuccess true, succeeds on the saving throw without rolling: ${SUCCESS}. ${FAILURE}, with failedOutcome when the hole has automaticSuccess. ${ROLLS_NOTHING} In a stagedConditionAreaMembership area, keep a listed creature in affectedTargetIds, and ${SLEEP_EXEMPTION}.`;
