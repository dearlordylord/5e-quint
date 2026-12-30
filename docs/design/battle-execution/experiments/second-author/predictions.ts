// What the SRD should make the table answer, written before anything ran.
// A question is matched by a part of its prompt, because its author, not me,
// chose the wording. `after` lists only the facts the scene is about.
export type Prediction = Readonly<{
  questions: readonly (readonly [prompt: string, answer: unknown])[];
  after: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}>;

const flames = ["Fire Shield damage", [5, 5]] as const;
const guardians = [
  ["Spirit Guardians save", [5]],
  ["Spirit Guardians damage", [3, 3, 3]],
] as const;

export const attackPredictions = {
  "Uncanny Dodge, Hunter's Mark": {
    questions: [
      ["attack", [14]],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
      ["damage Hunter's Mark", [4]],
    ],
    after: { target: { hp: 15, reaction: false } },
  },
  "Uncanny Dodge, Resistance": {
    questions: [
      ["attack", [14]],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
    ],
    after: { target: { hp: 20 } },
  },
  "Slow, Hellish Rebuke": {
    questions: [
      ["attack", [14]],
      ["damage Longsword", [4]],
      ["Hellish Rebuke?", true],
      ["Hellish Rebuke save", true],
      ["Hellish Rebuke damage", [4, 6]],
      ["Slow?", true],
    ],
    after: { target: { hp: 15, slowedFeet: 10 }, striker: { hp: 17 } },
  },
  "Slow, Concentration": {
    questions: [
      ["attack", [14]],
      ["damage Longsword", [4]],
      ["order", [0, 1]],
      ["Concentration", true],
      ["Slow?", true],
    ],
    after: { target: { hp: 15, slowedFeet: 10, concentration: undefined } },
  },
  "Protection, Shield": {
    questions: [
      ["attack", [12]],
      ["who responds first", 0],
      ["Protection?", true],
    ],
    after: {
      target: { hp: 22, ac: 20, reaction: true, slot: true },
      ally: { reaction: false },
    },
  },
  "Protection, Bardic Inspiration": {
    questions: [
      ["attack", [12]],
      ["Protection?", true],
      ["Bardic Inspiration?", true],
      ["Bardic Inspiration", [4]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 15 }, striker: { bardicDie: false } },
  },
  "Divine Smite, Concentration": {
    questions: [
      ["attack", [14]],
      ["Divine Smite?", true],
      ["damage Longsword", [8]],
      ["damage Divine Smite", [5, 6]],
      ["Concentration DC 11", true],
    ],
    after: {
      target: { hp: 22, concentration: undefined },
      striker: { slot: false, bonusAction: false },
    },
  },
  "Bardic Inspiration, Parry": {
    questions: [
      ["attack", [9]],
      ["Bardic Inspiration?", true],
      ["Bardic Inspiration", [2]],
      ["Parry?", true],
    ],
    after: { target: { hp: 22, ac: 15 }, striker: { bardicDie: false } },
  },
  "Bardic Inspiration, Graze": {
    questions: [
      ["attack", [9]],
      ["Bardic Inspiration?", true],
      ["Bardic Inspiration", [3]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 15 } },
  },
  "Blur, Prone": {
    questions: [
      ["attack", [14]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 15 } },
  },
  "Blur, Concentration, a second attack": {
    questions: [
      ["swing attack", [18, 14]],
      ["damage Longsword", [4]],
      ["Concentration", true],
      ["again attack", [14]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 8, concentration: undefined } },
  },
  "Mirror Image, Shield": {
    questions: [
      ["attack", [12]],
      ["who responds first", 0],
      ["Mirror Image", [1, 2, 5]],
    ],
    after: { target: { hp: 22, slot: true, duplicates: 2 } },
  },
  "Mirror Image, Graze": {
    questions: [
      ["attack", [12]],
      ["Mirror Image", [1, 2, 5]],
    ],
    after: { target: { hp: 22, duplicates: 2 } },
  },
  "Mirror Image, a natural 20": {
    questions: [
      ["attack", [20]],
      ["Mirror Image", [1, 2, 5]],
    ],
    after: { target: { hp: 22, duplicates: 2 } },
  },
  "Parry, Graze": {
    questions: [
      ["attack", [10]],
      ["Parry?", true],
    ],
    after: { target: { hp: 19, ac: 15 } },
  },
  "Parry, a natural 20": {
    questions: [
      ["attack", [20]],
      ["Parry?", true],
      ["damage Longsword", [4, 4]],
    ],
    after: { target: { hp: 11 } },
  },
  "Crossing: Uncanny Dodge, then Concentration": {
    questions: [
      ["attack", [14]],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
      ["damage Hunter's Mark", [4]],
      ["Concentration DC 10", true],
    ],
    after: { target: { hp: 15, concentration: undefined } },
  },
  "Crossing: Rebuke drops the attacker before Cleave": {
    questions: [
      ["attack", [14]],
      ["damage Longsword", [4]],
      ["Hellish Rebuke?", true],
      ["Hellish Rebuke save", true],
      ["Hellish Rebuke damage", [6, 6]],
    ],
    after: { striker: { hp: 0 }, second: { hp: 22 } },
  },
  "Crossing: Rebuke drops the attacker before Extra Attack": {
    questions: [
      ["swing attack", [14]],
      ["damage Longsword", [4]],
      ["Hellish Rebuke?", true],
      ["Hellish Rebuke save", true],
      ["Hellish Rebuke damage", [6, 6]],
    ],
    after: { striker: { hp: 0 }, target: { hp: 15 } },
  },
  "Crossing: Topple, Blur ends, the next attack": {
    questions: [
      ["swing attack", [14, 16]],
      ["order", [0, 1]],
      ["damage Longsword", [4]],
      ["Concentration", true],
      ["Topple?", true],
      ["Topple", true],
      ["again attack", [9, 12]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 8, prone: true, concentration: undefined } },
  },
  // Added after the first run and before the second.
  "Uncanny Dodge before the damage, Hunter's Mark": {
    questions: [
      ["attack", [14]],
      ["damage first?", false],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
      ["damage Hunter's Mark", [4]],
    ],
    after: { target: { hp: 15 } },
  },
  "Uncanny Dodge before the damage, Resistance": {
    questions: [
      ["attack", [14]],
      ["damage first?", false],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
    ],
    after: { target: { hp: 20 } },
  },
  "Uncanny Dodge before the damage, a second attack": {
    questions: [
      ["swing attack", [14]],
      ["damage first?", false],
      ["Uncanny Dodge?", true],
      ["damage Longsword", [8]],
      ["again attack", [14]],
      ["damage Longsword", [8]],
    ],
    after: { target: { hp: 6 } },
  },
  // Replaces a scene in which Shield made the attack miss. Nothing of Divine Smite
  // acted there, and the control without it could not tell.
  "Divine Smite, Shield too weak": {
    questions: [
      ["attack", [16]],
      ["Shield?", true],
      ["Divine Smite?", true],
      ["damage Longsword", [4]],
      ["damage Divine Smite", [3, 3]],
    ],
    after: {
      target: { hp: 9, ac: 20, slot: false },
      striker: { slot: false, bonusAction: false },
    },
  },
  // Written after a scratch run had shown the outcome. The rule is synthetic.
  "An ally's Reaction imposes Disadvantage": {
    questions: [
      ["Imposed Disadvantage?", true],
      ["attack", [18, 14]],
      ["damage Longsword", [4]],
    ],
    after: { target: { hp: 15 }, ally: { reaction: false } },
  },
  "Mirror Image, Bardic Inspiration": {
    questions: [
      ["attack", [12]],
      ["Mirror Image", [1, 2, 5]],
    ],
    after: { target: { hp: 22, duplicates: 2 }, striker: { bardicDie: true } },
  },
} satisfies Record<string, Prediction>;

export const changePredictions = {
  "Fire Shield, Acid Arrow": {
    questions: [["Acid Arrow", [2, 3]]],
    after: { striker: { hp: 22 }, target: { hp: 17 } },
  },
  "Fire Shield, Relentless Endurance": {
    questions: [flames, ["Relentless Endurance?", true]],
    after: { striker: { hp: 1 }, target: { hp: 14 } },
  },
  "Fire Shield, its bearer drops": {
    questions: [flames],
    after: { striker: { hp: 12 }, target: { hp: 0 } },
  },
  "Holy Aura, the hit ends it": {
    questions: [
      ["order", [0, 1]],
      ["Concentration", true],
      ["Holy Aura save", true],
    ],
    after: { striker: { effects: ["Blinded"] }, target: { effects: [] } },
  },
  "Holy Aura, Death Ward": {
    questions: [
      ["order", [0, 1]],
      ["Concentration", false],
      ["Holy Aura save", true],
    ],
    after: {
      striker: { effects: ["Blinded"] },
      target: { hp: 1, effects: ["Holy Aura"] },
    },
  },
  "Sanctuary, Hellish Rebuke": {
    questions: [
      ["Hellish Rebuke?", true],
      ["Rebuke Dexterity save", [5]],
      ["Rebuke damage", [4, 6]],
    ],
    after: {
      striker: { hp: 12 },
      target: { hp: 17, effects: ["Hellish Rebuke"] },
    },
  },
  "Sanctuary, Acid Arrow": {
    questions: [["Acid Arrow", [2, 3]]],
    after: { striker: { effects: [] }, target: { hp: 17 } },
  },
  "Spirit Guardians, enter and end the turn": {
    questions: guardians,
    after: { striker: { hp: 13 } },
  },
  "Spirit Guardians, Relentless Endurance": {
    questions: [...guardians, ["Relentless Endurance?", true]],
    after: { striker: { hp: 1 } },
  },
  "Spirit Guardians, Burning": {
    questions: [["urning", [3]]],
    after: { striker: { hp: 19 } },
  },
  "Death Ward, Relentless Endurance": {
    questions: [],
    after: { target: { hp: 1, effects: ["Relentless Endurance"] } },
  },
  "Death Ward, Relentless Endurance, massive damage": {
    questions: [],
    after: { target: { hp: 1, effects: ["Relentless Endurance"] } },
  },
  "Protection from Energy, its own Concentration": {
    questions: [["Concentration", true]],
    after: { target: { hp: 4, effects: [] } },
  },
  "Protection from Energy, Fire Shield": {
    questions: [
      ["Fire Shield damage", [6, 6]],
      ["Concentration", false],
    ],
    after: { striker: { hp: 16 }, target: { hp: 14 } },
  },
  "Bane, a Concentration save": {
    questions: [
      ["Concentration", true],
      ["Bane", [2]],
    ],
    after: { target: { hp: 14 } },
  },
  "Bane, Spirit Guardians": {
    questions: [
      ["Spirit Guardians save", [12]],
      ["Bane", [2]],
      ["Spirit Guardians damage", [3, 3, 3]],
    ],
    after: { striker: { hp: 13 } },
  },
  "Crossing: Uncanny Dodge, then Concentration": {
    questions: [
      ["Uncanny Dodge?", true],
      ["Concentration", true],
    ],
    after: { target: { hp: 15, effects: ["Uncanny Dodge"] } },
  },
  "Crossing: Uncanny Dodge, Acid Arrow": {
    questions: [["Acid Arrow", [2, 3]]],
    after: { target: { hp: 17, reaction: true } },
  },
} satisfies Record<string, Prediction>;
