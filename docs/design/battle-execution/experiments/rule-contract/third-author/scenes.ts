// What the twelve drawn rules must do, two scenes each. Frozen from the SRD
// before their JSON was written and before prototype/core.ts, truth.ts or a
// skeleton of coded.json was opened. A creature has only the rules listed in
// `rules`. The steps are those of expectations/types.ts, with two more: an
// `action` that somebody takes and one that must be `refused`.

export type State = Readonly<
  Record<string, number | string | readonly string[]>
>;
type Then = Readonly<{ then?: State }>;
export type Step =
  | (Then & Readonly<{ step: "action"; by: string; text: string }>)
  | Readonly<{ step: "refused"; by: string; text: string; because: string }>
  | (Then &
      Readonly<{
        step: "choice";
        id: string;
        by: string;
        question: string;
        legal: readonly string[];
        answer: string;
      }>)
  | (Then &
      Readonly<{
        step: "roll";
        kind: "attack" | "save" | "check" | "dice";
        id: string;
        by: string;
        dice: string;
        /** Every die on the table. With Advantage or Disadvantage there are two. */
        values: readonly number[];
        mode?: "advantage" | "disadvantage";
        /** Named parts of the total. */
        add: Readonly<Record<string, number>>;
        total: number;
        against?: number;
        outcome?: string;
      }>)
  | (Then &
      Readonly<{
        step: "recheck";
        roll: string;
        total: number;
        against: number;
        outcome: string;
      }>)
  | Readonly<{
      step: "damage";
      to: string;
      from: string;
      type: string;
      /** Every amount from the roll to the damage taken. */
      work: readonly number[];
      then: State;
    }>;

export type Scene = Readonly<{
  id: string;
  /** The drawn rule. */
  tests: string;
  /** Written rules it meets. Empty in a plain scene. */
  meets: readonly string[];
  title: string;
  srd: readonly Readonly<{ quote: string; at: string }>[];
  start: State;
  steps: readonly Step[];
  /** Exactly the keys that differ from `start`. */
  end: State;
  notAsked?: readonly string[];
  reading?: string;
}>;

export const scenes: readonly Scene[] = [
  // ---- 1. Unarmored Defense (Monk) ----
  {
    id: "unarmored-defense-by-one",
    tests: "monk_unarmored_defense",
    meets: [],
    title:
      "Wisdom makes the difference between a 15 that misses and a 16 that hits",
    srd: [
      {
        at: "classes.md:5147",
        quote:
          "While you aren't wearing armor or wielding a Shield, your base Armor Class equals 10 plus your Dexterity and Wisdom modifiers.",
      },
    ],
    start: { "monk.hp": 10, "monk.ac": 16, "goblin.hp": 10 },
    steps: [
      {
        step: "action",
        by: "goblin",
        text: "Attacks the Monk (Dexterity +3, Wisdom +3) with a Scimitar",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "goblin",
        dice: "1d20",
        values: [11],
        add: { "attack bonus": 4 },
        total: 15,
        against: 16,
        outcome: "miss",
      },
      { step: "action", by: "goblin", text: "Attacks again on its next turn" },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "goblin",
        dice: "1d20",
        values: [12],
        add: { "attack bonus": 4 },
        total: 16,
        against: 16,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "goblin",
        dice: "1d6",
        values: [4],
        add: { Dexterity: 2 },
        total: 6,
      },
      {
        step: "damage",
        to: "monk",
        from: "Scimitar",
        type: "Slashing",
        work: [6],
        then: { "monk.hp": 4 },
      },
    ],
    end: { "monk.hp": 4 },
  },
  {
    id: "unarmored-defense-under-shield",
    tests: "monk_unarmored_defense",
    meets: ["shield", "mastery_graze"],
    title:
      "The Shield spell adds to the Monk's own base Armor Class, and Graze follows the miss",
    srd: [
      {
        at: "rules-glossary.md:229",
        quote:
          "If a rule gives you another base AC calculation, you choose which calculation to use; you can't use more than one.",
      },
      {
        at: "spells.md:4915",
        quote: "bonus to AC, including against the triggering attack",
      },
    ],
    start: {
      "monk.hp": 10,
      "monk.ac": 16,
      "monk.reaction": "ready",
      "monk.shieldCastings": 1,
      "attacker.hp": 54,
    },
    steps: [
      {
        step: "action",
        by: "attacker",
        text: "Attacks the Monk with a Greatsword",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "attacker",
        dice: "1d20",
        values: [12],
        add: { Strength: 3, Proficiency: 3 },
        total: 18,
        against: 16,
        outcome: "hit",
      },
      {
        step: "choice",
        id: "a1.shield",
        by: "monk",
        question: "You are hit. Cast Shield?",
        legal: ["shield", "decline"],
        answer: "shield",
        then: {
          "monk.reaction": "spent",
          "monk.shieldCastings": 0,
          "monk.ac": 21,
        },
      },
      { step: "recheck", roll: "a1", total: 18, against: 21, outcome: "miss" },
      {
        step: "choice",
        id: "a1.graze",
        by: "attacker",
        question: "You missed. Graze?",
        legal: ["graze", "decline"],
        answer: "graze",
      },
      {
        step: "damage",
        to: "monk",
        from: "Graze",
        type: "Slashing",
        work: [3],
        then: { "monk.hp": 7 },
      },
    ],
    end: {
      "monk.hp": 7,
      "monk.ac": 21,
      "monk.reaction": "spent",
      "monk.shieldCastings": 0,
    },
    reading: "The spell is no worn Shield, so Unarmored Defense goes on.",
  },

  // ---- 2. Extra Attack (Barbarian) ----
  {
    id: "extra-attack-is-two",
    tests: "barbarian_extra_attack",
    meets: [],
    title: "One Attack action holds two attacks and not three",
    srd: [
      {
        at: "classes.md:292",
        quote:
          "You can attack twice instead of once whenever you take the Attack action on your turn.",
      },
    ],
    start: { "barbarian.hp": 55, "barbarian.action": "ready", "ogre.hp": 68 },
    steps: [
      {
        step: "action",
        by: "barbarian",
        text: "Takes the Attack action and attacks the Ogre with a Greataxe",
        then: { "barbarian.action": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "barbarian",
        dice: "1d20",
        values: [12],
        add: { Strength: 4, Proficiency: 3 },
        total: 19,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "barbarian",
        dice: "1d12",
        values: [7],
        add: { Strength: 4 },
        total: 11,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Greataxe",
        type: "Slashing",
        work: [11],
        then: { "ogre.hp": 57 },
      },
      {
        step: "action",
        by: "barbarian",
        text: "Attacks again within the same Attack action",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "barbarian",
        dice: "1d20",
        values: [3],
        add: { Strength: 4, Proficiency: 3 },
        total: 10,
        against: 11,
        outcome: "miss",
      },
      {
        step: "refused",
        by: "barbarian",
        text: "Attacks a third time",
        because: "The Attack action gives two attacks",
      },
    ],
    end: { "barbarian.action": "spent", "ogre.hp": 57 },
  },
  {
    id: "extra-attack-with-nick",
    tests: "barbarian_extra_attack",
    meets: ["mastery_nick", "property_light"],
    title:
      "Nick adds a third attack to the action, once, and leaves the Bonus Action",
    srd: [
      {
        at: "equipment.md:102",
        quote:
          "When you make the extra attack of the Light property, you can make it as part of the Attack action instead of as a Bonus Action. You can make this extra attack only once per turn.",
      },
      {
        at: "classes.md:292",
        quote:
          "You can attack twice instead of once whenever you take the Attack action on your turn.",
      },
    ],
    start: {
      "barbarian.hp": 55,
      "barbarian.action": "ready",
      "barbarian.bonusAction": "ready",
      "ogre.hp": 68,
    },
    steps: [
      {
        step: "action",
        by: "barbarian",
        text: "Takes the Attack action and attacks the Ogre with a Handaxe. The other hand holds a Scimitar with Nick",
        then: { "barbarian.action": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "barbarian",
        dice: "1d20",
        values: [9],
        add: { Strength: 4, Proficiency: 3 },
        total: 16,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "barbarian",
        dice: "1d6",
        values: [5],
        add: { Strength: 4 },
        total: 9,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Handaxe",
        type: "Slashing",
        work: [9],
        then: { "ogre.hp": 59 },
      },
      {
        step: "choice",
        id: "nick",
        by: "barbarian",
        question: "Make the extra attack of the Light property now?",
        legal: ["nick", "decline"],
        answer: "nick",
      },
      {
        step: "roll",
        kind: "attack",
        id: "n",
        by: "barbarian",
        dice: "1d20",
        values: [11],
        add: { Strength: 4, Proficiency: 3 },
        total: 18,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "n.damage",
        by: "barbarian",
        dice: "1d6",
        values: [2],
        add: {},
        total: 2,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Scimitar",
        type: "Slashing",
        work: [2],
        then: { "ogre.hp": 57 },
      },
      {
        step: "action",
        by: "barbarian",
        text: "Makes the second attack of the same Attack action with the Handaxe",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "barbarian",
        dice: "1d20",
        values: [6],
        add: { Strength: 4, Proficiency: 3 },
        total: 13,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "barbarian",
        dice: "1d6",
        values: [1],
        add: { Strength: 4 },
        total: 5,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Handaxe",
        type: "Slashing",
        work: [5],
        then: { "ogre.hp": 52 },
      },
      {
        step: "refused",
        by: "barbarian",
        text: "Attacks once more with the Handaxe within the Attack action",
        because: "Both attacks of the action are made",
      },
    ],
    end: { "barbarian.action": "spent", "ogre.hp": 52 },
    notAsked: ["Nick after the second Handaxe attack"],
  },

  // ---- 3. Shield of Faith ----
  {
    id: "shield-of-faith-until-it-breaks",
    tests: "shield_of_faith",
    meets: [],
    title:
      "+2 turns 17 into a miss, and the same 17 hits once Concentration is gone",
    srd: [
      { at: "spells.md:4924", quote: "Concentration, up to 10 minutes" },
      {
        at: "spells.md:4926",
        quote:
          "A shimmering field surrounds a creature of your choice within range, granting it a +2 bonus to AC for the duration.",
      },
    ],
    start: {
      "cleric.hp": 38,
      "cleric.slots1": 4,
      "cleric.bonusAction": "ready",
      "cleric.concentration": "none",
      "fighter.hp": 44,
      "fighter.ac": 16,
      "attacker.hp": 54,
    },
    steps: [
      {
        step: "action",
        by: "cleric",
        text: "Casts Shield of Faith on the Fighter, 30 feet away",
        then: {
          "cleric.slots1": 3,
          "cleric.bonusAction": "spent",
          "cleric.concentration": "shield_of_faith",
          "fighter.ac": 18,
        },
      },
      { step: "action", by: "attacker", text: "Attacks the Fighter" },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "attacker",
        dice: "1d20",
        values: [11],
        add: { Strength: 3, Proficiency: 3 },
        total: 17,
        against: 18,
        outcome: "miss",
      },
      {
        step: "action",
        by: "attacker",
        text: "Attacks the Cleric (Armor Class 16)",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "attacker",
        dice: "1d20",
        values: [14],
        add: { Strength: 3, Proficiency: 3 },
        total: 20,
        against: 16,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "attacker",
        dice: "2d6",
        values: [4, 3],
        add: { Strength: 3 },
        total: 10,
      },
      {
        step: "damage",
        to: "cleric",
        from: "Greatsword",
        type: "Slashing",
        work: [10],
        then: { "cleric.hp": 28 },
      },
      {
        step: "roll",
        kind: "save",
        id: "a2.concentration",
        by: "cleric",
        dice: "1d20",
        values: [3],
        add: { Constitution: 2 },
        total: 5,
        against: 10,
        outcome: "failure",
        then: { "cleric.concentration": "none", "fighter.ac": 16 },
      },
      { step: "action", by: "attacker", text: "Attacks the Fighter again" },
      {
        step: "roll",
        kind: "attack",
        id: "a3",
        by: "attacker",
        dice: "1d20",
        values: [11],
        add: { Strength: 3, Proficiency: 3 },
        total: 17,
        against: 16,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a3.damage",
        by: "attacker",
        dice: "2d6",
        values: [5, 2],
        add: { Strength: 3 },
        total: 10,
      },
      {
        step: "damage",
        to: "fighter",
        from: "Greatsword",
        type: "Slashing",
        work: [10],
        then: { "fighter.hp": 34 },
      },
    ],
    end: {
      "cleric.hp": 28,
      "cleric.slots1": 3,
      "cleric.bonusAction": "spent",
      "fighter.hp": 34,
    },
  },
  {
    id: "shield-of-faith-on-the-bonded",
    tests: "shield_of_faith",
    meets: ["warding_bond"],
    title:
      "Both bonuses add up. The Bond's share breaks the Concentration that kept the other bonus",
    srd: [
      {
        at: "spells.md:254",
        quote:
          "The effects of different spells add together while their durations overlap.",
      },
      {
        at: "spells.md:5880",
        quote:
          "Also, each time it takes damage, you take the same amount of damage.",
      },
      {
        at: "rules-glossary.md:457",
        quote:
          "If you take damage, you must succeed on a Constitution saving throw to maintain Concentration.",
      },
    ],
    start: {
      "cleric.hp": 38,
      "cleric.slots1": 4,
      "cleric.bonusAction": "ready",
      "cleric.concentration": "none",
      "rogue.hp": 43,
      "rogue.ac": 17,
      "effect.warding_bond": "active",
    },
    steps: [
      {
        step: "action",
        by: "cleric",
        text: "Casts Shield of Faith on the bonded Rogue, 30 feet away",
        then: {
          "cleric.slots1": 3,
          "cleric.bonusAction": "spent",
          "cleric.concentration": "shield_of_faith",
          "rogue.ac": 19,
        },
      },
      { step: "action", by: "attacker", text: "Attacks the Rogue" },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "attacker",
        dice: "1d20",
        values: [13],
        add: { Strength: 3, Proficiency: 3 },
        total: 19,
        against: 19,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "attacker",
        dice: "2d6",
        values: [4, 3],
        add: { Strength: 3 },
        total: 10,
      },
      {
        step: "damage",
        to: "rogue",
        from: "Greatsword",
        type: "Slashing",
        work: [10, 5],
        then: { "rogue.hp": 38 },
      },
      {
        step: "damage",
        to: "cleric",
        from: "Warding Bond",
        type: "untyped",
        work: [5],
        then: { "cleric.hp": 33 },
      },
      {
        step: "roll",
        kind: "save",
        id: "a1.concentration",
        by: "cleric",
        dice: "1d20",
        values: [5],
        add: { Constitution: 2 },
        total: 7,
        against: 10,
        outcome: "failure",
        then: { "cleric.concentration": "none", "rogue.ac": 17 },
      },
      { step: "action", by: "attacker", text: "Attacks the Rogue again" },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "attacker",
        dice: "1d20",
        values: [11],
        add: { Strength: 3, Proficiency: 3 },
        total: 17,
        against: 17,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "attacker",
        dice: "2d6",
        values: [2, 1],
        add: { Strength: 3 },
        total: 6,
      },
      {
        step: "damage",
        to: "rogue",
        from: "Greatsword",
        type: "Slashing",
        work: [6, 3],
        then: { "rogue.hp": 35 },
      },
      {
        step: "damage",
        to: "cleric",
        from: "Warding Bond",
        type: "untyped",
        work: [3],
        then: { "cleric.hp": 30 },
      },
    ],
    end: {
      "cleric.hp": 30,
      "cleric.slots1": 3,
      "cleric.bonusAction": "spent",
      "rogue.hp": 35,
    },
    notAsked: ["A Concentration save after the second share"],
  },

  // ---- 4. Entangle ----
  {
    id: "entangle-holds-one-of-two",
    tests: "entangle",
    meets: [],
    title:
      "One Goblin is caught, is easier to hit, and tears itself free with its action",
    srd: [
      {
        at: "spells.md:2136",
        quote:
          "Each creature (other than you) in the area when you cast the spell must succeed on a Strength saving throw or have the Restrained condition until the spell ends. A Restrained creature can take an action to make a Strength (Athletics) check against your spell save DC. On a success, it frees itself from the grasping plants and is no longer Restrained by them.",
      },
      {
        at: "rules-glossary.md:1220",
        quote:
          "Attack rolls against you have Advantage, and your attack rolls have Disadvantage.",
      },
    ],
    start: {
      "druid.slots1": 2,
      "druid.action": "ready",
      "druid.concentration": "none",
      "goblin.hp": 10,
      "goblin.conditions": [],
      "goblin.action": "ready",
      "goblinTwo.conditions": [],
    },
    steps: [
      {
        step: "action",
        by: "druid",
        text: "Casts Entangle on a square that holds both Goblins (save DC 13)",
        then: {
          "druid.slots1": 1,
          "druid.action": "spent",
          "druid.concentration": "entangle",
        },
      },
      {
        step: "roll",
        kind: "save",
        id: "s1",
        by: "goblin",
        dice: "1d20",
        values: [9],
        add: { Strength: -1 },
        total: 8,
        against: 13,
        outcome: "failure",
      },
      {
        step: "roll",
        kind: "save",
        id: "s2",
        by: "goblinTwo",
        dice: "1d20",
        values: [15],
        add: { Strength: -1 },
        total: 14,
        against: 13,
        outcome: "success",
        then: { "goblin.conditions": ["Restrained"] },
      },
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Restrained Goblin with a Longsword",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20",
        values: [6, 15],
        mode: "advantage",
        add: { Strength: 3, Proficiency: 2 },
        total: 20,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "fighter",
        dice: "1d8",
        values: [3],
        add: { Strength: 3 },
        total: 6,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Longsword",
        type: "Slashing",
        work: [6],
        then: { "goblin.hp": 4 },
      },
      {
        step: "action",
        by: "goblin",
        text: "Takes an action to tear itself free",
        then: { "goblin.action": "spent" },
      },
      {
        step: "roll",
        kind: "check",
        id: "c1",
        by: "goblin",
        dice: "1d20",
        values: [14],
        add: { Strength: -1 },
        total: 13,
        against: 13,
        outcome: "success",
        then: { "goblin.conditions": [] },
      },
    ],
    end: {
      "druid.slots1": 1,
      "druid.action": "spent",
      "druid.concentration": "entangle",
      "goblin.hp": 4,
      "goblin.action": "spent",
    },
  },
  {
    id: "entangle-on-the-blessed",
    tests: "entangle",
    meets: ["bless"],
    title: "Bless adds its die to the save and not to the check that frees",
    srd: [
      {
        at: "spells.md:810",
        quote:
          "Whenever a target makes an attack roll or a saving throw before the spell ends, the target adds 1d4 to the attack roll or save.",
      },
      {
        at: "spells.md:2136",
        quote:
          "A Restrained creature can take an action to make a Strength (Athletics) check against your spell save DC.",
      },
    ],
    start: {
      "druid.slots1": 2,
      "druid.action": "ready",
      "druid.concentration": "none",
      "fighter.conditions": [],
      "fighter.action": "ready",
      "effect.bless": "active",
    },
    steps: [
      {
        step: "action",
        by: "druid",
        text: "Casts Entangle on the blessed Fighter's square (save DC 13)",
        then: {
          "druid.slots1": 1,
          "druid.action": "spent",
          "druid.concentration": "entangle",
        },
      },
      {
        step: "roll",
        kind: "save",
        id: "s1",
        by: "fighter",
        dice: "1d20 + 1d4",
        values: [5, 2],
        add: { Strength: 3, Proficiency: 2 },
        total: 12,
        against: 13,
        outcome: "failure",
        then: { "fighter.conditions": ["Restrained"] },
      },
      {
        step: "action",
        by: "fighter",
        text: "Takes an action to tear itself free",
        then: { "fighter.action": "spent" },
      },
      {
        step: "roll",
        kind: "check",
        id: "c1",
        by: "fighter",
        dice: "1d20",
        values: [7],
        add: { Strength: 3, Proficiency: 2 },
        total: 12,
        against: 13,
        outcome: "failure",
      },
      { step: "action", by: "fighter", text: "Tries again on its next turn" },
      {
        step: "roll",
        kind: "check",
        id: "c2",
        by: "fighter",
        dice: "1d20",
        values: [8],
        add: { Strength: 3, Proficiency: 2 },
        total: 13,
        against: 13,
        outcome: "success",
        then: { "fighter.conditions": [] },
      },
    ],
    end: {
      "druid.slots1": 1,
      "druid.action": "spent",
      "druid.concentration": "entangle",
      "fighter.action": "spent",
    },
    notAsked: ["A d4 for either check"],
  },

  // ---- 5. Second-Story Work ----
  {
    id: "second-story-up-and-over",
    tests: "rogue_second_story_work",
    meets: [],
    title: "Climbs 30 feet in one move, and jumps 17 feet with Strength 8",
    srd: [
      {
        at: "classes.md:7147",
        quote: "_Climber._ You gain a Climb Speed equal to your Speed.",
      },
      {
        at: "classes.md:7149",
        quote:
          "_Jumper._ You can determine your jump distance using your Dexterity rather than your Strength.",
      },
      {
        at: "rules-glossary.md:444",
        quote:
          "While you're climbing, each foot of movement costs 1 extra foot (2 extra feet in Difficult Terrain). You ignore this extra cost if you have a Climb Speed and use it to climb.",
      },
    ],
    start: { "rogue.movement": 30, "rogue.height": 0, "rogue.x": 0 },
    steps: [
      {
        step: "action",
        by: "rogue",
        text: "Climbs 30 feet to a balcony (Speed 30)",
        then: { "rogue.movement": 0, "rogue.height": 30 },
      },
      {
        step: "action",
        by: "rogue",
        text: "On its next turn runs 10 feet and leaps 17 feet (Dexterity 17, Strength 8)",
        then: { "rogue.movement": 3, "rogue.x": 27 },
      },
    ],
    end: { "rogue.movement": 3, "rogue.height": 30, "rogue.x": 27 },
  },
  {
    id: "second-story-while-aiming",
    tests: "rogue_second_story_work",
    meets: ["rogue_steady_aim"],
    title: "Steady Aim takes the Speed and with it the Climb Speed",
    srd: [
      {
        at: "classes.md:7065",
        quote:
          "after you use it, your Speed is 0 until the end of the current turn.",
      },
      {
        at: "rules-glossary.md:1313",
        quote:
          "For example, if your Speed is reduced to 0 and you have a Climb Speed, your Climb Speed is also reduced to 0.",
      },
    ],
    start: {
      "rogue.movement": 30,
      "rogue.height": 0,
      "rogue.bonusAction": "ready",
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "rogue",
        text: "Uses Steady Aim",
        then: { "rogue.bonusAction": "spent", "rogue.movement": 0 },
      },
      {
        step: "refused",
        by: "rogue",
        text: "Climbs 5 feet",
        because: "Its Climb Speed is 0",
      },
      {
        step: "action",
        by: "rogue",
        text: "Attacks the Goblin with a Shortbow",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "rogue",
        dice: "1d20",
        values: [4, 13],
        mode: "advantage",
        add: { Dexterity: 3, Proficiency: 2 },
        total: 18,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "rogue",
        dice: "1d6",
        values: [4],
        add: { Dexterity: 3 },
        total: 7,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Shortbow",
        type: "Piercing",
        work: [7],
        then: { "goblin.hp": 3 },
      },
    ],
    end: { "rogue.movement": 0, "rogue.bonusAction": "spent", "goblin.hp": 3 },
  },

  // ---- 6. Magic Initiate (Cleric) ----
  {
    id: "magic-initiate-casts-once",
    tests: "feat_magic_initiate_cleric",
    meets: ["bless"],
    title: "A Fighter without slots blesses itself once and not twice",
    srd: [
      {
        at: "feats.md:39",
        quote:
          "You can cast it once without a spell slot, and you regain the ability to cast it in that way when you finish a Long Rest.",
      },
    ],
    start: {
      "fighter.action": "ready",
      "fighter.blessCastings": 1,
      "fighter.concentration": "none",
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Casts Bless, the spell chosen for the feat, on itself",
        then: {
          "fighter.action": "spent",
          "fighter.blessCastings": 0,
          "fighter.concentration": "bless",
        },
      },
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Goblin on its next turn",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20 + 1d4",
        values: [8, 3],
        add: { Strength: 3, Proficiency: 2 },
        total: 16,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "fighter",
        dice: "1d8",
        values: [5],
        add: { Strength: 3 },
        total: 8,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Longsword",
        type: "Slashing",
        work: [8],
        then: { "goblin.hp": 2 },
      },
      {
        step: "refused",
        by: "fighter",
        text: "Casts Bless again on a later turn",
        because: "No slot and no free casting is left",
      },
    ],
    end: {
      "fighter.action": "spent",
      "fighter.blessCastings": 0,
      "fighter.concentration": "bless",
      "goblin.hp": 2,
    },
  },
  {
    id: "magic-initiate-is-countered",
    tests: "feat_magic_initiate_cleric",
    meets: ["counterspell", "bless"],
    title: "Counterspell spares a slot, and this casting has none",
    srd: [
      {
        at: "spells.md:1497",
        quote:
          "On a failed save, the spell dissipates with no effect, and the action, Bonus Action, or Reaction used to cast it is wasted. If that spell was cast with a spell slot, the slot isn't expended.",
      },
      { at: "feats.md:39", quote: "You can cast it once without a spell slot" },
    ],
    start: {
      "fighter.action": "ready",
      "fighter.blessCastings": 1,
      "fighter.concentration": "none",
      "enemyWizard.slots3": 1,
      "enemyWizard.reaction": "ready",
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Casts Bless on itself, seen by the enemy Wizard 30 feet away",
        then: { "fighter.action": "spent" },
      },
      {
        step: "choice",
        id: "counter",
        by: "enemyWizard",
        question: "You see the Fighter casting. Cast Counterspell?",
        legal: ["counterspell", "decline"],
        answer: "counterspell",
        then: { "enemyWizard.slots3": 0, "enemyWizard.reaction": "spent" },
      },
      {
        step: "roll",
        kind: "save",
        id: "s1",
        by: "fighter",
        dice: "1d20",
        values: [7],
        add: { Constitution: 2, Proficiency: 2 },
        total: 11,
        against: 15,
        outcome: "failure",
        then: { "fighter.blessCastings": 0 },
      },
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Goblin on its next turn",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20",
        values: [9],
        add: { Strength: 3, Proficiency: 2 },
        total: 14,
        against: 15,
        outcome: "miss",
      },
    ],
    end: {
      "fighter.action": "spent",
      "fighter.blessCastings": 0,
      "enemyWizard.slots3": 0,
      "enemyWizard.reaction": "spent",
    },
    reading:
      "The text spares only a slot. I read the free casting as used up. The other reading says that a spell without effect was never cast.",
  },

  // ---- 7. Aid ----
  {
    id: "aid-for-three",
    tests: "aid",
    meets: [],
    title: "Three creatures gain 5 current and 5 maximum Hit Points",
    srd: [
      {
        at: "spells.md:297",
        quote:
          "Choose up to three creatures within range. Each target's Hit Point maximum and current Hit Points increase by 5 for the duration.",
      },
    ],
    start: {
      "cleric.slots2": 3,
      "cleric.action": "ready",
      "cleric.hp": 20,
      "cleric.maxHp": 38,
      "fighter.hp": 44,
      "fighter.maxHp": 44,
      "wizard.hp": 1,
      "wizard.maxHp": 32,
    },
    steps: [
      {
        step: "action",
        by: "cleric",
        text: "Casts Aid with a level 2 slot on itself, the Fighter and the Wizard",
        then: {
          "cleric.slots2": 2,
          "cleric.action": "spent",
          "cleric.hp": 25,
          "cleric.maxHp": 43,
          "fighter.hp": 49,
          "fighter.maxHp": 49,
          "wizard.hp": 6,
          "wizard.maxHp": 37,
        },
      },
    ],
    end: {
      "cleric.slots2": 2,
      "cleric.action": "spent",
      "cleric.hp": 25,
      "cleric.maxHp": 43,
      "fighter.hp": 49,
      "fighter.maxHp": 49,
      "wizard.hp": 6,
      "wizard.maxHp": 37,
    },
    notAsked: ["A Concentration change. Aid needs none"],
  },
  {
    id: "aid-keeps-the-bond",
    tests: "aid",
    meets: ["warding_bond"],
    title:
      "Ten more Hit Points keep the Cleric up under its share, so the Bond holds",
    srd: [
      {
        at: "spells.md:299",
        quote:
          "Each target's Hit Points increase by 5 for each spell slot level above 2.",
      },
      {
        at: "spells.md:5882",
        quote: "The spell ends if you drop to 0 Hit Points",
      },
    ],
    start: {
      "cleric.slots3": 2,
      "cleric.action": "ready",
      "cleric.hp": 3,
      "cleric.maxHp": 38,
      "rogue.hp": 43,
      "rogue.maxHp": 43,
      "effect.warding_bond": "active",
    },
    steps: [
      {
        step: "action",
        by: "cleric",
        text: "Casts Aid with a level 3 slot on itself and the bonded Rogue",
        then: {
          "cleric.slots3": 1,
          "cleric.action": "spent",
          "cleric.hp": 13,
          "cleric.maxHp": 48,
          "rogue.hp": 53,
          "rogue.maxHp": 53,
        },
      },
      { step: "action", by: "attacker", text: "Attacks the Rogue" },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "attacker",
        dice: "1d20",
        values: [13],
        add: { Strength: 3, Proficiency: 3 },
        total: 19,
        against: 17,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "attacker",
        dice: "2d6",
        values: [6, 5],
        add: { Strength: 3 },
        total: 14,
      },
      {
        step: "damage",
        to: "rogue",
        from: "Greatsword",
        type: "Slashing",
        work: [14, 7],
        then: { "rogue.hp": 46 },
      },
      {
        step: "damage",
        to: "cleric",
        from: "Warding Bond",
        type: "untyped",
        work: [7],
        then: { "cleric.hp": 6 },
      },
    ],
    end: {
      "cleric.slots3": 1,
      "cleric.action": "spent",
      "cleric.hp": 6,
      "cleric.maxHp": 48,
      "rogue.hp": 46,
      "rogue.maxHp": 53,
    },
    reading:
      '"Hit Points increase by 5 for each spell slot level above 2" also raises the maximum, or the extra points would be lost at once.',
  },

  // ---- 8. Primal Knowledge ----
  {
    id: "primal-knowledge-hides",
    tests: "barbarian_primal_knowledge",
    meets: [],
    title: "A raging Barbarian hides with Strength",
    srd: [
      {
        at: "classes.md:284",
        quote:
          "whenever you make an ability check using one of the following skills, you can make it as a Strength check even if it normally uses a different ability: Acrobatics, Intimidation, Perception, Stealth, or Survival.",
      },
      {
        at: "classes.md:246",
        quote:
          "You have Advantage on Strength checks and Strength saving throws.",
      },
      {
        at: "rules-glossary.md:873",
        quote:
          "you must succeed on a DC 15 Dexterity (Stealth) check while you're Heavily Obscured or behind Three-Quarters Cover or Total Cover",
      },
    ],
    start: {
      "barbarian.action": "ready",
      "barbarian.conditions": [],
      "effect.rage": "active",
    },
    steps: [
      {
        step: "action",
        by: "barbarian",
        text: "Takes the Hide action behind Total Cover, out of every enemy's sight",
        then: { "barbarian.action": "spent" },
      },
      {
        step: "choice",
        id: "ability",
        by: "barbarian",
        question: "Make this Stealth check as a Strength check?",
        legal: ["strength", "dexterity"],
        answer: "strength",
      },
      {
        step: "roll",
        kind: "check",
        id: "c1",
        by: "barbarian",
        dice: "1d20",
        values: [4, 12],
        mode: "advantage",
        add: { Strength: 3 },
        total: 15,
        against: 15,
        outcome: "success",
        then: { "barbarian.conditions": ["Invisible"] },
      },
    ],
    end: { "barbarian.action": "spent", "barbarian.conditions": ["Invisible"] },
  },
  {
    id: "primal-knowledge-finds-the-hidden",
    tests: "barbarian_primal_knowledge",
    meets: ["rogue_cunning_action"],
    title: "The Rogue hides with a Bonus Action, and Strength finds it",
    srd: [
      {
        at: "rules-glossary.md:875",
        quote:
          "Make note of your check's total, which is the DC for a creature to find you with a Wisdom (Perception) check.",
      },
      {
        at: "rules-glossary.md:877",
        quote:
          "You stop being hidden immediately after any of the following occurs: you make a sound louder than a whisper, an enemy finds you",
      },
      {
        at: "classes.md:7057",
        quote:
          "On your turn, you can take one of the following actions as a Bonus Action: Dash, Disengage, or Hide.",
      },
    ],
    start: {
      "rogue.bonusAction": "ready",
      "rogue.action": "ready",
      "rogue.conditions": [],
      "barbarian.action": "ready",
      "effect.rage": "active",
    },
    steps: [
      {
        step: "action",
        by: "rogue",
        text: "Hides with Cunning Action behind Total Cover",
        then: { "rogue.bonusAction": "spent" },
      },
      {
        step: "roll",
        kind: "check",
        id: "c1",
        by: "rogue",
        dice: "1d20",
        values: [10],
        add: { Dexterity: 3, Expertise: 4 },
        total: 17,
        against: 15,
        outcome: "success",
        then: { "rogue.conditions": ["Invisible"] },
      },
      {
        step: "action",
        by: "barbarian",
        text: "Takes the Search action to find the Rogue",
        then: { "barbarian.action": "spent" },
      },
      {
        step: "choice",
        id: "ability",
        by: "barbarian",
        question: "Make this Perception check as a Strength check?",
        legal: ["strength", "wisdom"],
        answer: "strength",
      },
      {
        step: "roll",
        kind: "check",
        id: "c2",
        by: "barbarian",
        dice: "1d20",
        values: [9, 13],
        mode: "advantage",
        add: { Strength: 3, Proficiency: 2 },
        total: 18,
        against: 17,
        outcome: "success",
        then: { "rogue.conditions": [] },
      },
    ],
    end: { "rogue.bonusAction": "spent", "barbarian.action": "spent" },
  },

  // ---- 9. Martial Arts ----
  {
    id: "martial-arts-two-strikes",
    tests: "monk_martial_arts",
    meets: [],
    title: "Two Unarmed Strikes with Dexterity and a d6",
    srd: [
      {
        at: "classes.md:5139",
        quote: "You can make an Unarmed Strike as a Bonus Action.",
      },
      {
        at: "classes.md:5141",
        quote:
          "You can roll 1d6 in place of the normal damage of your Unarmed Strike or Monk weapons.",
      },
      {
        at: "classes.md:5143",
        quote:
          "You can use your Dexterity modifier instead of your Strength modifier for the attack and damage rolls of your Unarmed Strikes and Monk weapons.",
      },
      {
        at: "rules-glossary.md:1497",
        quote:
          "On a hit, the target takes Bludgeoning damage equal to 1 plus your Strength modifier.",
      },
      {
        at: "playing-the-game.md:1205",
        quote:
          "When you would reduce a creature to 0 Hit Points with a melee attack, you can instead reduce the creature to 1 Hit Point and give it the Unconscious condition.",
      },
    ],
    start: {
      "monk.action": "ready",
      "monk.bonusAction": "ready",
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "monk",
        text: "Takes the Attack action with an Unarmed Strike, using Dexterity +3 and the d6",
        then: { "monk.action": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "monk",
        dice: "1d20",
        values: [10],
        add: { Dexterity: 3, Proficiency: 2 },
        total: 15,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "monk",
        dice: "1d6",
        values: [3],
        add: { Dexterity: 3 },
        total: 6,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Unarmed Strike",
        type: "Bludgeoning",
        work: [6],
        then: { "goblin.hp": 4 },
      },
      {
        step: "action",
        by: "monk",
        text: "Makes the Bonus Unarmed Strike",
        then: { "monk.bonusAction": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "monk",
        dice: "1d20",
        values: [12],
        add: { Dexterity: 3, Proficiency: 2 },
        total: 17,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "monk",
        dice: "1d6",
        values: [1],
        add: { Dexterity: 3 },
        total: 4,
      },
      {
        step: "choice",
        id: "a2.knockOut",
        by: "monk",
        question:
          "This melee attack would reduce the Goblin to 0 Hit Points. Leave it at 1 and Unconscious instead?",
        legal: ["reduce to 0", "knock out"],
        answer: "reduce to 0",
      },
      {
        step: "damage",
        to: "goblin",
        from: "Unarmed Strike",
        type: "Bludgeoning",
        work: [4],
        then: { "goblin.hp": 0 },
      },
    ],
    end: {
      "monk.action": "spent",
      "monk.bonusAction": "spent",
      "goblin.hp": 0,
    },
    reading:
      "The player names the ability and the die together with the strike. No question interrupts the attack for them.",
  },
  {
    id: "martial-arts-or-light",
    tests: "monk_martial_arts",
    meets: ["property_light"],
    title:
      "Two offers compete for one Bonus Action, and only the Unarmed Strike adds Dexterity",
    srd: [
      {
        at: "playing-the-game.md:687",
        quote:
          "You can take only one Bonus Action on your turn, so you must choose which Bonus Action to use if you have more than one available.",
      },
      {
        at: "equipment.md:76",
        quote:
          "you don't add your ability modifier to the extra attack's damage unless that modifier is negative",
      },
    ],
    start: {
      "monk.action": "ready",
      "monk.bonusAction": "ready",
      "ogre.hp": 68,
    },
    steps: [
      {
        step: "action",
        by: "monk",
        text: "Takes the Attack action with one of two Shortswords",
        then: { "monk.action": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "monk",
        dice: "1d20",
        values: [10],
        add: { Dexterity: 3, Proficiency: 2 },
        total: 15,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "monk",
        dice: "1d6",
        values: [2],
        add: { Dexterity: 3 },
        total: 5,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Shortsword",
        type: "Piercing",
        work: [5],
        then: { "ogre.hp": 63 },
      },
      {
        step: "action",
        by: "monk",
        text: "Makes the Bonus Unarmed Strike and not the Light property's attack",
        then: { "monk.bonusAction": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "monk",
        dice: "1d20",
        values: [13],
        add: { Dexterity: 3, Proficiency: 2 },
        total: 18,
        against: 11,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "monk",
        dice: "1d6",
        values: [5],
        add: { Dexterity: 3 },
        total: 8,
      },
      {
        step: "damage",
        to: "ogre",
        from: "Unarmed Strike",
        type: "Bludgeoning",
        work: [8],
        then: { "ogre.hp": 55 },
      },
      {
        step: "refused",
        by: "monk",
        text: "Makes the Light property's extra attack with the other Shortsword",
        because: "The Bonus Action is spent",
      },
    ],
    end: { "monk.action": "spent", "monk.bonusAction": "spent", "ogre.hp": 55 },
  },

  // ---- 10. Topple ----
  {
    id: "topple-then-advantage",
    tests: "mastery_topple",
    meets: [],
    title: "The Tough falls Prone and the next attack has Advantage",
    srd: [
      {
        at: "equipment.md:110",
        quote:
          "If you hit a creature with this weapon, you can force the creature to make a Constitution saving throw (DC 8 plus the ability modifier used to make the attack roll and your Proficiency Bonus). On a failed save, the creature has the Prone condition.",
      },
      {
        at: "rules-glossary.md:1189",
        quote:
          "An attack roll against you has Advantage if the attacker is within 5 feet of you.",
      },
    ],
    start: { "tough.hp": 32, "tough.conditions": [] },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Tough with a Battleaxe",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20",
        values: [10],
        add: { Strength: 3, Proficiency: 2 },
        total: 15,
        against: 12,
        outcome: "hit",
      },
      {
        step: "choice",
        id: "a1.order",
        by: "fighter",
        question: "Which comes first?",
        legal: ["damage", "topple"],
        answer: "damage",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "fighter",
        dice: "1d8",
        values: [5],
        add: { Strength: 3 },
        total: 8,
      },
      {
        step: "damage",
        to: "tough",
        from: "Battleaxe",
        type: "Slashing",
        work: [8],
        then: { "tough.hp": 24 },
      },
      {
        step: "choice",
        id: "a1.topple",
        by: "fighter",
        question: "Topple the Tough?",
        legal: ["topple", "decline"],
        answer: "topple",
      },
      {
        step: "roll",
        kind: "save",
        id: "a1.save",
        by: "tough",
        dice: "1d20",
        values: [9],
        add: { Constitution: 2 },
        total: 11,
        against: 13,
        outcome: "failure",
        then: { "tough.conditions": ["Prone"] },
      },
      {
        step: "action",
        by: "fighter",
        text: "Attacks again on its next turn. The Tough is still down",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "fighter",
        dice: "1d20",
        values: [3, 5],
        mode: "advantage",
        add: { Strength: 3, Proficiency: 2 },
        total: 10,
        against: 12,
        outcome: "miss",
      },
    ],
    end: { "tough.hp": 24, "tough.conditions": ["Prone"] },
    notAsked: ["Topple after a miss"],
  },
  {
    id: "topple-against-shield",
    tests: "mastery_topple",
    meets: ["shield"],
    title:
      "Shield takes the hit and Topple with it. A natural 20 gets through and topples",
    srd: [
      {
        at: "equipment.md:110",
        quote:
          "If you hit a creature with this weapon, you can force the creature to make a Constitution saving throw",
      },
      {
        at: "spells.md:4915",
        quote: "bonus to AC, including against the triggering attack",
      },
    ],
    start: {
      "rogue.hp": 43,
      "rogue.ac": 16,
      "rogue.conditions": [],
      "rogue.reaction": "ready",
      "rogue.shieldCastings": 1,
    },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Rogue with a Battleaxe",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20",
        values: [12],
        add: { Strength: 4, Proficiency: 3 },
        total: 19,
        against: 16,
        outcome: "hit",
      },
      {
        step: "choice",
        id: "a1.shield",
        by: "rogue",
        question: "You are hit. Cast Shield?",
        legal: ["shield", "decline"],
        answer: "shield",
        then: {
          "rogue.reaction": "spent",
          "rogue.shieldCastings": 0,
          "rogue.ac": 21,
        },
      },
      { step: "recheck", roll: "a1", total: 19, against: 21, outcome: "miss" },
      { step: "action", by: "fighter", text: "Attacks the Rogue again" },
      {
        step: "roll",
        kind: "attack",
        id: "a2",
        by: "fighter",
        dice: "1d20",
        values: [20],
        add: { Strength: 4, Proficiency: 3 },
        total: 27,
        against: 21,
        outcome: "critical hit",
      },
      {
        step: "choice",
        id: "a2.order",
        by: "fighter",
        question: "Which comes first?",
        legal: ["damage", "topple"],
        answer: "damage",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a2.damage",
        by: "fighter",
        dice: "2d8",
        values: [3, 6],
        add: { Strength: 4 },
        total: 13,
      },
      {
        step: "damage",
        to: "rogue",
        from: "Battleaxe",
        type: "Slashing",
        work: [13],
        then: { "rogue.hp": 30 },
      },
      {
        step: "choice",
        id: "a2.topple",
        by: "fighter",
        question: "Topple the Rogue?",
        legal: ["topple", "decline"],
        answer: "topple",
      },
      {
        step: "roll",
        kind: "save",
        id: "a2.save",
        by: "rogue",
        dice: "1d20",
        values: [8],
        add: { Constitution: 3 },
        total: 11,
        against: 15,
        outcome: "failure",
        then: { "rogue.conditions": ["Prone"] },
      },
    ],
    end: {
      "rogue.hp": 30,
      "rogue.ac": 21,
      "rogue.conditions": ["Prone"],
      "rogue.reaction": "spent",
      "rogue.shieldCastings": 0,
    },
    notAsked: ["Topple after the attack that Shield turned into a miss"],
  },

  // ---- 11. Second Wind ----
  {
    id: "second-wind-twice",
    tests: "fighter_second_wind",
    meets: [],
    title: "Two uses, one a turn, never above the maximum",
    srd: [
      {
        at: "classes.md:4796",
        quote:
          "As a Bonus Action, you can use it to regain Hit Points equal to 1d10 plus your Fighter level.",
      },
      { at: "classes.md:4798", quote: "You can use this feature twice." },
      {
        at: "playing-the-game.md:1207",
        quote: "Your Hit Points can't exceed your Hit Point maximum",
      },
    ],
    start: {
      "fighter.hp": 5,
      "fighter.maxHp": 20,
      "fighter.bonusAction": "ready",
      "fighter.secondWind": 2,
    },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Uses Second Wind (Fighter level 2)",
        then: { "fighter.bonusAction": "spent", "fighter.secondWind": 1 },
      },
      {
        step: "roll",
        kind: "dice",
        id: "h1",
        by: "fighter",
        dice: "1d10",
        values: [6],
        add: { "Fighter level": 2 },
        total: 8,
        then: { "fighter.hp": 13 },
      },
      {
        step: "refused",
        by: "fighter",
        text: "Uses Second Wind again this turn",
        because: "The Bonus Action is spent",
      },
      {
        step: "action",
        by: "fighter",
        text: "Uses it on the next turn",
        then: { "fighter.secondWind": 0 },
      },
      {
        step: "roll",
        kind: "dice",
        id: "h2",
        by: "fighter",
        dice: "1d10",
        values: [9],
        add: { "Fighter level": 2 },
        total: 11,
        then: { "fighter.hp": 20 },
      },
      {
        step: "refused",
        by: "fighter",
        text: "Uses it on a third turn",
        because: "No use is left",
      },
    ],
    end: {
      "fighter.hp": 20,
      "fighter.bonusAction": "spent",
      "fighter.secondWind": 0,
    },
  },
  {
    id: "second-wind-after-nick",
    tests: "fighter_second_wind",
    meets: ["mastery_nick"],
    title: "Nick leaves the Bonus Action for Second Wind",
    srd: [
      {
        at: "equipment.md:102",
        quote:
          "you can make it as part of the Attack action instead of as a Bonus Action",
      },
      {
        at: "classes.md:4796",
        quote:
          "As a Bonus Action, you can use it to regain Hit Points equal to 1d10 plus your Fighter level.",
      },
    ],
    start: {
      "fighter.hp": 4,
      "fighter.maxHp": 12,
      "fighter.action": "ready",
      "fighter.bonusAction": "ready",
      "fighter.secondWind": 2,
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "fighter",
        text: "Attacks the Goblin with a Shortsword. The other hand holds a Scimitar with Nick",
        then: { "fighter.action": "spent" },
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "fighter",
        dice: "1d20",
        values: [11],
        add: { Strength: 3, Proficiency: 2 },
        total: 16,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "fighter",
        dice: "1d6",
        values: [3],
        add: { Strength: 3 },
        total: 6,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Shortsword",
        type: "Piercing",
        work: [6],
        then: { "goblin.hp": 4 },
      },
      {
        step: "choice",
        id: "nick",
        by: "fighter",
        question: "Make the extra attack of the Light property now?",
        legal: ["nick", "decline"],
        answer: "nick",
      },
      {
        step: "roll",
        kind: "attack",
        id: "n",
        by: "fighter",
        dice: "1d20",
        values: [13],
        add: { Strength: 3, Proficiency: 2 },
        total: 18,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "n.damage",
        by: "fighter",
        dice: "1d6",
        values: [2],
        add: {},
        total: 2,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Scimitar",
        type: "Slashing",
        work: [2],
        then: { "goblin.hp": 2 },
      },
      {
        step: "action",
        by: "fighter",
        text: "Uses Second Wind (Fighter level 1)",
        then: { "fighter.bonusAction": "spent", "fighter.secondWind": 1 },
      },
      {
        step: "roll",
        kind: "dice",
        id: "h1",
        by: "fighter",
        dice: "1d10",
        values: [6],
        add: { "Fighter level": 1 },
        total: 7,
        then: { "fighter.hp": 11 },
      },
    ],
    end: {
      "fighter.hp": 11,
      "fighter.action": "spent",
      "fighter.bonusAction": "spent",
      "fighter.secondWind": 1,
      "goblin.hp": 2,
    },
  },

  // ---- 12. Alter Self ----
  {
    id: "alter-self-claws-then-gills",
    tests: "alter_self",
    meets: [],
    title:
      "Claws strike with Intelligence, and a Magic action swaps them for gills",
    srd: [
      {
        at: "spells.md:325",
        quote:
          "Choose one of the following options. Its effects last for the duration, during which you can take a Magic action to replace the option you chose with a different one.",
      },
      {
        at: "spells.md:331",
        quote:
          "it deals 1d6 damage of the type in parentheses instead of dealing the normal damage for your Unarmed Strike, and you use your spellcasting ability modifier for the attack and damage rolls rather than using Strength.",
      },
    ],
    start: {
      "wizard.slots2": 3,
      "wizard.action": "ready",
      "wizard.concentration": "none",
      "wizard.swimSpeed": 0,
      "effect.alter_self": "none",
      "goblin.hp": 10,
    },
    steps: [
      {
        step: "action",
        by: "wizard",
        text: "Casts Alter Self",
        then: {
          "wizard.slots2": 2,
          "wizard.action": "spent",
        },
      },
      {
        step: "choice",
        id: "option",
        by: "wizard",
        question: "Which option?",
        legal: ["Aquatic Adaptation", "Change Appearance", "Natural Weapons"],
        answer: "Natural Weapons",
      },
      {
        step: "choice",
        id: "growth",
        by: "wizard",
        question: "Which growth?",
        legal: ["claws", "fangs", "horns", "hooves"],
        answer: "claws",
        then: {
          "effect.alter_self": "claws",
          "wizard.concentration": "alter_self",
        },
      },
      {
        step: "action",
        by: "wizard",
        text: "Strikes the Goblin with its claws on the next turn",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "wizard",
        dice: "1d20",
        values: [9],
        add: { Intelligence: 4, Proficiency: 3 },
        total: 16,
        against: 15,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "wizard",
        dice: "1d6",
        values: [3],
        add: { Intelligence: 4 },
        total: 7,
      },
      {
        step: "damage",
        to: "goblin",
        from: "Claws",
        type: "Slashing",
        work: [7],
        then: { "goblin.hp": 3 },
      },
      {
        step: "action",
        by: "wizard",
        text: "Takes a Magic action on the next turn to replace the option",
      },
      {
        step: "choice",
        id: "replace",
        by: "wizard",
        question: "Which option instead?",
        legal: ["Aquatic Adaptation", "Change Appearance"],
        answer: "Aquatic Adaptation",
        then: { "effect.alter_self": "gills", "wizard.swimSpeed": 30 },
      },
    ],
    end: {
      "wizard.slots2": 2,
      "wizard.action": "spent",
      "wizard.concentration": "alter_self",
      "wizard.swimSpeed": 30,
      "effect.alter_self": "gills",
      "goblin.hp": 3,
    },
  },
  {
    id: "alter-self-lets-go",
    tests: "alter_self",
    meets: ["hold_person"],
    title:
      "Starting Alter Self frees the Tough before the option is chosen, so the claws get no Advantage",
    srd: [
      {
        at: "rules-glossary.md:455",
        quote:
          "You lose Concentration on an effect the moment you start casting a spell that requires Concentration",
      },
      { at: "spells.md:323", quote: "Concentration, up to 1 hour" },
    ],
    start: {
      "wizard.slots2": 2,
      "wizard.action": "ready",
      "wizard.concentration": "hold_person",
      "effect.alter_self": "none",
      "tough.hp": 32,
      "tough.conditions": ["Incapacitated", "Paralyzed"],
    },
    steps: [
      {
        step: "action",
        by: "wizard",
        text: "Casts Alter Self while holding the Tough",
        then: {
          "wizard.slots2": 1,
          "wizard.action": "spent",
          "wizard.concentration": "none",
          "tough.conditions": [],
        },
      },
      {
        step: "choice",
        id: "option",
        by: "wizard",
        question: "Which option?",
        legal: ["Aquatic Adaptation", "Change Appearance", "Natural Weapons"],
        answer: "Natural Weapons",
      },
      {
        step: "choice",
        id: "growth",
        by: "wizard",
        question: "Which growth?",
        legal: ["claws", "fangs", "horns", "hooves"],
        answer: "claws",
        then: {
          "effect.alter_self": "claws",
          "wizard.concentration": "alter_self",
        },
      },
      {
        step: "action",
        by: "wizard",
        text: "Strikes the Tough on the next turn",
      },
      {
        step: "roll",
        kind: "attack",
        id: "a1",
        by: "wizard",
        dice: "1d20",
        values: [9],
        add: { Intelligence: 4, Proficiency: 3 },
        total: 16,
        against: 12,
        outcome: "hit",
      },
      {
        step: "roll",
        kind: "dice",
        id: "a1.damage",
        by: "wizard",
        dice: "1d6",
        values: [5],
        add: { Intelligence: 4 },
        total: 9,
      },
      {
        step: "damage",
        to: "tough",
        from: "Claws",
        type: "Slashing",
        work: [9],
        then: { "tough.hp": 23 },
      },
    ],
    end: {
      "wizard.slots2": 1,
      "wizard.action": "spent",
      "wizard.concentration": "alter_self",
      "effect.alter_self": "claws",
      "tough.hp": 23,
      "tough.conditions": [],
    },
  },
];
