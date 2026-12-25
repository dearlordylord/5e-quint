// A creature that succeeds on a save without rolling can still choose to fail
// it (SRD 5.2.1 "Saving Throws"; ASSUMPTIONS A153). The battle takes no such
// failure from a creature that the caster's own feature protects (A164). The
// ChatGPT surface gives the sentence for the open hole; the regular surface
// gives all of them in the description of `fill`.

const SUCCESS =
  "give its outcome succeeded true and withoutRoll true, with no d20TestRoll";
const FAILURE =
  "give succeeded false and withoutRoll true, with no d20TestRoll";
const PROTECTED =
  "A creature that the caster's Careful Spell or Sculpt Spells protects in this act must succeed.";
const SLEEP_EXEMPTION =
  "If it does not sleep or has Immunity to the Exhaustion condition, omit it from outcomes.";

export const AUTOMATIC_SAVE_SUCCESS_INSTRUCTION = `Each target in targetAutomaticSuccesses succeeds on this saving throw without rolling: ${SUCCESS}. ${PROTECTED} Whoever plays any other such target can choose to fail: for that failure, ${FAILURE}.`;

export const AUTOMATIC_SLEEP_SAVE_SUCCESS_INSTRUCTION = `Each selected creature listed in targetAutomaticSuccesses succeeds without rolling. Keep it in affectedTargetIds. ${SLEEP_EXEMPTION} Otherwise ${SUCCESS}. ${PROTECTED} Whoever plays any other such creature can choose to fail: for that failure, ${FAILURE}.`;

export const AUTOMATIC_WARD_SAVE_SUCCESS_INSTRUCTION = `The creature in triggeringCombatantId succeeds on this saving throw without rolling: ${SUCCESS}. Whoever plays it can choose to fail: for that failure, ${FAILURE}, and its failedOutcome.`;

export const AUTOMATIC_SUCCESS_FILL_INSTRUCTION = `A savingThrowOutcome hole can list targets in targetAutomaticSuccesses. A targetingSaveInterdictionOutcome hole can have automaticSuccess true for its triggeringCombatantId. Such a creature succeeds on the saving throw without rolling: ${SUCCESS}. ${PROTECTED} Whoever plays any other such creature can choose to fail: for that failure, ${FAILURE}, and failedOutcome for the save against a ward. In a stagedConditionAreaMembership area, keep a listed creature in affectedTargetIds. ${SLEEP_EXEMPTION}`;
