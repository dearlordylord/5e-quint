// The judge. It loads the frozen scenes unedited and holds every question, every
// fact, every state and every end of the interpreter against them.
import { isDeepStrictEqual } from "node:util";
import type { Answer, Fact, Instance, Question, Save, World } from "./core";
import {
  EFFECT,
  EVENTS,
  NO,
  against,
  namesOfCause,
  shown,
  typeOf,
  worldOf,
} from "./settings";
import type { Scene, State, Step } from "./settings";
import { documents, saved, take } from "./table";
import type { Core, Input } from "./table";

const KIND = { attack: "attack", save: "save", dice: "damage" } as const;

/** The interpreter's world in the frozen words, for the keys of `start`. */
function viewOf(
  core: Core,
  save: Save,
  world: World,
  keys: readonly string[],
  hasBegun: ReadonlySet<string>,
) {
  const seen = (key: string): unknown => {
    const [id, field] = key.split(".");
    if (id === "effect") {
      const begun = (one: Instance) => one.rule === EFFECT[field] && one.at;
      if (world.rules.some(begun)) return "active";
      return hasBegun.has(field) ? "ended" : "none";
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
      case "bonusAction":
        return now.bonusAction ? "ready" : "spent";
      case "dead":
        return now.dead;
      case "enduranceUses":
        return now.uses.relentless_endurance;
      case "slots1":
      case "slots3":
        return now.slots[field.slice(5)];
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
  /** Two instances that change places. */
  swapped?: readonly [number, number];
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

export const instancesIn = (scene: Scene) => worldOf(scene).rules.length;

export function play(core: Core, scene: Scene, setup: Setup = {}): Played {
  const { published = documents } = setup;
  const world = worldOf(scene, published);
  const rank = ({ rule }: { rule: string }) =>
    setup.installed?.indexOf(rule) ?? 0;
  let rules = world.rules.toSorted((one, other) => rank(one) - rank(other));
  if (setup.reversed) {
    rules = rules.toReversed();
    world.creatures = Object.fromEntries(
      Object.entries(world.creatures).toReversed(),
    );
  }
  if (setup.swapped) {
    const [one, other] = setup.swapped;
    [rules[one], rules[other]] = [rules[other], rules[one]];
  }
  world.rules = rules;
  const names = [...new Set(rules.map(({ rule }) => rule))];
  let save: Save = saved({
    world,
    rules: names.map((name) => published.get(name)),
    concentration: scene.variantOf?.label.startsWith("Reaction, then")
      ? "reaction_first"
      : "save_first",
    action: { kind: "nothing" },
    answers: [],
  });
  const first = save;
  const waiting: Input[] = [];
  const inputs: Input[] = [];
  const asked: Asked[] = [];
  const keys = Object.keys(scene.start);
  let now: State = { ...scene.start };
  /** Effects that were there once, so that a missing one is over. */
  const hasBegun = new Set(
    Object.keys(EFFECT).filter((name) =>
      ["active", "ended"].includes(String(scene.start[`effect.${name}`])),
    ),
  );
  /** What the table was told and no frozen step has claimed yet. */
  let told: { fact: Fact; world: World }[] = [];
  let toldInAction = 0;
  /** Our names of the frozen rolls and damages, for what refers to them. */
  const named = new Map<string, string>();
  let at = "start";
  let weapon = "greatsword";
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
    if ("action" in input || "turn" in input || "sight" in input)
      toldInAction = 0;
    save = saved(take(core, save, input));
    inputs.push(input);
  };
  /** Opens the save and hears what is new since the last time. */
  const hear = () => {
    const all: typeof told = [];
    const opened = core.open(save, (fact, world) => {
      all.push({ fact, world: structuredClone(world) });
    });
    for (const { fact, world } of all.slice(toldInAction)) {
      if (fact.kind === "began") {
        const [name] = Object.entries(EFFECT).find(
          ([, rule]) => rule === fact.rule,
        ) ?? [""];
        hasBegun.add(name);
      }
      // The frozen file shows a lost attack only as the option that lost it.
      else if (fact.kind !== "cancelled" || fact.what !== "attack")
        told.push({ fact, world });
    }
    toldInAction = all.length;
    return opened;
  };
  const stateIsRight = (world: World) => {
    const seen = viewOf(core, save, world, keys, hasBegun);
    for (const key of keys) same(key, seen[key], now[key]);
  };
  /** The next thing the table was told, in the state the frozen file declares. */
  const nextFact = <K extends Fact["kind"]>(kind: K) => {
    if (told.length === 0) hear();
    const next = told.shift() ?? fail(`no ${kind} is told`);
    if (next.fact.kind !== kind)
      fail(`it tells ${JSON.stringify(next.fact)}, not a ${kind}`);
    stateIsRight(next.world);
    return next.fact as Extract<Fact, { kind: K }>;
  };
  const nothingMore = () => {
    if (told.length > 0) fail(`undeclared: ${JSON.stringify(told[0].fact)}`);
  };
  /** Plays on to the next question, if the inputs so far lead to one. */
  const next = (expectsFacts = false): Question | undefined => {
    for (;;) {
      const opened = hear();
      if (!expectsFacts || waiting.length > 0) nothingMore();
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
      const own = Object.keys(world.creatures[step.by].weapons);
      if (own.length === 1) [weapon] = own;
      waiting.push({
        action: {
          kind: "attack",
          attacker: step.by,
          target: step.target,
          weapon,
        },
      });
      open = next();
    }
    if (!open) return fail("nothing is asked");
    same("the roller", open.decider, step.by);
    // Advantage is a mode of a frozen "1d20" with two values.
    const [count, sides] = step.dice.split("d").map(Number);
    if (open.kind !== "roll") return fail(`it asks ${open.id}`);
    same(
      "the dice",
      [open.count, open.sides],
      [step.mode ? count + 1 : count, sides],
    );
    reply(open, step.values);
    // The frozen file names the added dice in one order, but says that a swap
    // changes nothing. So each is found by its name.
    const extra = (step.add ?? []).filter(({ die }) => die);
    while (extra.length > 0) {
      const next = question();
      const at = extra.findIndex(({ from }) => from === next.about);
      if (at < 0 || next.kind !== "roll") return fail(`it asks ${next.id}`);
      const [{ amount, die }] = extra.splice(at, 1);
      same("who adds the die", next.decider, step.by);
      same("its size", `${next.count}d${next.sides}`, die);
      reply(next, [Math.abs(amount)]);
    }
    const rolled = nextFact("rolled");
    named.set(step.id, rolled.id);
    same("the roll", rolled.what, KIND[step.kind]);
    same("who rolled", rolled.by, step.by);
    same("the values", rolled.dice, step.values);
    // Two fixed modifiers may be one number in either place, so only dice and
    // the sum of the rest are compared. A zero says that nothing was added.
    const dice = (add: Step["add"] = []) =>
      add
        .flatMap(({ die, from, amount }) =>
          die ? [`${from}: ${amount} of 1d${die.replace("1d", "")}`] : [],
        )
        .toSorted();
    const fixed = (add: Step["add"] = []) =>
      add.reduce((sum, { die, amount }) => (die ? sum : sum + amount), 0);
    const add = rolled.add.map(({ die, ...one }) => ({
      ...one,
      ...(die ? { die: String(die) } : {}),
    }));
    same("the added dice", dice(add), dice(step.add));
    same("the fixed modifier", fixed(add), fixed(step.add));
    same("the total", rolled.total, step.total);
    if (step.kind === "attack") {
      same("the target", rolled.target, step.target);
      same("the mode", rolled.mode, step.mode ?? "normal");
      same("the Armor Class", rolled.ac, step.ac);
    }
    if (step.kind === "save") {
      same("what it is against", rolled.against, against(step.against));
      same("the DC", rolled.dc, step.dc);
      const dcFrom = step.dcFrom && (named.get(step.dcFrom) ?? step.dcFrom);
      same("what sets the DC", rolled.dcFrom, dcFrom);
    }
    same("the outcome", rolled.outcome, step.outcome);
  }

  function recheck(step: Step) {
    const { roll, ac, outcome } = nextFact("compared");
    same("the roll compared", roll, named.get(step.roll));
    same("the new Armor Class", ac, step.ac);
    same("the new outcome", outcome, step.outcome);
  }

  function damage(step: Step) {
    const { id, to, from, type, start, work, taken, sameAs } =
      nextFact("damage");
    named.set(step.id, id);
    same("who takes the damage", to, step.to);
    const causes = namesOfCause(from);
    if (!causes.includes(step.from)) same("the cause", causes, step.from);
    same("the type", type, typeOf(step.type));
    same("the work", [{ start }, ...work], step.work);
    same("the damage taken", taken, step.taken);
    const repeats = step.sameAs && (named.get(step.sameAs) ?? step.sameAs);
    same("the damage it repeats", sameAs, repeats);
  }

  function isRefused(input: Input) {
    if (next()) fail("something is still open");
    try {
      core.open(take(core, save, input));
    } catch (error) {
      if (error instanceof core.Refused) return;
      throw error;
    }
    fail(`${JSON.stringify(input)} is accepted`);
  }

  /** Something that the table may do whenever nothing is open. */
  function option(step: Step) {
    const { world } = core.open(save);
    stateIsRight(world);
    const may = core.options({ world, rules: save.rules }, step.decider);
    same(
      "what may be used",
      [...may.map(({ name }) => name), "decline"].toSorted(),
      step.legal.map(shown).toSorted(),
    );
    const { id } = may.find(({ name }) => name === shown(step.answer))!;
    const { decider: who, answer: action } = step;
    waiting.push({ action: { kind: "use", who, option: id } });
    const asks = next(true);
    if (asks) fail(`it asks ${asks.id}`);
    now = { ...now, ...step.then };
    same("what was taken", nextFact("took"), { kind: "took", action, who });
  }

  function choice(step: Step) {
    const open = next();
    if (!open) return option(step);
    same("the decider", open.decider, step.decider);
    if (open.kind === "choose_some") {
      const ids = open.among.map(({ id }) => id);
      const some = ids.reduce<string[][]>(
        (all, id) => [...all, ...all.map((one) => [...one, id])],
        [[]],
      );
      const possible = some.filter(
        ({ length }) => length > 0 && length <= open.upTo,
      );
      same(
        "who can be chosen",
        possible.map((one) => one.join(", ")).toSorted(),
        step.legal.toSorted(),
      );
      return reply(open, step.answer.split(", "));
    }
    if (open.kind === "choose") {
      const option = (name: string) =>
        open.among.find(({ id, label }) => id === name || label === shown(name))
          ?.id;
      same("the number of options", open.among.length, step.legal.length);
      for (const name of step.legal)
        if (option(name) === undefined) fail(`${name} is not offered`);
      reply(open, option(step.answer)!);
      return;
    }
    if (open.kind !== "yes_no") return fail(`it asks ${open.id}`);
    if (!step.legal.some((name) => NO.includes(name)))
      fail("it can be refused");
    // One offer after another. Together they must be the frozen options.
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
        if ("weapon" in todo) ({ weapon } = todo);
        else if ("refused" in todo) isRefused(todo.refused);
        else if ("kind" in todo) same("the fact", nextFact(todo.kind), todo);
        else waiting.push(...todo);
      } else if (step.step === "recheck") recheck(step);
      else if (step.step === "damage") damage(step);
      else if (step.step === "roll" || step.step === "choice") {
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
