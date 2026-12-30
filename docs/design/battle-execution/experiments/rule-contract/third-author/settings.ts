// The table for my scenes: sheets, positions and what the table does at every
// step. bench.ts puts this file in the place of prototype/settings.ts when it
// loads the prototype's judge, which stays unedited. Nothing here is an
// expectation, and no number here may differ from scenes.ts.
import { readdirSync, readFileSync } from "node:fs";
import * as core from "../prototype/core";
import type { Action, Creature, Fact, World } from "../prototype/core";
import {
  battle,
  begun,
  documents as prototypes,
  held,
  saved,
  take,
} from "../prototype/table";
import type { Input } from "../prototype/table";
import { scenes, type Scene, type Step } from "./scenes";

const here = new URL(".", import.meta.url);
const readRules = (folder: string): ReadonlyMap<string, any> =>
  new Map(
    readdirSync(new URL(folder, here)).map((file) => {
      const text = readFileSync(new URL(folder + file, here), "utf8");
      const rule = JSON.parse(text);
      return [rule.id, rule];
    }),
  );
export const mine = readRules("rules/");
/** The nearest texts that decode for two rules whose own words are missing. */
export const nearest = readRules("near/");
export const published: ReadonlyMap<string, unknown> = new Map([
  ...prototypes,
  ...mine,
  ...nearest,
]);

// ---- Sheets ----

type Sheet = Partial<Creature>;
const arm = (
  attackBonus: number,
  abilityModifier: number,
  count: number,
  sides: number,
  type = "slashing",
  more = {},
) =>
  ({
    attackBonus,
    abilityModifier,
    melee: true,
    dice: { count, sides },
    type,
    ...more,
  }) as Creature["weapons"][string];
const light = { light: true };
const greatsword = { greatsword: arm(6, 3, 2, 6) };
const goblin: Sheet = {
  kind: "monster",
  hp: 10,
  maxHp: 10,
  ac: 15,
  saves: { str: -1 },
  weapons: { scimitar: arm(4, 2, 1, 6) },
};
const ogre: Sheet = {
  kind: "monster",
  humanoid: false,
  size: "larger",
  hp: 68,
  maxHp: 68,
  ac: 11,
};
const tough: Sheet = {
  kind: "monster",
  hp: 32,
  maxHp: 32,
  ac: 12,
  saves: { con: 2, wis: 0 },
};
const cleric: Sheet = {
  hp: 38,
  maxHp: 38,
  ac: 16,
  saves: { con: 2 },
  spellSaveDc: 15,
};
const near = { at: [5, 0] } as const;
const attack = (attacker: string, target: string, weapon: string): Input => ({
  action: { kind: "attack", attacker, target, weapon },
});
const cast = (caster: string, spell: string, ...targets: string[]): Input => ({
  action: {
    kind: "cast",
    caster,
    spell,
    ...(targets.length > 0 ? { targets } : {}),
  },
});
const castAt = (
  caster: string,
  spell: string,
  at: readonly [number, number],
): Input => ({ action: { kind: "cast", caster, spell, at } });
const use = (who: string, option: string): Input => ({
  action: { kind: "use", who, option },
});
const turn = (who: string): Input => ({ turn: who });

type Todo =
  | readonly Input[]
  | Readonly<{ weapon: string }>
  | Readonly<{ refused: Input }>;
/** What the table cannot do at all, so that the judge stops there. */
const NO_SUCH_ACTION = undefined;
type Table = Readonly<{
  creatures: Readonly<Record<string, Sheet>>;
  held?: readonly (readonly [string, string, string?])[];
  begun?: readonly (readonly [string, string, string, number])[];
  /** Whom each attack roll is made against. */
  target?: string | Readonly<Record<string, string>>;
  /** What a save is against, by step. */
  against?: Readonly<Record<string, string>>;
  /** What the table is told after a step that frozen scenes write as an event. */
  told?: Readonly<Record<string, Fact>>;
  /** The sheets without what I let them say for the rule. */
  withoutTheSheet?: Readonly<Record<string, Sheet>>;
  /** What the first divergence was about, to look for the next one. */
  forgive?: string;
  /** One for every action and refusal of the scene, in order. */
  todo: readonly (Todo | undefined)[];
}>;

const claws = { claws: arm(2, -1, 1, 1, "bludgeoning") };
const fists = { fist: arm(5, 3, 1, 6, "bludgeoning") };
const wizard: Sheet = {
  hp: 32,
  maxHp: 32,
  slots: { 2: 3 },
  spellSaveDc: 15,
  weapons: claws,
};
const twoBlades = (first: string) => ({
  [first]: arm(5, 3, 1, 6, "piercing", light),
  scimitar: arm(5, 3, 1, 6, "slashing", light),
});

export const TABLES: Readonly<Record<string, Table>> = {
  "unarmored-defense-by-one": {
    creatures: { goblin, monk: { ac: 16, maxHp: 10, ...near } },
    target: "monk",
    withoutTheSheet: { monk: { ac: 13 } },
    todo: [{ weapon: "scimitar" }, []],
  },
  "unarmored-defense-under-shield": {
    creatures: {
      attacker: { maxHp: 54, weapons: greatsword },
      monk: { ac: 16, maxHp: 10, freeCastings: { shield: 1 }, ...near },
    },
    held: [
      ["attacker", "mastery_graze", "greatsword"],
      ["monk", "shield"],
    ],
    target: "monk",
    withoutTheSheet: { monk: { ac: 13 } },
    todo: [{ weapon: "greatsword" }],
  },
  "extra-attack-is-two": {
    creatures: {
      barbarian: { maxHp: 55, weapons: { greataxe: arm(7, 4, 1, 12) } },
      ogre: { ...ogre, ...near },
    },
    target: "ogre",
    todo: [
      { weapon: "greataxe" },
      [],
      { refused: attack("barbarian", "ogre", "greataxe") },
    ],
  },
  "extra-attack-with-nick": {
    creatures: {
      barbarian: {
        maxHp: 55,
        weapons: {
          handaxe: arm(7, 4, 1, 6, "slashing", light),
          scimitar: arm(7, 4, 1, 6, "slashing", light),
        },
      },
      ogre: { ...ogre, ...near },
    },
    held: [
      ["barbarian", "mastery_nick", "scimitar"],
      ["barbarian", "property_light", "scimitar"],
      ["barbarian", "property_light", "handaxe"],
    ],
    target: "ogre",
    todo: [
      [attack("barbarian", "ogre", "handaxe")],
      [attack("barbarian", "ogre", "handaxe")],
      { refused: attack("barbarian", "ogre", "handaxe") },
    ],
  },
  "shield-of-faith-until-it-breaks": {
    creatures: {
      cleric: { ...cleric, slots: { 1: 4 }, at: [0, 5] },
      fighter: { maxHp: 44, ac: 16, ...near },
      attacker: { maxHp: 54, weapons: greatsword },
    },
    held: [["cleric", "shield_of_faith"]],
    target: { a1: "fighter", a2: "cleric", a3: "fighter" },
    against: { "a2.concentration": "Concentration" },
    todo: [
      [cast("cleric", "shield_of_faith", "fighter")],
      [turn("attacker")],
      [],
      [],
    ],
  },
  "shield-of-faith-on-the-bonded": {
    creatures: {
      cleric: { ...cleric, slots: { 1: 4 }, at: [30, 0] },
      rogue: { maxHp: 43, ac: 16, ...near },
      attacker: { maxHp: 54, weapons: greatsword },
    },
    held: [
      ["cleric", "shield_of_faith"],
      ["cleric", "warding_bond"],
    ],
    begun: [["warding_bond", "rogue", "cleric", 600]],
    target: "rogue",
    against: { "a1.concentration": "Concentration" },
    todo: [
      [cast("cleric", "shield_of_faith", "rogue")],
      [turn("attacker")],
      [],
    ],
  },
  "entangle-holds-one-of-two": {
    creatures: {
      // The Druid stands in the area too, and "other than you" spares it.
      druid: { slots: { 1: 2 }, spellSaveDc: 13, at: [45, 0] },
      goblin: { ...goblin, at: [30, 0] },
      goblinTwo: { ...goblin, at: [35, 0] },
      fighter: { weapons: { longsword: arm(5, 3, 1, 8) }, at: [25, 0] },
    },
    held: [["druid", "entangle"]],
    target: "goblin",
    against: { s1: "Entangle", s2: "Entangle" },
    forgive: "druid.concentration",
    todo: [
      [castAt("druid", "entangle", [40, 0])],
      [turn("fighter"), attack("fighter", "goblin", "longsword")],
      NO_SUCH_ACTION,
    ],
  },
  "entangle-on-the-blessed": {
    creatures: {
      druid: { slots: { 1: 2 }, spellSaveDc: 13 },
      fighter: { saves: { str: 5 }, at: [40, 0] },
      blesser: { at: [100, 0] },
    },
    held: [["druid", "entangle"]],
    begun: [["bless", "fighter", "blesser", 10]],
    against: { s1: "Entangle" },
    forgive: "druid.concentration",
    todo: [[castAt("druid", "entangle", [40, 0])], NO_SUCH_ACTION],
  },
  "second-story-up-and-over": {
    creatures: { rogue: {} },
    todo: [NO_SUCH_ACTION],
  },
  "second-story-while-aiming": {
    creatures: {
      rogue: {
        weapons: { shortbow: { ...arm(5, 3, 1, 6, "piercing"), melee: false } },
      },
      goblin: { ...goblin, ...near },
    },
    held: [["rogue", "rogue_steady_aim"]],
    target: "goblin",
    // The board is flat, so a climb is a move like any other.
    todo: [
      [use("rogue", '["rogue\'s rogue_steady_aim","",0]')],
      { refused: { action: { kind: "move", who: "rogue", to: [0, 5] } } },
      { weapon: "shortbow" },
    ],
  },
  "magic-initiate-casts-once": {
    creatures: {
      fighter: {
        freeCastings: { bless: 1 },
        weapons: { longsword: arm(5, 3, 1, 8) },
      },
      goblin: { ...goblin, ...near },
    },
    held: [["fighter", "bless"]],
    target: "goblin",
    withoutTheSheet: { fighter: { freeCastings: {} } },
    todo: [
      [cast("fighter", "bless", "fighter")],
      [turn("fighter")],
      { refused: cast("fighter", "bless", "fighter") },
    ],
  },
  "magic-initiate-is-countered": {
    creatures: {
      fighter: {
        freeCastings: { bless: 1 },
        saves: { con: 4 },
        weapons: { longsword: arm(5, 3, 1, 8) },
      },
      goblin: { ...goblin, ...near },
      enemyWizard: { slots: { 3: 1 }, spellSaveDc: 15, at: [30, 0] },
    },
    held: [
      ["fighter", "bless"],
      ["enemyWizard", "counterspell"],
    ],
    target: "goblin",
    against: { s1: "Counterspell" },
    withoutTheSheet: { fighter: { freeCastings: {} } },
    told: {
      s1: { kind: "cancelled", what: "spell", by: "fighter", name: "Bless" },
    },
    todo: [[cast("fighter", "bless", "fighter")], [turn("fighter")]],
  },
  "aid-for-three": {
    creatures: { cleric: { slots: { 2: 3 } }, fighter: {}, wizard: {} },
    todo: [NO_SUCH_ACTION],
  },
  "aid-keeps-the-bond": {
    creatures: { cleric: { ...cleric, slots: { 3: 2 } }, rogue: { ac: 16 } },
    begun: [["warding_bond", "rogue", "cleric", 600]],
    todo: [NO_SUCH_ACTION],
  },
  "primal-knowledge-hides": {
    creatures: { barbarian: {} },
    todo: [NO_SUCH_ACTION],
  },
  "primal-knowledge-finds-the-hidden": {
    creatures: { rogue: {}, barbarian: {} },
    held: [["rogue", "rogue_cunning_action"]],
    todo: [
      [use("rogue", '["rogue\'s rogue_cunning_action","",2]')],
      NO_SUCH_ACTION,
    ],
  },
  "martial-arts-two-strikes": {
    creatures: { monk: { weapons: fists }, goblin: { ...goblin, ...near } },
    held: [["monk", "monk_martial_arts", "fist"]],
    target: "goblin",
    todo: [
      { weapon: "fist" },
      [use("monk", '["monk\'s monk_martial_arts of the fist","",0]')],
    ],
  },
  "martial-arts-or-light": {
    creatures: {
      monk: {
        weapons: {
          ...fists,
          shortsword: arm(5, 3, 1, 6, "piercing", light),
          otherShortsword: arm(5, 3, 1, 6, "piercing", light),
        },
      },
      ogre: { ...ogre, ...near },
    },
    held: [
      ["monk", "monk_martial_arts", "fist"],
      ["monk", "property_light", "shortsword"],
      ["monk", "property_light", "otherShortsword"],
    ],
    target: "ogre",
    todo: [
      [attack("monk", "ogre", "shortsword")],
      [use("monk", '["monk\'s monk_martial_arts of the fist","",0]')],
      { refused: use("monk", "Light") },
    ],
  },
  "topple-then-advantage": {
    creatures: {
      fighter: { weapons: { battleaxe: arm(5, 3, 1, 8) }, spellSaveDc: 13 },
      tough: { ...tough, ...near },
    },
    held: [["fighter", "mastery_topple", "battleaxe"]],
    target: "tough",
    against: { "a1.save": "Topple" },
    todo: [{ weapon: "battleaxe" }, []],
  },
  "topple-against-shield": {
    creatures: {
      fighter: { weapons: { battleaxe: arm(7, 4, 1, 8) }, spellSaveDc: 15 },
      rogue: {
        maxHp: 43,
        ac: 16,
        saves: { con: 3 },
        freeCastings: { shield: 1 },
        ...near,
      },
    },
    held: [
      ["rogue", "shield"],
      ["fighter", "mastery_topple", "battleaxe"],
    ],
    against: { "a2.save": "Topple" },
    target: "rogue",
    todo: [{ weapon: "battleaxe" }, []],
  },
  "second-wind-twice": {
    creatures: { fighter: { maxHp: 20 } },
    todo: [NO_SUCH_ACTION],
  },
  "second-wind-after-nick": {
    creatures: {
      fighter: { maxHp: 12, weapons: twoBlades("shortsword") },
      goblin: { ...goblin, ...near },
    },
    held: [
      ["fighter", "mastery_nick", "scimitar"],
      ["fighter", "property_light", "scimitar"],
      ["fighter", "property_light", "shortsword"],
    ],
    target: "goblin",
    todo: [[attack("fighter", "goblin", "shortsword")], NO_SUCH_ACTION],
  },
  "alter-self-claws-then-gills": {
    creatures: { wizard, goblin: { ...goblin, ...near } },
    held: [["wizard", "alter_self"]],
    target: "goblin",
    todo: [
      [cast("wizard", "alter_self")],
      [turn("wizard"), attack("wizard", "goblin", "claws")],
      NO_SUCH_ACTION,
    ],
  },
  "alter-self-lets-go": {
    creatures: {
      wizard: { ...wizard, slots: { 2: 2 } },
      tough: { ...tough, ...near },
    },
    held: [
      ["wizard", "alter_self"],
      ["wizard", "hold_person"],
    ],
    begun: [["hold_person", "tough", "wizard", 10]],
    target: "tough",
    todo: [
      [cast("wizard", "alter_self")],
      [turn("wizard"), attack("wizard", "tough", "claws")],
    ],
  },
};

// ---- My scenes in the shape that the judge reads ----

const READ =
  /\.(hp|tempHp|ac|reaction|bonusAction|conditions|concentration|dead|slots1|slots3|shieldCastings)$/;
const isRead = (key: string) =>
  key.startsWith("effect.")
    ? key.slice(7) in EFFECT && key !== "effect.alter_self"
    : READ.test(key);
const readable = (state: object = {}) =>
  Object.fromEntries(Object.entries(state).filter(([key]) => isRead(key)));
/** Keys that only `leftover` in bench.ts compares, at the end. */
export const unread = (scene: Scene) =>
  Object.keys(scene.start).filter((key) => !isRead(key));

export const EFFECT: Readonly<Record<string, string>> = Object.fromEntries(
  [
    "warding_bond",
    "hold_person",
    "shield",
    "bless",
    "shield_of_faith",
    "alter_self",
  ].map((id) => [id, id]),
);
export const EVENTS: Record<string, unknown> = {};
const NAMES: Readonly<Record<string, string>> = {
  shield: "Shield",
  graze: "Graze",
  nick: "Nick",
  counterspell: "Counterspell",
  damage: "the attack's damage",
  topple: "Topple",
};
export const shown = (name: string) => NAMES[name] ?? name;
export const NO: readonly string[] = ["decline", "reduce to 0"];
export const against = (cause: string) => cause;
export const typeOf = (type: string) => type.toLowerCase();
const RULE_NAMES = new Set(
  [...published.values()].map((rule: any) => rule.name),
);
export const namesOfCause = (from: string) =>
  RULE_NAMES.has(from) ? [from] : ["The attack"];

function judged(scene: Scene): any {
  const table = TABLES[scene.id]!;
  const todo = [...table.todo];
  let lastDamage = "";
  let lastRoll = "";
  const convert = (step: Step, index: number): any => {
    const then =
      "then" in step && step.then ? { then: readable(step.then) } : {};
    switch (step.step) {
      case "action":
      case "refused": {
        const text = `${scene.id} ${index}: ${step.text}`;
        const act = todo.shift();
        if (act) EVENTS[text] = act;
        return { step: "event", text, ...then };
      }
      case "choice":
        return {
          ...{ ...step, decider: step.by, ...then },
          // An order names each thing with its owner, an offer does not.
          ...(step.id.endsWith(".order")
            ? {
                legal: step.legal.map((name) =>
                  name === "topple" ? "Topple (fighter)" : name,
                ),
              }
            : {}),
        };
      case "recheck":
        return {
          step: "recheck",
          roll: step.roll,
          ac: step.against,
          outcome: step.outcome,
        };
      case "damage": {
        const [start, halved] = step.work;
        const isShare = step.from === "Warding Bond";
        const id = `${lastRoll}.damage.${step.to}`;
        const sameAs = isShare ? { sameAs: lastDamage } : {};
        lastDamage = id;
        return {
          ...{
            step: "damage",
            id,
            to: step.to,
            type: step.type,
            ...sameAs,
            ...then,
          },
          from: RULE_NAMES.has(step.from) ? step.from : "The attack",
          work: [
            { start },
            ...(halved === undefined
              ? []
              : [{ halvedBy: "Resistance", to: halved }]),
          ],
          taken: step.work.at(-1),
        };
      }
      case "roll": {
        lastRoll = step.id;
        const withDie = step.dice.endsWith(" + 1d4");
        const { target } = table;
        const concentration = step.id.endsWith("concentration");
        return {
          ...{
            step: "roll",
            id: step.id,
            kind: step.kind,
            by: step.by,
            ...then,
          },
          ...{ mode: step.mode, total: step.total, outcome: step.outcome },
          dice: withDie ? "1d20" : step.dice,
          values: withDie ? step.values.slice(0, 1) : step.values,
          add: [
            ...Object.entries(step.add).map(([from, amount]) => ({
              from,
              amount,
            })),
            ...(withDie
              ? [{ from: "Bless", amount: step.values[1], die: "1d4" }]
              : []),
          ],
          ...(step.kind === "attack"
            ? {
                ac: step.against,
                target: typeof target === "object" ? target[step.id] : target,
              }
            : {}),
          ...(step.kind === "save"
            ? { dc: step.against, against: table.against?.[step.id] ?? step.id }
            : {}),
          ...(concentration ? { dcFrom: lastDamage } : {}),
        };
      }
    }
  };
  return {
    ...{ id: scene.id, start: readable(scene.start), end: readable(scene.end) },
    steps: scene.steps.flatMap((step, index) => {
      const fact = "id" in step ? table.told?.[step.id] : undefined;
      if (!fact) return [convert(step, index)];
      const text = `${scene.id} after ${index}`;
      EVENTS[text] = fact;
      return [convert(step, index), { step: "event", text }];
    }),
  };
}
export const judgedScenes: readonly any[] = scenes.map(judged);

/** Set by bench.ts for the control of a rule that only the sheet carries. */
export const sheets = { withoutTheRule: false };
export function worldOf({ id }: { id: string }): World {
  const scene = scenes.find((one) => one.id === id)!;
  const table = TABLES[id]!;
  const creatures = Object.fromEntries(
    Object.entries(table.creatures).map(([who, sheet]) => {
      const of = (field: string) => scene.start[`${who}.${field}`] as any;
      const hp = of("hp") ?? sheet.hp ?? sheet.maxHp ?? 1;
      return [
        who,
        {
          maxHp: Math.max(hp, sheet.maxHp ?? 0),
          ...sheet,
          ...(sheets.withoutTheRule ? table.withoutTheSheet?.[who] : {}),
          hp,
          reaction: of("reaction") !== "spent",
        },
      ];
    }),
  );
  return battle({
    creatures,
    rules: [
      ...(table.held ?? []).map(([on, rule, item]) => held(on, rule, item)),
      ...(table.begun ?? []).map(([rule, on, source, rounds]) =>
        begun(rule, on, source, rounds),
      ),
    ],
    published,
  }).world;
}

/** The name of the Light option holds a digest of the fight, so look it up. */
{
  const id = "martial-arts-or-light";
  const world = worldOf({ id });
  let save = saved({
    world,
    rules: [...new Set(world.rules.map(({ rule }) => rule))].map((rule) =>
      published.get(rule),
    ),
    concentration: "save_first",
    action: { kind: "nothing" },
    answers: [],
  });
  save = saved(take(core as never, save, attack("monk", "ogre", "shortsword")));
  for (const answer of [[10], [2]]) {
    const now = core.open(save);
    if (now.state !== "asks")
      throw new Error("The Shortsword asks for two rolls");
    save = saved(take(core as never, save, { to: now.question.id, answer }));
  }
  const { world: after } = core.open(save);
  const option = core
    .options({ world: after, rules: save.rules } as never, "monk")
    .find(({ name }) => name === "Light")!;
  const key = Object.keys(EVENTS).find(
    (text) =>
      text.startsWith(id) && text.includes("Light property's extra attack"),
  )!;
  EVENTS[key] = {
    refused: {
      action: { kind: "use", who: "monk", option: option.id } satisfies Action,
    },
  };
}
