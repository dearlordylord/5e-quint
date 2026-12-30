// Why each option of a choice is there, and why others that a reader may expect
// are not. Keyed by scene and choice. complete.ts holds it against the scenes.
import type { OptionReasons } from "./types";

/** The Tiefling's own casting of Hellish Rebuke, in every order. */
const tieflingRebuke: OptionReasons = {
  offered: {
    hellishRebuke: {
      by: "hellishRebukeTrigger",
      so: "It took damage from an attacker it sees 5 feet away, has its Reaction and has not used the legacy's casting.",
    },
    decline: { by: "hellishRebukeTrigger", so: "It can take the Reaction." },
  },
  absent: {
    "Hellish Rebuke from a spell slot": {
      by: "fiendishLegacySlots",
      so: "All its slots are spent.",
    },
  },
};
const saveOrReaction: OptionReasons = {
  offered: {
    concentrationSave: {
      by: "concentrationDamage",
      so: "The damage calls for it.",
    },
    reaction: {
      by: "hellishRebukeTrigger",
      so: "The same damage is its trigger.",
    },
  },
  absent: {
    "the second attack": {
      by: "reactionTiming",
      so: "The Reaction comes immediately after the damage, so the next attack cannot come between.",
    },
  },
};

export const options: Readonly<
  Record<string, Readonly<Record<string, OptionReasons>>>
> = {
  "save-first-hold-person": { "a1.rebuke": tieflingRebuke },
  "reaction-first-hold-person": { "a1.rebuke": tieflingRebuke },
  "save-first-bane": { "a1.rebuke": tieflingRebuke },
  "reaction-first-bane": { "a1.rebuke": tieflingRebuke },
  "attacker-orders-save-first-bane": {
    "a1.order": saveOrReaction,
    "a1.rebuke": tieflingRebuke,
  },
  "attacker-orders-reaction-first-bane": {
    "a1.order": saveOrReaction,
    "a1.rebuke": tieflingRebuke,
  },
  "great-weapon-savage-attacker": {
    "a1.savage": {
      offered: {
        twice: {
          by: "savageAttacker",
          so: "The Fighter hit with a weapon and has not used this on the turn.",
        },
        decline: { by: "savageAttacker", so: "The Fighter can roll twice." },
      },
      absent: {
        "Great Weapon Fighting": {
          by: "greatWeaponFighting",
          so: "No die has been rolled that could show a 1 or a 2.",
        },
      },
    },
    "a1.dice.second.floor": {
      offered: {
        "treat as 3": {
          by: "greatWeaponFighting",
          so: "The die shows a 1, and the Fighter holds the Greatsword with two hands.",
        },
        "leave at 1": {
          by: "greatWeaponFighting",
          so: "The Fighter can treat it as a 3. It need not.",
        },
      },
      absent: {
        "the 4 of the same roll": {
          by: "greatWeaponFighting",
          so: "Only a 1 or a 2 counts as a 3.",
        },
      },
    },
    "a1.which": {
      offered: {
        "first: 6": { by: "savageAttacker", so: "Either roll can be used." },
        "second: 7": {
          by: "savageAttacker",
          so: "Either roll can be used. The 1 in this one counts as 3.",
        },
      },
      absent: {
        "one die from each roll": {
          by: "savageAttacker",
          so: "The Fighter uses a roll, not single dice.",
        },
      },
    },
  },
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
