// Scenes for four Units that no author wrote by hand. Their compilers were
// written for other Units. Expected from the SRD before any of them ran.
import {
  asks,
  cast,
  caster,
  endTurn,
  swordsman,
} from "../prototype/own-scenes";
import type { OwnScene } from "../prototype/own-scenes";
import { begun, held } from "../prototype/table";

/** One slot, because the table is asked which one, if there are several. */
const mage = (slot: number) => ({ ...caster, slots: { [slot]: 1 } });
export const unwritten = [
  "inflict_wounds",
  "shatter",
  "protection_from_energy",
  "expeditious_retreat",
];
export const moreScenes: readonly OwnScene[] = [
  {
    id: "inflict-wounds-on-the-bonded",
    because:
      "2d10 Necrotic damage on a failed save (spells.md:3364). The Bond gives Resistance to all damage, and the Cleric takes the same amount (spells.md:5880). 15 becomes 7 for each.",
    creatures: {
      enemy: mage(1),
      rogue: { ...caster, at: [5, 0] },
      cleric: { ...caster, at: [30, 0] },
    },
    rules: [
      held("enemy", "inflict_wounds"),
      begun("warding_bond", "rogue", "cleric", 600),
    ],
    steps: [
      cast("enemy", "inflict_wounds", "rogue"),
      asks("con save", "rogue", [2]),
      asks("damage roll", "enemy", [7, 8]),
    ],
    end: { "rogue.hp": 33, "cleric.hp": 33, begun: ["warding_bond"] },
  },
  {
    id: "shatter-against-protection-from-energy",
    because:
      "Resistance to one damage type of your choice (spells.md:4434). Shatter deals 3d8 Thunder in a 10-foot radius (spells.md:4899). 17 becomes 8. The Cleric stands 15 feet from the point and is not touched, so its Concentration stays.",
    creatures: {
      cleric: mage(3),
      ann: { ...swordsman, hp: 40, maxHp: 40, at: [5, 0] },
      enemy: { ...mage(2), at: [60, 0] },
    },
    rules: [held("cleric", "protection_from_energy"), held("enemy", "shatter")],
    steps: [
      cast("cleric", "protection_from_energy", "ann"),
      asks("choose for Protection from Energy", "cleric", "thunder", [
        ...["acid", "cold", "fire", "lightning", "thunder"],
      ]),
      endTurn,
      endTurn,
      { kind: "cast", caster: "enemy", spell: "shatter", at: [15, 0] },
      asks("con save", "ann", [2]),
      asks("damage roll", "enemy", [4, 5, 8]),
    ],
    end: {
      "ann.hp": 32,
      "cleric.hp": 40,
      begun: ["protection_from_energy"],
    },
  },
  {
    id: "expeditious-retreat-two-turns",
    because:
      "You take the Dash action when you cast it, and until it ends you can take that action again as a Bonus Action (spells.md:2177). The Speed is 30.",
    creatures: { mage: mage(1), goblin: { ...swordsman, at: [0, 60] } },
    rules: [held("mage", "expeditious_retreat")],
    steps: [
      cast("mage", "expeditious_retreat"),
      { kind: "move", who: "mage", to: [60, 0] },
      { refused: { kind: "move", who: "mage", to: [65, 0] } },
      endTurn,
      endTurn,
      { uses: "Dash", who: "mage", among: ["Dash"] },
      { kind: "move", who: "mage", to: [120, 0] },
      { refused: { kind: "move", who: "mage", to: [125, 0] } },
    ],
    end: { "mage.at": [120, 0], begun: ["expeditious_retreat"] },
  },
];
