// The fights for Second Wind, Topple, Aid and Entangle. Every number was worked
// out from the SRD by hand before the split existed.
import {
  asks,
  attack,
  cast,
  caster,
  endTurn,
  swordsman,
} from "../prototype/own-scenes";
import type { OwnScene } from "../prototype/own-scenes";
import { begun, held } from "../prototype/table";
import type { HostOptions } from "./battle";

export type UnreadScene = Omit<OwnScene, "steps"> &
  Readonly<{
    steps: readonly (
      | OwnScene["steps"][number]
      /** What the table sees now, also while a question is open. */
      | Readonly<{ sees: Readonly<Record<string, unknown>> }>
      /** So many rounds have passed. */
      | Readonly<{ round: number }>
    )[];
    /** It can't come out right, and why. */
    fails?: string;
    /** With this change of the interface it does. */
    repair?: HostOptions;
  }>;

export const inTurn = (who: string) => ({ turn: who });
const goblin = { ...swordsman, hp: 30, maxHp: 30 };
const secondWind = held("fighter", "fighter_second_wind");
const topple = held("fighter", "mastery_topple", "mace");
const tired = {
  ...swordsman,
  hp: 20,
  classLevel: 3,
  uses: { fighter_second_wind: 2 },
};
const WHICH = ["Topple (fighter)", "the attack's damage"];
const damageFirst = asks(
  "what happens next",
  "fighter",
  "the attack's damage",
  WHICH,
);
const toppleFirst = asks(
  "what happens next",
  "fighter",
  "Topple (fighter)",
  WHICH,
);

/** Aid that was readied for "an ally is hit" (rules-glossary.md:1206). */
export const readiedAid = {
  id: "synthetic_readied_aid",
  name: "Readied Aid",
  srd: [{ quote: "", at: "synthetic" }],
  omits: [],
  spell: { level: 2, time: "reaction" },
  statements: [
    {
      kind: "after",
      event: {
        kind: "attack_hit",
        attacker: "anyone",
        target: "another",
        weapon: "any",
      },
      may: { by: "me", pay: ["reaction", "casting"] },
      do: [
        {
          kind: "begin",
          on: "target",
          lasts: { kind: "timed", value: { amount: 8, unit: "hour" } },
          statements: [
            {
              kind: "give",
              effect: {
                kind: "host",
                words: {
                  kind: "modify_max_hp",
                  direction: "increase",
                  delta: {
                    kind: "linear_per_level",
                    axis: "slot",
                    base: { dice: 0, dieSize: 1, flat: 5 },
                    perLevel: { flat: 5 },
                    startingAtLevel: 2,
                  },
                },
              },
            },
          ],
        },
      ],
    },
  ],
};

const square = { kind: "cast", spell: "entangle", at: [60, 0] } as const;
const druid = { ...caster, slots: { 1: 1 } };

export const scenes: readonly UnreadScene[] = [
  // ---- Second Wind ----
  {
    id: "second-wind",
    because:
      "As a Bonus Action, regain 1d10 plus your Fighter level (classes.md:4796). 20 + 7 + 3 = 30.",
    creatures: { fighter: tired },
    rules: [secondWind],
    steps: [
      { uses: "Second Wind", who: "fighter", among: ["Second Wind"] },
      asks("healing roll", "fighter", [7]),
    ],
    end: {
      "fighter.hp": 30,
      "fighter.bonusAction": false,
      "fighter.uses": { fighter_second_wind: 1 },
    },
  },
  {
    id: "second-wind-to-the-maximum",
    because:
      "Your Hit Points can't exceed your Hit Point maximum (playing-the-game.md:1207). 45 + 10 + 3 is cut to 50.",
    creatures: { fighter: { ...tired, hp: 45 } },
    rules: [secondWind],
    steps: [
      { uses: "Second Wind", who: "fighter", among: ["Second Wind"] },
      asks("healing roll", "fighter", [10]),
    ],
    end: { "fighter.hp": 50 },
  },
  {
    id: "second-wind-at-0",
    because:
      "At 0 Hit Points you are Unconscious (playing-the-game.md:1229), so Incapacitated, and can't take any Bonus Action (rules-glossary.md:927).",
    creatures: { fighter: { ...tired, hp: 0 } },
    rules: [secondWind],
    steps: [
      {
        refused: {
          kind: "use",
          who: "fighter",
          option: JSON.stringify([secondWind.id, "", 0]),
        },
      },
    ],
    end: { "fighter.hp": 0, "fighter.uses": { fighter_second_wind: 2 } },
  },
  {
    id: "second-wind-after-a-dash",
    because:
      "You can take only one Bonus Action on your turn (playing-the-game.md:687). Cunning Action's Dash was it (classes.md:7055).",
    creatures: { fighter: tired },
    rules: [secondWind, held("fighter", "rogue_cunning_action")],
    steps: [
      {
        uses: "Dash",
        who: "fighter",
        among: ["Dash", "Disengage", "Hide", "Second Wind"],
      },
      {
        refused: {
          kind: "use",
          who: "fighter",
          option: JSON.stringify([secondWind.id, "", 0]),
        },
      },
    ],
    end: { "fighter.hp": 20, "fighter.uses": { fighter_second_wind: 2 } },
  },

  // ---- Topple ----
  {
    id: "topple-after-the-damage",
    because:
      "DC 8 + 3 + 2 = 13 (equipment.md:110), and 9 + 2 = 11 fails. An attack against a Prone creature from within 5 feet has Advantage (rules-glossary.md:1189): the better of 3 and 5, plus 5, misses 12.",
    creatures: {
      fighter: swordsman,
      tough: { ...goblin, ac: 12, saves: { con: 2 } },
    },
    rules: [topple],
    steps: [
      attack("fighter", "tough"),
      asks("attack roll", "fighter", [10]),
      damageFirst,
      asks("damage roll", "fighter", [5]),
      asks("Topple", "fighter", true),
      asks("con save", "tough", [9]),
      { sees: { "tough.conditions": ["Prone"] } },
      attack("fighter", "tough"),
      asks("attack roll", "fighter", [3, 5]),
    ],
    end: { "tough.hp": 22 },
  },
  {
    id: "topple-a-made-save",
    because:
      "11 + 2 = 13 meets the DC, so nothing follows (equipment.md:110). Topple may come first, since the turn's owner orders what happens at the same time (rules-glossary.md:1297).",
    creatures: { fighter: swordsman, tough: { ...goblin, saves: { con: 2 } } },
    rules: [topple],
    steps: [
      attack("fighter", "tough"),
      asks("attack roll", "fighter", [10]),
      toppleFirst,
      asks("Topple", "fighter", true),
      asks("con save", "tough", [11]),
      { sees: { "tough.conditions": [], "tough.hp": 30 } },
      asks("damage roll", "fighter", [5]),
    ],
    end: { "tough.hp": 22 },
  },
  {
    id: "topple-a-corpse",
    because:
      "A monster dies at 0 Hit Points (playing-the-game.md:1217). A use whose target is dead when its turn comes is skipped (ruling A88).",
    creatures: {
      fighter: swordsman,
      goblin: { ...goblin, kind: "monster", hp: 3 },
    },
    rules: [topple],
    steps: [
      attack("fighter", "goblin"),
      asks("attack roll", "fighter", [10]),
      damageFirst,
      asks("damage roll", "fighter", [4]),
      asks("knock out", "fighter", false),
    ],
    end: { "goblin.dead": true, "goblin.hp": 0 },
  },
  {
    id: "topple-after-the-rebuke",
    because:
      "A Reaction takes place immediately after its trigger (playing-the-game.md:697), so before a Topple that comes after the damage. 6 + 5 Fire on a failed save (spells.md:3134).",
    creatures: {
      fighter: swordsman,
      tiefling: { ...caster, freeCastings: { hellish_rebuke: 1 } },
    },
    rules: [topple, held("tiefling", "hellish_rebuke")],
    steps: [
      attack("fighter", "tiefling"),
      asks("attack roll", "fighter", [10]),
      damageFirst,
      asks("damage roll", "fighter", [4]),
      asks("Hellish Rebuke", "tiefling", true),
      asks("dex save", "fighter", [2]),
      asks("damage roll", "tiefling", [6, 5]),
      asks("Topple", "fighter", true),
      asks("con save", "tiefling", [3]),
      { sees: { "tiefling.conditions": ["Prone"] } },
    ],
    end: { "fighter.hp": 39, "tiefling.hp": 33 },
  },
  {
    id: "rebuke-kills-the-toppler",
    because:
      "18 damage on 3 Hit Points leaves 15, at least the maximum of 12, so the Fighter dies (playing-the-game.md:1221). A use whose owner is dead is skipped (ruling A88).",
    creatures: {
      fighter: { ...swordsman, hp: 3, maxHp: 12 },
      tiefling: { ...caster, freeCastings: { hellish_rebuke: 1 } },
    },
    rules: [topple, held("tiefling", "hellish_rebuke")],
    steps: [
      attack("fighter", "tiefling"),
      asks("attack roll", "fighter", [10]),
      damageFirst,
      asks("damage roll", "fighter", [4]),
      asks("Hellish Rebuke", "tiefling", true),
      asks("dex save", "fighter", [2]),
      asks("damage roll", "tiefling", [10, 8]),
      { sees: { "tiefling.conditions": [] } },
    ],
    end: { "fighter.dead": true, "tiefling.hp": 33 },
  },
  {
    id: "topple-a-blessed-creature",
    because:
      "Bless adds 1d4 to a saving throw (spells.md:810). 9 + 4 = 13 meets the DC that 9 alone would miss.",
    creatures: { fighter: swordsman, tough: goblin, cleric: caster },
    rules: [topple, begun("bless", "tough", "cleric", 10)],
    steps: [
      attack("fighter", "tough"),
      asks("attack roll", "fighter", [10]),
      toppleFirst,
      asks("Topple", "fighter", true),
      asks("con save", "tough", [9]),
      asks("Bless", "tough", [4]),
      { sees: { "tough.conditions": [] } },
      asks("damage roll", "fighter", [4]),
    ],
    end: { "tough.hp": 23 },
  },

  // ---- Aid ----
  {
    id: "aid-for-three",
    because:
      "Up to three creatures. The maximum and the current Hit Points increase by 5 (spells.md:297).",
    creatures: {
      cleric: { ...caster, hp: 20, maxHp: 38, slots: { 2: 1 } },
      fighter: { ...swordsman, hp: 44, maxHp: 44 },
      wizard: { ...caster, hp: 1, maxHp: 32 },
    },
    rules: [held("cleric", "aid")],
    steps: [
      cast("cleric", "aid", "cleric", "fighter", "wizard"),
      {
        sees: {
          "cleric.maximum": 43,
          "fighter.maximum": 49,
          "wizard.maximum": 37,
        },
      },
    ],
    end: {
      "cleric.hp": 25,
      "fighter.hp": 49,
      "wizard.hp": 6,
      "cleric.slots": { 2: 0 },
      begun: ["aid", "aid", "aid"],
    },
  },
  {
    id: "aid-with-a-higher-slot",
    because:
      "5 more for each spell slot level above 2 (spells.md:299), so 10 with a level 3 slot.",
    creatures: { cleric: { ...caster, hp: 20, maxHp: 38, slots: { 3: 1 } } },
    rules: [held("cleric", "aid")],
    steps: [
      cast("cleric", "aid", "cleric"),
      { sees: { "cleric.maximum": 48 } },
    ],
    end: { "cleric.hp": 30 },
  },
  {
    id: "aid-comes-before-the-damage",
    because:
      "Synthetic: Aid was readied for the hit. The Reaction comes right after its trigger (rules-glossary.md:1206) and the damage still waits. 4 + 5 - 7 = 2. After the damage it would have been 0.",
    creatures: {
      fighter: swordsman,
      rogue: { ...caster, hp: 4, maxHp: 20 },
      cleric: { ...caster, slots: { 2: 1 } },
    },
    rules: [held("cleric", readiedAid.id)],
    documents: [readiedAid],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [7]),
      asks("Readied Aid", "cleric", true),
      { sees: { "rogue.hp": 9, "rogue.maximum": 25 } },
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 2, "cleric.reaction": false },
  },
  {
    id: "aid-ends-with-damage-taken",
    because:
      "Both increases are for the duration (spells.md:297). 20 + 5 - 7 = 18, and 13 of 20 once the 8 hours are over.",
    creatures: {
      cleric: { ...caster, slots: { 2: 1 } },
      fighter: swordsman,
      orc: { ...caster, hp: 20, maxHp: 20 },
    },
    rules: [held("cleric", "aid")],
    steps: [
      cast("cleric", "aid", "orc"),
      endTurn,
      attack("fighter", "orc"),
      asks("attack roll", "fighter", [7]),
      asks("damage roll", "fighter", [4]),
      { sees: { "orc.hp": 18, "orc.maximum": 25 } },
      { round: 4800 },
      endTurn,
      endTurn,
      { sees: { "orc.maximum": 20 } },
    ],
    end: { "orc.hp": 13, begun: [] },
  },
  {
    id: "aid-ends-at-the-brink",
    because:
      "5 + 5 - 7 = 3, and 5 less is 0 without any damage. The Orc is reduced to 0 Hit Points but not killed outright, so it can drop to 1 instead (character-origins.md:323).",
    creatures: {
      cleric: { ...caster, slots: { 2: 1 } },
      fighter: swordsman,
      orc: {
        ...caster,
        hp: 5,
        maxHp: 20,
        uses: { relentless_endurance: 1 },
      },
    },
    rules: [held("cleric", "aid"), held("orc", "relentless_endurance")],
    steps: [
      cast("cleric", "aid", "orc"),
      endTurn,
      attack("fighter", "orc"),
      asks("attack roll", "fighter", [7]),
      asks("damage roll", "fighter", [4]),
      { round: 4800 },
      endTurn,
      endTurn,
      asks("Relentless Endurance", "orc", true),
    ],
    end: { "orc.hp": 1, "orc.uses": { relentless_endurance: 0 }, begun: [] },
  },
  {
    id: "aid-ends-and-takes-two-spells-with-it",
    because:
      "4 + 5 - 7 = 2, and 5 less is 0. Warding Bond ends if you drop to 0 Hit Points (spells.md:5882). An Unconscious creature is Incapacitated and its Concentration ends (rules-glossary.md:459, 1507). No damage was taken, so nobody saves.",
    creatures: {
      priest: { ...caster, slots: { 2: 1 } },
      cleric: { ...caster, hp: 4, maxHp: 20, slots: { 1: 1 } },
      goblin,
      fighter: swordsman,
    },
    rules: [
      held("priest", "aid"),
      held("cleric", "bless"),
      begun("warding_bond", "fighter", "cleric", 9999),
    ],
    steps: [
      cast("priest", "aid", "cleric"),
      { round: 4800 },
      inTurn("cleric"),
      cast("cleric", "bless", "fighter"),
      endTurn,
      attack("goblin", "cleric"),
      asks("attack roll", "goblin", [7]),
      asks("damage roll", "goblin", [4]),
      asks("con save", "cleric", [15]),
      { sees: { "cleric.hp": 2, "cleric.concentratesOn": "bless" } },
      endTurn,
      endTurn,
      {
        sees: {
          "cleric.conditions": ["Incapacitated", "Prone", "Unconscious"],
        },
      },
    ],
    end: { "cleric.hp": 0, "cleric.dead": false, begun: [] },
  },

  // ---- Entangle ----
  {
    id: "entangle",
    because:
      "Each creature in the area saves or is Restrained (spells.md:2136). A Restrained creature has Speed 0 and Disadvantage on its attacks, and attacks against it have Advantage (rules-glossary.md:1218-1220).",
    creatures: {
      druid,
      goblin: { ...goblin, at: [60, 0] },
      orc: { ...goblin, at: [65, 0], saves: { str: 2 } },
    },
    rules: [held("druid", "entangle")],
    steps: [
      { ...square, caster: "druid" },
      asks("str save", "goblin", [5]),
      asks("str save", "orc", [11]),
      {
        sees: {
          "goblin.conditions": ["Restrained"],
          "goblin.speed": 0,
          "orc.conditions": [],
          "orc.speed": 30,
          "druid.concentratesOn": "entangle",
        },
      },
      inTurn("goblin"),
      { refused: { kind: "move", who: "goblin", to: [55, 0] } },
      attack("goblin", "orc"),
      asks("attack roll", "goblin", [15, 4]),
      inTurn("orc"),
      attack("orc", "goblin"),
      asks("attack roll", "orc", [3, 9]),
      asks("damage roll", "orc", [2]),
    ],
    end: { "goblin.hp": 25, "orc.hp": 30, "druid.slots": { 1: 0 } },
  },
  {
    id: "hold-person-lets-the-entangled-go",
    because:
      "Bless adds its die to the save (spells.md:810): 8 + 4 = 12 misses 13. You lose Concentration the moment you start casting another spell that requires it (rules-glossary.md:455), so both are free before the new save, and stay free although that is made.",
    creatures: {
      druid: { ...caster, slots: { 1: 1, 2: 1 } },
      fighter: { ...swordsman, at: [60, 0] },
      rogue: { ...swordsman, at: [65, 0] },
      cleric: caster,
    },
    rules: [
      held("druid", "entangle"),
      held("druid", "hold_person"),
      begun("bless", "fighter", "cleric", 10),
    ],
    steps: [
      { ...square, caster: "druid" },
      asks("Entangle slot", "druid", "1", ["1", "2"]),
      asks("str save", "fighter", [8]),
      asks("Bless", "fighter", [4]),
      asks("str save", "rogue", [5]),
      {
        sees: {
          "fighter.conditions": ["Restrained"],
          "rogue.conditions": ["Restrained"],
        },
      },
      inTurn("druid"),
      cast("druid", "hold_person", "fighter"),
      { sees: { "fighter.conditions": [], "rogue.conditions": [] } },
      asks("wis save", "fighter", [9]),
      asks("Bless", "fighter", [4]),
    ],
    end: { "druid.slots": { 1: 0, 2: 0 }, begun: ["bless"] },
  },
  {
    id: "fireball-on-the-entangled",
    because:
      "A Restrained creature has Disadvantage on Dexterity saving throws (rules-glossary.md:1222): 3 of 15 and 3. 28 damage, half of it for the Orc (spells.md:2440).",
    creatures: {
      druid,
      wizard: { ...caster, slots: { 3: 1 } },
      goblin: { ...goblin, at: [60, 0] },
      orc: { ...goblin, at: [65, 0] },
    },
    rules: [held("druid", "entangle"), held("wizard", "fireball")],
    steps: [
      { ...square, caster: "druid" },
      asks("str save", "goblin", [5]),
      asks("str save", "orc", [13]),
      inTurn("wizard"),
      { kind: "cast", caster: "wizard", spell: "fireball", at: [60, 0] },
      asks("dex save", "goblin", [15, 3]),
      asks("dex save", "orc", [15]),
      asks("damage roll", "wizard", [4, 3, 5, 2, 6, 1, 4, 3]),
    ],
    end: { "goblin.hp": 2, "orc.hp": 16 },
  },
  {
    id: "a-broken-concentration-frees-the-entangled",
    because:
      "Restrained until the spell ends (spells.md:2136). 5 misses DC 10, so the Concentration is lost (rules-glossary.md:457).",
    creatures: {
      druid,
      goblin: { ...goblin, at: [60, 0] },
      orc: goblin,
    },
    rules: [held("druid", "entangle")],
    steps: [
      { ...square, caster: "druid" },
      asks("str save", "goblin", [5]),
      inTurn("orc"),
      attack("orc", "druid"),
      asks("attack roll", "orc", [7]),
      asks("damage roll", "orc", [4]),
      asks("con save", "druid", [5]),
      { sees: { "goblin.conditions": [], "goblin.speed": 30 } },
    ],
    end: { "druid.hp": 33, begun: [] },
  },
  {
    id: "entangle-around-the-caster",
    because: "Each creature (other than you) in the area (spells.md:2136).",
    fails: "The record has no 'other than you'",
    creatures: {
      druid: { ...druid, at: [55, 0] },
      goblin: { ...goblin, at: [60, 0] },
    },
    rules: [held("druid", "entangle")],
    steps: [{ ...square, caster: "druid" }, asks("str save", "goblin", [5])],
    end: { begun: ["entangle"] },
  },
];
