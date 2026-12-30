import { applyDamage, roll } from "../../ordered-hit/core";
import type { Procedure, Rules } from "../../ordered-hit/core";
import {
  acidArrowTurnEnd,
  aid,
  attackRolls,
  burn,
  castBarkskin,
  castBless,
  castFalseLife,
  castShieldOfFaith,
  chillTouch,
  concentration,
  deathSave,
  dying,
  healingWord,
  hellishRebuke,
  heroismTurnStart,
  holdPersonSave,
  inInstallationOrder,
  readiedCure,
  readiedShot,
  relentlessEndurance,
  sleepEndsOnDamage,
  sleepSecondSave,
  strike,
  temporaryHitPointsByRefund,
  wardingBond,
} from "./rules";
import type { Being } from "./rules";

export type Facts = Readonly<{
  hp?: number;
  maxHp?: number;
  tempHp?: number;
  dead?: boolean;
  prone?: boolean;
  deathFailures?: number;
  effects?: readonly string[];
  concentration?: string;
  reaction?: boolean;
  slot?: boolean;
  relentless?: boolean;
}>;
export type Case = Readonly<{
  id: string;
  // `rules` states play the SRD requires. `without` drops one rule and states
  // the play that remains, so it must pass. `removal` drops one rule and keeps
  // the full expectation, so it must diverge. `given order` supplies the answer
  // to a missing order question to see whether anything else is missing.
  kind: "rules" | "without" | "removal" | "given order";
  start: Readonly<Record<string, Being>>;
  rules: readonly Rules[];
  attempt: () => Procedure<unknown>;
  // Frozen from the SRD before the first run.
  questions: readonly (readonly [prompt: string, answer: unknown])[];
  end: Readonly<Record<string, Facts>>;
  losses?: Readonly<Record<string, number>>;
}>;

const being = (hp: number, maxHp: number, own: Partial<Being> = {}): Being => ({
  hp,
  maxHp,
  ac: 13,
  reaction: true,
  slot: true,
  ...own,
});
const foe = being(20, 20);
const concentratingOnBless = {
  concentration: "Bless",
  effects: { Bless: {} },
} as const;
const deck: Case[] = [];
const add = (...cases: Case[]) => deck.push(...cases);

// 1. False Life, Massive Damage, Healing Word.
{
  const base = {
    start: { foe, wizard: being(3, 8), cleric: being(8, 8) },
    rules: [temporaryHitPointsByRefund, dying()],
  };
  const hit = () => strike("swing", "foe", "wizard", ["greatsword", 2, 6]);
  const played = [
    ["swing attack", [12]],
    ["swing damage greatsword", [5, 3]],
    ["Healing Word", [2, 1]],
  ] as const;
  add(
    {
      ...base,
      id: "false-life-massive-damage",
      kind: "rules",
      *attempt() {
        yield* castFalseLife("wizard");
        yield* hit();
        yield* healingWord("cleric", "wizard");
      },
      // 11 damage, 7 absorbed, 3 HP lost, 1 left over against a maximum of 8.
      questions: [["False Life", [1, 2]], ...played],
      end: { wizard: { hp: 6, tempHp: 0, dead: false, prone: true } },
    },
    {
      ...base,
      id: "false-life-massive-damage/without-false-life",
      kind: "without",
      *attempt() {
        yield* hit();
        yield* healingWord("cleric", "wizard");
      },
      questions: played,
      end: { wizard: { hp: 0, dead: true } },
    },
  );
}

// 2. Warding Bond, a fall, Concentration, Massive Damage.
{
  const start = {
    warded: being(5, 14, { effects: { "Warding Bond": {} } }),
    cleric: being(8, 20, { concentration: "Bless" }),
    ally: being(10, 10, { effects: { Bless: {} } }),
  };
  function* attempt() {
    const dice = yield* roll("60-foot fall", 6, 6);
    yield* applyDamage({
      id: "fall",
      source: "fall",
      target: "warded",
      amount: dice.reduce((sum, die) => sum + die, 0),
    });
  }
  const questions = [["60-foot fall", [4, 4, 3, 3, 3, 3]]] as const;
  const broken = {
    cleric: { hp: 0, dead: false, prone: true, concentration: undefined },
    ally: { effects: [] },
  };
  add(
    {
      id: "warding-bond-fall",
      kind: "rules",
      start,
      rules: [wardingBond(), dying(), concentration],
      attempt,
      questions,
      // 20 halves to 10 for each. 5 is left over against a maximum of 14.
      end: { warded: { hp: 0, dead: false, effects: [] }, ...broken },
    },
    {
      id: "warding-bond-fall/without-resistance",
      kind: "without",
      start,
      rules: [wardingBond({ resistance: false }), dying(), concentration],
      attempt,
      questions,
      end: { warded: { hp: 0, dead: true, effects: [] }, ...broken },
    },
  );
}

// 3. Heroism on oneself, False Life left over, Concentration, turn start.
{
  const start = {
    foe,
    bard: being(9, 9, {
      tempHp: 2,
      concentration: "Heroism",
      effects: { Heroism: {} },
    }),
  };
  function* attempt() {
    yield* heroismTurnStart("bard");
    yield* strike("stab", "foe", "bard", ["dagger", 1, 4], [], 0);
    yield* heroismTurnStart("bard");
  }
  const rules = [temporaryHitPointsByRefund, dying(), concentration];
  const rest = [
    ["stab attack", [12]],
    ["stab damage dagger", [2]],
    ["stab: bard Concentration DC 10 fails?", true],
  ] as const;
  const replace = "bard replace 2 Temporary Hit Points with 3?";
  const base = { start, rules, attempt };
  const taken = [[replace, true], ...rest] as const;
  const ended = { hp: 9, concentration: undefined, effects: [] };
  add(
    {
      ...base,
      id: "heroism-absorbs-then-ends/take",
      kind: "rules",
      questions: taken,
      end: { bard: { ...ended, tempHp: 1 } },
    },
    {
      ...base,
      id: "heroism-absorbs-then-ends/keep",
      kind: "rules",
      questions: [[replace, false], ...rest],
      end: { bard: { ...ended, tempHp: 0 } },
    },
    {
      ...base,
      id: "heroism-absorbs-then-ends/removal-of-refund",
      kind: "removal",
      rules: [dying(), concentration],
      questions: taken,
      end: { bard: { ...ended, tempHp: 1 } },
    },
    {
      ...base,
      id: "heroism-absorbs-then-ends/hit-points-lost",
      kind: "rules",
      questions: taken,
      end: { bard: { ...ended, tempHp: 1 } },
      losses: { stab: 0 },
    },
  );
}

// 4. Relentless Endurance, Concentration, dropping to 0.
{
  const base = {
    start: {
      foe,
      orc: being(5, 10, { relentless: true, ...concentratingOnBless }),
    },
    attempt: () => strike("swing", "foe", "orc", ["mace", 1, 6]),
  };
  const played = [
    ["swing attack", [12]],
    ["swing damage mace", [4]],
  ] as const;
  const relentless = {
    questions: [
      ...played,
      ["swing: orc Relentless Endurance?", true],
      ["swing: orc Concentration DC 10 fails?", false],
    ],
    end: {
      orc: {
        hp: 1,
        prone: false,
        relentless: false,
        concentration: "Bless",
        effects: ["Bless"],
      },
    },
  } as const;
  add(
    {
      ...base,
      ...relentless,
      id: "relentless-concentration/installed-last",
      kind: "rules",
      rules: [dying(), concentration, relentlessEndurance],
    },
    {
      ...base,
      ...relentless,
      id: "relentless-concentration/installed-first",
      kind: "rules",
      rules: [relentlessEndurance, dying(), concentration],
    },
    {
      ...base,
      id: "relentless-concentration/without-relentless",
      kind: "without",
      rules: [dying(), concentration],
      questions: played,
      end: {
        orc: { hp: 0, prone: true, concentration: undefined, effects: [] },
      },
    },
  );
}

// 5. Chill Touch, Relentless Endurance, Healing Word.
{
  const base = {
    start: {
      foe,
      orc: being(4, 10, { relentless: true }),
      cleric: being(8, 8),
    },
    *attempt() {
      yield* strike("Chill Touch", "foe", "orc", ["necrotic", 1, 10], [], 0);
      yield* healingWord("cleric", "orc");
    },
    questions: [
      ["Chill Touch attack", [12]],
      ["Chill Touch damage necrotic", [7]],
      ["Chill Touch: orc Relentless Endurance?", true],
      ["Healing Word", [2, 3]],
    ],
  } as const;
  add(
    {
      ...base,
      id: "chill-touch-healing-word",
      kind: "rules",
      rules: [relentlessEndurance, chillTouch, dying()],
      // Dropping to 1 instead is allowed. Regaining 8 is not.
      end: { orc: { hp: 1, relentless: false }, cleric: { slot: false } },
    },
    {
      ...base,
      id: "chill-touch-healing-word/without-prohibition",
      kind: "without",
      rules: [relentlessEndurance, dying()],
      end: { orc: { hp: 9, relentless: false }, cleric: { slot: false } },
    },
  );
}

// 6. Knocked out at 1 HP, Healing Word, Prone, Hellish Rebuke.
{
  const rest = {
    rules: [dying(), hellishRebuke],
    *attempt() {
      yield* healingWord("cleric", "warlock");
      yield* strike(
        "arrow",
        "foe",
        "warlock",
        ["shortbow", 1, 6],
        [attackRolls(false)],
      );
    },
    questions: [
      ["Healing Word", [2, 3]],
      ["arrow attack (disadvantage)", [12, 9]],
      ["arrow damage shortbow", [1]],
      ["arrow: Hellish Rebuke?", true],
      ["arrow: Rebuke Dexterity save", [12]],
      ["arrow: Rebuke damage", [4, 6]],
    ],
    end: {
      warlock: {
        hp: 5,
        prone: true,
        effects: [],
        reaction: false,
        slot: false,
      },
      foe: { hp: 15 },
    },
  } as const;
  const start = (effects: Being["effects"]) => ({
    foe,
    cleric: being(8, 8),
    warlock: being(1, 9, { prone: true, effects }),
  });
  add(
    {
      ...rest,
      id: "knocked-out-healing-word",
      kind: "rules",
      start: start({ "Knocked out": { unconscious: true } }),
    },
    {
      ...rest,
      id: "knocked-out-healing-word/without-knock-out",
      kind: "without",
      start: start({}),
    },
  );
}

// 7. A melee hit on a dying creature, then the readied answer to it.
{
  const base = {
    start: {
      foe,
      cleric: being(8, 8),
      fighter: being(0, 10, { prone: true, deathFailures: 1 }),
    },
    rules: [dying(), readiedCure("cleric", "fighter", "is struck")],
  };
  add(
    {
      ...base,
      id: "critical-on-dying",
      kind: "rules",
      attempt: () =>
        strike("stab", "foe", "fighter", ["dagger", 1, 4], [attackRolls(true)]),
      // Within 5 feet the hit is a Critical Hit. 1 + 2 failures kill.
      questions: [
        ["stab attack (advantage)", [12, 9]],
        ["stab damage dagger", [1, 2]],
        ["stab: readied Cure Wounds?", true],
        ["Cure Wounds", [1, 1]],
      ],
      end: { fighter: { hp: 0, dead: true }, cleric: { reaction: false } },
    },
    {
      ...base,
      id: "critical-on-dying/without-critical",
      kind: "without",
      attempt: () =>
        strike(
          "arrow",
          "foe",
          "fighter",
          ["shortbow", 1, 6],
          [attackRolls(false)],
        ),
      // Unconscious and Prone cancel at range. One failure, still alive.
      questions: [
        ["arrow attack", [12]],
        ["arrow damage shortbow", [1]],
        ["arrow: readied Cure Wounds?", true],
        ["Cure Wounds", [1, 1]],
      ],
      end: { fighter: { hp: 5, dead: false }, cleric: { reaction: false } },
    },
  );
}

// 8. Third failed Death Saving Throw, then Healing Word.
{
  const at = (deathFailures: number) => ({
    cleric: being(8, 8),
    fighter: being(0, 10, { prone: true, deathFailures }),
  });
  const rest = {
    rules: [dying()],
    *attempt() {
      yield* deathSave("fighter");
      yield* healingWord("cleric", "fighter");
    },
    questions: [
      ["fighter Death Saving Throw", [4]],
      ["Healing Word", [2, 3]],
    ],
  } as const;
  add(
    {
      ...rest,
      id: "third-failure-kills",
      kind: "rules",
      start: at(2),
      end: { fighter: { hp: 0, dead: true }, cleric: { slot: false } },
    },
    {
      ...rest,
      id: "third-failure-kills/without-earlier-failures",
      kind: "without",
      start: at(0),
      end: { fighter: { hp: 8, dead: false }, cleric: { slot: false } },
    },
  );
}

// 9. Healing Word between failures, a new drop, damage at 0.
{
  const base = {
    start: {
      foe,
      cleric: being(8, 8),
      fighter: being(0, 10, { prone: true, deathFailures: 2 }),
    },
    *attempt() {
      yield* healingWord("cleric", "fighter");
      const shoot = (id: string) =>
        strike(id, "foe", "fighter", ["shortbow", 1, 6], [attackRolls(false)]);
      yield* shoot("first");
      yield* shoot("second");
    },
    questions: [
      ["Healing Word", [1, 1]],
      ["first attack (disadvantage)", [12, 9]],
      ["first damage shortbow", [4]],
      ["second attack", [12]],
      ["second damage shortbow", [1]],
    ],
    end: { fighter: { hp: 0, dead: false, deathFailures: 1 } },
  } as const;
  add(
    { ...base, id: "healing-resets-failures", kind: "rules", rules: [dying()] },
    {
      ...base,
      id: "healing-resets-failures/removal-of-reset",
      kind: "removal",
      rules: [dying({ resets: false })],
    },
  );
}

// 10. A readied Cure Wounds between two attacks of one creature.
{
  const cure = readiedCure("cleric", "fighter", "falls");
  const base = {
    start: { foe, cleric: being(8, 8), fighter: being(5, 10) },
    *attempt() {
      for (const id of ["first", "second"])
        yield* strike(
          id,
          "foe",
          "fighter",
          ["scimitar", 1, 6],
          [attackRolls(true)],
        );
    },
    // Regaining Hit Points ends Unconscious. Prone stays and grants Advantage.
    questions: [
      ["first attack", [12]],
      ["first damage scimitar", [4]],
      ["first: readied Cure Wounds?", true],
      ["Cure Wounds", [2, 3]],
      ["second attack (advantage)", [3, 9]],
      ["second damage scimitar", [2]],
    ],
    end: {
      fighter: { hp: 3, prone: true, deathFailures: 0 },
      cleric: { reaction: false },
    },
  } as const;
  add(
    {
      ...base,
      id: "cure-between-attacks/dying-first",
      kind: "rules",
      rules: [dying(), cure],
    },
    {
      ...base,
      id: "cure-between-attacks/cure-first",
      kind: "rules",
      rules: [cure, dying()],
    },
    {
      ...base,
      id: "cure-between-attacks/removal-of-prone",
      kind: "removal",
      rules: [dying({ fallsProne: false }), cure],
    },
  );
}

// 11. Aid, Massive Damage against the raised maximum, Aid ending.
{
  const start = { foe, fighter: being(4, 10), full: being(10, 10) };
  const hit = () => strike("swing", "foe", "fighter", ["greatsword", 2, 6]);
  const questions = [
    ["swing attack", [12]],
    ["swing damage greatsword", [6, 6]],
  ] as const;
  add(
    {
      id: "aid-massive-damage",
      kind: "rules",
      start,
      rules: [dying()],
      *attempt() {
        yield* aid("fighter", 5);
        yield* hit();
        yield* aid("fighter", -5);
      },
      // 15 against 9 of 15 leaves 6. Unaided, 11 is left against 10.
      questions,
      end: { fighter: { hp: 0, maxHp: 10, dead: false } },
    },
    {
      id: "aid-ends-at-full",
      kind: "rules",
      start,
      rules: [],
      *attempt() {
        yield* aid("full", 5);
        yield* aid("full", -5);
      },
      questions: [],
      end: { full: { hp: 10, maxHp: 10 } },
    },
    {
      id: "aid-massive-damage/without-aid",
      kind: "without",
      start,
      rules: [dying()],
      attempt: hit,
      questions,
      end: { fighter: { hp: 0, maxHp: 10, dead: true } },
    },
  );
}

// 12. Burning and Heroism at the start of the same turn.
{
  const start = {
    bard: being(4, 9, { concentration: "Heroism", effects: { Heroism: {} } }),
  };
  const rules = [temporaryHitPointsByRefund, dying(), concentration];
  const pieces = [() => heroismTurnStart("bard"), () => burn("bard")];
  const order = "bard turn start: order (0: Heroism, 1: Burning)";
  const played = [
    ["Burning", [3]],
    ["burn: bard Concentration DC 10 fails?", true],
  ] as const;
  const ended = { concentration: undefined, effects: [], tempHp: 0 };
  const branches = [
    { name: "heroism-first", choice: [0, 1], hp: 4 },
    { name: "burning-first", choice: [1, 0], hp: 1 },
  ];
  for (const { name, choice, hp } of branches) {
    const base = { start, rules, end: { bard: { ...ended, hp } } };
    add(
      {
        ...base,
        id: `burning-heroism/${name}`,
        kind: "rules",
        attempt: () => inInstallationOrder(pieces),
        questions: [[order, choice], ...played],
      },
      {
        ...base,
        id: `burning-heroism/${name}-given`,
        kind: "given order",
        attempt: () => inInstallationOrder(choice.map((i) => pieces[i])),
        questions: played,
      },
    );
  }
  add({
    id: "burning-heroism/without-burning",
    kind: "without",
    start,
    rules,
    attempt: () => inInstallationOrder([pieces[0]]),
    questions: [],
    end: { bard: { hp: 4, tempHp: 3, concentration: "Heroism" } },
  });
}

// 13. Acid Arrow and Sleep's second save at the end of the same turn.
{
  const start = {
    wizard: being(12, 12),
    sleeper: being(12, 12, { effects: { Sleep: { incapacitated: true } } }),
  };
  const rules = [sleepEndsOnDamage, dying()];
  const pieces = [
    () => acidArrowTurnEnd("wizard", "sleeper"),
    () => sleepSecondSave("sleeper"),
  ];
  const order = "sleeper turn end: order (0: Acid Arrow, 1: Sleep save)";
  const acid = ["Acid Arrow at turn end", [2, 1]] as const;
  const save = ["sleeper second Sleep save fails?", true] as const;
  const branches = [
    // The damage ends the spell, so no save is owed and nobody falls.
    { name: "acid-first", choice: [0, 1], played: [acid], prone: false },
    // Unconscious leaves the creature Prone even after the acid wakes it.
    { name: "save-first", choice: [1, 0], played: [save, acid], prone: true },
  ];
  for (const { name, choice, played, prone } of branches) {
    const base = {
      start,
      rules,
      end: { sleeper: { hp: 9, prone, effects: [] } },
    };
    add(
      {
        ...base,
        id: `acid-arrow-sleep/${name}`,
        kind: "rules",
        attempt: () => inInstallationOrder(pieces),
        questions: [[order, choice], ...played],
      },
      {
        ...base,
        id: `acid-arrow-sleep/${name}-given`,
        kind: "given order",
        attempt: () => inInstallationOrder(choice.map((i) => pieces[i])),
        questions: played,
      },
    );
  }
  add({
    id: "acid-arrow-sleep/without-acid",
    kind: "without",
    start,
    rules,
    attempt: () => inInstallationOrder([pieces[1]]),
    questions: [save],
    end: { sleeper: { hp: 12, prone: true, effects: ["Sleep"] } },
  });
}

// 14. Acid Arrow, a readied shot that drops the caster, Hold Person's save.
{
  const start = {
    wizard: being(5, 14, { concentration: "Hold Person" }),
    held: being(12, 12, {
      effects: { "Hold Person": { incapacitated: true } },
    }),
    archer: being(12, 12),
  };
  const rules = [
    dying(),
    concentration,
    readiedShot("archer", "held", "wizard"),
  ];
  const pieces = [
    () => acidArrowTurnEnd("wizard", "held"),
    () => holdPersonSave("held"),
  ];
  const order = "held turn end: order (0: Acid Arrow, 1: Hold Person save)";
  const shot = [
    ["Acid Arrow at turn end", [2, 1]],
    ["acid: readied shot?", true],
    ["shot attack", [12]],
    ["shot damage shortbow", [4]],
  ] as const;
  const save = ["held Hold Person save fails?", true] as const;
  const end = {
    wizard: { hp: 0, dead: false, concentration: undefined },
    held: { hp: 9, effects: [] },
    archer: { reaction: false },
  };
  const branches = [
    // The shot ends the spell before its save is reached.
    { name: "acid-first", choice: [0, 1], played: [...shot] },
    { name: "save-first", choice: [1, 0], played: [save, ...shot] },
  ];
  for (const { name, choice, played } of branches)
    add(
      {
        id: `caster-falls-at-turn-end/${name}`,
        kind: "rules",
        start,
        rules,
        end,
        attempt: () => inInstallationOrder(pieces),
        questions: [[order, choice], ...played],
      },
      {
        id: `caster-falls-at-turn-end/${name}-given`,
        kind: "given order",
        start,
        rules,
        end,
        attempt: () => inInstallationOrder(choice.map((i) => pieces[i])),
        questions: played,
      },
    );
  add({
    id: "caster-falls-at-turn-end/without-acid",
    kind: "without",
    start,
    rules,
    attempt: () => inInstallationOrder([pieces[1]]),
    questions: [save],
    end: {
      wizard: { hp: 5, concentration: "Hold Person" },
      held: { hp: 12, effects: ["Hold Person"] },
      archer: { reaction: true },
    },
  });
}

// 15. Bane, its Concentration save and Hellish Rebuke after one damage.
{
  const start = {
    wizard: being(12, 12, { effects: { Bane: {} } }),
    warlock: being(14, 14, { concentration: "Bane" }),
  };
  function* attempt() {
    const dice = yield* roll("Burning Hands", 3, 6);
    yield* applyDamage({
      id: "flames",
      source: "wizard",
      target: "warlock",
      amount: dice.reduce((sum, die) => sum + die, 0),
    });
  }
  const flames = ["Burning Hands", [2, 2, 2]] as const;
  const order =
    "flames: order damage responses (0: Concentration, 1: Hellish Rebuke)";
  const breaks = ["flames: warlock Concentration DC 10 fails?", true] as const;
  const rebuke = [
    ["flames: Hellish Rebuke?", true],
    ["flames: Rebuke Dexterity save", [12]],
  ] as const;
  const bane = ["flames: Bane subtracts from the save", [3]] as const;
  const fire = ["flames: Rebuke damage", [6, 5]] as const;
  const branches = [
    {
      name: "concentration-first",
      choice: [0, 1],
      installed: [concentration, hellishRebuke],
      played: [breaks, ...rebuke, fire],
      hp: 7, // 12 + 2 saves against 13, half of 11 is 5.
    },
    {
      name: "rebuke-first",
      choice: [1, 0],
      installed: [hellishRebuke, concentration],
      played: [...rebuke, bane, fire, breaks],
      hp: 1, // 12 + 2 - 3 fails, 11 damage.
    },
  ];
  for (const { name, choice, installed, played, hp } of branches) {
    const end = {
      wizard: { hp, effects: [] },
      warlock: {
        hp: 8,
        concentration: undefined,
        reaction: false,
        slot: false,
      },
    };
    add(
      {
        id: `bane-rebuke/${name}`,
        kind: "rules",
        start,
        rules: [concentration, hellishRebuke],
        attempt,
        questions: [flames, [order, choice], ...played],
        end,
      },
      {
        id: `bane-rebuke/${name}-given`,
        kind: "given order",
        start,
        rules: installed,
        attempt,
        questions: [flames, ...played],
        end,
      },
    );
  }
  add({
    id: "bane-rebuke/without-bane",
    kind: "without",
    start: { wizard: being(12, 12), warlock: being(14, 14) },
    rules: [concentration, hellishRebuke],
    attempt,
    questions: [flames, ...rebuke, fire],
    end: { wizard: { hp: 7 }, warlock: { hp: 8 } },
  });
}

// 16. Ray of Enfeeblement on the creature that rebukes its caster.
{
  const base = {
    rules: [dying(), concentration, hellishRebuke],
    attempt: () => strike("frost", "wizard", "warlock", ["cold", 1, 8], [], 0),
  };
  const played = [
    ["frost attack", [12]],
    ["frost damage cold", [4]],
    ["frost: Hellish Rebuke?", true],
    ["frost: Rebuke Dexterity save", [5]],
    ["frost: Rebuke damage", [7, 5]],
  ] as const;
  const ray = "Ray of Enfeeblement";
  add(
    {
      ...base,
      id: "enfeebled-rebuke",
      kind: "rules",
      start: {
        wizard: being(12, 18, { concentration: ray }),
        warlock: being(15, 15, { effects: { [ray]: {} } }),
      },
      questions: [
        ...played,
        [`frost: ${ray} subtracts from the damage roll`, [4]],
        ["frost Rebuke: wizard Concentration DC 10 fails?", true],
      ],
      end: {
        wizard: { hp: 4, concentration: undefined },
        warlock: { hp: 11, effects: [], slot: false },
      },
    },
    {
      ...base,
      id: "enfeebled-rebuke/without-ray",
      kind: "without",
      start: { wizard: being(12, 18), warlock: being(15, 15) },
      questions: played,
      end: { wizard: { hp: 0, dead: false }, warlock: { hp: 11, slot: false } },
    },
  );
}

// 17. Shield of Faith, Barkskin, a new Concentration spell, then an attack.
{
  const start = {
    foe,
    cleric: being(20, 20),
    druid: being(20, 20, { ac: 14 }),
  };
  const swing = () => strike("swing", "foe", "druid", ["club", 1, 4]);
  add(
    {
      id: "barkskin-shield-of-faith/bless-replaces",
      kind: "rules",
      start,
      rules: [],
      *attempt() {
        yield* castShieldOfFaith("cleric", "druid");
        yield* castBarkskin("druid");
        yield* castBless("cleric", "cleric");
        yield* swing();
      },
      // 16 against Barkskin's 17 misses.
      questions: [["swing attack", [9]]],
      end: { druid: { hp: 20, effects: ["Barkskin"] } },
    },
    {
      id: "barkskin-shield-of-faith/barkskin-cast-first",
      kind: "rules",
      start,
      rules: [],
      *attempt() {
        yield* castBarkskin("druid");
        yield* castShieldOfFaith("cleric", "druid");
        yield* swing();
      },
      // 14 + 2 is lower than 17, so the AC is 17 and 18 hits.
      questions: [
        ["swing attack", [11]],
        ["swing damage club", [4]],
      ],
      end: { druid: { hp: 13, effects: ["Barkskin", "Shield of Faith"] } },
    },
    {
      id: "barkskin-shield-of-faith/without-barkskin",
      kind: "without",
      start,
      rules: [],
      *attempt() {
        yield* castShieldOfFaith("cleric", "druid");
        yield* castBless("cleric", "cleric");
        yield* swing();
      },
      questions: [
        ["swing attack", [9]],
        ["swing damage club", [4]],
      ],
      end: { druid: { hp: 13, effects: [] } },
    },
  );
}

// Each pass above that depends on one rule loses that rule and keeps the rest
// of its expectation.
const removals: readonly (readonly [string, readonly Rules[]])[] = [
  ["relentless-concentration/installed-first", [relentlessEndurance]],
  ["burning-heroism/burning-first-given", [concentration]],
  ["acid-arrow-sleep/acid-first-given", [sleepEndsOnDamage]],
  ["caster-falls-at-turn-end/acid-first-given", [concentration]],
  ["bane-rebuke/concentration-first-given", [concentration]],
];
for (const [id, removed] of removals) {
  const passing = deck.find((entry) => entry.id === id);
  if (!passing) throw new Error(`No case ${id}`);
  add({
    ...passing,
    id: `${id}/removal`,
    kind: "removal",
    rules: passing.rules.filter((rule) => !removed.includes(rule)),
  });
}

export const cases: readonly Case[] = deck;
