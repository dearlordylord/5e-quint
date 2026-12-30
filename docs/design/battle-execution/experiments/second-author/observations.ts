// What the table was really asked where the prediction failed, and why it
// failed. "contract" is a wrong result nobody can fix in my rule. "rule" means
// that my own rule is wrong and compiled. "mine" is an error in my prediction.
import type {
  attackPredictions,
  changePredictions,
  Prediction,
} from "./predictions";

export type Observation = Prediction &
  Readonly<{ fault: "contract" | "rule" | "mine"; why: string }>;
const dodgeLate = {
  fault: "contract",
  why: "The attacker may put the damage before the Reaction that halves it",
} as const;

export const attackObservations: Partial<
  Record<keyof typeof attackPredictions, Observation>
> = {
  "Uncanny Dodge, Hunter's Mark": {
    ...dodgeLate,
    questions: [
      ["attack", [14]],
      ["damage first?", true],
      ["damage Longsword", [8]],
      ["damage Hunter's Mark", [4]],
      ["Uncanny Dodge?", true],
    ],
    after: { target: { hp: 7, reaction: false } },
  },
  "Uncanny Dodge, Resistance": {
    ...dodgeLate,
    questions: [
      ["attack", [14]],
      ["damage first?", true],
      ["damage Longsword", [8]],
      ["Uncanny Dodge?", true],
    ],
    after: { target: { hp: 17 } },
  },
  "Slow, Hellish Rebuke": {
    fault: "contract",
    why: "A use without a cost comes before every Reaction. A90 wants Slow last",
    questions: [
      ["attack", [14]],
      ["damage Longsword", [4]],
      ["Slow?", true],
      ["Hellish Rebuke?", true],
      ["Hellish Rebuke save", true],
      ["Hellish Rebuke damage", [4, 6]],
    ],
    after: { target: { hp: 15, slowedFeet: 10 }, striker: { hp: 17 } },
  },
  "Mirror Image, Graze": {
    fault: "rule",
    why: "A duplicate that is hit is not a miss, and I can only make a miss",
    questions: [
      ["attack", [12]],
      ["Mirror Image", [1, 2, 5]],
      ["Graze?", true],
    ],
    after: { target: { hp: 19, duplicates: 2 } },
  },
  "Mirror Image, a natural 20": {
    fault: "rule",
    why: "A natural 20 hits whatever I add to the roll. The duplicate is gone too",
    questions: [
      ["attack", [20]],
      ["Mirror Image", [1, 2, 5]],
      ["damage Longsword", [4, 4]],
    ],
    after: { target: { hp: 11, duplicates: 2 } },
  },
  "Parry, Graze": {
    fault: "mine",
    why: "Graze says you can, so it is asked",
    questions: [
      ["attack", [10]],
      ["Parry?", true],
      ["Graze?", true],
    ],
    after: { target: { hp: 19, ac: 15 } },
  },
  "Crossing: Uncanny Dodge, then Concentration": {
    ...dodgeLate,
    questions: [
      ["attack", [14]],
      ["damage first?", true],
      ["damage Longsword", [8]],
      ["damage Hunter's Mark", [4]],
      ["Concentration DC 10", true],
      ["Uncanny Dodge?", true],
    ],
    after: { target: { hp: 7, concentration: undefined } },
  },
  "Crossing: Rebuke drops the attacker before Extra Attack": {
    fault: "contract",
    why: "The caller makes the second attack, and Core rolls it at 0 Hit Points",
    questions: [
      ["swing attack", [14]],
      ["damage Longsword", [4]],
      ["Hellish Rebuke?", true],
      ["Hellish Rebuke save", true],
      ["Hellish Rebuke damage", [6, 6]],
      ["again attack", [2]],
    ],
    after: { striker: { hp: 0 }, target: { hp: 15 } },
  },
  "Crossing: Topple, Blur ends, the next attack": {
    fault: "mine",
    why: "Two items are ordered by a yes or no question",
    questions: [
      ["swing attack", [14, 16]],
      ["damage first?", true],
      ["damage Longsword", [4]],
      ["Concentration", true],
      ["Topple?", true],
      ["Topple", true],
      ["again attack", [9, 12]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 8, prone: true, concentration: undefined } },
  },
  "Uncanny Dodge before the damage, Resistance": {
    fault: "rule",
    why: "My half is a Resistance, and Resistance applies only once",
    questions: [
      ["attack", [14]],
      ["damage first?", false],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
    ],
    after: { target: { hp: 17 } },
  },
  "Uncanny Dodge before the damage, a second attack": {
    fault: "rule",
    why: "My variable outlives the attack. `defense` does not say which attack it is",
    questions: [
      ["swing attack", [14]],
      ["damage first?", false],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
      ["again attack", [14]],
      ["damage Longsword", [8]],
    ],
    after: { target: { hp: 12 } },
  },
  "An ally's Reaction imposes Disadvantage": {
    fault: "contract",
    why: "A modifier with `may` and `cost` compiles, and Core ignores both",
    questions: [
      ["attack", [18, 14]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 15 }, ally: { reaction: true } },
  },
  "Mirror Image, Bardic Inspiration": {
    fault: "rule",
    why: "The attack did not fail, and my miss offers the die that cannot help",
    questions: [
      ["attack", [12]],
      ["Mirror Image", [1, 2, 5]],
      ["Bardic Inspiration?", true],
      ["Bardic Inspiration", [6]],
    ],
    after: { target: { hp: 22, duplicates: 2 }, striker: { bardicDie: false } },
  },
};

const shieldFlames = [
  ["Acid Arrow", [2, 3]],
  ["Fire Shield damage", [5, 5]],
] as const;
export const changeObservations: Partial<
  Record<keyof typeof changePredictions, Observation>
> = {
  "Fire Shield, Acid Arrow": {
    fault: "rule",
    why: "Damage does not say whether a melee attack roll dealt it",
    questions: shieldFlames,
    after: { striker: { hp: 12 }, target: { hp: 17 } },
  },
  "Holy Aura, the hit ends it": {
    fault: "contract",
    why: "What an ended effect still owes is dropped. A102 wants the save",
    questions: [
      ["order", [0, 1]],
      ["Concentration", true],
    ],
    after: { striker: { effects: [] }, target: { effects: [] } },
  },
  "Spirit Guardians, Burning": {
    fault: "rule",
    why: "Clearing my list of who has saved is something the table must order",
    questions: [
      ["order (0: Spirit Guardians, 1: Burning)", [0, 1]],
      ["urning", [3]],
    ],
    after: { striker: { hp: 19 } },
  },
  "Death Ward, Relentless Endurance": {
    fault: "contract",
    why: "`instead` has one moment for would drop and for are reduced",
    questions: [
      ["order replacements", [0, 1]],
      ["Relentless Endurance?", true],
    ],
    after: { target: { hp: 1, effects: ["Death Ward"] } },
  },
  "Bane, a Concentration save": {
    fault: "contract",
    why: "Core asks whether the save fails and never rolls it",
    questions: [["Concentration", true]],
    after: { target: { hp: 14 } },
  },
  "Crossing: Uncanny Dodge, Acid Arrow": {
    fault: "rule",
    why: "Damage to come does not say whether an attack roll deals it",
    questions: [
      ["Acid Arrow", [2, 3]],
      ["Uncanny Dodge?", true],
    ],
    after: { target: { hp: 20, reaction: false } },
  },
};
