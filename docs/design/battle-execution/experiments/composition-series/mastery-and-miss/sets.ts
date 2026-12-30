import { resolveAttack } from "../../ordered-hit/core";
import type { Attack, Procedure, Rules, World } from "../../ordered-hit/core";
import { hellishRebuke, shield } from "../../ordered-hit/rules";
import {
  aimPastSanctuary,
  attackWithGraze,
  cleave,
  concentration,
  ensnaringStrike,
  huntersMark,
  proneAdvantage,
  push,
  readiedAttack,
  rebukeWithSave,
  sacredFlame,
  sanctuaryEndsOnDamageDealt,
  sap,
  savageAttacker,
  setFacts,
  topple,
  vex,
} from "./mechanics";
import type { Combatant } from "./mechanics";

export type Question = readonly [prompt: string, answer: unknown];
export type Turn = Readonly<{
  play: () => Procedure<unknown>;
  questions: readonly Question[];
}>;
export type Case = Readonly<{
  name: string;
  // scene: the SRD expectation. minimal: its shortest failing form.
  // control: one rule removed, with its own expectation.
  // broken: one rule removed under the scene's expectation, so it must diverge.
  // witness: records what the Core does where the SRD expectation differs.
  role: "scene" | "minimal" | "control" | "broken" | "witness";
  world: World;
  rules: readonly Rules[];
  turns: readonly Turn[];
  after: Readonly<Record<string, Partial<Combatant>>>;
  // The last scripted answer is illegal and must be refused.
  lastAnswerIsIllegal?: true;
}>;
export type InteractionSet = Readonly<{
  mechanics: readonly string[];
  lowestLevel: number;
  // Attack calls that the scene really makes inside its first attack.
  nestedAttacks: 0 | 1;
  cases: readonly Case[];
}>;

function world(creatures: Record<string, Partial<Combatant>>): World {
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

function weaponAttack(
  id: string,
  weapon: string,
  count: number,
  sides: number,
  change: Partial<Attack> = {},
): Attack {
  return {
    id,
    attacker: "striker",
    target: "target",
    bonus: 5,
    flatDamage: 3,
    baseDamage: { name: weapon, dice: { count, sides } },
    ...change,
  };
}

const plain = (attack: Attack, rules: readonly Rules[]) => () =>
  resolveAttack(attack, rules, () => true);

const greatsword = weaponAttack("swing", "greatsword", 2, 6);
const greataxe = weaponAttack("swing", "greataxe", 1, 12);
const battleaxe = weaponAttack("swing", "battleaxe", 1, 8);
const longsword = weaponAttack("swing", "longsword", 1, 8);
const warhammer = weaponAttack("swing", "warhammer", 1, 8);
const shortsword = weaponAttack("swing", "shortsword", 1, 6);
// The Light property's extra attack adds no ability modifier to its damage.
const nick = weaponAttack("nick", "scimitar", 1, 6, { flatDamage: 0 });
const caster = { reaction: true, slot: true };

function shieldThenGraze(): InteractionSet {
  const initial = world({ target: caster });
  const questions: Question[] = [
    ["swing attack", [10]],
    ["swing Shield?", true],
    ["swing Graze?", true],
  ];
  const after = { target: { hp: 19, ac: 20, reaction: false, slot: false } };
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
  ): Case => ({
    name,
    role,
    world: initial,
    rules,
    turns: [{ play: () => attackWithGraze(greatsword, rules), questions }],
    after,
  });
  const rebuke = hellishRebuke("target");
  return {
    mechanics: ["attack", "graze", "rebuke", "shield"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("Shield spends the Reaction that Rebuke needs", "scene", [
        shield,
        rebuke,
      ]),
      make("without Shield", "broken", [rebuke]),
    ],
  };
}

function grazeResponses(): InteractionSet {
  const initial = world({
    target: { ...caster, concentration: "Bless" },
  });
  const save = concentration("target");
  const rebuke = hellishRebuke("target");
  const miss: Question[] = [
    ["swing attack", [9]],
    ["swing Graze?", true],
  ];
  const saveFirst: Question[] = [
    ...miss,
    ["swing Graze Concentration DC 10 fails?", false],
    ["swing Graze Hellish Rebuke?", true],
    ["swing Graze Hellish Rebuke save succeeds", true],
    ["swing Graze Hellish Rebuke damage", [6, 5]],
  ];
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    questions = saveFirst,
    strikerHp = 17,
  ): Case => ({
    name,
    role,
    world: initial,
    rules,
    turns: [{ play: () => attackWithGraze(greatsword, rules), questions }],
    after: {
      target: { hp: 19, concentration: "Bless" },
      striker: { hp: strikerHp },
    },
  });
  return {
    mechanics: ["attack", "concentration", "graze", "rebuke"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("Rebuke registered before the save", "scene", [rebuke, save]),
      make("save registered before Rebuke", "control", [save, rebuke]),
      make("without Rebuke", "control", [save], saveFirst.slice(0, 3), 22),
    ],
  };
}

function baneAgainstRebuke(): InteractionSet {
  const initial = world({ target: { ...caster, concentration: "Bane" } });
  const save = concentration("target");
  const rebuke = rebukeWithSave("target");
  const flame: Question[] = [
    ["flame Dexterity DC 13 fails?", true],
    ["flame damage", [8]],
  ];
  const saveQuestion: Question = ["flame Concentration DC 10 fails?", true];
  const saveFirst: Question[] = [
    ...flame,
    saveQuestion,
    ["flame Hellish Rebuke?", true],
    ["flame Rebuke Dexterity save", [12]],
    ["flame Rebuke damage", [8, 6]],
  ];
  const rebukeFirst: Question[] = [
    ...flame,
    ["flame Hellish Rebuke?", true],
    ["flame Rebuke Dexterity save", [12]],
    ["flame Bane d4", [3]],
    ["flame Rebuke damage", [8, 6]],
    saveQuestion,
  ];
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    questions: Question[],
    strikerHp: number,
  ): Case => ({
    name,
    role,
    world: initial,
    rules,
    turns: [
      { play: () => sacredFlame("flame", "striker", "target"), questions },
    ],
    after: {
      target: { hp: 14, concentration: undefined },
      striker: { hp: strikerHp },
    },
  });
  return {
    mechanics: ["bane", "concentration", "rebuke", "sacredFlame"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "Rebuke registered before the save",
        "scene",
        [rebuke, save],
        saveFirst,
        15,
      ),
      make(
        "save registered before Rebuke",
        "control",
        [save, rebuke],
        saveFirst,
        15,
      ),
      make(
        "Rebuke first, played to its own end",
        "witness",
        [rebuke, save],
        rebukeFirst,
        8,
      ),
    ],
  };
}

function cleaveAfterDamage(): InteractionSet {
  const rules: Rules[] = [shield, cleave("second", () => rules)];
  const withoutCleave = [shield];
  const first: Question[] = [
    ["swing attack", [12]],
    ["swing damage greataxe", [7]],
  ];
  const make = (
    name: string,
    role: Case["role"],
    used: readonly Rules[],
    questions: Question[],
    after: Case["after"],
  ): Case => ({
    name,
    role,
    world: world({ second: caster }),
    rules: used,
    turns: [{ play: plain(greataxe, used), questions }],
    after,
  });
  return {
    mechanics: ["attack", "cleave", "shield"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "Cleave always follows damage",
        "scene",
        rules,
        [
          ...first,
          ["swing Cleave?", true],
          ["swing Cleave attack", [12]],
          ["swing Cleave Shield?", true],
        ],
        { target: { hp: 12 }, second: { hp: 22, ac: 20, reaction: false } },
      ),
      make("without Cleave", "control", withoutCleave, first, {
        target: { hp: 12 },
        second: { hp: 22, ac: 15, reaction: true },
      }),
    ],
  };
}

const cleaveOrder =
  "swing order hit consequences (0: damage, 1: Cleave, 2: Ensnaring Strike)";

function cleaveMarkAndEnsnaring(): InteractionSet {
  const rules: Rules[] = [
    shield,
    huntersMark("striker"),
    cleave("second", () => rules),
    ensnaringStrike,
  ];
  const initial = world({
    striker: {
      slot: true,
      bonusAction: true,
      concentration: "Hunter's Mark",
      mark: "second",
    },
    second: caster,
  });
  const turn = (questions: Question[]) => [
    { play: plain(greataxe, rules), questions },
  ];
  const ensnare: Question[] = [
    ["swing Ensnaring Strike?", true],
    ["swing Ensnaring Strike Strength DC 13 fails?", true],
  ];
  const secondAttack: Question[] = [
    ["swing Cleave?", true],
    ["swing Cleave attack", [18]],
    ["swing Cleave Shield?", true],
  ];
  const afterwards = (secondHp: number) => ({
    striker: {
      concentration: "Ensnaring Strike",
      bonusAction: false,
      cleaveUsed: true,
    },
    target: { hp: 12, restrained: true },
    second: { hp: secondHp, ac: 20, reaction: false, slot: false },
  });
  return {
    mechanics: ["attack", "cleave", "ensnaringStrike", "huntersMark", "shield"],
    lowestLevel: 1,
    nestedAttacks: 1,
    cases: [
      {
        name: "Cleave rolls the mark, then Ensnaring Strike ends it",
        role: "scene",
        world: initial,
        rules,
        turns: turn([
          ["swing attack", [12]],
          [cleaveOrder, [0, 1, 2]],
          ["swing damage greataxe", [7]],
          ...secondAttack,
          ["swing Cleave damage first?", true],
          ["swing Cleave damage greataxe", [5]],
          ["swing Cleave damage Hunter's Mark", [4]],
          ["swing Cleave Ensnaring Strike?", false],
          ...ensnare,
        ]),
        after: afterwards(13),
      },
      {
        name: "Ensnaring Strike first removes the mark die",
        role: "control",
        world: initial,
        rules,
        turns: turn([
          ["swing attack", [12]],
          [cleaveOrder, [0, 2, 1]],
          ["swing damage greataxe", [7]],
          ...ensnare,
          ...secondAttack,
          ["swing Cleave damage greataxe", [5]],
        ]),
        after: afterwards(17),
      },
      {
        name: "an order with Cleave before damage is refused",
        role: "minimal",
        world: initial,
        rules,
        turns: turn([
          ["swing attack", [12]],
          [cleaveOrder, [1, 0, 2]],
        ]),
        after: {},
        lastAnswerIsIllegal: true,
      },
    ],
  };
}

function rebukeStopsCleave(): InteractionSet {
  const rebuke = hellishRebuke("target");
  const rules: Rules[] = [
    rebuke,
    cleave("second", () => rules),
    ensnaringStrike,
  ];
  const withoutRebuke = rules.slice(1);
  const questions: Question[] = [
    ["swing attack", [12]],
    [cleaveOrder, [0, 1, 2]],
    ["swing damage greataxe", [7]],
    ["swing Hellish Rebuke?", true],
    ["swing Hellish Rebuke save succeeds", true],
    ["swing Hellish Rebuke damage", [6, 5]],
  ];
  const make = (
    name: string,
    role: Case["role"],
    used: readonly Rules[],
  ): Case => ({
    name,
    role,
    world: world({
      striker: { hp: 5, slot: true, bonusAction: true },
      target: caster,
    }),
    rules: used,
    turns: [{ play: plain(greataxe, used), questions }],
    after: {
      striker: { hp: 0, bonusAction: true },
      target: { hp: 12 },
      second: { hp: 22 },
    },
  });
  return {
    mechanics: ["attack", "cleave", "ensnaringStrike", "rebuke"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("a dropped attacker begins neither follow-up", "scene", rules),
      make("without Rebuke", "broken", withoutRebuke),
    ],
  };
}

function markLostBeforeDamage(): InteractionSet {
  const ray: Attack = {
    id: "swing Ray",
    attacker: "ally",
    target: "striker",
    bonus: 5,
    flatDamage: 0,
    baseDamage: { name: "Ray of Frost", dice: { count: 1, sides: 8 } },
  };
  const rules: Rules[] = [
    huntersMark("striker"),
    concentration("striker"),
    topple(() =>
      readiedAttack("ally", "swing release readied Ray?", function* () {
        yield* resolveAttack(ray, [], () => undefined);
      }),
    ),
  ];
  const make = (
    name: string,
    role: Case["role"],
    saveFails: boolean,
  ): Case => ({
    name,
    role,
    world: world({
      striker: { concentration: "Hunter's Mark", mark: "target" },
      ally: { reaction: true },
    }),
    rules,
    turns: [
      {
        play: plain(battleaxe, rules),
        questions: [
          ["swing attack", [12]],
          ["swing damage first?", false],
          ["swing Topple?", true],
          ["swing Topple Constitution DC 13 fails?", true],
          ["swing release readied Ray?", true],
          ["swing Ray attack", [14]],
          ["swing Ray damage Ray of Frost", [4]],
          ["swing Ray Concentration DC 10 fails?", saveFails],
          ["swing damage battleaxe", [6]],
          ["swing damage Hunter's Mark", [4]],
        ],
      },
    ],
    after: {
      striker: {
        hp: 18,
        concentration: saveFails ? undefined : "Hunter's Mark",
      },
      target: { hp: 9, prone: true },
    },
  });
  return {
    mechanics: ["attack", "concentration", "huntersMark", "readyRay", "topple"],
    lowestLevel: 1,
    nestedAttacks: 1,
    cases: [
      make("the hit keeps the die its roll earned", "scene", true),
      make("the Concentration save succeeds", "control", false),
    ],
  };
}

function readiedGrazeInsideTopple(): InteractionSet {
  const readied = weaponAttack("readied", "greatsword", 2, 6, {
    attacker: "ally",
  });
  const build = (defense: readonly Rules[]) => {
    const nested = [...defense, proneAdvantage];
    return [
      ...defense,
      topple(() =>
        readiedAttack("ally", "swing release readied greatsword?", () =>
          attackWithGraze(readied, nested),
        ),
      ),
    ];
  };
  const questions: Question[] = [
    ["swing attack", [12]],
    ["swing Shield?", false],
    ["swing damage first?", false],
    ["swing Topple?", true],
    ["swing Topple Constitution DC 13 fails?", true],
    ["swing release readied greatsword?", true],
    ["readied attack (advantage)", [12, 4]],
    ["readied Shield?", true],
    ["readied Graze?", true],
    ["swing damage battleaxe", [6]],
  ];
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    expected: Question[],
    ac: number,
  ): Case => ({
    name,
    role,
    world: world({ target: caster, ally: { reaction: true } }),
    rules,
    turns: [{ play: plain(battleaxe, rules), questions: expected }],
    after: { target: { hp: 10, ac, prone: true }, ally: { reaction: false } },
  });
  return {
    mechanics: ["attack", "graze", "readyWeapon", "shield", "topple"],
    lowestLevel: 1,
    nestedAttacks: 1,
    cases: [
      make(
        "a nested Shield leaves the outer hit standing",
        "scene",
        build([shield]),
        questions,
        20,
      ),
      make(
        "without Shield",
        "broken",
        build([]),
        questions.filter(([prompt]) => prompt !== "swing Shield?"),
        20,
      ),
    ],
  };
}

function oneShotRollEffects(): InteractionSet {
  const both = [vex("striker", "shortsword"), sap("target", "longsword")];
  const riposte = weaponAttack("riposte", "longsword", 1, 8, {
    attacker: "target",
    target: "striker",
  });
  const lunge = { ...shortsword, id: "lunge" };
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    lungeRoll: Question,
    withVexTurn = true,
  ): Case => {
    const vexTurn: Turn = {
      play: plain(shortsword, rules),
      questions: [
        ["swing attack", [12]],
        ["swing damage shortsword", [4]],
      ],
    };
    return {
      name,
      role,
      world: world({}),
      rules,
      turns: [
        ...(withVexTurn ? [vexTurn] : []),
        {
          play: plain(riposte, rules),
          questions: [
            ["riposte attack", [12]],
            ["riposte damage longsword", [4]],
          ],
        },
        {
          *play() {
            yield* resolveAttack(lunge, rules, () => undefined);
            yield* resolveAttack(
              { ...nick, target: "second" },
              rules,
              () => undefined,
            );
          },
          questions: [
            lungeRoll,
            ["nick attack", [12]],
            ["nick damage scimitar", [4]],
          ],
        },
      ],
      after: {
        striker: { hp: 15 },
        target: { hp: withVexTurn ? 15 : 22 },
        second: { hp: 18 },
      },
    };
  };
  return {
    mechanics: ["attack", "nick", "sap", "vex"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("a miss spends Vex and Sap together", "scene", both, [
        "lunge attack",
        [5],
      ]),
      make(
        "a miss spends Sap",
        "minimal",
        both,
        ["lunge attack (disadvantage)", [5, 9]],
        false,
      ),
      make("without Sap", "control", both.slice(0, 1), [
        "lunge attack (advantage)",
        [5, 2],
      ]),
    ],
  };
}

function diceOnTheAttackRoll(): InteractionSet {
  const make = (
    name: string,
    role: Case["role"],
    rolls: Question[],
    striker: Partial<Combatant>,
  ): Case => ({
    name,
    role,
    world: world({ striker }),
    // Rules has no field that can return a die or reroll one, so none is given.
    rules: [],
    turns: [
      {
        play: plain(longsword, []),
        questions: [...rolls, ["swing damage longsword", [4]]],
      },
    ],
    after: { target: { hp: 15 } },
  });
  return {
    mechanics: ["attack", "bane", "bless", "heroicInspiration"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "Inspiration rerolls Bless under Bane",
        "scene",
        [
          ["swing attack", [8]],
          ["swing Heroic Inspiration on the d20?", false],
          ["swing Bless d4", [2]],
          ["swing Heroic Inspiration on the Bless d4?", true],
          ["swing Bless d4 reroll", [4]],
          ["swing Bane d4", [1]],
        ],
        {},
      ),
      make(
        "Bless alone",
        "minimal",
        [
          ["swing attack", [8]],
          ["swing Bless d4", [4]],
        ],
        {},
      ),
      make("without any added die", "control", [["swing attack", [12]]], {}),
    ],
  };
}

function* wardedPair(rules: readonly Rules[]): Procedure<void> {
  for (const attack of [shortsword, nick]) {
    const aimed = yield* aimPastSanctuary(attack);
    if (aimed) yield* resolveAttack(aimed, rules, () => undefined);
  }
}

function shieldEndsSanctuary(): InteractionSet {
  const make = (
    name: string,
    role: Case["role"],
    ward: boolean,
    questions: Question[],
  ): Case => {
    const rules = [shield, sanctuaryEndsOnDamageDealt];
    return {
      name,
      role,
      world: world({ target: { ...caster, ward } }),
      rules,
      turns: [{ play: () => wardedPair(rules), questions }],
      after: { target: { hp: 18, ac: 20, ward: false } },
    };
  };
  const attacks: Question[] = [
    ["swing attack", [12]],
    ["swing Shield?", true],
    ["nick attack", [17]],
    ["nick damage scimitar", [4]],
  ];
  return {
    mechanics: ["attack", "nick", "sanctuary", "shield"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("casting Shield ends the caster's own ward", "scene", true, [
        ["swing Sanctuary Wisdom save succeeds?", true],
        ...attacks,
      ]),
      make("without Sanctuary", "control", false, attacks),
    ],
  };
}

function rebukeEndsSanctuary(): InteractionSet {
  const rebuke = hellishRebuke("target");
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
  ): Case => ({
    name,
    role,
    world: world({ target: { ...caster, ward: true } }),
    rules,
    turns: [
      {
        play: () => wardedPair(rules),
        questions: [
          ["swing Sanctuary Wisdom save succeeds?", true],
          ["swing attack", [12]],
          ["swing damage shortsword", [4]],
          ["swing Hellish Rebuke?", true],
          ["swing Hellish Rebuke save succeeds", true],
          ["swing Hellish Rebuke damage", [4, 6]],
          ["nick attack", [12]],
          ["nick damage scimitar", [4]],
        ],
      },
    ],
    after: { striker: { hp: 17 }, target: { hp: 11, ward: false } },
  });
  return {
    mechanics: ["attack", "nick", "rebuke", "sanctuary"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("dealing Rebuke damage ends the ward", "scene", [
        rebuke,
        sanctuaryEndsOnDamageDealt,
      ]),
      make("without the ward's ending rule", "broken", [rebuke]),
    ],
  };
}

function sanctuaryRetarget(): InteractionSet {
  const riders = [vex("striker", "shortsword"), huntersMark("striker")];
  const lunge = { ...shortsword, id: "lunge" };
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
  ): Case => ({
    name,
    role,
    world: world({
      striker: { concentration: "Hunter's Mark", mark: "target" },
    }),
    rules,
    turns: [
      {
        play: plain(shortsword, rules),
        questions: [
          ["swing attack", [12]],
          ["swing damage shortsword", [4]],
          ["swing damage Hunter's Mark", [2]],
        ],
      },
      { play: () => setFacts("target", { ward: true }), questions: [] },
      {
        *play() {
          for (const attack of [lunge, nick]) {
            const aimed = yield* aimPastSanctuary(attack);
            if (aimed) yield* resolveAttack(aimed, rules, () => undefined);
          }
        },
        questions: [
          ["lunge Sanctuary Wisdom save succeeds?", false],
          ["lunge new target or lose the attack", "second"],
          ["lunge attack", [12]],
          ["lunge damage shortsword", [4]],
          ["nick Sanctuary Wisdom save succeeds?", true],
          ["nick attack (advantage)", [3, 14]],
          ["nick damage scimitar", [4]],
          ["nick damage Hunter's Mark", [2]],
        ],
      },
    ],
    after: {
      target: { hp: 7 },
      second: { hp: 15 },
      striker: { vex: { second: 5 } },
    },
  });
  return {
    mechanics: ["attack", "huntersMark", "nick", "sanctuary", "vex"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make("riders stay with the warded creature", "scene", riders),
      make("without Vex", "broken", riders.slice(1)),
    ],
  };
}

function pushAcrossSpikes(): InteractionSet {
  const pushRule = push("target", 2);
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
  ): Case => ({
    name,
    role,
    world: world({ target: { concentration: "Spike Growth" } }),
    rules,
    turns: [
      {
        play: plain(warhammer, rules),
        questions: [
          ["swing attack", [12]],
          ["swing damage first?", false],
          ["swing Push?", true],
          ["swing Push Spike Growth 1", [3, 4]],
          ["swing Push Spike Growth 1 Concentration DC 10 fails?", true],
          ["swing damage warhammer", [5]],
        ],
      },
    ],
    after: { target: { hp: 7, concentration: undefined } },
  });
  return {
    mechanics: ["attack", "concentration", "push", "spikeDamage"],
    lowestLevel: 3,
    nestedAttacks: 0,
    cases: [
      make("the first 5 feet end the second 5 feet's hazard", "scene", [
        pushRule,
        concentration("target"),
      ]),
      make("without Concentration", "broken", [pushRule]),
    ],
  };
}

function damageDiceReplaced(): InteractionSet {
  const mark = huntersMark("striker");
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    damage: Question[],
    hp: number,
  ): Case => ({
    name,
    role,
    world: world({
      striker: { concentration: "Hunter's Mark", mark: "target" },
    }),
    rules,
    turns: [
      {
        play: plain(greatsword, rules),
        questions: [["swing attack", [12]], ...damage],
      },
    ],
    after: { target: { hp } },
  });
  return {
    mechanics: [
      "attack",
      "greatWeaponFighting",
      "huntersMark",
      "savageAttacker",
    ],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "roll twice, use one, floor every die",
        "scene",
        [savageAttacker, mark],
        [
          ["swing Savage Attacker?", true],
          ["swing damage greatsword", [1, 2]],
          ["swing damage greatsword again", [2, 6]],
          ["swing use the second roll?", true],
          ["swing damage Hunter's Mark", [1]],
        ],
        7,
      ),
      // Great Weapon Fighting has no field to occupy, so no rule stands for it.
      make(
        "Great Weapon Fighting alone",
        "minimal",
        [],
        [["swing damage greatsword", [1, 2]]],
        13,
      ),
      make(
        "without either feat",
        "control",
        [mark],
        [
          ["swing damage greatsword", [1, 2]],
          ["swing damage Hunter's Mark", [1]],
        ],
        15,
      ),
    ],
  };
}

function naturalTwenty(): InteractionSet {
  const mark = huntersMark("striker");
  const make = (
    name: string,
    role: Case["role"],
    ac: number,
    rules: readonly Rules[],
    questions: Question[],
    after: Case["after"],
  ): Case => ({
    name,
    role,
    world: world({
      striker: { concentration: "Hunter's Mark", mark: "target" },
      target: { ...caster, ac },
    }),
    rules,
    turns: [{ play: () => attackWithGraze(greatsword, rules), questions }],
    after,
  });
  return {
    mechanics: ["attack", "critical", "graze", "huntersMark", "shield"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "Shield cannot turn a natural 20 into Graze",
        "scene",
        21,
        [shield, mark],
        [
          ["swing attack", [20]],
          ["swing Shield?", true],
          ["swing damage greatsword", [1, 2, 3, 4]],
          ["swing damage Hunter's Mark", [2, 3]],
        ],
        { target: { hp: 4, ac: 26 } },
      ),
      make(
        "a Critical Hit rolls the weapon dice twice",
        "minimal",
        15,
        [],
        [
          ["swing attack", [20]],
          ["swing damage greatsword", [1, 2, 3, 4]],
        ],
        { target: { hp: 9 } },
      ),
      make(
        "a 19 that Shield does stop",
        "control",
        21,
        [shield, mark],
        [
          ["swing attack", [19]],
          ["swing Shield?", true],
          ["swing Graze?", true],
        ],
        { target: { hp: 19, ac: 26 } },
      ),
    ],
  };
}

function resistanceByType(): InteractionSet {
  const mark = huntersMark("striker");
  const make = (
    name: string,
    role: Case["role"],
    rules: readonly Rules[],
    damage: Question[],
    hp: number,
  ): Case => ({
    name,
    role,
    world: world({
      striker: { concentration: "Hunter's Mark", mark: "target" },
    }),
    // Neither a damage type nor a defense can be stated, so none is given.
    rules,
    turns: [
      {
        play: plain(longsword, rules),
        questions: [
          ["swing attack", [12]],
          ["swing damage longsword", [5]],
          ...damage,
        ],
      },
    ],
    after: { target: { hp } },
  });
  const markDie: Question[] = [["swing damage Hunter's Mark", [5]]];
  return {
    mechanics: ["attack", "huntersMark", "rageResistance"],
    lowestLevel: 1,
    nestedAttacks: 0,
    cases: [
      make(
        "Rage halves 8 Slashing and leaves 5 Force",
        "scene",
        [mark],
        markDie,
        13,
      ),
      make("without Hunter's Mark", "minimal", [], [], 18),
      make("without Rage", "control", [mark], markDie, 9),
    ],
  };
}

export const sets: readonly InteractionSet[] = [
  shieldThenGraze(),
  grazeResponses(),
  baneAgainstRebuke(),
  cleaveAfterDamage(),
  cleaveMarkAndEnsnaring(),
  rebukeStopsCleave(),
  markLostBeforeDamage(),
  readiedGrazeInsideTopple(),
  oneShotRollEffects(),
  diceOnTheAttackRoll(),
  shieldEndsSanctuary(),
  rebukeEndsSanctuary(),
  sanctuaryRetarget(),
  pushAcrossSpikes(),
  damageDiceReplaced(),
  naturalTwenty(),
  resistanceByType(),
];
