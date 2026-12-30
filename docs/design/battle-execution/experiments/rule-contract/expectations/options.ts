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

const eitherReaction: OptionReasons = {
  offered: {
    shield: {
      by: "shieldTrigger",
      so: "The Rogue is hit, has its Reaction and has not used Magic Initiate's casting.",
    },
    uncannyDodge: {
      by: "uncannyDodge",
      so: "The Rogue sees the attacker that hit it and has its Reaction.",
    },
    decline: { by: "uncannyDodge", so: "The Rogue can take a Reaction." },
  },
  absent: {
    "Shield from a spell slot": {
      by: "magicInitiate",
      so: "The feat allows it, but a Rogue has no slots.",
    },
    "both Reactions": {
      by: "reactionOnce",
      so: "The first one leaves none for the other.",
    },
  },
};
const graze: OptionReasons = {
  offered: {
    deal: {
      by: "graze",
      so: "The Greatsword's attack roll missed, and the Ranger can use its mastery.",
    },
    decline: { by: "graze", so: "The attacker can deal it. It need not." },
  },
  absent: {
    "another amount": {
      by: "grazeLimit",
      so: "Only a higher ability modifier raises it.",
    },
  },
};
const damageOrPush: OptionReasons = {
  offered: {
    damage: { by: "A88", so: "Attack damage is ordered like a hit use." },
    push: {
      by: "push",
      so: "The Warhammer hit, and the Rogue is not too large.",
    },
  },
  absent: {
    "a second target for Horde Breaker": {
      by: "A88",
      so: "Such an attack follows the damage, and nobody stands within 5 feet of the Rogue.",
    },
  },
};
const pushDistance: OptionReasons = {
  offered: {
    0: { by: "push", so: "The attacker can push. It need not." },
    5: { by: "gridSquares", so: "One square." },
    10: { by: "push", so: "Two squares, the most that the text allows." },
  },
  absent: {
    "a distance between two squares": {
      by: "gridSquares",
      so: "The fight is on a grid. Without one, 6 feet would already end the Bond.",
    },
  },
};
const turnEndOrder: OptionReasons = {
  offered: {
    holdPerson: {
      by: "holdPersonSave",
      so: "The Tough repeats the save at the end of its turn.",
    },
    flamingSphere: {
      by: "flamingSphere",
      so: "The Tough ends its turn within 5 feet of the sphere.",
    },
  },
  absent: {
    "both at once": {
      by: "simultaneous",
      so: "The person whose turn it is puts them in an order.",
    },
  },
};
const knockOut: OptionReasons = {
  offered: {
    "reduce to 0": {
      by: "knockOut",
      so: "The attacker can knock out. It need not.",
    },
    "knock out": {
      by: "knockOut",
      so: "A melee attack would reduce the target to 0 Hit Points.",
    },
  },
  absent: {
    "1 Hit Point without Unconscious": {
      by: "knockOut",
      so: "The two come together.",
    },
  },
};
const counterspell = (slots: string, sight: string): OptionReasons => ({
  offered: {
    counterspell: { by: "counterspellTrigger", so: sight },
    decline: { by: "counterspellTrigger", so: "It can take the Reaction." },
  },
  absent: {
    "Counterspell from another slot": { by: "counterspell", so: slots },
  },
});
const concentrationOrder: OptionReasons = {
  offered: {
    blesser: {
      by: "concentrationDamage",
      so: "It took damage and concentrates on Bless.",
    },
    holder: {
      by: "concentrationDamage",
      so: "It took damage and concentrates on Hold Person.",
    },
  },
  absent: {
    "both at once": {
      by: "simultaneous",
      so: "The person whose turn it is puts them in an order.",
    },
  },
};

export const options: Readonly<
  Record<string, Readonly<Record<string, OptionReasons>>>
> = {
  "shield-then-graze": { "a1.hit": eitherReaction, "a1.graze": graze },
  "uncanny-dodge": { "a1.hit": eitherReaction },
  "declined-then-sibling-attack": {
    "a1.hit": eitherReaction,
    "a2.hit": eitherReaction,
  },
  "share-breaks-concentration": { "a1.hit": eitherReaction },
  "share-drops-the-caster": {
    "a1.hit": eitherReaction,
    "a2.hit": eitherReaction,
  },
  "natural-20-with-shield": { "a1.hit": eitherReaction, "a2.graze": graze },
  "reaction-already-spent": { "a1.hit": eitherReaction },
  "reaction-returns-without-shield": {
    "a1.hit": eitherReaction,
    "a1.graze": graze,
    "a2.hit": {
      offered: {
        uncannyDodge: {
          by: "uncannyDodge",
          so: "The Reaction came back at the start of the Rogue's turn.",
        },
        decline: { by: "uncannyDodge", so: "The Rogue can take a Reaction." },
      },
      absent: {
        shield: {
          by: "magicInitiate",
          so: "Its one casting is spent until a Long Rest, and a Rogue has no slots.",
        },
      },
    },
  },
  "unseen-attacker": {
    "a1.hit": {
      offered: {
        shield: {
          by: "shieldTrigger",
          so: "It answers a hit, whether or not the Rogue sees the attacker, and Magic Initiate's casting needs no slot.",
        },
        decline: { by: "shieldTrigger", so: "The Rogue can take a Reaction." },
      },
      absent: {
        uncannyDodge: {
          by: "uncannyDodge",
          so: "The Rogue cannot see the attacker.",
        },
      },
    },
  },
  "push-before-damage": {
    "a1.hit": eitherReaction,
    "a1.order": damageOrPush,
    "a1.push": pushDistance,
  },
  "damage-before-push": {
    "a1.hit": eitherReaction,
    "a1.order": damageOrPush,
    "a1.push": pushDistance,
  },
  "dodge-then-push-before-damage": {
    "a1.hit": eitherReaction,
    "a1.order": damageOrPush,
    "a1.push": pushDistance,
  },
  "turn-end-hold-first": { "tough.turnEnd.order": turnEndOrder },
  "turn-end-sphere-first": { "tough.turnEnd.order": turnEndOrder },
  "temporary-hit-points": { "a1.hit": eitherReaction },
  "protected-creature-drops": {
    "a1.hit": eitherReaction,
    "a1.knockOut": knockOut,
  },
  "counterspell-on-counterspell": {
    "fireball.cast": counterspell(
      "A Wizard 5 has no slot above level 3, and one of level 3 is left.",
      "The Wizard sees the caster 50 feet away and has its Reaction.",
    ),
    "counterspell1.cast": counterspell(
      "A Wizard 5 has no slot above level 3, and one of level 3 is left.",
      "The rescuer sees the Wizard cast 50 feet away, and Counterspell has a Somatic component.",
    ),
  },
  "fireball-blesser-saves-first": { "fireball.order": concentrationOrder },
  "fireball-holder-saves-first": { "fireball.order": concentrationOrder },
  "fire-shield-outlives-its-caster": { "a1.knockOut": knockOut },
  "feather-fall-chooses-two": {
    "fall.featherFall": {
      offered: {
        featherFall: {
          by: "featherFallTrigger",
          so: "The Wizard sees creatures fall within 60 feet and has its Reaction.",
        },
        decline: { by: "featherFallTrigger", so: "It can take the Reaction." },
      },
      absent: {
        "Feather Fall from a higher slot": {
          by: "slotOfAnySize",
          so: "The slots of level 2 and 3 are spent.",
        },
      },
    },
    "featherFall.targets": {
      offered: Object.fromEntries(
        [
          "allyOne",
          "allyTwo",
          "goblinBoss",
          "allyOne, allyTwo",
          "allyOne, goblinBoss",
          "allyTwo, goblinBoss",
          "allyOne, allyTwo, goblinBoss",
        ].map((some) => [
          some,
          {
            by: "featherFall",
            so: "Up to five falling creatures, friend or foe.",
          },
        ]),
      ),
      absent: {
        nobody: {
          by: "oneOrMoreTargets",
          so: "Whoever wants no target declines the casting.",
        },
        wizard: {
          by: "featherFall",
          so: "It stands on the edge and is not falling.",
        },
      },
    },
  },
  "sanctuary-new-target": {
    "a1.newTarget": {
      offered: {
        cleric: {
          by: "sanctuary",
          so: "It is the only other creature within reach of the attacker.",
        },
        "lose the attack": {
          by: "sanctuary",
          so: "The text gives this choice.",
        },
      },
      absent: {
        rogue: {
          by: "sanctuary",
          so: "It is the warded target, not a new one.",
        },
      },
    },
  },
  "relentless-endurance-keeps-the-bond": {
    "a1.share.endurance": {
      offered: {
        "drop to 1": {
          by: "relentlessEndurance",
          so: "The share would reduce the Orc to 0 without killing it, and the trait is unused.",
        },
        decline: { by: "relentlessEndurance", so: "The Orc can. It need not." },
      },
      absent: {
        "a Reaction": {
          by: "wardingBondShare",
          so: "Nothing on the Cleric's sheet answers the share.",
        },
      },
    },
  },
  "rebuke-stops-the-second-attack": {
    "a1.rebuke": {
      offered: {
        hellishRebuke: {
          by: "hellishRebukeTrigger",
          so: "The Warlock took damage from a goblin it sees and has its Reaction and two level 1 slots.",
        },
        decline: {
          by: "hellishRebukeTrigger",
          so: "It can take the Reaction.",
        },
      },
      absent: {
        "Hellish Rebuke from a higher slot": {
          by: "slotOfAnySize",
          so: "All slots of a Warlock 2 are level 1.",
        },
      },
    },
  },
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
