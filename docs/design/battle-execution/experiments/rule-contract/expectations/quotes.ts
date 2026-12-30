// Every rule the expectations use. check.ts compares each text with the source.
// `line` may span wrapped lines; they are joined with one space.
export const quotes = {
  shieldTrigger: {
    file: "spells.md",
    line: [4909, 4909],
    text: "Reaction, which you take when you are hit by an attack roll or targeted by the _Magic Missile_ spell",
  },
  shieldEffect: {
    file: "spells.md",
    line: [4914, 4915],
    text: "Until the start of your next turn, you have a +5 bonus to AC, including against the triggering attack",
  },
  uncannyDodge: {
    file: "classes.md",
    line: [7087, 7087],
    text: "When an attacker that you can see hits you with an attack roll, you can take a Reaction to halve the attack's damage against you (round down).",
  },
  holdPersonSave: {
    file: "spells.md",
    line: [3216, 3216],
    text: "At the end of each of its turns, the target repeats the save, ending the spell on itself on a success.",
  },
  holdPersonCondition: {
    file: "spells.md",
    line: [3216, 3216],
    text: "The target must succeed on a Wisdom saving throw or have the Paralyzed condition for the duration.",
  },
  wardingBondGives: {
    file: "spells.md",
    line: [5880, 5880],
    text: "While the target is within 60 feet of you, it gains a +1 bonus to AC and saving throws, and it has Resistance to all damage.",
  },
  wardingBondShare: {
    file: "spells.md",
    line: [5880, 5880],
    text: "Also, each time it takes damage, you take the same amount of damage.",
  },
  wardingBondRings: {
    file: "spells.md",
    line: [5877, 5877],
    text: "a pair of platinum rings worth 50+ GP each, which you and the target must wear for the duration",
  },
  wardingBondEnds: {
    file: "spells.md",
    line: [5882, 5882],
    text: "The spell ends if you drop to 0 Hit Points or if you and the target become separated by more than 60 feet.",
  },
  graze: {
    file: "equipment.md",
    line: [100, 100],
    text: "If your attack roll with this weapon misses a creature, you can deal damage to that creature equal to the ability modifier you used to make the attack roll.",
  },
  grazeLimit: {
    file: "equipment.md",
    line: [100, 100],
    text: "This damage is the same type dealt by the weapon, and the damage can be increased only by increasing the ability modifier.",
  },
  push: {
    file: "equipment.md",
    line: [104, 104],
    text: "If you hit a creature with this weapon, you can push the creature up to 10 feet straight away from yourself if it is Large or smaller.",
  },
  gridSquares: {
    file: "playing-the-game.md",
    line: [921, 921],
    text: "Each square represents 5 feet.",
  },
  concentrationEnds: {
    file: "rules-glossary.md",
    line: [453, 453],
    text: "If the effect's creator loses Concentration, the effect ends.",
  },
  concentrationDamage: {
    file: "rules-glossary.md",
    line: [457, 457],
    text: "If you take damage, you must succeed on a Constitution saving throw to maintain Concentration. The DC equals 10 or half the damage taken (round down), whichever number is higher, up to a maximum DC of 30.",
  },
  concentrationIncapacitated: {
    file: "rules-glossary.md",
    line: [459, 459],
    text: "Your Concentration ends if you have the Incapacitated condition or you die.",
  },
  reactionOnce: {
    file: "playing-the-game.md",
    line: [695, 695],
    text: "When you take a Reaction, you can't take another one until the start of your next turn.",
  },
  reactionTiming: {
    file: "playing-the-game.md",
    line: [697, 697],
    text: "In terms of timing, a Reaction takes place immediately after its trigger unless the Reaction's description says otherwise.",
  },
  simultaneous: {
    file: "rules-glossary.md",
    line: [1297, 1297],
    text: "If two or more things happen at the same time on a turn, the person at the game table—player or GM—whose turn it is decides the order in which those things happen.",
  },
  resistance: {
    file: "rules-glossary.md",
    line: [1212, 1212],
    text: "If you have Resistance to a damage type, damage of that type is halved against you (round down). Resistance is applied only once to an instance of damage.",
  },
  damageOrder: {
    file: "playing-the-game.md",
    line: [1191, 1191],
    text: "Modifiers to damage are applied in the following order: adjustments such as bonuses, penalties, or multipliers are applied first; Resistance is applied second; and Vulnerability is applied third.",
  },
  roundDown: {
    file: "rules-glossary.md",
    line: [1230, 1230],
    text: "Whenever you divide or multiply a number in the game, round down if you end up with a fraction, even if the fraction is one-half or greater.",
  },
  temporaryHitPoints: {
    file: "playing-the-game.md",
    line: [1255, 1255],
    text: "If you have Temporary Hit Points and take damage, those points are lost first, and any leftover damage carries over to your Hit Points.",
  },
  hitPointFloor: {
    file: "rules-glossary.md",
    line: [891, 891],
    text: "You can't have more Hit Points than your Hit Point maximum, and you can't have less than 0.",
  },
  dropToZero: {
    file: "playing-the-game.md",
    line: [1229, 1229],
    text: "If you reach 0 Hit Points and don't die instantly, you have the Unconscious condition",
  },
  massiveDamage: {
    file: "playing-the-game.md",
    line: [1221, 1221],
    text: "When damage reduces a character to 0 Hit Points and damage remains, the character dies if the remainder equals or exceeds their Hit Point maximum.",
  },
  monsterDeath: {
    file: "playing-the-game.md",
    line: [1217, 1217],
    text: "A monster dies the instant it drops to 0 Hit Points",
  },
  damageAtZero: {
    file: "playing-the-game.md",
    line: [1241, 1241],
    text: "If you take any damage while you have 0 Hit Points, you suffer a Death Saving Throw failure. If the damage is from a Critical Hit, you suffer two failures instead.",
  },
  knockOut: {
    file: "playing-the-game.md",
    line: [1205, 1205],
    text: "When you would reduce a creature to 0 Hit Points with a melee attack, you can instead reduce the creature to 1 Hit Point and give it the Unconscious condition.",
  },
  unconscious: {
    file: "rules-glossary.md",
    line: [1507, 1507],
    text: "You have the Incapacitated and Prone conditions, and you drop whatever you're holding.",
  },
  unconsciousAdvantage: {
    file: "rules-glossary.md",
    line: [1511, 1511],
    text: "Attack rolls against you have Advantage.",
  },
  unconsciousCritical: {
    file: "rules-glossary.md",
    line: [1515, 1515],
    text: "Any attack roll that hits you is a Critical Hit if the attacker is within 5 feet of you.",
  },
  incapacitated: {
    file: "rules-glossary.md",
    line: [927, 927],
    text: "You can't take any action, Bonus Action, or Reaction.",
  },
  paralyzed: {
    file: "rules-glossary.md",
    line: [1127, 1127],
    text: "You have the Incapacitated condition.",
  },
  paralyzedSaves: {
    file: "rules-glossary.md",
    line: [1131, 1131],
    text: "You automatically fail Strength and Dexterity saving throws.",
  },
  naturalTwenty: {
    file: "playing-the-game.md",
    line: [391, 391],
    text: "the attack hits regardless of any modifiers or the target's AC.",
  },
  criticalDice: {
    file: "playing-the-game.md",
    line: [1162, 1162],
    text: "Roll the attack's damage dice twice, add them together, and add any relevant modifiers as normal.",
  },
  chooseToFail: {
    file: "rules-glossary.md",
    line: [1238, 1238],
    text: "you can decide to fail the save without rolling",
  },
  unseenAttacker: {
    file: "playing-the-game.md",
    line: [1033, 1033],
    text: "When a creature can't see you, you have Advantage on attack rolls against it.",
  },
  darkness: {
    file: "rules-glossary.md",
    line: [658, 658],
    text: "An area of Darkness is Heavily Obscured.",
  },
  heavilyObscured: {
    file: "rules-glossary.md",
    line: [854, 854],
    text: "You have the Blinded condition while trying to see something in a Heavily Obscured space.",
  },
  darkvision: {
    file: "character-origins.md",
    line: [170, 170],
    text: "You have Darkvision with a range of 120 feet.",
  },
  extraAttack: {
    file: "classes.md",
    line: [6451, 6451],
    text: "You can attack twice instead of once whenever you take the Attack action on your turn.",
  },
  flamingSphere: {
    file: "spells.md",
    line: [2526, 2526],
    text: "Any creature that ends its turn within 5 feet of the sphere makes a Dexterity saving throw, taking 2d6 Fire damage on a failed save or half as much damage on a successful one.",
  },
  magicInitiate: {
    file: "feats.md",
    line: [39, 39],
    text: "You can cast it once without a spell slot, and you regain the ability to cast it in that way when you finish a Long Rest.",
  },
  humanVersatile: {
    file: "character-origins.md",
    line: [307, 307],
    text: "You gain an Origin feat of your choice",
  },
  humanResourceful: {
    file: "character-origins.md",
    line: [303, 303],
    text: "You gain Heroic Inspiration whenever you finish a Long Rest.",
  },
  weaponMastery: {
    file: "equipment.md",
    line: [92, 92],
    text: "Each weapon has a mastery property, which is usable only by a character who has a feature, such as Weapon Mastery, that unlocks the property for the character.",
  },
  hellishRebukeTrigger: {
    file: "spells.md",
    line: [3129, 3129],
    text: "Reaction, which you take in response to taking damage from a creature that you can see within 60 feet of yourself",
  },
  fiendishLegacySlots: {
    file: "character-origins.md",
    line: [337, 337],
    text: "You can also cast the spell using any spell slots you have of the appropriate level.",
  },
  oneOrMoreTargets: {
    file: "spells.md",
    line: [226, 226],
    text: "A typical spell requires the caster to pick one or more targets to be affected by the spell's magic.",
  },
  slotOfAnySize: {
    file: "spells.md",
    line: [87, 87],
    text: "A level 1 spell fits into a slot of any size",
  },
  hellishRebuke: {
    file: "spells.md",
    line: [3134, 3134],
    text: "It makes a Dexterity saving throw, taking 2d10 Fire damage on a failed save or half as much damage on a successful one.",
  },
  bane: {
    file: "spells.md",
    line: [697, 697],
    text: "Whenever a target that fails this save makes an attack roll or a saving throw before the spell ends, the target must subtract 1d4 from the attack roll or save.",
  },
  bless: {
    file: "spells.md",
    line: [810, 810],
    text: "Whenever a target makes an attack roll or a saving throw before the spell ends, the target adds 1d4 to the attack roll or save.",
  },
  counterspellTrigger: {
    file: "spells.md",
    line: [1492, 1492],
    text: "Reaction, which you take when you see a creature within 60 feet of yourself casting a spell with Verbal, Somatic, or Material components",
  },
  counterspell: {
    file: "spells.md",
    line: [1497, 1497],
    text: "On a failed save, the spell dissipates with no effect, and the action, Bonus Action, or Reaction used to cast it is wasted. If that spell was cast with a spell slot, the slot isn't expended.",
  },
  fireball: {
    file: "spells.md",
    line: [2440, 2440],
    text: "Each creature in a 20-foot-radius Sphere centered on that point makes a Dexterity saving throw, taking 8d6 Fire damage on a failed save or half as much damage on a successful one.",
  },
  damageOnce: {
    file: "playing-the-game.md",
    line: [1170, 1170],
    text: "When you create a damaging effect that forces two or more targets to make saving throws against it at the same time, roll the damage once for all the targets.",
  },
  fireShield: {
    file: "spells.md",
    line: [2472, 2472],
    text: "In addition, whenever a creature within 5 feet of you hits you with a melee attack roll, the shield erupts with flame. The attacker takes 2d8 Fire damage from a warm shield or 2d8 Cold damage from a chill shield.",
  },
  featherFallTrigger: {
    file: "spells.md",
    line: [2273, 2273],
    text: "Reaction, which you take when you or a creature you can see within 60 feet of you falls",
  },
  featherFall: {
    file: "spells.md",
    line: [2278, 2278],
    text: "Choose up to five falling creatures within range. A falling creature's rate of descent slows to 60 feet per round until the spell ends. If a creature lands before the spell ends, the creature takes no damage from the fall, and the spell ends for that creature.",
  },
  falling: {
    file: "rules-glossary.md",
    line: [800, 800],
    text: "A creature that falls takes 1d6 Bludgeoning damage at the end of the fall for every 10 feet it fell, to a maximum of 20d6. When the creature lands, it has the Prone condition unless it avoids taking any damage from the fall.",
  },
  light: {
    file: "equipment.md",
    line: [76, 76],
    text: "That extra attack must be made with a different Light weapon, and you don't add your ability modifier to the extra attack's damage unless that modifier is negative.",
  },
  nick: {
    file: "equipment.md",
    line: [102, 102],
    text: "When you make the extra attack of the Light property, you can make it as part of the Attack action instead of as a Bonus Action. You can make this extra attack only once per turn.",
  },
  cunningAction: {
    file: "classes.md",
    line: [7057, 7057],
    text: "On your turn, you can take one of the following actions as a Bonus Action: Dash, Disengage, or Hide.",
  },
  lightExtraAttack: {
    file: "equipment.md",
    line: [76, 76],
    text: "When you take the Attack action on your turn and attack with a Light weapon, you can make one extra attack as a Bonus Action later on the same turn.",
  },
  bonusActionTiming: {
    file: "playing-the-game.md",
    line: [689, 689],
    text: "You choose when to take a Bonus Action during your turn unless the Bonus Action's timing is specified.",
  },
  sleightOfHand: {
    file: "classes.md",
    line: [7139, 7139],
    text: "Make a Dexterity (Sleight of Hand) check to pick a lock or disarm a trap with Thieves' Tools or to pick a pocket.",
  },
  useAnObject: {
    file: "classes.md",
    line: [7141, 7141],
    text: "Take the Utilize action, or take the Magic action to use a magic item that requires that action.",
  },
  fastHands: {
    file: "classes.md",
    line: [7137, 7137],
    text: "As a Bonus Action, you can do one of the following.",
  },
  steadyAim: {
    file: "classes.md",
    line: [7065, 7065],
    text: "You can use this feature only if you haven't moved during this turn",
  },
  hide: {
    file: "rules-glossary.md",
    line: [873, 873],
    text: "you must succeed on a DC 15 Dexterity (Stealth) check while you're Heavily Obscured or behind Three-Quarters Cover or Total Cover, and you must be out of any enemy's line of sight",
  },
  greatWeaponFighting: {
    file: "feats.md",
    line: [101, 101],
    text: "When you roll damage for an attack you make with a Melee weapon that you are holding with two hands, you can treat any 1 or 2 on a damage die as a 3.",
  },
  savageAttacker: {
    file: "feats.md",
    line: [49, 49],
    text: "Once per turn when you hit a target with a weapon, you can roll the weapon's damage dice twice and use either roll against the target.",
  },
  sanctuary: {
    file: "spells.md",
    line: [4709, 4709],
    text: "Until the spell ends, any creature who targets the warded creature with an attack roll or a damaging spell must succeed on a Wisdom saving throw or either choose a new target or lose the attack or spell.",
  },
  relentlessEndurance: {
    file: "character-origins.md",
    line: [323, 323],
    text: "When you are reduced to 0 Hit Points but not killed outright, you can drop to 1 Hit Point instead.",
  },
  goblinMultiattack: {
    file: "monsters-A-Z.md",
    line: [7471, 7471],
    text: "The goblin makes two attacks, using Scimitar or Shortbow in any combination.",
  },
} as const satisfies Record<
  string,
  Readonly<{ file: string; line: readonly [number, number]; text: string }>
>;

/** Where the SRD is silent the project has already chosen. `file` is under docs/assumptions. */
export const rulings = {
  A54: {
    file: "rolls-hits-and-reactions.md",
    text: "Graze fixes the attacker's outgoing damage at the attack ability modifier (minimum 0). The target then applies Immunity, Resistance, and Vulnerability normally.",
  },
  A85: {
    file: "spells-items-weapons-and-classes.md",
    text: "When every effect of a Concentration spell has ended on every creature",
  },
  A88: {
    file: "rolls-hits-and-reactions.md",
    text: "At a weapon hit, attack damage is an ordered item alongside hit uses",
  },
  A90: {
    file: "rolls-hits-and-reactions.md",
    text: "A Reaction triggered by a step in a weapon hit's order (A88) resolves immediately after that step, before the next ordered item.",
  },
  A102: {
    file: "rolls-hits-and-reactions.md",
    text: "tying the save to the hit prevents the attacker from using A88 to skip the save by ordering damage first.",
  },
  A105: {
    file: "spells-items-weapons-and-classes.md",
    text: "A turn permits at most one Light-property extra attack by either route",
  },
  A112: {
    file: "rolls-hits-and-reactions.md",
    text: "It applies even if the hit drops the caster to 0 Hit Points or ends the spell, unless the attacker has died by then.",
  },
  A190: {
    file: "rolls-hits-and-reactions.md",
    text: "A weapon attack that has hit goes on in the same way.",
  },
} as const satisfies Record<string, Readonly<{ file: string; text: string }>>;
