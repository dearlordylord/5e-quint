// The cases that the reviewers named as the most likely to break a kernel
// without a battle. Expected from the SRD before the kernel played them.
import { asks, attack, caster, swordsman } from "../prototype/own-scenes";
import type { OwnScene } from "../prototype/own-scenes";
import { held } from "../prototype/table";

/** A Rogue who also has Shield. A mace hits Armor Class 10 with a 5. */
const both = { ...caster, slots: { 1: 1 } };
const [shield, dodge] = [
  held("rogue", "shield"),
  held("rogue", "rogue_uncanny_dodge"),
];
/** Armor against one attack that costs nothing. No SRD rule does this. */
const ward = {
  id: "synthetic_ward",
  name: "Ward",
  srd: [{ quote: "", at: "synthetic" }],
  omits: [],
  statements: [
    {
      kind: "before",
      event: {
        kind: "attack_hit",
        attacker: "anyone",
        target: "me",
        weapon: "any",
      },
      may: { by: "me", pay: "nothing" },
      do: [
        {
          kind: "begin",
          on: "me",
          lasts: { kind: "this_attack" },
          statements: [
            { kind: "give", effect: { kind: "modify_ac", bonus: 5 } },
          ],
        },
      ],
    },
  ],
};

/** Damage that a hit causes and that is not the attack's. */
const spite = {
  ...ward,
  id: "synthetic_spite",
  name: "Spite",
  statements: [
    {
      kind: "after",
      event: {
        kind: "attack_hit",
        attacker: "me",
        target: "anyone",
        weapon: "any",
      },
      do: [
        {
          kind: "damage",
          dealer: "me",
          to: "target",
          amount: { kind: "dice", count: 1, sides: 6, plus: 0 },
          type: "fire",
        },
      ],
    },
  ],
};

export const criticalScenes: readonly OwnScene[] = [
  {
    id: "a-miss-offers-nothing",
    because:
      "Shield is taken when you are hit by an attack roll (spells.md:4909), Uncanny Dodge when an attacker hits you with one (classes.md:7087). 4 + 5 misses Armor Class 10.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, dodge],
    steps: [attack("fighter", "rogue"), asks("attack roll", "fighter", [4])],
    end: { "rogue.hp": 40, "rogue.reaction": true, "rogue.slots": { 1: 1 } },
  },
  {
    id: "shield-leaves-nothing-to-dodge",
    because:
      "+5 to AC, including against the triggering attack (spells.md:4914), so 12 misses 15. Uncanny Dodge needs an attacker that hits (classes.md:7087).",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, dodge],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "rogue", true),
    ],
    end: {
      "rogue.hp": 40,
      "rogue.reaction": false,
      "rogue.slots": { 1: 0 },
      begun: ["shield"],
    },
  },
  {
    id: "shield-declined-then-dodge",
    because:
      "A declined Shield spends nothing, and 12 still hits. Uncanny Dodge halves 4 + 3 to 3 (classes.md:7087), and it is chosen before the damage is rolled.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, dodge],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "rogue", false),
      asks("Uncanny Dodge", "rogue", true),
      asks("damage roll", "fighter", [4]),
    ],
    end: {
      "rogue.hp": 37,
      "rogue.reaction": false,
      "rogue.slots": { 1: 1 },
      begun: [],
    },
  },
  {
    id: "both-declined",
    because: "Nothing is spent and all of 4 + 3 is taken.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, dodge],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "rogue", false),
      asks("Uncanny Dodge", "rogue", false),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 33, "rogue.reaction": true, "rogue.slots": { 1: 1 } },
  },
  {
    id: "a-shield-that-does-not-help",
    because:
      "15 + 5 hits 15 as well. Whoever took a Reaction can't take another until the start of its next turn (playing-the-game.md:695), so nothing is left for Uncanny Dodge.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, dodge],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("Shield", "rogue", true),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 33, "rogue.reaction": false, "rogue.slots": { 1: 0 } },
  },
  {
    id: "one-defence-is-enough",
    because:
      "Synthetic. A Reaction takes place immediately after its trigger (playing-the-game.md:697). Once Shield has made 12 a miss, there is no hit for the Ward to answer.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [shield, held("rogue", ward.id)],
    documents: [ward],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "rogue", true),
    ],
    end: { "rogue.hp": 40, begun: ["shield"] },
  },
  {
    id: "a-dodge-halves-only-the-attack",
    because:
      "Synthetic. Uncanny Dodge halves the attack's damage (classes.md:7087), so 4 Fire from elsewhere is taken whole while the attack is still going on, and 4 + 3 becomes 3.",
    creatures: { fighter: swordsman, rogue: both },
    rules: [dodge, held("fighter", spite.id)],
    documents: [spite],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Uncanny Dodge", "rogue", true),
      asks("what happens next", "fighter", "Spite (fighter)", [
        "Spite (fighter)",
        "the attack's damage",
      ]),
      asks("damage roll", "fighter", [4]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 33, begun: [] },
  },
  {
    id: "a-fireball-hits-nobody",
    because:
      "Fireball has no attack roll (spells.md:2440), so neither Shield nor Uncanny Dodge can answer it, whoever stands in it. 28 on each failed save, rolled once (playing-the-game.md:1170).",
    creatures: {
      wizard: { ...caster, slots: { 3: 1 } },
      rogue: { ...both, at: [100, 0] },
      second: { ...both, at: [105, 0] },
    },
    rules: [
      held("wizard", "fireball"),
      shield,
      dodge,
      held("second", "shield"),
      held("second", "rogue_uncanny_dodge"),
    ],
    steps: [
      { kind: "cast", caster: "wizard", spell: "fireball", at: [100, 0] },
      asks("dex save", "rogue", [2]),
      asks("dex save", "second", [2]),
      asks("damage roll", "wizard", [4, 3, 5, 2, 6, 1, 4, 3]),
    ],
    end: { "rogue.hp": 12, "second.hp": 12, "rogue.reaction": true },
  },
  {
    id: "counterspell-on-the-shield-of-a-rogue",
    because:
      "The Reaction is wasted and the slot isn't expended (spells.md:1497). 12 still hits, and Uncanny Dodge has no Reaction left.",
    creatures: {
      fighter: swordsman,
      rogue: { ...both, saves: { con: 0 } },
      mage: { ...caster, slots: { 3: 1 }, at: [30, 0] },
    },
    rules: [shield, dodge, held("mage", "counterspell")],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "rogue", true),
      asks("Counterspell", "mage", true),
      asks("con save", "rogue", [1]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 33, "rogue.reaction": false, "rogue.slots": { 1: 1 } },
  },
];

/**
 * The strongest counterexample. Shield from data has turned one attack into a
 * miss. A later attack in the same turn is resolved by the battle alone, with
 * its own record and without the kernel or any rule. "Until the start of your
 * next turn, you have a +5 bonus to AC" (spells.md:4914).
 */
export const laterNativeAttack = {
  id: "shield-counts-in-a-later-native-attack",
  first: "shield-leaves-nothing-to-dodge",
  target: "rogue",
  inTheSameTurn: [
    { total: 12, natural: 7, ac: 15, hits: false },
    { total: 14, natural: 9, ac: 15, hits: false },
    { total: 15, natural: 10, ac: 15, hits: true },
  ],
  fromTheStartOfTheNextTurn: [{ total: 12, natural: 7, ac: 10, hits: true }],
} as const;
