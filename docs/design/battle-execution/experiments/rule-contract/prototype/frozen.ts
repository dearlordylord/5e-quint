// The judge. It loads the frozen fight unedited and holds every question, every
// state and every end of the interpreter against it.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import type { Answer, Creature, Instance, Question, Save, World } from "./core";
import { documents, saved, take } from "./table";
import type { Core, Input } from "./table";

// ---- The part of the frozen shape that is read here ----

type State = Record<string, unknown>;
type Step = Readonly<{
  step: "event" | "choice" | "roll" | "recheck" | "damage";
  id: string;
  text: string;
  kind: "attack" | "save" | "dice";
  by: string;
  decider: string;
  target: string;
  legal: readonly string[];
  answer: string;
  dice: string;
  values: readonly number[];
  add?: readonly Readonly<{ from: string; amount: number; die?: string }>[];
  then?: State;
}>;
export type Scene = Readonly<{
  id: string;
  variantOf?: Readonly<{ label: string }>;
  start: State;
  steps: readonly Step[];
  end: State;
}>;
export type WrongAnswer = Readonly<{
  scene: string;
  at: string;
  submitted: Readonly<{ meantFor: string; answer: string | number }>;
}>;

const place = process.env.EXPECTATIONS ?? "../expectations";
const file = new URL(`${place}/fight.ts`, import.meta.url);
if (!existsSync(file)) throw new Error(`No frozen fight at ${file.pathname}`);
const frozen = createRequire(import.meta.url)(fileURLToPath(file));
export const scenes: readonly Scene[] = frozen.scenes;
export const wrongAnswers: readonly WrongAnswer[] = frozen.wrongAnswers;
const { cast } = frozen;

// ---- From frozen names to ours ----

const HELD: Record<string, readonly [rule: string, item?: string][]> = {
  attacker: [
    ["mastery_graze", "greatsword"],
    ["mastery_push", "warhammer"],
  ],
  rogue: [["shield"], ["rogue_uncanny_dodge"]],
  cleric: [["warding_bond"], ["hold_person"]],
  tieflingCleric: [["hold_person"], ["hellish_rebuke"], ["bane"]],
  wizard: [["flaming_sphere"]],
};
const EFFECT: Record<string, string> = {
  wardingBond: "warding_bond",
  holdPerson: "hold_person",
  shield: "shield",
  flamingSphere: "flaming_sphere",
  bane: "bane",
};
/** How a frozen option appears in our questions. */
const SHOWN: Record<string, string> = {
  shield: "Shield",
  uncannyDodge: "Uncanny Dodge",
  deal: "Graze",
  hellishRebuke: "Hellish Rebuke",
  holdPerson: "Hold Person (tough)",
  flamingSphere: "Flaming Sphere (sphere)",
  push: "Push (attacker)",
  damage: "the attack's damage",
};
const NO = ["decline", "reduce to 0"];
/** What the frozen events ask the table to do, by their exact text. */
const EVENTS: Record<string, readonly Input[]> = {
  "The attacker holds the Warhammer in one hand.": [],
  "The attacker ends its turn without the second attack. The Rogue's turn starts.":
    [{ action: { kind: "end_turn" } }],
  "The Rogue and the Cleric do nothing on their turns. The Tough's turn ends.":
    Array(3).fill({ action: { kind: "end_turn" } }),
  "The lights go out before the turn. The Dwarf has Darkvision; the Human Rogue does not and cannot see the attacker.":
    [{ sight: { of: "rogue", cannotSee: ["attacker"] } }],
  "The Tough's turn starts. It can take no action, and its turn ends.": [
    { turn: "tough" },
    { action: { kind: "end_turn" } },
  ],
  "This continues `share-breaks-concentration`. The Tough's turn starts, it takes the Dodge action, and its turn ends.":
    [{ turn: "tough" }, { action: { kind: "end_turn" } }],
  "The Wizard's Flaming Sphere stands within 5 feet of the Tough. The Tough's turn ends.":
    [{ turn: "tough" }, { action: { kind: "end_turn" } }],
  "The Tough fails the Dexterity save against Flaming Sphere without a roll.":
    [],
  "The attacker failed its save against the Tiefling's Bane earlier.": [],
};

export const creature = (given: Partial<Creature>): Creature => ({
  kind: "character",
  humanoid: true,
  size: "large_or_smaller",
  hp: 1,
  maxHp: 1,
  temporaryHp: 0,
  dead: false,
  knockedOut: false,
  deathSaveFailures: 0,
  ac: 10,
  saves: {},
  slots: {},
  freeCastings: {},
  reaction: true,
  weapons: {},
  at: [0, 0],
  cannotSee: [],
  ...given,
});
const melee = {
  attackBonus: cast.attacker.attackBonus,
  abilityModifier: cast.attacker.damageModifier,
  melee: true,
};
const SHEETS: Record<string, Partial<Creature>> = {
  attacker: {
    maxHp: cast.attacker.maxHp,
    ac: cast.attacker.ac,
    saves: { dex: cast.attacker.dexteritySave },
    weapons: {
      greatsword: { ...melee, dice: { count: 2, sides: 6 }, type: "slashing" },
      warhammer: {
        ...melee,
        dice: { count: 1, sides: 8 },
        type: "bludgeoning",
      },
    },
  },
  rogue: {
    maxHp: cast.rogue.maxHp,
    ac: cast.rogue.ac,
    freeCastings: { shield: cast.rogue.resources.shieldCastings },
  },
  cleric: {
    maxHp: cast.cleric.maxHp,
    ac: cast.cleric.ac,
    saves: { con: cast.cleric.constitutionSave },
    spellSaveDc: cast.cleric.spellSaveDc,
    slots: { 2: 1 },
  },
  tieflingCleric: {
    maxHp: cast.tieflingCleric.maxHp,
    ac: cast.tieflingCleric.ac,
    saves: { con: cast.tieflingCleric.constitutionSave },
    spellSaveDc: cast.tieflingCleric.spellSaveDc,
    freeCastings: { hellish_rebuke: 1 },
  },
  tough: {
    kind: "monster",
    hp: cast.tough.maxHp,
    maxHp: cast.tough.maxHp,
    ac: cast.tough.ac,
    saves: { wis: cast.tough.wisdomSave, dex: cast.tough.dexteritySave },
  },
  wizard: { spellSaveDc: cast.wizard.spellSaveDc },
};

/** Where a rule begins something. Every rule here begins one kind of thing. */
export function begunBy(rule: string): string {
  const find = (at: any, path: string): string | undefined => {
    if (typeof at !== "object" || at === null) return undefined;
    if (at.kind === "begin") return path;
    for (const [key, value] of Object.entries(at)) {
      const found = find(value, `${path}/${key}`);
      if (found) return found;
    }
    return undefined;
  };
  return find(documents.get(rule), "")!;
}
export const held = (on: string, rule: string, item?: string): Instance => ({
  id: `${on}'s ${rule}`,
  rule,
  at: "",
  on,
  ...(item ? { item } : {}),
});
export const begun = (
  rule: string,
  on: string,
  source: string,
  rounds: number,
): Instance => ({
  id: `${source}'s ${rule} on ${on}`,
  rule,
  at: begunBy(rule),
  on,
  source,
  until: { turnOf: source, fromRound: rounds },
  ...(rounds === 10 ? { concentration: true } : {}),
});

function worldOf({ start }: Scene): World {
  const ids = [
    ...new Set(
      Object.keys(start)
        .filter((key) => !key.startsWith("effect."))
        .map((key) => key.split(".")[0]),
    ),
  ];
  const creatures = Object.fromEntries(
    ids.map((id) => {
      const of = (field: string) => start[`${id}.${field}`];
      const sheet = SHEETS[id];
      return [
        id,
        creature({
          ...sheet,
          hp: (of("hp") ?? sheet.hp ?? 1) as number,
          temporaryHp: (of("tempHp") ?? 0) as number,
          at: [(of("x") ?? 100) as number, 0],
        }),
      ];
    }),
  );
  const rules = ids.flatMap((id) =>
    (HELD[id] ?? []).map(([rule, item]) => held(id, rule, item)),
  );
  const on = (spell: string) => start[`effect.${spell}`] === "active";
  const holder = ids.includes("tieflingCleric") ? "tieflingCleric" : "cleric";
  if (on("wardingBond"))
    rules.push(begun("warding_bond", "rogue", "cleric", 600));
  if (on("holdPerson")) rules.push(begun("hold_person", "tough", holder, 10));
  if (on("bane")) rules.push(begun("bane", "attacker", holder, 10));
  if (on("flamingSphere")) {
    creatures.sphere = creature({ at: [15, 0], humanoid: false });
    rules.push(begun("flaming_sphere", "sphere", "wizard", 10));
  }
  const order = [...cast.initiative, "tieflingCleric"].filter((id) =>
    ids.includes(id),
  );
  return {
    settled: 0,
    round: 1,
    order,
    turn: order[0],
    castWithSlot: [],
    creatures,
    rules,
  };
}

/** The interpreter's world in the frozen words, for the keys of `start`. */
function viewOf(core: Core, save: Save, world: World, keys: readonly string[]) {
  const seen = (key: string): unknown => {
    const [id, field] = key.split(".");
    if (id === "effect") {
      const begun = (one: Instance) => one.rule === EFFECT[field] && one.at;
      return world.rules.some(begun) ? "active" : "over";
    }
    const now = world.creatures[id];
    const look = core.look({ world, rules: save.rules }, id);
    switch (field) {
      case "hp":
        return now.hp;
      case "tempHp":
        return now.temporaryHp;
      case "ac":
        return look.armorClass;
      case "reaction":
        return now.reaction ? "ready" : "spent";
      case "conditions":
        return look.conditions;
      case "concentration": {
        const names = Object.keys(EFFECT);
        return (
          names.find((name) => EFFECT[name] === look.concentratesOn) ?? "none"
        );
      }
      case "resistsAllDamage":
        return look.resistsAllDamage;
      case "deathFailures":
        return now.deathSaveFailures;
      case "x":
        return now.at[0];
      case "shieldCastings":
        return now.freeCastings.shield;
      case "rebukeCastings":
        return now.freeCastings.hellish_rebuke;
      default:
        throw new Error(`Nothing reads ${key}`);
    }
  };
  return Object.fromEntries(keys.map((key) => [key, seen(key)]));
}
/** A spell that never began and one that ended are the same to a world. */
const plain = (state: State) =>
  Object.fromEntries(
    Object.entries(state).map(([key, value]) => [
      key,
      key.startsWith("effect.") && value !== "active" ? "over" : value,
    ]),
  );

// ---- Playing one scene ----

export type Asked = Readonly<{
  step: string;
  save: Save;
  question: Question;
  answer: Answer;
  /** How many inputs came before this question. */
  given: number;
}>;
export type Setup = Readonly<{
  /** The order in which rules and what they began are installed. */
  installed?: readonly string[];
  reversed?: boolean;
  without?: string;
  /** Other texts for the same rules. */
  published?: ReadonlyMap<string, unknown>;
}>;
export type Played = Readonly<{
  problem: string | undefined;
  asked: readonly Asked[];
  /** Every input, in order, from `first`. */
  inputs: readonly Input[];
  first: Save;
}>;

export function rulesIn(scene: Scene) {
  return [...new Set(worldOf(scene).rules.map(({ rule }) => rule))];
}

export function play(core: Core, scene: Scene, setup: Setup = {}): Played {
  const world = worldOf(scene);
  const rank = ({ rule }: { rule: string }) =>
    setup.installed?.indexOf(rule) ?? 0;
  let rules = world.rules
    .filter(({ rule }) => rule !== setup.without)
    .toSorted((one, other) => rank(one) - rank(other));
  if (setup.reversed) {
    rules = rules.toReversed();
    world.creatures = Object.fromEntries(
      Object.entries(world.creatures).toReversed(),
    );
  }
  world.rules = rules;
  const names = [...new Set(rules.map(({ rule }) => rule))];
  const still = { kind: "move", who: world.turn, to: [0, 0] } as const;
  let save: Save = saved({
    world,
    rules: names.map((name) => (setup.published ?? documents).get(name)),
    concentration: scene.variantOf?.label.startsWith("Reaction, then")
      ? "reaction_first"
      : "save_first",
    action: { ...still, to: world.creatures[world.turn].at },
    answers: {},
  });
  const first = save;
  const waiting: Input[] = [];
  const inputs: Input[] = [];
  const asked: Asked[] = [];
  const keys = Object.keys(scene.start);
  let now: State = { ...scene.start };
  let at = "start";
  const fail = (what: string): never => {
    throw new Problem(`${scene.id} at ${at}: ${what}`);
  };
  const same = (what: string, seen: unknown, expected: unknown) => {
    if (!isDeepStrictEqual(seen, expected))
      fail(
        `${what} is ${JSON.stringify(seen)}, not ${JSON.stringify(expected)}`,
      );
  };
  const give = (input: Input) => {
    save = saved(take(core, save, input));
    inputs.push(input);
  };
  const stateIsRight = (world: World) => {
    const seen = viewOf(core, save, world, keys);
    const expected = plain(now);
    for (const key of keys) same(key, seen[key], expected[key]);
  };
  /** Plays on to the next question, if the inputs so far lead to one. */
  const next = (): Question | undefined => {
    for (;;) {
      const opened = core.open(save);
      if (opened.state === "asks") {
        stateIsRight(opened.world);
        return opened.question;
      }
      const input = waiting.shift();
      if (!input) return undefined;
      give(input);
    }
  };
  const question = (): Question => next() ?? fail("nothing is asked");
  const reply = (question: Question, answer: Answer) => {
    asked.push({ step: at, save, question, answer, given: inputs.length });
    give({ answer, to: question.id });
  };

  function roll(step: Step) {
    let open = next();
    if (!open && step.kind === "attack") {
      const weapon = Number(scene.start["attacker.x"]) === 50 ? 1 : 0;
      waiting.push({
        action: {
          kind: "attack",
          attacker: step.by,
          target: step.target,
          weapon: Object.keys(SHEETS.attacker.weapons!)[weapon],
        },
      });
      open = next();
    }
    if (!open) return fail("nothing is asked");
    const about = { attack: /^attack roll$/, save: / save$/, dice: /^damage/ };
    if (!about[step.kind].test(open.about)) fail(`it asks ${open.id}`);
    same("the roller", open.decider, step.by);
    // Advantage is a mode of a frozen "1d20" with two values.
    const sides = Number(step.dice.split("d")[1]);
    const count = step.values.length;
    if (open.kind !== "roll") return fail(`it asks ${open.id}`);
    same("the dice", [open.count, open.sides], [count, sides]);
    reply(open, step.values);
    for (const { die, from, amount } of step.add ?? []) {
      if (!die) continue;
      const extra = question();
      same("the added die", [extra.about, extra.decider], [from, step.by]);
      reply(extra, [Math.abs(amount)]);
    }
  }

  function choice(step: Step) {
    const open = question();
    same("the decider", open.decider, step.decider);
    if (open.kind === "choose") {
      const option = (name: string) =>
        open.among.find(({ id, label }) => id === name || label === SHOWN[name])
          ?.id;
      same("the number of options", open.among.length, step.legal.length);
      for (const name of step.legal)
        if (option(name) === undefined) fail(`${name} is not offered`);
      reply(open, option(step.answer)!);
      return;
    }
    if (open.kind !== "yes_no") return fail(`it asks ${open.id}`);
    // One offer after another. Together they must be the frozen options.
    const shown = (name: string) => SHOWN[name] ?? name;
    const expected = step.legal.filter((name) => !NO.includes(name)).map(shown);
    const offers: Question[] = [];
    let trial = save;
    for (;;) {
      const opened = core.open(trial);
      if (opened.state !== "asks") break;
      const { question } = opened;
      if (question.kind !== "yes_no" || question.decider !== step.decider)
        break;
      offers.push(question);
      trial = core.submit(trial, question.id, false);
    }
    same(
      "what is offered",
      offers.map(({ about }) => about).toSorted(),
      expected.toSorted(),
    );
    for (const offer of offers) {
      const yes = offer.about === shown(step.answer);
      same("the open offer", question().id, offer.id);
      reply(offer, yes);
      if (yes) return;
    }
  }

  let problem: string | undefined;
  try {
    for (const step of scene.steps) {
      if (step.step === "event") {
        const todo = EVENTS[step.text] ?? fail(`unknown event: ${step.text}`);
        waiting.push(...todo);
      } else if (step.step === "roll" || step.step === "choice") {
        at = step.id;
        if (step.step === "roll") roll(step);
        else choice(step);
      }
      now = { ...now, ...step.then };
    }
    at = "the end";
    const more = next();
    if (more) fail(`it still asks ${more.id}`);
    const opened = core.open(save);
    stateIsRight(opened.world);
    now = { ...scene.start, ...scene.end };
    stateIsRight(opened.world);
  } catch (error) {
    problem =
      error instanceof Problem
        ? error.message
        : `${scene.id} at ${at}: ${error}`;
  }
  return { problem, asked, inputs, first };
}
class Problem extends Error {}
