// Written and committed before core.ts existed. Do not edit an expectation to
// make a run pass. The seventeen healing sets and the movement scenes keep
// their own frozen expectations in composition-series.
import type { Facts } from "../composition-series/healing-and-duration/cases";

export type Expectation = Readonly<{
  id: string;
  story: string;
  // SRD 5.2.1 file and line, or the project ruling.
  source: string;
  questions: readonly (readonly [prompt: string, answer: unknown])[];
  end: Readonly<
    Record<string, Facts & { stable?: boolean; deathSuccesses?: number }>
  >;
}>;

export const expectations = [
  {
    id: "order-of-application",
    story:
      "The SRD's own example. 28 Fire against an aura that reduces all damage by 5, Resistance to all damage and Vulnerability to Fire. 23, 11, 22.",
    source: "playing-the-game.md:1193",
    questions: [],
    end: { target: { hp: 18 } },
  },
  {
    id: "reduction-shared-between-types",
    story:
      "9 Fire and 5 Cold, reduced by 5, against Resistance to Fire. The 5 is split 3 and 2. 6 Fire halves to 3, 3 Cold stays.",
    source: "A43",
    questions: [],
    end: { target: { hp: 14 } },
  },
  {
    id: "stones-endurance-before-resistance",
    story:
      "15 damage, a Reaction reduces it by 5 + 3, Resistance halves the remaining 7.",
    source: "A201",
    questions: [
      ["swing: Stone's Endurance?", true],
      ["swing: Stone's Endurance", [5]],
    ],
    end: { target: { hp: 17, reaction: false } },
  },
  {
    id: "immunity-is-no-damage",
    story:
      "10 Poison against Immunity. No Concentration save, and an archer waiting for damage is not asked.",
    source: "playing-the-game.md:1197",
    questions: [],
    end: { target: { hp: 20, concentration: "Bless" } },
  },
  {
    id: "temporary-hit-points-at-zero",
    story:
      "At 0 Hit Points with 5 Temporary Hit Points, 3 damage. All absorbed, and still a failure.",
    source: "A72",
    questions: [],
    end: { fighter: { hp: 0, tempHp: 2, deathFailures: 1, dead: false } },
  },
  {
    id: "damage-at-zero-equals-maximum",
    story: "At 0 of 10 Hit Points, 10 damage.",
    source: "playing-the-game.md:1241",
    questions: [],
    end: { fighter: { hp: 0, dead: true } },
  },
  {
    id: "stable-until-damaged",
    story:
      "Two failures, then three successes at the start of three turns. The fourth turn asks for nothing. 1 damage ends it.",
    source: "playing-the-game.md:1235",
    questions: [
      ["fighter Death Saving Throw", [10]],
      ["fighter Death Saving Throw", [15]],
      ["fighter Death Saving Throw", [12]],
    ],
    end: {
      fighter: {
        hp: 0,
        dead: false,
        stable: false,
        deathFailures: 1,
        deathSuccesses: 0,
      },
    },
  },
  {
    id: "natural-one-then-twenty",
    story: "A 1 is two failures. A 20 regains 1 Hit Point and clears them.",
    source: "playing-the-game.md:1239",
    questions: [
      ["fighter Death Saving Throw", [1]],
      ["fighter Death Saving Throw", [20]],
    ],
    end: { fighter: { hp: 1, deathFailures: 0, prone: true, dead: false } },
  },
  {
    id: "knock-out-spares-relentless",
    story:
      "The attacker would reduce the Orc to 0 and knocks it out instead, so it is never reduced to 0. Healing Word wakes it, still Prone.",
    source: "rules-glossary.md:1004",
    questions: [
      ["swing: knock out orc?", true],
      ["Healing Word", [2, 3]],
    ],
    end: {
      orc: { hp: 9, prone: true, relentless: true, effects: [] },
    },
  },
  {
    id: "knock-out-declined",
    story: "The same blow with no mercy. Now the Orc's own trait applies.",
    source: "character-origins.md:323",
    questions: [
      ["swing: knock out orc?", false],
      ["swing: orc Relentless Endurance?", true],
    ],
    end: { orc: { hp: 1, prone: false, relentless: false } },
  },
  {
    id: "death-ward-against-massive-damage",
    story: "30 damage at 4 of 10 Hit Points under Death Ward.",
    source: "spells.md:1667",
    questions: [],
    end: { fighter: { hp: 1, dead: false, prone: false, effects: [] } },
  },
  {
    id: "chill-touch-runs-out",
    story:
      "The Wizard hits on their own turn. Healing Word restores nothing after that turn and 5 after the end of the next one.",
    source: "spells.md:964",
    questions: [
      ["Chill Touch attack", [12]],
      ["Chill Touch damage necrotic", [2]],
      ["Healing Word", [1, 1]],
      ["Healing Word", [1, 1]],
    ],
    end: { orc: { hp: 11, effects: [] } },
  },
  {
    id: "waking-is-seen",
    story:
      "An archer waits for the knocked-out Warlock to regain Hit Points. The Warlock is awake and Prone when the arrow comes.",
    source: "rules-glossary.md:1206",
    questions: [
      ["Healing Word", [2, 3]],
      ["Healing Word: readied shot?", true],
      ["shot attack (disadvantage)", [12, 9]],
      ["shot damage shortbow", [1]],
    ],
    end: { warlock: { hp: 5, prone: true, effects: [] } },
  },
  {
    id: "casting-is-seen",
    story: "An archer waits for the Cleric to cast a spell.",
    source: "rules-glossary.md:1206",
    questions: [
      ["Healing Word", [2, 3]],
      ["Healing Word: readied shot?", true],
      ["shot attack", [12]],
      ["shot damage shortbow", [1]],
    ],
    end: { fighter: { hp: 8 }, cleric: { hp: 4, slot: false } },
  },
  {
    id: "failed-death-save-is-seen",
    story: "A Cleric waits for the dying Fighter to fail a save.",
    source: "rules-glossary.md:1206",
    questions: [
      ["fighter Death Saving Throw", [5]],
      ["fighter Death Saving Throw: readied Cure Wounds?", true],
      ["Cure Wounds", [1, 1]],
    ],
    end: { fighter: { hp: 5, deathFailures: 0, dead: false } },
  },
  {
    id: "ending-is-seen",
    story:
      "The held creature saves at the end of its turn. An archer waits for that.",
    source: "rules-glossary.md:1206",
    questions: [
      ["held Hold Person save fails?", false],
      ["held Hold Person ends: readied shot?", true],
      ["shot attack", [12]],
      ["shot damage shortbow", [4]],
    ],
    end: { held: { hp: 5, effects: [] }, wizard: { concentration: undefined } },
  },
  {
    id: "fall-is-owed-after-the-caster-is-healed",
    story:
      "The Druid keeping an ally in the air drops to 0. Fly is over. A readied Cure Wounds is chosen first and wakes the Druid, and the ally still falls.",
    source: "rules-glossary.md:1297",
    questions: [
      ["stab attack", [12]],
      ["stab damage dagger", [2]],
      ["stab: order damage responses (0: Fly, 1: Cure Wounds)", [1, 0]],
      ["stab: readied Cure Wounds?", true],
      ["Cure Wounds", [1, 1]],
      ["ally fall", [4]],
    ],
    end: {
      druid: { hp: 5, prone: true, concentration: undefined },
      ally: { hp: 6, prone: true, effects: [] },
    },
  },
  {
    id: "aid-ends-below-five",
    story:
      "The Orc has 3 of 15 Hit Points when Aid ends. This follows the native Runtime's reading that the current 5 go too. A loss is not damage, and the trait still answers the drop.",
    source: "spells.md:297, A124",
    questions: [["Aid ends: orc Relentless Endurance?", true]],
    end: { orc: { hp: 1, maxHp: 10, relentless: false, effects: [] } },
  },
] as const satisfies readonly Expectation[];

export type ExpectationId = (typeof expectations)[number]["id"];

// One step of Core taken away, the set that must notice and the exact place.
export const controls = [
  {
    without: "adjust damage for reductions, Resistance and Vulnerability",
    id: "warding-bond-fall",
    diverges: "at the end: warded dead true instead of false",
  },
  {
    without: "absorb damage with Temporary Hit Points",
    id: "false-life-massive-damage",
    diverges:
      "at the end: wizard hp 0 instead of 6, tempHp 7 instead of 0, dead true instead of false, prone false instead of true",
  },
  {
    without: "offer to replace the drop to 0",
    id: "relentless-concentration/installed-last",
    diverges:
      'after "swing damage mace": expected "swing: orc Relentless Endurance?", asked "nothing more"',
  },
  {
    without: "fall Prone with Unconscious before anyone responds",
    id: "cure-between-attacks/cure-first",
    diverges:
      'after "Cure Wounds": expected "second attack (advantage)", asked "second attack"',
  },
  {
    without: "end at once what the change ends",
    id: "knocked-out-healing-word",
    diverges:
      'after "Healing Word": expected "arrow attack (disadvantage)", asked "arrow attack"',
  },
  {
    without: "let a rule prevent regaining",
    id: "chill-touch-healing-word",
    diverges: "at the end: orc hp 9 instead of 1",
  },
  {
    without: "clear death saves on regaining",
    id: "healing-resets-failures",
    diverges:
      "at the end: fighter dead true instead of false, deathFailures 3 instead of 1",
  },
  {
    without: "count a Critical Hit twice at 0",
    id: "critical-on-dying",
    diverges:
      "at the end: fighter hp 5 instead of 0, dead false instead of true",
  },
  {
    without: "die on the third failure",
    id: "third-failure-kills",
    diverges:
      "at the end: fighter hp 8 instead of 0, dead false instead of true",
  },
  {
    without: "raise the maximum while an effect lasts",
    id: "aid-ends-at-full",
    diverges: "at the end: full hp 5 instead of 10",
  },
  {
    without: "ask the table for the order",
    id: "bane-rebuke/concentration-first",
    diverges:
      'after "Burning Hands": expected "flames: order damage responses (0: Concentration, 1: Hellish Rebuke)", asked "flames: warlock Concentration DC 10 fails?"',
  },
  {
    without: "look again when its turn comes",
    id: "caster-falls-at-turn-end/acid-first",
    diverges:
      'after "shot damage shortbow": expected "nothing more", asked "held Hold Person save fails?"',
  },
  {
    without: "ask for the Concentration save",
    id: "heroism-absorbs-then-ends/take",
    diverges:
      'after "stab damage dagger": expected "stab: bard Concentration DC 10 fails?", asked "nothing more"',
    // Added after the first run. The prediction forgot the next turn's Heroism.
    observed:
      'after "stab damage dagger": expected "stab: bard Concentration DC 10 fails?", asked "bard replace 1 Temporary Hit Points with 3?"',
  },
  {
    without: "lose Concentration when Incapacitated",
    id: "relentless-concentration/without-relentless",
    diverges:
      'at the end: orc concentration "Bless" instead of none, effects ["Bless"] instead of []',
    // Added after the first run. The prediction forgot that a creature still
    // concentrating owes a save.
    observed:
      'after "swing damage mace": expected "nothing more", asked "swing: orc Concentration DC 10 fails?"',
  },
  {
    without: "end what Concentration held",
    id: "barkskin-shield-of-faith/bless-replaces",
    diverges:
      'at the end: druid effects ["Barkskin","Shield of Faith"] instead of ["Barkskin"]',
  },
  {
    without: "subtract the dice other rules impose",
    id: "enfeebled-rebuke",
    diverges:
      'after "frost: Rebuke damage": expected "frost: Ray of Enfeeblement subtracts from the damage roll", asked "nothing more"',
  },
  {
    without: "compute Armor Class from what is in force",
    id: "barkskin-shield-of-faith/bless-replaces",
    diverges:
      'after "swing attack": expected "nothing more", asked "swing damage club"',
  },
  {
    without: "one test for taking a Reaction",
    id: "Shield while Unconscious",
    diverges:
      'after "runner step 1 runner Spike Growth guard attack (advantage)": expected "runner step 1 runner Spike Growth guard damage weapon", asked "runner step 1 runner Spike Growth guard Shield?"',
  },
  {
    without: "finish the damage's own consequence before anyone responds",
    id: "readied attack on a landing, Prone written after the damage",
    diverges:
      'after "runner fall readied attack?": expected "runner fall guard attack (advantage)", asked "runner fall guard attack"',
  },
  {
    without: "treat a move as a change that can end things",
    id: "readied Repelling Blast separates a grapple, damage first",
    diverges: 'at the end: captive grappledBy "ogre" instead of none',
  },
] as const satisfies readonly {
  without: string;
  id: string;
  diverges: string;
  observed?: string;
}[];

export type Step = (typeof controls)[number]["without"];
