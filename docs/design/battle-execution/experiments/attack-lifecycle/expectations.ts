// Expected play for scenes that the frozen sets do not contain. Written from
// the rules text and committed before attack.ts existed.
import type { World } from "../ordered-hit/core";
import type { Combatant } from "../composition-series/mastery-and-miss/mechanics";
import type { Question } from "../composition-series/mastery-and-miss/sets";

export type { Question };
export type Fighter = Combatant &
  Readonly<{
    bardicDie?: boolean;
    inspiration?: boolean;
    brutalStrikeUsed?: boolean;
  }>;
export type Expected = Readonly<{
  world: World;
  questions: readonly Question[];
  after: Readonly<Record<string, Partial<Fighter>>>;
}>;

function world(creatures: Record<string, Partial<Fighter>>): World {
  const everyone = { striker: {}, target: {}, second: {}, ally: {} };
  return {
    creatures: Object.fromEntries(
      Object.entries({ ...everyone, ...creatures }).map(([id, change]) => [
        id,
        { hp: 22, maxHp: 22, ac: 15, ...change },
      ]),
    ),
    turn: 1,
    losses: {},
  };
}

const caster = { reaction: true, slot: true };
const bard = { reaction: true, bardicDie: true };
const rebuke: readonly Question[] = [
  ["swing Hellish Rebuke?", true],
  ["swing Hellish Rebuke save succeeds", true],
  ["swing Hellish Rebuke damage", [4, 6]],
];
const ray: readonly Question[] = [
  ["swing readied Ray?", true],
  ["swing Ray attack", [14]],
  ["swing Ray damage Ray of Frost", [4]],
];
const whoAnswers = "swing order responses (0: Hellish Rebuke, 1: readied Ray)";
const whoContests = "swing who responds first (0: Cutting Words, 1: Shield)";
const bothAnswered = {
  target: { hp: 15, reaction: false },
  ally: { reaction: false },
  striker: { hp: 13 },
};

// A longsword or greatsword attack adds 5 to the d20 and 3 to the damage.
export const expected = {
  // classes.md#L858 "when the creature fails a D20 Test, the creature can roll
  // the Bardic Inspiration die and add the number rolled". Ruling A70: a
  // Reaction such as Shield that turns a success into a failure opens it.
  "Shield makes a hit miss, and Bardic Inspiration makes it hit again": {
    world: world({ striker: { bardicDie: true }, target: caster }),
    questions: [
      ["swing attack", [12]],
      ["swing Shield?", true],
      ["swing Bardic Inspiration?", true],
      ["swing Bardic Inspiration d6", [3]],
      ["swing damage longsword", [4]],
    ],
    after: {
      striker: { bardicDie: false },
      target: { hp: 15, ac: 20, reaction: false },
    },
  },
  "the Bardic Inspiration die is one short of Shield": {
    world: world({ striker: { bardicDie: true }, target: caster }),
    questions: [
      ["swing attack", [12]],
      ["swing Shield?", true],
      ["swing Bardic Inspiration?", true],
      ["swing Bardic Inspiration d6", [2]],
    ],
    after: { striker: { bardicDie: false }, target: { hp: 22, ac: 20 } },
  },
  // classes.md#L1735: Cutting Words answers a success on an attack roll. Two
  // creatures answer one hit, so the turn's creature says who goes first
  // (rules-glossary.md#L1297). Shield needs a hit, so it can become moot.
  "Cutting Words first leaves no hit for Shield": {
    world: world({ target: caster, ally: bard }),
    questions: [
      ["swing attack", [12]],
      [whoContests, 0],
      ["swing Cutting Words?", true],
      ["swing Cutting Words d6", [3]],
    ],
    after: {
      target: { hp: 22, ac: 15, reaction: true, slot: true },
      ally: { reaction: false, bardicDie: false },
    },
  },
  "Cutting Words falls short and Shield is still offered": {
    world: world({ target: caster, ally: bard }),
    questions: [
      ["swing attack", [12]],
      [whoContests, 0],
      ["swing Cutting Words?", true],
      ["swing Cutting Words d6", [1]],
      ["swing Shield?", true],
    ],
    after: { target: { hp: 22, ac: 20, reaction: false } },
  },
  "Shield first leaves no hit for Cutting Words": {
    world: world({ target: caster, ally: bard }),
    questions: [
      ["swing attack", [12]],
      [whoContests, 1],
      ["swing Shield?", true],
    ],
    after: {
      target: { hp: 22, ac: 20, reaction: false },
      ally: { reaction: true, bardicDie: true },
    },
  },
  // playing-the-game.md#L697 "a Reaction takes place immediately after its
  // trigger". Two creatures answer one damage at the same time.
  "the turn's creature puts Hellish Rebuke before a readied Ray": {
    world: world({ target: caster, ally: { reaction: true } }),
    questions: [
      ["swing attack", [12]],
      ["swing damage longsword", [4]],
      [whoAnswers, [0, 1]],
      ...rebuke,
      ...ray,
    ],
    after: bothAnswered,
  },
  "the turn's creature puts the readied Ray before Hellish Rebuke": {
    world: world({ target: caster, ally: { reaction: true } }),
    questions: [
      ["swing attack", [12]],
      ["swing damage longsword", [4]],
      [whoAnswers, [1, 0]],
      ...ray,
      ...rebuke,
    ],
    after: bothAnswered,
  },
  // spells.md#L5880 "it has Resistance to all damage. Also, each time it takes
  // damage, you take the same amount of damage." 4 + 3 = 7, halved to 3. The
  // bond and the target's Concentration save are both due at once, and neither
  // is a Reaction. The +1 to AC is supplied as 15.
  "Warding Bond before the target's own Concentration save": {
    world: world({
      target: { concentration: "Bane" },
      ally: { concentration: "Bless" },
    }),
    questions: [
      ["swing attack", [12]],
      ["swing damage longsword", [4]],
      ["swing order responses (0: Concentration, 1: Warding Bond)", [1, 0]],
      ["swing Warding Bond Concentration DC 10 fails?", true],
      ["swing Concentration DC 10 fails?", false],
    ],
    after: {
      target: { hp: 19, concentration: "Bane" },
      ally: { hp: 19, concentration: undefined },
    },
  },
  // playing-the-game.md#L393 "the attack misses regardless of any modifiers or
  // the target's AC". 1 + 5 would reach AC 5.
  "a natural 1 misses AC 5 and still Grazes": {
    world: world({ target: { ac: 5 } }),
    questions: [
      ["swing attack", [1]],
      ["swing Graze?", true],
    ],
    after: { target: { hp: 19 } },
  },
  // playing-the-game.md#L413 "you can reroll or replace only one die, not both.
  // You choose which one."
  "Heroic Inspiration rerolls one of two d20s": {
    world: world({ striker: { inspiration: true } }),
    questions: [
      ["swing attack (advantage)", [3, 8]],
      ["swing Heroic Inspiration on the d20?", 0],
      ["swing d20 reroll", [15]],
      ["swing damage longsword", [4]],
    ],
    after: { striker: { inspiration: false }, target: { hp: 15 } },
  },
  // rules-glossary.md#L867 "reroll any die immediately after rolling it".
  "Heroic Inspiration rerolls a damage die": {
    world: world({ striker: { inspiration: true } }),
    questions: [
      ["swing attack", [12]],
      ["swing Heroic Inspiration on the d20?", false],
      ["swing damage longsword", [1]],
      ["swing Heroic Inspiration on the damage longsword?", true],
      ["swing damage longsword reroll", [8]],
    ],
    after: { striker: { inspiration: false }, target: { hp: 11 } },
  },
  // Synthetic: no second die of this kind appears at level 1.
  "two equal added dice are ordered by the turn's creature": {
    world: world({}),
    questions: [
      ["swing attack", [8]],
      ["swing order added dice (0: Bless, 1: Second die)", [1, 0]],
      ["swing Second die d4", [1]],
      ["swing Bless d4", [2]],
      ["swing damage longsword", [4]],
    ],
    after: { target: { hp: 15 } },
  },
  // classes.md#L308 "one Strength-based attack roll of your choice on your
  // turn". The extra d10 belongs to that roll, and Cleave makes another one.
  "Cleave does not inherit the Brutal Strike of the first roll": {
    world: world({}),
    questions: [
      ["swing forgo Advantage for Brutal Strike (Hamstring Blow)?", true],
      ["swing attack", [12]],
      ["swing damage greataxe", [7]],
      ["swing damage Brutal Strike", [5]],
      ["swing Cleave?", true],
      ["swing Cleave attack (advantage)", [12, 3]],
      ["swing Cleave damage greataxe", [5]],
    ],
    after: {
      target: { hp: 7, hamstringSpeedReduction: 15 },
      second: { hp: 17, hamstringSpeedReduction: undefined },
    },
  },
  // spells.md#L4709 "The spell ends if the warded creature makes an attack
  // roll". The miss deals no damage and casts nothing.
  "a warded creature's missed attack roll ends its ward": {
    world: world({ striker: { ward: true } }),
    questions: [["swing attack", [5]]],
    after: { striker: { ward: false }, target: { hp: 22 } },
  },
} as const satisfies Record<string, Expected>;
