// The laws that the first Core did not have, each as a scene. Expected from the
// SRD before the second Core existed. "Synthetic" rules are in no book. They
// show that a law does not know the rule it was found with.
import { asks, attack, cast, caster, endTurn, swordsman } from "./own-scenes";
import type { OwnScene } from "./own-scenes";
import { begun, begunIn, held } from "./table";
import type { Instance } from "./core";

const synthetic = (
  id: string,
  name: string,
  statements: readonly unknown[],
) => ({
  id,
  name,
  srd: [{ quote: "", at: "synthetic" }],
  omits: [],
  statements,
});
const iAmHit = {
  kind: "attack_hit",
  attacker: "anyone",
  target: "me",
  weapon: "any",
};
const onMeForThisAttack = (...statements: unknown[]) => ({
  kind: "begin",
  on: "me",
  lasts: { kind: "this_attack" },
  statements,
});
/** Gives something for this attack that does not touch its damage. */
const harmless = synthetic("synthetic_harmless", "Harmless Gift", [
  {
    kind: "after",
    event: iAmHit,
    may: { by: "me", pay: "nothing" },
    do: [
      onMeForThisAttack({
        kind: "give",
        effect: { kind: "modify_saving_throws", bonus: 1 },
      }),
    ],
  },
]);
/** A halving of this attack that depends on a save. */
const steady = synthetic("synthetic_steady", "Steady", [
  {
    kind: "after",
    event: iAmHit,
    do: [
      {
        kind: "save",
        who: "me",
        ability: "con",
        dc: { kind: "spell_save_dc", of: "me" },
        onFail: [],
        onSuccess: [
          onMeForThisAttack({
            kind: "change",
            amount: "damage_taken",
            from: "this_attack",
            by: "half_damage",
          }),
        ],
      },
    ],
  },
]);
/** Resistance that exists for one attack. */
const brace = synthetic("synthetic_brace", "Brace", [
  {
    kind: "after",
    event: iAmHit,
    may: { by: "me", pay: ["reaction"] },
    do: [
      onMeForThisAttack({
        kind: "give",
        effect: { kind: "resistance", to: "all" },
      }),
    ],
  },
]);
/** A die, a halving and an end, each under a condition or an event. */
const conditional = synthetic("synthetic_conditional", "Conditional", [
  {
    kind: "after",
    event: { kind: "turn_ends", creature: "me" },
    do: [
      {
        kind: "begin",
        on: "me",
        lasts: { kind: "timed", value: { amount: 1, unit: "minute" } },
        statements: [
          {
            kind: "give",
            effect: {
              kind: "roll_with_die",
              on: ["attack_roll"],
              sign: "+",
              sides: 4,
            },
            while: [{ kind: "at_0_hit_points", who: "source" }],
          },
          {
            kind: "end",
            when: { kind: "damage_dealt", dealer: "me", target: "anyone" },
          },
        ],
      },
    ],
  },
]);

/** Two damages at once on one creature. */
const twofold = {
  ...synthetic("synthetic_twofold", "Twofold", [
    {
      kind: "after",
      event: {
        kind: "spell_cast",
        spell: "this_spell",
        caster: "me",
        target: "anyone",
      },
      do: [
        {
          kind: "save",
          who: "target",
          ability: "dex",
          dc: { kind: "spell_save_dc", of: "me" },
          onFail: ["fire", "cold"].map((type) => ({
            kind: "damage",
            dealer: "me",
            to: "target",
            amount: { kind: "dice", count: 1, sides: 6, plus: 0 },
            type,
          })),
          onSuccess: [],
        },
      ],
    },
  ]),
  spell: { level: 1, time: "action", targets: { who: "anyone", upTo: 1 } },
};

const mage = { ...caster, saves: { con: 2, dex: 2 }, spellSaveDc: 15 };
const warm = (on: string, source = on): Instance =>
  begunIn("fire_shield", "/options/0/", on, source, 100);
const greatsword = {
  greatsword: {
    attackBonus: 6,
    abilityModifier: 3,
    dice: { count: 2, sides: 6 },
    type: "slashing",
    melee: true,
  },
} as const;

export const lawScenes: readonly OwnScene[] = [
  // ---- An action is checked, proposed and only then paid for ----
  {
    id: "not-a-lawful-action",
    because:
      "Shield is cast in response to its trigger (spells.md:171, 4909). A melee attack needs a target within reach (playing-the-game.md:1088), and it is nobody's turn but the Wizard's. A Paralyzed creature has a Speed of 0 (rules-glossary.md:1129).",
    creatures: {
      wizard: { ...swordsman, ...mage, slots: { 1: 1 } },
      goblin: { ...swordsman, at: [10, 0] },
      guard: { at: [5, 0] },
    },
    rules: [
      held("wizard", "shield"),
      begun("hold_person", "guard", "wizard", 10),
    ],
    steps: [
      { refused: cast("wizard", "shield", "wizard") },
      { refused: attack("wizard", "goblin") },
      { refused: attack("goblin", "wizard") },
      { refused: { kind: "move", who: "goblin", to: [5, 0] } },
      { refused: { kind: "move", who: "wizard", to: [35, 0] } },
      { kind: "move", who: "wizard", to: [5, 0] },
      endTurn,
      endTurn,
      { refused: { kind: "move", who: "guard", to: [10, 0] } },
    ],
    end: {
      "wizard.at": [5, 0],
      "wizard.slots": { 1: 1 },
      "wizard.reaction": true,
      "guard.at": [5, 0],
    },
  },
  {
    id: "a-target-that-cannot-be-affected",
    because:
      "If you cast a spell on someone that can't be affected by it, nothing happens to that target, but the slot is still expended (spells.md:236). A second Concentration spell ends the first the moment you start casting it (rules-glossary.md:455).",
    creatures: {
      cleric: { ...mage, slots: { 2: 1 } },
      beast: { humanoid: false, at: [30, 0] },
      guard: { at: [5, 0] },
    },
    rules: [
      held("cleric", "hold_person"),
      begun("hold_person", "guard", "cleric", 10),
    ],
    steps: [cast("cleric", "hold_person", "beast")],
    end: { begun: [], "cleric.slots": { 2: 0 } },
  },
  {
    id: "counterspell-on-shield",
    because:
      "Shield is a spell with components (spells.md:4911), so it can be countered (1492). The spell dissipates, the Reaction is wasted and the slot isn't expended (1497). 12 still hits Armor Class 10.",
    creatures: {
      fighter: swordsman,
      wizard: { ...mage, slots: { 1: 2 } },
      mage: { ...mage, slots: { 3: 1 }, at: [30, 0] },
    },
    rules: [held("wizard", "shield"), held("mage", "counterspell")],
    steps: [
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "wizard", true),
      asks("Counterspell", "mage", true),
      asks("con save", "wizard", [12]),
      asks("damage roll", "fighter", [4]),
    ],
    end: {
      "wizard.hp": 33,
      "wizard.reaction": false,
      "wizard.slots": { 1: 2 },
      "mage.reaction": false,
      "mage.slots": { 3: 0 },
      begun: [],
    },
  },
  {
    id: "counterspell-fails-on-shield",
    because:
      "The same with a successful save. 13 + 2 meets the DC of 15. Shield is cast and paid for, and 12 misses 15.",
    creatures: {
      fighter: swordsman,
      wizard: { ...mage, slots: { 1: 2 } },
      mage: { ...mage, slots: { 3: 1 }, at: [30, 0] },
    },
    rules: [held("wizard", "shield"), held("mage", "counterspell")],
    steps: [
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "wizard", true),
      asks("Counterspell", "mage", true),
      asks("con save", "wizard", [13]),
    ],
    end: {
      "wizard.hp": 40,
      "wizard.slots": { 1: 1 },
      "mage.slots": { 3: 0 },
      begun: ["shield"],
    },
  },
  {
    id: "counterspell-on-hold-person",
    because:
      "You lose Concentration the moment you start casting a spell that requires it (rules-glossary.md:455), even if that spell then fails. The slot isn't expended (spells.md:1497), so a slot can still be spent on this turn (167). The table says who has another action.",
    creatures: {
      cleric: { ...mage, slots: { 2: 1 } },
      mage: { ...mage, slots: { 3: 1 }, at: [30, 0] },
      guard: { at: [5, 0] },
      brute: { at: [5, 0], saves: { wis: 0 } },
    },
    rules: [
      held("cleric", "hold_person"),
      held("mage", "counterspell"),
      begun("hold_person", "guard", "cleric", 10),
    ],
    steps: [
      cast("cleric", "hold_person", "brute"),
      asks("Counterspell", "mage", true),
      asks("con save", "cleric", [1]),
      cast("cleric", "hold_person", "brute"),
      asks("wis save", "brute", [1]),
    ],
    end: { begun: ["hold_person"], "cleric.slots": { 2: 0 } },
  },
  {
    id: "feather-fall-is-countered",
    because:
      "Feather Fall is a Reaction spell too. Countered, it saves nobody. Everybody takes 1d6 for every 10 feet and is Prone (rules-glossary.md:800).",
    creatures: {
      wizard: { ...mage, slots: { 1: 1 } },
      mage: { ...mage, slots: { 3: 1 }, at: [30, 0] },
      ally: { hp: 20, maxHp: 20, at: [5, 0] },
      goblin: { kind: "monster", hp: 7, maxHp: 7, at: [5, 0] },
    },
    rules: [held("wizard", "feather_fall"), held("mage", "counterspell")],
    steps: [
      { kind: "fall", who: ["ally", "goblin"], feet: 25 },
      asks("Feather Fall", "wizard", true),
      asks("Counterspell", "mage", true),
      asks("con save", "wizard", [1]),
      asks("damage roll", "ally", [3, 4]),
      asks("damage roll", "goblin", [3, 4]),
    ],
    end: {
      "ally.hp": 13,
      "ally.prone": true,
      "goblin.dead": true,
      "wizard.slots": { 1: 1 },
      "wizard.reaction": false,
      begun: [],
    },
  },
  // ---- One event, several creatures ----
  {
    id: "fireball-on-a-bonded-pair",
    because:
      "The damage is rolled once for all the targets (playing-the-game.md:1170) and taken at once. The Cleric's fall ends the Bond (spells.md:5882), but the Rogue had Resistance when it burned, so it takes 14 of 28 whoever is named first. The Cleric owes the same 14 (5880) at 0 Hit Points, one failed Death Saving Throw (playing-the-game.md:1241).",
    creatures: {
      wizard: { ...mage, slots: { 3: 1 } },
      cleric: { ...caster, hp: 20, at: [100, 0] },
      rogue: { ...caster, at: [105, 0] },
      outside: { ...caster, at: [125, 0] },
    },
    rules: [
      held("wizard", "fireball"),
      begun("warding_bond", "rogue", "cleric", 600),
    ],
    steps: [
      { kind: "cast", caster: "wizard", spell: "fireball", at: [100, 0] },
      asks("dex save", "cleric", [2]),
      asks("dex save", "rogue", [2]),
      asks("damage roll", "wizard", [4, 3, 5, 2, 6, 1, 4, 3]),
    ],
    end: {
      "rogue.hp": 26,
      "cleric.hp": 0,
      "cleric.deathSaveFailures": 1,
      "outside.hp": 40,
      begun: [],
    },
  },
  {
    id: "fireball-with-a-higher-slot",
    because:
      "The damage increases by 1d6 for each slot level above 3 (spells.md:2444). Half as much on a successful save (2440). 31 and 15.",
    creatures: {
      wizard: { ...mage, slots: { 4: 1 } },
      ann: { ...caster, at: [100, 0] },
      bob: { ...caster, at: [100, 0] },
    },
    rules: [held("wizard", "fireball")],
    steps: [
      { kind: "cast", caster: "wizard", spell: "fireball", at: [100, 0] },
      asks("dex save", "ann", [2]),
      asks("dex save", "bob", [20]),
      asks("damage roll", "wizard", [4, 3, 5, 2, 6, 1, 4, 3, 3]),
    ],
    end: { "ann.hp": 9, "bob.hp": 25, "wizard.slots": { 4: 0 } },
  },
  {
    id: "two-rebukes-of-one-fireball",
    because:
      "Both creatures took damage at the same time, so both may answer (spells.md:3129), and the person whose turn it is orders them (rules-glossary.md:1297). A slot of level 2 gives the Rebuke 3d10 (spells.md:3136).",
    creatures: {
      wizard: { ...mage, slots: { 3: 1 }, hp: 60, maxHp: 60 },
      ann: { ...mage, slots: { 2: 1 }, at: [30, 0] },
      bob: { ...mage, freeCastings: { hellish_rebuke: 1 }, at: [30, 0] },
    },
    rules: [
      held("wizard", "fireball"),
      held("ann", "hellish_rebuke"),
      held("bob", "hellish_rebuke"),
    ],
    steps: [
      { kind: "cast", caster: "wizard", spell: "fireball", at: [30, 0] },
      asks("dex save", "ann", [1]),
      asks("dex save", "bob", [1]),
      asks("damage roll", "wizard", [1, 1, 1, 1, 1, 1, 1, 1]),
      asks("what happens next", "wizard", "Hellish Rebuke (bob)", [
        "Hellish Rebuke (ann)",
        "Hellish Rebuke (bob)",
      ]),
      asks("Hellish Rebuke", "bob", true),
      asks("dex save", "wizard", [1]),
      asks("damage roll", "bob", [5, 5]),
      asks("Hellish Rebuke", "ann", true),
      asks("dex save", "wizard", [13]),
      asks("damage roll", "ann", [5, 5, 5]),
    ],
    end: { "wizard.hp": 43, "ann.hp": 32, "bob.hp": 32 },
  },
  {
    id: "hold-two-with-a-higher-slot",
    because:
      "One additional Humanoid for each slot level above 2 (spells.md:3218). Each saves for itself, and losing Concentration ends the spell on both.",
    creatures: {
      cleric: { ...mage, slots: { 2: 1, 3: 1 } },
      ann: { ...swordsman, at: [30, 0] },
      bob: { ...swordsman, at: [30, 0] },
      goblin: { ...swordsman, at: [5, 0] },
    },
    rules: [held("cleric", "hold_person")],
    steps: [
      { refused: cast("cleric", "hold_person", "ann", "bob", "goblin") },
      cast("cleric", "hold_person", "ann", "bob"),
      asks("wis save", "ann", [1]),
      asks("wis save", "bob", [1]),
      endTurn,
      endTurn,
      asks("wis save", "ann", [1]),
      endTurn,
      asks("wis save", "bob", [1]),
      attack("goblin", "cleric"),
      asks("attack roll", "goblin", [15]),
      asks("damage roll", "goblin", [6]),
      asks("con save", "cleric", [1]),
    ],
    end: { begun: [], "cleric.slots": { 2: 1, 3: 0 }, "cleric.hp": 31 },
  },
  {
    id: "two-damages-of-one-effect",
    because:
      "Synthetic. 5 Fire and 5 Cold arrive at once. Together they drop the Orc from 8 to 0, so Relentless Endurance (character-origins.md:323) is offered once, before either is taken.",
    creatures: {
      mage: { ...mage, slots: { 1: 1 } },
      orc: { hp: 8, maxHp: 40, uses: { relentless_endurance: 1 } },
    },
    rules: [held("mage", twofold.id), held("orc", "relentless_endurance")],
    documents: [twofold],
    steps: [
      cast("mage", twofold.id, "orc"),
      asks("dex save", "orc", [1]),
      asks("damage roll", "mage", [5]),
      asks("damage roll", "mage", [5]),
      asks("Relentless Endurance", "orc", true),
    ],
    end: { "orc.hp": 1, "orc.uses": { relentless_endurance: 0 } },
  },
  // ---- The same spell from two castings ----
  {
    id: "two-clerics-bless-one-fighter",
    because:
      "If two Clerics cast Bless on the same target, that target gains the spell's benefit only once (spells.md:254). When the later Bless is gone, the first one still helps.",
    creatures: {
      fighter: { ...swordsman, at: [5, 0] },
      goblin: { ...swordsman, ac: 20 },
      ann: { ...caster, at: [5, 0] },
      bob: { ...caster, at: [5, 0] },
    },
    rules: [
      begun("bless", "fighter", "ann", 10),
      { ...begun("bless", "fighter", "bob", 10), since: 1 },
    ],
    steps: [
      attack("fighter", "goblin"),
      asks("attack roll", "fighter", [10]),
      asks("Bless", "fighter", [4]),
      endTurn,
      attack("goblin", "bob"),
      asks("attack roll", "goblin", [15]),
      asks("damage roll", "goblin", [6]),
      asks("con save", "bob", [1]),
      endTurn,
      endTurn,
      endTurn,
      attack("fighter", "goblin"),
      asks("attack roll", "fighter", [10]),
      asks("Bless", "fighter", [4]),
    ],
    end: { begun: ["bless"], "goblin.hp": 50 },
  },
  {
    id: "two-fire-shields-burn-once",
    because:
      "The effects of the same spell cast multiple times don't combine. The most recent effect applies if the castings are equally potent (spells.md:254). The chill shield is the later one, so the burn is Cold and Fire is resisted.",
    creatures: {
      fighter: { ...swordsman, saves: { dex: 0 } },
      wizard: { ...mage, hp: 60, maxHp: 60, at: [5, 0] },
      other: { ...mage, slots: { 3: 1 }, at: [100, 0] },
    },
    rules: [
      warm("wizard"),
      {
        ...begunIn("fire_shield", "/options/1/", "wizard", "wizard", 100),
        id: "the later shield",
        since: 1,
      },
      held("other", "fireball"),
    ],
    steps: [
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [1]),
      asks("damage roll", "wizard", [4, 4]),
      endTurn,
      endTurn,
      { kind: "cast", caster: "other", spell: "fireball", at: [15, 0] },
      asks("dex save", "fighter", [1]),
      asks("dex save", "wizard", [1]),
      asks("damage roll", "other", [2, 2, 2, 2, 2, 2, 2, 2]),
    ],
    end: { "fighter.hp": 26, "wizard.hp": 48 },
  },
  // ---- Order from what depends on what ----
  {
    id: "a-harmless-gift-has-no-place-before-the-damage",
    because:
      "Synthetic. A gift for this attack that changes no damage happens at the same time as the damage, so whoever's turn it is orders them (rules-glossary.md:1297).",
    creatures: { fighter: swordsman, rogue: caster },
    rules: [held("rogue", harmless.id)],
    documents: [harmless],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("what happens next", "fighter", "the attack's damage", [
        "Harmless Gift (rogue)",
        "the attack's damage",
      ]),
      asks("damage roll", "fighter", [4]),
      asks("Harmless Gift", "rogue", false),
    ],
    end: { "rogue.hp": 33 },
  },
  {
    id: "a-halving-behind-a-save-still-comes-first",
    because:
      "Synthetic. The halving is inside a save, and the damage still depends on it, so nobody is asked for an order. 7 halved is 3.",
    creatures: { fighter: swordsman, rogue: caster },
    rules: [held("rogue", steady.id)],
    documents: [steady],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("con save", "rogue", [13]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 37, begun: [] },
  },
  {
    id: "burned-after-being-pushed-away",
    because:
      "Ruling A112: the flames come once the attack is over, after its damage and hit effects. The Wizard was within 5 feet when it was hit, and is pushed 10 feet away before it burns the attacker.",
    creatures: {
      fighter: swordsman,
      wizard: { ...mage, at: [5, 0] },
    },
    rules: [held("fighter", "mastery_push", "mace"), warm("wizard")],
    steps: [
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [15]),
      asks("what happens next", "fighter", "Push (fighter)", [
        "Push (fighter)",
        "the attack's damage",
      ]),
      asks("push how many feet", "fighter", "10 feet", [
        "0 feet",
        "10 feet",
        "5 feet",
      ]),
      asks("damage roll", "fighter", [4]),
      asks("damage roll", "wizard", [8, 8]),
    ],
    end: { "wizard.at": [15, 0], "wizard.hp": 33, "fighter.hp": 34 },
  },
  {
    id: "no-flames-for-the-dead",
    because:
      "Ruling A112: unless the attacker has died by then. Hellish Rebuke comes at once and kills the goblin, so nobody rolls for the shield.",
    creatures: {
      goblin: { ...swordsman, kind: "monster", hp: 5, maxHp: 5 },
      wizard: { ...mage, freeCastings: { hellish_rebuke: 1 }, at: [5, 0] },
    },
    rules: [held("wizard", "hellish_rebuke"), warm("wizard")],
    steps: [
      attack("goblin", "wizard"),
      asks("attack roll", "goblin", [15]),
      asks("damage roll", "goblin", [4]),
      asks("Hellish Rebuke", "wizard", true),
      asks("dex save", "goblin", [1]),
      asks("damage roll", "wizard", [6, 6]),
    ],
    end: { "goblin.dead": true, "wizard.hp": 33 },
  },
  {
    id: "an-archer-does-not-burn",
    because:
      "Only a melee attack roll makes the shield erupt (spells.md:2472). The archer stands 5 feet away. In the book it also has Disadvantage there (playing-the-game.md:1084), which this Core doesn't know.",
    creatures: {
      archer: {
        ...swordsman,
        weapons: {
          mace: {
            attackBonus: 5,
            abilityModifier: 3,
            dice: { count: 1, sides: 6 },
            type: "piercing",
            melee: false,
          },
        },
      },
      wizard: { ...mage, at: [5, 0] },
    },
    rules: [warm("wizard")],
    steps: [
      attack("archer", "wizard"),
      asks("attack roll", "archer", [15]),
      asks("damage roll", "archer", [4]),
    ],
    end: { "wizard.hp": 33, "archer.hp": 50 },
  },
  // ---- What is true is read in one way everywhere ----
  {
    id: "a-die-under-a-condition",
    because:
      "Synthetic. The die exists only while its giver has 0 Hit Points, so nobody rolls it. The effect ends once its bearer deals damage.",
    creatures: { fighter: swordsman, goblin: { ...swordsman, ac: 5 } },
    rules: [begunIn(conditional.id, "", "fighter", "goblin", 100, conditional)],
    documents: [conditional],
    steps: [
      attack("fighter", "goblin"),
      asks("attack roll", "fighter", [2]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "goblin.hp": 43, begun: [] },
  },
  {
    id: "resistance-for-one-attack",
    because:
      "Synthetic. Resistance that lasts for this attack halves this attack's damage and no other, and it comes before that damage.",
    creatures: { fighter: swordsman, rogue: caster },
    rules: [held("rogue", brace.id)],
    documents: [brace],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("Brace", "rogue", true),
      asks("damage roll", "fighter", [4]),
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 30, begun: [] },
  },
  // ---- The further rules with one another ----
  {
    id: "knocked-out-or-enduring",
    because:
      "Both would keep the Orc at 1 Hit Point: the attacker's choice to knock it out (playing-the-game.md:1205) and the Orc's Relentless Endurance (character-origins.md:323). They answer the same moment, so whoever's turn it is orders them. Once one has happened, the Orc no longer drops to 0 and the other is not offered.",
    creatures: {
      fighter: swordsman,
      orc: { hp: 5, maxHp: 40, uses: { relentless_endurance: 1 } },
    },
    rules: [held("orc", "relentless_endurance")],
    steps: [
      attack("fighter", "orc"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
      asks("what happens next", "fighter", "Relentless Endurance (orc)", [
        "Relentless Endurance (orc)",
        "knock out",
      ]),
      asks("Relentless Endurance", "orc", true),
      attack("fighter", "orc"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
      asks("knock out", "fighter", false),
    ],
    end: {
      "orc.hp": 0,
      "orc.dead": false,
      "orc.uses": { relentless_endurance: 0 },
    },
  },
  {
    id: "killed-outright",
    because:
      "Reduced to 0 but not killed outright (character-origins.md:323). 42 damage leaves 37 beyond a maximum of 20, so the Orc dies (playing-the-game.md:1221) and nothing is offered but the attacker's choice.",
    creatures: {
      ogre: {
        ...swordsman,
        weapons: {
          mace: {
            attackBonus: 5,
            abilityModifier: 36,
            dice: { count: 1, sides: 6 },
            type: "bludgeoning",
            melee: true,
          },
        },
      },
      orc: { hp: 5, maxHp: 20, uses: { relentless_endurance: 1 } },
    },
    rules: [held("orc", "relentless_endurance")],
    steps: [
      attack("ogre", "orc"),
      asks("attack roll", "ogre", [15]),
      asks("damage roll", "ogre", [6]),
      asks("knock out", "ogre", false),
    ],
    end: { "orc.dead": true, "orc.uses": { relentless_endurance: 1 } },
  },
  {
    id: "light-as-a-bonus-action",
    because:
      "Light gives one extra attack as a Bonus Action later on the same turn (equipment.md:76), without the ability modifier. After it, neither Light nor Cunning Action is left, because there is one Bonus Action.",
    creatures: {
      rogue: {
        ...swordsman,
        weapons: Object.fromEntries(
          ["scimitar", "dagger"].map((name) => [
            name,
            {
              attackBonus: 7,
              abilityModifier: 4,
              dice: { count: 1, sides: 6 },
              type: "slashing",
              melee: true,
              light: true,
            },
          ]),
        ) as never,
      },
      goblin: { ...swordsman, at: [5, 0] },
    },
    rules: [
      held("rogue", "property_light", "scimitar"),
      held("rogue", "property_light", "dagger"),
      held("rogue", "rogue_cunning_action"),
    ],
    steps: [
      {
        kind: "attack",
        attacker: "rogue",
        target: "goblin",
        weapon: "scimitar",
      },
      asks("attack roll", "rogue", [10]),
      asks("damage roll", "rogue", [5]),
      {
        uses: "Light",
        who: "rogue",
        among: ["Dash", "Disengage", "Hide", "Light"],
      },
      asks("attack roll", "rogue", [10]),
      asks("damage roll", "rogue", [5]),
      { refused: { kind: "use", who: "rogue", option: "nothing like it" } },
    ],
    end: { "goblin.hp": 36, "rogue.bonusAction": false },
  },
  {
    id: "dash-and-steady-aim",
    because:
      "Dash gives extra movement equal to your Speed (rules-glossary.md:666). Steady Aim gives Advantage on the next attack roll and a Speed of 0 for the turn (classes.md:7065).",
    creatures: { rogue: swordsman, goblin: { ...swordsman, at: [50, 0] } },
    rules: [
      held("rogue", "rogue_cunning_action"),
      held("rogue", "rogue_steady_aim"),
    ],
    steps: [
      {
        uses: "Dash",
        who: "rogue",
        among: ["Dash", "Disengage", "Hide", "Steady Aim"],
      },
      { kind: "move", who: "rogue", to: [45, 0] },
      { refused: { kind: "move", who: "rogue", to: [65, 0] } },
      endTurn,
      endTurn,
      {
        uses: "Steady Aim",
        who: "rogue",
        among: ["Dash", "Disengage", "Hide", "Steady Aim"],
      },
      { refused: { kind: "move", who: "rogue", to: [50, 0] } },
      attack("rogue", "goblin"),
      asks("attack roll", "rogue", [2, 15]),
      asks("damage roll", "rogue", [5]),
      attack("rogue", "goblin"),
      asks("attack roll", "rogue", [2]),
    ],
    end: { "goblin.hp": 42, "rogue.at": [45, 0] },
  },
  {
    id: "sanctuary-and-shield",
    because:
      "The warded Wizard casts Shield, and casting a spell ends Sanctuary (spells.md:4709). The next attack needs no save.",
    creatures: {
      fighter: { ...swordsman, saves: { wis: 1 } },
      wizard: { ...mage, slots: { 1: 1 }, at: [5, 0] },
      cleric: { ...mage, at: [30, 0] },
    },
    rules: [
      held("wizard", "shield"),
      begun("sanctuary", "wizard", "cleric", 100),
    ],
    steps: [
      attack("fighter", "wizard"),
      asks("wis save", "fighter", [14]),
      asks("attack roll", "fighter", [7]),
      asks("Shield", "wizard", true),
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [7]),
    ],
    end: { "wizard.hp": 40, begun: ["shield"] },
  },
  {
    id: "sanctuary-loses-the-attack",
    because:
      "Either choose a new target or lose the attack (spells.md:4709). The guard is out of reach, so only the Cleric could be chosen. Shield is not offered for an attack that never came.",
    creatures: {
      fighter: { ...swordsman, saves: { wis: 1 } },
      wizard: { ...mage, slots: { 1: 1 }, at: [5, 0] },
      cleric: { ...mage, at: [5, 5] },
      guard: { at: [30, 0] },
    },
    rules: [
      held("wizard", "shield"),
      begun("sanctuary", "wizard", "cleric", 100),
    ],
    steps: [
      attack("fighter", "wizard"),
      asks("wis save", "fighter", [1]),
      asks("choose a target", "fighter", "nobody", ["cleric", "nobody"]),
    ],
    end: { "wizard.hp": 40, "wizard.reaction": true, begun: ["sanctuary"] },
  },
  {
    id: "savage-attacker-with-a-critical-hit",
    because:
      "Once per turn when you hit (feats.md:49). A Critical Hit rolls the attack's dice twice (playing-the-game.md:1162), so each of the two rolls has four dice. The second hit of the turn offers nothing.",
    creatures: {
      fighter: { ...swordsman, weapons: greatsword as never },
      goblin: { ...swordsman, at: [5, 0] },
    },
    rules: [held("fighter", "savage_attacker")],
    steps: [
      {
        kind: "attack",
        attacker: "fighter",
        target: "goblin",
        weapon: "greatsword",
      },
      asks("attack roll", "fighter", [20]),
      asks("Savage Attacker", "fighter", true),
      asks("damage roll", "fighter", [1, 1, 1, 1]),
      asks("damage roll", "fighter", [2, 2, 2, 2]),
      asks("which roll", "fighter", "the second roll: 8", [
        "the first roll: 4",
        "the second roll: 8",
      ]),
      {
        kind: "attack",
        attacker: "fighter",
        target: "goblin",
        weapon: "greatsword",
      },
      asks("attack roll", "fighter", [10]),
      asks("damage roll", "fighter", [1, 1]),
    ],
    end: { "goblin.hp": 34 },
  },
  {
    id: "two-counterspells-on-one-fireball",
    because:
      "Both see the casting, so both may answer, and whoever's turn it is orders two Reactions (rules-glossary.md:1297). Once the Fireball has dissipated (spells.md:1497) there is no casting left to answer, so Bob keeps his Reaction and his slot.",
    creatures: {
      wizard: { ...mage, slots: { 3: 1 } },
      ann: { ...mage, slots: { 3: 1 }, at: [40, 0] },
      bob: { ...mage, slots: { 3: 1 }, at: [40, 0] },
    },
    rules: [
      held("wizard", "fireball"),
      held("ann", "counterspell"),
      held("bob", "counterspell"),
    ],
    steps: [
      { kind: "cast", caster: "wizard", spell: "fireball", at: [40, 0] },
      asks("what happens next", "wizard", "Counterspell (ann)", [
        "Counterspell (ann)",
        "Counterspell (bob)",
      ]),
      asks("Counterspell", "ann", true),
      // Ann is a creature casting a spell too. I had not foreseen this question.
      asks("Counterspell", "bob", false),
      asks("con save", "wizard", [1]),
    ],
    end: {
      "wizard.slots": { 3: 1 },
      "ann.slots": { 3: 0 },
      "ann.hp": 40,
      "bob.slots": { 3: 1 },
      "bob.reaction": true,
    },
  },
  {
    id: "from-one-sanctuary-to-another",
    because:
      "The new target is warded too, so choosing it means targeting it with an attack roll, and another save (spells.md:4709). Two castings on two creatures are two effects.",
    creatures: {
      fighter: { ...swordsman, saves: { wis: 1 } },
      wizard: { ...mage, at: [5, 0] },
      guard: { ...swordsman, at: [5, 5] },
      cleric: { ...mage, at: [30, 0] },
      priest: { ...mage, spellSaveDc: 13, at: [30, 0] },
    },
    rules: [
      begun("sanctuary", "wizard", "cleric", 100),
      begun("sanctuary", "guard", "priest", 100),
    ],
    steps: [
      attack("fighter", "wizard"),
      asks("wis save", "fighter", [13]),
      asks("choose a target", "fighter", "guard", ["guard", "nobody"]),
      asks("wis save", "fighter", [12]),
      asks("attack roll", "fighter", [10]),
      asks("damage roll", "fighter", [1]),
    ],
    end: {
      "guard.hp": 46,
      "wizard.hp": 40,
      begun: ["sanctuary", "sanctuary"],
    },
  },
  // ---- Parts of the rules that the scenes above don't miss ----
  {
    id: "who-can-be-chosen",
    because:
      "Bane, Bless and Sanctuary reach 30 feet and Magic Missile 120 (spells.md:693, 805, 4705, 3651). Bane and Magic Missile need creatures you can see (697, 3655). A slot of level 2 adds one target to Bless (812) and to Bane (699).",
    creatures: {
      cleric: { ...caster, slots: { 1: 1 }, cannotSee: ["ghost"] },
      other: { ...caster, slots: { 1: 1, 2: 1 } },
      third: { ...caster, slots: { 1: 1, 2: 1 } },
      ann: {},
      ghost: {},
      far: { at: [35, 0] },
      farther: { at: [125, 0] },
    },
    rules: [
      held("cleric", "bane"),
      held("cleric", "bless"),
      held("cleric", "magic_missile"),
      held("cleric", "sanctuary"),
      held("other", "bless"),
      held("third", "bane"),
    ],
    steps: [
      { refused: cast("cleric", "bane", "ghost") },
      { refused: cast("cleric", "bane", "far") },
      { refused: cast("cleric", "bless", "far") },
      { refused: cast("cleric", "bless", "cleric", "other", "third", "ann") },
      { refused: cast("cleric", "sanctuary", "far") },
      { refused: cast("cleric", "magic_missile", "ghost") },
      { refused: cast("cleric", "magic_missile", "farther") },
      endTurn,
      cast("other", "bless", "cleric", "other", "third", "ann"),
      endTurn,
      cast("third", "bane", "cleric", "other", "ann", "ghost"),
      ...["ann", "cleric", "ghost", "other"].flatMap((id) => [
        asks("cha save", id, [20]),
        ...(id === "ghost" ? [] : [asks("Bless", id, [1])]),
      ]),
    ],
    end: {
      begun: ["bless", "bless", "bless", "bless"],
      "other.slots": { 1: 1, 2: 0 },
      "third.slots": { 1: 1, 2: 0 },
      "cleric.slots": { 1: 1 },
    },
  },
  {
    id: "reactions-need-sight-and-range",
    because:
      "Counterspell needs a caster you see (spells.md:1492), Feather Fall a creature you can see within 60 feet (2273), and Hellish Rebuke a creature that you can see within 60 feet (3129). Only Ann can be chosen, so nobody is asked whom.",
    creatures: {
      sorcerer: {
        ...mage,
        slots: { 1: 1 },
        hp: 20,
        weapons: {
          mace: {
            attackBonus: 5,
            abilityModifier: 3,
            dice: { count: 1, sides: 6 },
            type: "piercing",
            melee: false,
          },
        },
      },
      wizard: {
        ...mage,
        slots: { 1: 1, 3: 1 },
        freeCastings: { hellish_rebuke: 1 },
        cannotSee: ["sorcerer", "ghost"],
        at: [30, 0],
      },
      ann: { hp: 20, maxHp: 20 },
      ghost: { hp: 20, maxHp: 20 },
      archer: {
        ...swordsman,
        weapons: {
          mace: {
            attackBonus: 5,
            abilityModifier: 3,
            dice: { count: 1, sides: 6 },
            type: "piercing",
            melee: false,
          },
        },
        at: [95, 0],
      },
    },
    rules: [
      held("sorcerer", "magic_missile"),
      held("wizard", "counterspell"),
      held("wizard", "feather_fall"),
      held("wizard", "hellish_rebuke"),
    ],
    steps: [
      cast("sorcerer", "magic_missile", "wizard"),
      asks("damage roll", "sorcerer", [1, 1, 1]),
      { turn: "archer" },
      attack("archer", "wizard"),
      asks("attack roll", "archer", [10]),
      asks("damage roll", "archer", [1]),
      { kind: "fall", who: ["ann", "archer", "ghost"], feet: 10 },
      asks("Feather Fall", "wizard", true),
      asks("Feather Fall slot", "wizard", "1", ["1", "3"]),
      asks("damage roll", "archer", [2]),
      asks("damage roll", "ghost", [2]),
    ],
    end: {
      "wizard.hp": 30,
      "wizard.slots": { 1: 0, 3: 1 },
      "ann.hp": 20,
      "ghost.hp": 18,
      "archer.hp": 48,
    },
  },
  {
    id: "warm-against-chill",
    because:
      "The warm shield grants Resistance to Cold, and the chill shield deals Cold (spells.md:2470, 2472). The attacker's 9 becomes 4. Fire of the other shield never burns anybody, because the attacker was not hit.",
    creatures: {
      attacker: { ...swordsman, ...mage, hp: 50, maxHp: 50 },
      wizard: { ...mage, at: [5, 0] },
    },
    rules: [
      warm("attacker"),
      begunIn("fire_shield", "/options/1/", "wizard", "wizard", 100),
    ],
    steps: [
      attack("attacker", "wizard"),
      asks("attack roll", "attacker", [15]),
      asks("damage roll", "attacker", [4]),
      asks("damage roll", "wizard", [4, 5]),
    ],
    end: { "attacker.hp": 46, "wizard.hp": 33 },
  },
  {
    id: "steady-aim-is-for-one-roll",
    because:
      "Advantage on your next attack roll (classes.md:7065), hit or miss.",
    creatures: { rogue: swordsman, goblin: { ...swordsman, ac: 30 } },
    rules: [held("rogue", "rogue_steady_aim")],
    steps: [
      { uses: "Steady Aim", who: "rogue", among: ["Steady Aim"] },
      attack("rogue", "goblin"),
      asks("attack roll", "rogue", [2, 3]),
      attack("rogue", "goblin"),
      asks("attack roll", "rogue", [4]),
    ],
    end: { "goblin.hp": 50 },
  },
  ...(
    [
      ["hits for no damage", [15], [1]],
      ["misses", [1], undefined],
    ] as const
  ).map(
    ([how, die, damage]): OwnScene => ({
      id: `sanctuary-ends-when-the-warded-${how.replaceAll(" ", "-")}`,
      because: `The spell ends if the warded creature makes an attack roll (spells.md:4709). This one ${how}.`,
      creatures: {
        rogue: {
          ...swordsman,
          weapons: {
            mace: {
              attackBonus: 5,
              abilityModifier: -1,
              dice: { count: 1, sides: 4 },
              type: "bludgeoning",
              melee: true,
            },
          },
        },
        goblin: swordsman,
        cleric: { ...mage, at: [30, 0] },
      },
      rules: [begun("sanctuary", "rogue", "cleric", 100)],
      steps: [
        attack("rogue", "goblin"),
        asks("attack roll", "rogue", [...die]),
        ...(damage ? [asks("damage roll", "rogue", [...damage])] : []),
      ],
      end: { begun: [], "goblin.hp": 50 },
    }),
  ),
  {
    id: "sanctuary-ends-by-its-bearers-flames",
    because:
      "The spell ends if the warded creature deals damage (spells.md:4709). Fire Shield is damage that the Wizard deals without an attack roll or a casting.",
    creatures: {
      fighter: { ...swordsman, saves: { wis: 1 } },
      wizard: { ...mage, at: [5, 0] },
      cleric: { ...mage, at: [30, 0] },
    },
    rules: [warm("wizard"), begun("sanctuary", "wizard", "cleric", 100)],
    steps: [
      attack("fighter", "wizard"),
      asks("wis save", "fighter", [14]),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
      asks("damage roll", "wizard", [1, 1]),
    ],
    end: { begun: ["fire_shield"], "fighter.hp": 48, "wizard.hp": 33 },
  },
  {
    id: "too-large-to-push-too-far-to-burn",
    because:
      "Push moves a creature that is Large or smaller (equipment.md:104). The sphere burns a creature within 5 feet (spells.md:2526), and the ogre ends its turn 10 feet away.",
    creatures: {
      ogre: { ...swordsman, size: "larger", at: [5, 0] },
      fighter: swordsman,
      wizard: { ...mage, at: [30, 0] },
      sphere: { kind: "object", at: [15, 0], humanoid: false },
    },
    rules: [
      held("fighter", "mastery_push", "mace"),
      begun("flaming_sphere", "sphere", "wizard", 10),
    ],
    steps: [
      endTurn,
      attack("fighter", "ogre"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "ogre.hp": 43, "ogre.at": [5, 0] },
  },
];
