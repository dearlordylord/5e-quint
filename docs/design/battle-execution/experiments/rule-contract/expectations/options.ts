// Why each option of a choice is there, and why others that a reader may expect
// are not. Keyed by scene and choice. complete.ts holds it against the scenes.
import type { OptionReasons } from "./types";

export const options: Readonly<
  Record<string, Readonly<Record<string, OptionReasons>>>
> = {
  "nick-keeps-the-bonus-action": {
    "a1.nick": {
      offered: {
        attack: {
          by: "nick",
          so: "The Dagger is another Light weapon and has Nick.",
        },
        decline: {
          by: "lightExtraAttack",
          so: "The Rogue can make the extra attack. It need not.",
        },
      },
      absent: {
        "the extra attack as a Bonus Action": {
          by: "A105",
          so: "When Nick applies, only the Nick route is offered.",
        },
      },
    },
    "turn.bonusAction": {
      offered: {
        dash: { by: "cunningAction", so: "It has no condition." },
        disengage: { by: "cunningAction", so: "It has no condition." },
        sleightOfHand: {
          by: "sleightOfHand",
          so: "The Rogue is a Thief, and the goblin has a pouch within reach.",
        },
        useAnObject: {
          by: "useAnObject",
          so: "The Rogue is a Thief and carries a Bell.",
        },
        steadyAim: {
          by: "steadyAim",
          so: "The Rogue has not moved this turn. No attack is left to profit, but the rule asks for none.",
        },
        decline: {
          by: "bonusActionTiming",
          so: "The Rogue chooses whether and when.",
        },
      },
      absent: {
        hide: {
          by: "hide",
          so: "The Rogue stands in the open and the goblin sees it.",
        },
        "an extra attack of the Light property": {
          by: "A105",
          so: "The turn has one, and Nick has used it.",
        },
      },
    },
  },
};
