// Holds the rules in `rules/` against the ten frozen rules, unedited, and
// prints the first divergence of each scene. Written without reading the Core.
//   judge.ts           every frozen scene
//   judge.ts SCENE     one scene with every question it asked
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isDeepStrictEqual } from "node:util";
import * as core from "../prototype/core.ts";
import type {
  Action,
  Answer,
  Creature,
  Instance,
  Question,
  Save,
  World,
} from "../prototype/core.ts";
import { creature, held } from "../prototype/frozen.ts";
import {
  documents as published,
  saved,
  take,
  type Input,
} from "../prototype/table.ts";

// ---- The frozen shape, as far as it is read here ----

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
type Scene = Readonly<{
  id: string;
  start: State;
  steps: readonly Step[];
  end: State;
}>;
const { furtherScenes } = createRequire(import.meta.url)(
  "../expectations/further-rules.ts",
) as { furtherScenes: readonly Scene[] };

// ---- My rules, and the neighbours that the scenes need ----

export const documents = new Map(published);
for (const file of readdirSync(new URL("rules/", import.meta.url))) {
  const text = readFileSync(new URL(`rules/${file}`, import.meta.url), "utf8");
  const rule = JSON.parse(text) as { id: string };
  documents.set(rule.id, rule);
}

/** Where a rule begins something. */
function begunAt(rule: string): string {
  const find = (at: unknown, path: string): string | undefined => {
    if (typeof at !== "object" || at === null) return undefined;
    if ((at as { kind?: string }).kind === "begin") return path;
    for (const [key, value] of Object.entries(at)) {
      const found = find(value, `${path}/${key}`);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const found = find(documents.get(rule), "");
  if (found === undefined) throw new Error(`${rule} begins nothing`);
  return found;
}
export const active = (
  rule: string,
  on: string,
  source: string,
  concentration = false,
): Instance => ({
  id: `${source}'s ${rule} on ${on}`,
  rule,
  at: begunAt(rule),
  on,
  source,
  until: { turnOf: source, fromRound: concentration ? 10 : 100 },
  ...(concentration ? { concentration: true } : {}),
});

const weapon = (
  attackBonus: number,
  abilityModifier: number,
  sides: number,
  count = 1,
  type: "slashing" | "piercing" = "slashing",
) => ({
  attackBonus,
  abilityModifier,
  melee: true,
  dice: { count, sides },
  type,
});
const greatsword = { greatsword: weapon(6, 3, 6, 2) };
const wizard = {
  maxHp: 32,
  saves: { con: 2, dex: 2 },
  spellSaveDc: 15,
  slots: { 3: 1 },
};
const cleric = {
  maxHp: 38,
  ac: 16,
  saves: { con: 2, dex: 0 },
  spellSaveDc: 15,
};
const goblinBoss = {
  kind: "monster",
  hp: 21,
  maxHp: 21,
  ac: 17,
  saves: { dex: 2 },
  weapons: { scimitar: weapon(4, 2, 6) },
} as const;

type Setting = Readonly<{
  creatures: Readonly<Record<string, Partial<Creature>>>;
  rules: readonly Instance[];
  /** What the table does, in order, whenever nothing is open. */
  play: readonly Input[];
  /** Frozen facts that a world of this Core has no place for. */
  noPlaceFor?: readonly string[];
  /** An input that must be refused once the scene is over. */
  refusedAfter?: Input;
  /** The first divergence, forgiven, so that a second run finds the next one. */
  forgive?: Readonly<{ keys?: readonly string[]; order?: string }>;
}>;
const act = (action: Action): Input => ({ action });
const attack = (attacker: string, target: string, weapon: string) =>
  act({ kind: "attack", attacker, target, weapon });
const cast = (caster: string, spell: string, target: string) =>
  act({ kind: "cast", caster, spell, target });
const attacker = { maxHp: 54, ac: 17, saves: { wis: 1 }, weapons: greatsword };

const burning: Setting = {
  creatures: {
    enemyWizard: { ...wizard, at: [0, 0] },
    blesser: { ...cleric, at: [30, 0] },
    holder: { ...wizard, at: [35, 0] },
    outsider: { at: [35, 30] },
  },
  rules: [
    held("enemyWizard", "fireball"),
    active("bless", "holder", "blesser", true),
    active("hold_person", "outsider", "holder", true),
  ],
  play: [cast("enemyWizard", "fireball", "blesser")],
};
const settings: Readonly<Record<string, Setting>> = {
  "counterspell-on-counterspell": {
    creatures: {
      enemyWizard: { ...wizard, reaction: false, at: [0, 0] },
      wizard: { ...wizard, at: [50, 0] },
      rescuer: { ...wizard, at: [100, 0] },
    },
    rules: [
      held("enemyWizard", "fireball"),
      held("wizard", "counterspell"),
      held("rescuer", "counterspell"),
    ],
    play: [cast("enemyWizard", "fireball", "wizard")],
    forgive: { keys: ["enemyWizard.slots3", "wizard.slots3"] },
  },
  "fireball-blesser-saves-first": burning,
  "fireball-holder-saves-first": burning,
  "fire-shield-outlives-its-caster": {
    creatures: {
      attacker,
      wizard: { ...wizard, ac: 12, maxHp: 44, at: [5, 0] },
    },
    rules: [active("fire_shield", "wizard", "wizard")],
    play: [attack("attacker", "wizard", "greatsword")],
    forgive: { order: "the attack's damage" },
  },
  "feather-fall-chooses-two": {
    creatures: {
      wizard: { ...wizard, slots: { 1: 4 } },
      allyOne: { maxHp: 20 },
      allyTwo: { maxHp: 20 },
      goblinBoss,
    },
    rules: [],
    play: [],
  },
  "nick-keeps-the-bonus-action": {
    creatures: {
      rogue: {
        weapons: {
          scimitar: weapon(7, 4, 6),
          dagger: weapon(7, 0, 4, 1, "piercing"),
        },
      },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
    },
    rules: [],
    play: [attack("rogue", "goblinBoss", "scimitar")],
    noPlaceFor: ["rogue.bonusAction"],
  },
  "great-weapon-savage-attacker": {
    creatures: {
      fighter: { weapons: { greatsword: weapon(5, 3, 6, 2) } },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
    },
    rules: [],
    play: [attack("fighter", "goblinBoss", "greatsword")],
  },
  "bless-with-bane": {
    creatures: {
      fighter: { saves: { wis: 1 }, weapons: { longsword: weapon(5, 3, 8) } },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
      cleric,
      baner: { spellSaveDc: 13, at: [20, 5] },
      enemy: { spellSaveDc: 13, slots: { 2: 1 }, at: [20, 0] },
    },
    rules: [
      active("bless", "fighter", "cleric", true),
      active("bane", "fighter", "baner", true),
      held("enemy", "hold_person"),
    ],
    play: [
      attack("fighter", "goblinBoss", "longsword"),
      { turn: "enemy" },
      cast("enemy", "hold_person", "fighter"),
    ],
  },
  "sanctuary-new-target": {
    creatures: {
      attacker,
      rogue: { maxHp: 43, ac: 16, at: [5, 0] },
      cleric: { ...cleric, at: [0, 5] },
    },
    rules: [active("sanctuary", "rogue", "cleric")],
    play: [
      attack("attacker", "rogue", "greatsword"),
      attack("attacker", "rogue", "greatsword"),
    ],
  },
  "relentless-endurance-keeps-the-bond": {
    creatures: {
      attacker,
      rogue: { maxHp: 43, ac: 16, at: [5, 0] },
      orcCleric: { ...cleric, at: [30, 0] },
      tough: { kind: "monster", at: [35, 0] },
    },
    rules: [
      active("warding_bond", "rogue", "orcCleric"),
      active("hold_person", "tough", "orcCleric", true),
    ],
    play: [attack("attacker", "rogue", "greatsword")],
    noPlaceFor: ["orcCleric.enduranceUses"],
  },
  "rebuke-stops-the-second-attack": {
    creatures: {
      goblinBoss,
      warlock: {
        maxHp: 17,
        ac: 13,
        spellSaveDc: 13,
        slots: { 1: 2 },
        at: [5, 0],
      },
    },
    rules: [held("warlock", "hellish_rebuke")],
    play: [attack("goblinBoss", "warlock", "scimitar")],
    refusedAfter: attack("goblinBoss", "warlock", "scimitar"),
  },
};

// ---- Reading the world in the frozen words ----

const RULE_OF: Readonly<Record<string, string>> = {
  bless: "bless",
  bane: "bane",
  holdPerson: "hold_person",
  wardingBond: "warding_bond",
  fireShield: "fire_shield",
  sanctuary: "sanctuary",
};
/** How a frozen answer appears in a question of this Core. */
const SHOWN: Readonly<Record<string, string>> = {
  counterspell: "Counterspell",
  hellishRebuke: "Hellish Rebuke",
};
const NO = ["decline", "reduce to 0"];

function seen(save: Save, world: World, key: string): unknown {
  const [id = "", field = ""] = key.split(".");
  if (id === "effect")
    return world.rules.some(({ rule, at }) => rule === RULE_OF[field] && at)
      ? "active"
      : "ended";
  const now = world.creatures[id]!;
  const look = core.look({ world, rules: save.rules }, id);
  if (field === "hp") return now.hp;
  if (field === "ac") return look.armorClass;
  if (field === "dead") return now.dead;
  if (field === "reaction") return now.reaction ? "ready" : "spent";
  if (field === "conditions") return look.conditions;
  if (field.startsWith("slots"))
    return (now.slots as Record<string, number>)[field.slice(5)] ?? 0;
  if (field === "concentration")
    return (
      Object.keys(RULE_OF).find(
        (name) => RULE_OF[name] === look.concentratesOn,
      ) ?? "none"
    );
  throw new Error(`Nothing reads ${key}`);
}

// ---- Playing ----

class Divergence extends Error {}

function judge(
  scene: Scene,
  forgiving: boolean,
  installed: (rules: readonly Instance[]) => Instance[] = (rules) => [...rules],
  texts: ReadonlyMap<string, unknown> = documents,
) {
  const setting = settings[scene.id]!;
  const instances = installed(setting.rules);
  const forgive = forgiving ? setting.forgive : undefined;
  const ids = Object.keys(setting.creatures);
  const frozenFor = (id: string, field: string) =>
    scene.start[`${id}.${field}`];
  const world: World = {
    settled: 0,
    round: 1,
    order: ids,
    turn: ids[0]!,
    castWithSlot: [],
    creatures: Object.fromEntries(
      ids.map((id) => {
        const sheet = setting.creatures[id]!;
        const hp = (frozenFor(id, "hp") ??
          sheet.hp ??
          sheet.maxHp ??
          1) as number;
        const reaction = frozenFor(id, "reaction") !== "spent";
        return [id, creature({ maxHp: hp, reaction, ...sheet, hp })];
      }),
    ),
    rules: instances,
  };
  const names = [...new Set(instances.map(({ rule }) => rule))];
  let save = saved({
    world,
    rules: names.map((name) => texts.get(name)),
    concentration: "save_first",
    action: { kind: "move", who: world.turn, to: world.creatures[ids[0]!]!.at },
    answers: {},
  } as Save);
  const keys = Object.keys(scene.start).filter(
    (key) =>
      !setting.noPlaceFor?.includes(key) && !forgive?.keys?.includes(key),
  );
  const todo = [...setting.play];
  const log: string[] = [];
  let expected: State = { ...scene.start };
  const fail = (what: string): never => {
    throw new Divergence(what);
  };
  const same = (what: string, is: unknown, should: unknown) => {
    if (!isDeepStrictEqual(is, should))
      fail(`${what} is ${JSON.stringify(is)}, not ${JSON.stringify(should)}`);
  };
  const stateIsRight = (now: World) => {
    for (const key of keys) same(key, seen(save, now, key), expected[key]);
  };
  const next = (): Question | undefined => {
    for (;;) {
      const now = core.open(save);
      if (now.state === "asks") return now.question;
      const input = todo.shift();
      if (!input) return undefined;
      log.push(`table: ${JSON.stringify(input)}`);
      save = saved(take(core, save, input));
    }
  };
  const ask = (): Question => {
    const question = next() ?? fail("nothing is asked");
    stateIsRight(core.open(save).world);
    if (forgive?.order === undefined || question.kind !== "choose")
      return question;
    const first = question.among.find(({ label }) => label === forgive.order);
    if (!first) return fail(`${forgive.order} is not offered`);
    reply(question, first.id);
    return ask();
  };
  const reply = (question: Question, answer: Answer) => {
    log.push(`${question.id} <- ${JSON.stringify(answer)}`);
    save = saved(core.submit(save, question.id, answer));
  };
  const roll = (step: Step) => {
    const question = ask();
    const about = { attack: /^attack roll$/, save: / save$/, dice: /^damage/ };
    const [, sides] = step.dice.split("d").map(Number);
    if (question.kind !== "roll" || !about[step.kind].test(question.about))
      return fail(`it asks "${question.id}"`);
    same("the roller", question.decider, step.by);
    same(
      "the dice",
      [question.count, question.sides],
      [step.values.length, sides],
    );
    reply(question, step.values);
    // The frozen file fixes one order of the added dice but says that a swap
    // changes nothing, so they are matched by the name of their spell.
    const dice = new Map(
      (step.add ?? []).flatMap(({ die, from, amount }) =>
        die ? [[from, Math.abs(amount)] as const] : [],
      ),
    );
    while (dice.size > 0) {
      const extra = ask();
      const amount = dice.get(extra.about);
      if (amount === undefined) return fail(`it asks "${extra.id}"`);
      same("the roller of the added die", extra.decider, step.by);
      dice.delete(extra.about);
      reply(extra, [amount]);
    }
  };
  const choose = (step: Step) => {
    const question = ask();
    if (question.kind === "roll") fail(`it asks "${question.id}"`);
    same("the decider", question.decider, step.decider);
    if (question.kind !== "yes_no")
      return fail(`it asks "${question.id}" among ${question.kind}`);
    const [offer = ""] = step.legal.filter((name) => !NO.includes(name));
    if (step.legal.length !== 2) fail(`it asks "${question.id}"`);
    const shown = SHOWN[offer] ?? offer;
    if (question.about !== shown) fail(`it asks about ${question.about}`);
    reply(question, !NO.includes(step.answer));
  };

  let reached = "start";
  let problem: string | undefined;
  try {
    for (const step of scene.steps) {
      if (step.step === "roll" || step.step === "choice") {
        reached = step.id;
        if (step.step === "roll") roll(step);
        else choose(step);
      }
      expected = { ...expected, ...step.then };
    }
    reached = "the end";
    const more = next();
    if (more) fail(`it still asks "${more.id}"`);
    if (setting.refusedAfter) {
      let refused: string | undefined;
      try {
        core.open(take(core, save, setting.refusedAfter));
      } catch (error) {
        refused = String(error);
      }
      log.push(`refused: ${refused}`);
      if (refused === undefined) fail("the second attack is accepted");
    }
    expected = { ...scene.start, ...scene.end };
    stateIsRight(core.open(save).world);
  } catch (error) {
    problem = `${reached}: ${error instanceof Divergence ? error.message : String(error)}`;
  }
  return { problem, log };
}

/** The same rule texts, but this one begins or does nothing that matters. */
function hollow(rule: string): ReadonlyMap<string, unknown> {
  const nothing = { kind: "give", effect: { kind: "modify_ac", bonus: 0 } };
  const text = JSON.parse(JSON.stringify(documents.get(rule)), (key, value) =>
    key === "statements" && Array.isArray(value)
      ? value.map((one) =>
          JSON.stringify(one).includes('"begin"') ? one : nothing,
        )
      : value,
  );
  return new Map([...documents, [rule, text]]);
}

if (process.argv[1]?.endsWith("judge.ts")) {
  const only = process.argv[2];
  for (const scene of furtherScenes.filter(({ id }) => !only || id === only)) {
    const setting = settings[scene.id]!;
    for (const forgiving of setting.forgive ? [false, true] : [false]) {
      const { problem, log } = judge(scene, forgiving);
      const beyond = forgiving
        ? ` beyond ${JSON.stringify(setting.forgive)}`
        : "";
      if (only) for (const line of log) console.log(`  ${line}`);
      console.log(
        problem
          ? `DIVERGES ${scene.id}${beyond}\n    at ${problem}`
          : `PLAYS    ${scene.id}${beyond}`,
      );
      if (problem) continue;
      // A success counts only if it survives the other order of installation
      // and each rule in it is missed.
      const reversed = judge(scene, forgiving, (all) => all.toReversed());
      console.log(`    reversed: ${reversed.problem ?? "plays"}`);
      for (const { rule } of setting.rules) {
        const control = judge(scene, forgiving, undefined, hollow(rule));
        console.log(`    hollow ${rule}: ${control.problem ?? "NOT NOTICED"}`);
      }
    }
    if (setting.noPlaceFor)
      console.log(`    no place for ${setting.noPlaceFor.join(", ")}`);
  }
}
