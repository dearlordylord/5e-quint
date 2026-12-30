// The fights for the six drawn Units, worked out from the SRD by hand after the
// draw and before any of them was played. draw.ts drew them. The mechanism was
// already committed at e8eaff1c38.
//
// I expect Tiny Hut to break. "Spells of level 3 or lower can't be cast through
// it" (spells.md:5605) decides who may answer with Counterspell, and the kernel
// asks the host only whether a casting can be paid for, not whom it can reach.
import { asks, attack, cast, caster, swordsman } from "../prototype/own-scenes";
import { held } from "../prototype/table";
import type { Instance } from "../prototype/world";
import { inTurn } from "./scenes";
import type { UnreadScene } from "./scenes";

const goblin = { ...swordsman, hp: 30, maxHp: 30 };
const EIGHT_DICE = [4, 3, 5, 2, 6, 1, 4, 3];
const HUT = { at: [100, 0], feet: 10 };
/** A hut that stands since before the fight. Casting it takes a minute. */
const inTheHut = (on: string): Instance =>
  ({
    ...{ id: `the hut of ${on}`, rule: "tiny_hut", on, source: "wizard" },
    ...{ at: "/statements/0/do/0", casting: "the hut", since: 0 },
    until: { turnOf: "wizard", fromRound: 4801 },
    settled: { 0: HUT, 1: HUT },
  }) as Instance;

export const drawnScenes: readonly UnreadScene[] = [
  {
    id: "savage-attacker-against-uncanny-dodge",
    because:
      "Once per turn when you hit, roll the weapon's damage dice twice and use either roll (feats.md:49). Uncanny Dodge halves the attack's damage (classes.md:7087). 5 + 3 = 8 becomes 4.",
    creatures: { fighter: swordsman, rogue: caster },
    rules: [
      held("fighter", "feat_savage_attacker"),
      held("rogue", "rogue_uncanny_dodge"),
    ],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Uncanny Dodge", "rogue", true),
      asks("Savage Attacker", "fighter", true),
      asks("damage roll", "fighter", [2]),
      asks("damage roll", "fighter", [5]),
      asks("which roll", "fighter", "the second roll: 5", [
        "the first roll: 2",
        "the second roll: 5",
      ]),
    ],
    end: { "rogue.hp": 36, "rogue.reaction": false },
  },
  {
    id: "lightning-bolt-breaks-the-entangling",
    because:
      "Each creature in the Line saves (spells.md:3516), and all of them before anybody is hurt (playing-the-game.md:1170). So the Goblin still has Disadvantage from Restrained: 3 of 15 and 3. The Druid takes 14 and fails DC 10 with 5, which frees the Goblin.",
    creatures: {
      druid: { ...caster, slots: { 1: 1 }, at: [30, 0] },
      wizard: { ...caster, slots: { 3: 1 } },
      goblin: { ...goblin, at: [60, 0] },
      orc: { ...goblin, at: [60, 10] },
    },
    rules: [held("druid", "entangle"), held("wizard", "lightning_bolt")],
    steps: [
      { kind: "cast", caster: "druid", spell: "entangle", at: [60, 0] },
      asks("str save", "goblin", [5]),
      asks("str save", "orc", [13]),
      inTurn("wizard"),
      { kind: "cast", caster: "wizard", spell: "lightning_bolt", at: [100, 0] },
      asks("dex save", "druid", [15]),
      asks("dex save", "goblin", [15, 3]),
      asks("damage roll", "wizard", EIGHT_DICE),
      asks("con save", "druid", [5]),
      { sees: { "goblin.conditions": [], "goblin.speed": 30 } },
    ],
    end: { "druid.hp": 26, "goblin.hp": 2, "orc.hp": 30, begun: [] },
  },
  {
    id: "tiny-hut-stops-a-fireball",
    because:
      "The effects of a spell of level 3 or lower can't extend into it (spells.md:5605). The Rogue stands 10 feet from the point and doesn't save.",
    creatures: {
      mage: { ...caster, slots: { 3: 1 } },
      wizard: { ...caster, at: [100, 0] },
      rogue: { ...caster, at: [105, 0] },
      goblin: { ...goblin, at: [115, 0] },
    },
    rules: [held("mage", "fireball"), inTheHut("wizard"), inTheHut("rogue")],
    steps: [
      { kind: "cast", caster: "mage", spell: "fireball", at: [115, 0] },
      asks("dex save", "goblin", [2]),
      asks("damage roll", "mage", EIGHT_DICE),
    ],
    end: { "goblin.hp": 2, "wizard.hp": 40, "rogue.hp": 40 },
  },
  {
    id: "tiny-hut-keeps-others-out",
    because:
      "Creatures within when it is cast can move through it freely. All other creatures are barred (spells.md:5605).",
    creatures: {
      goblin: { ...goblin, at: [115, 0] },
      wizard: { ...caster, at: [100, 0] },
      rogue: { ...caster, at: [105, 0] },
    },
    rules: [inTheHut("wizard"), inTheHut("rogue")],
    steps: [
      { refused: { kind: "move", who: "goblin", to: [110, 0] } },
      inTurn("rogue"),
      { kind: "move", who: "rogue", to: [120, 0] },
      { kind: "move", who: "rogue", to: [105, 0] },
    ],
    end: { "rogue.at": [105, 0] },
  },
  {
    id: "tiny-hut-against-its-own-counterspell",
    because:
      "Spells of level 3 or lower can't be cast through it (spells.md:5605). Counterspell with a level 3 slot can't reach the Mage outside, so nobody is asked, although the Wizard sees the Mage: the hut is transparent from the inside (spells.md:5607).",
    fails: "The kernel never asks whom a casting can reach",
    repair: { asksWhomItReaches: true },
    creatures: {
      mage: { ...caster, slots: { 3: 1 }, at: [140, 0] },
      wizard: { ...caster, slots: { 3: 1 }, at: [100, 0] },
      goblin: { ...goblin, at: [160, 0] },
    },
    rules: [
      held("mage", "fireball"),
      held("wizard", "counterspell"),
      inTheHut("wizard"),
    ],
    steps: [
      { kind: "cast", caster: "mage", spell: "fireball", at: [170, 0] },
      asks("dex save", "goblin", [2]),
      asks("damage roll", "mage", EIGHT_DICE),
    ],
    end: { "goblin.hp": 2, "wizard.reaction": true, "wizard.slots": { 3: 1 } },
  },
  {
    id: "tiny-hut-without-its-caster",
    because:
      "The spell ends early if you leave the Emanation (spells.md:5609).",
    fails: "The record has only 'or if you cast it again'",
    creatures: { wizard: { ...caster, at: [100, 0] } },
    rules: [inTheHut("wizard")],
    steps: [{ kind: "move", who: "wizard", to: [120, 0] }],
    end: { begun: [] },
  },
  {
    id: "darkvision-shows-the-attacker",
    because:
      "In Darkness within 60 feet you see as if in Dim Light (rules-glossary.md:662, character-origins.md:188), so the Goblin has no Advantage as an unseen attacker (playing-the-game.md:1033), and the Rogue sees whom it dodges (classes.md:7087). 7 is halved to 3.",
    creatures: {
      goblin: { ...goblin, inDarkness: true } as typeof goblin,
      rogue: caster,
    },
    rules: [
      held("rogue", "elf_darkvision"),
      held("rogue", "rogue_uncanny_dodge"),
    ],
    steps: [
      attack("goblin", "rogue"),
      asks("attack roll", "goblin", [7]),
      asks("Uncanny Dodge", "rogue", true),
      asks("damage roll", "goblin", [4]),
    ],
    end: { "rogue.hp": 37 },
  },
  {
    id: "aid-saves-from-an-instant-death",
    because:
      "28 Fire on 8 + 5 Hit Points leaves 15, less than the raised maximum of 19, so the Rogue is dying and not dead (playing-the-game.md:1221). The maximum of 14 alone would have meant death.",
    creatures: {
      cleric: { ...caster, slots: { 2: 1 }, at: [70, 0] },
      wizard: { ...caster, slots: { 3: 1 } },
      rogue: { ...caster, hp: 8, maxHp: 14, at: [100, 0] },
    },
    rules: [held("cleric", "aid"), held("wizard", "fireball")],
    steps: [
      cast("cleric", "aid", "rogue"),
      inTurn("wizard"),
      { kind: "cast", caster: "wizard", spell: "fireball", at: [100, 0] },
      asks("dex save", "rogue", [2]),
      asks("damage roll", "wizard", EIGHT_DICE),
    ],
    end: { "rogue.hp": 0, "rogue.dead": false, "cleric.hp": 40 },
  },
  {
    id: "spider-climb-in-the-plants",
    because:
      "A Climb Speed equal to its Speed (spells.md:5132). If your Speed is reduced to 0, your Climb Speed is also reduced to 0 (rules-glossary.md:1313), and Restrained does that (rules-glossary.md:1218).",
    creatures: {
      wizard: { ...caster, slots: { 2: 1 }, at: [45, 0] },
      fighter: { ...swordsman, at: [50, 0] },
      druid: { ...caster, slots: { 1: 1 } },
    },
    rules: [held("wizard", "spider_climb"), held("druid", "entangle")],
    steps: [
      cast("wizard", "spider_climb", "fighter"),
      { sees: { "fighter.climbSpeed": 30, "wizard.climbSpeed": null } },
      inTurn("druid"),
      { kind: "cast", caster: "druid", spell: "entangle", at: [60, 0] },
      asks("str save", "fighter", [5]),
      { sees: { "fighter.climbSpeed": 0 } },
      inTurn("fighter"),
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [12, 3]),
    ],
    end: { "wizard.hp": 40, begun: ["entangle", "spider_climb"] },
  },
];

/** Not drawn. It asks why the count of the 91 may be too high. */
export const probes: readonly UnreadScene[] = [
  {
    id: "silence-where-nobody-stands",
    because:
      "For the duration no sound can be created within the Sphere, and creatures have the Deafened condition while inside it (spells.md:4978). Nobody has to be there when it is cast.",
    fails: "An effect begins only on somebody",
    creatures: {
      druid: { ...caster, slots: { 2: 1 } },
      goblin: { ...goblin, at: [90, 0] },
    },
    rules: [held("druid", "silence")],
    steps: [
      { kind: "cast", caster: "druid", spell: "silence", at: [60, 0] },
      { sees: { "druid.concentratesOn": "silence" } },
      inTurn("goblin"),
      { kind: "move", who: "goblin", to: [60, 0] },
    ],
    end: { "goblin.conditions": ["Deafened"] },
  },
];
