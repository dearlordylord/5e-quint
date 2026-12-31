// A prototype of what Core would own between settled damage and its last
// consequence. See README.md. Self-contained, and production does not use it.
import type { Step } from "./expectations";

export type Id = string;
export type Place = readonly [x: number, y: number];
export type Dice = Readonly<{ count: number; sides: number }>;
export type DamageType =
  | "acid"
  | "bludgeoning"
  | "cold"
  | "fire"
  | "force"
  | "lightning"
  | "necrotic"
  | "piercing"
  | "poison"
  | "psychic"
  | "radiant"
  | "slashing"
  | "thunder";
export type Amounts = Readonly<Partial<Record<DamageType, number>>>;

export type Creature = Readonly<{
  hp: number;
  maxHp: number;
  ac: number;
  tempHp?: number;
  dead?: boolean;
  prone?: boolean;
  stable?: boolean;
  deathFailures?: number;
  deathSuccesses?: number;
  // The casting it concentrates on.
  concentration?: number | undefined;
  reaction?: boolean;
  slot?: boolean;
  at?: Place;
  spent?: number;
}>;

export type World = Readonly<{
  creatures: Readonly<Record<Id, Creature>>;
  effects: readonly Effect[];
  // The number the next effect gets. It says which of two began first.
  next: number;
  // Whose turn it is, and so who orders things that happen together.
  active?: Id;
  receipts: readonly Dealt[];
  // For controls: the step of Core that is missing.
  without?: Step;
}>;

// ---- What can happen, in the rules' own words ------------------------------

type About = Readonly<{ label: string; creature: Id }>;
export type Dealt = About &
  Readonly<{
    kind: "damage";
    source?: Id | undefined;
    taken: Amounts;
    amount: number;
    hpLost: number;
    critical: boolean;
  }>;
export type Happened =
  | Dealt
  | (About & Readonly<{ kind: "regained"; amount: number }>)
  | (About & Readonly<{ kind: "moved" }>)
  | (About & Readonly<{ kind: "cast" }>)
  | (About & Readonly<{ kind: "deathSaveFailed" }>)
  | (About & Readonly<{ kind: "ended"; rule: Rule<never> }>)
  | (About & Readonly<{ kind: "turnStart" }>)
  | (About & Readonly<{ kind: "turnEnd" }>);
export type Drop = About & Readonly<{ killsOutright: boolean }>;
export type Incoming = About & Readonly<{ source?: Id; dealt: Amounts }>;

// ---- What a rule author writes ---------------------------------------------

export type Gives = Readonly<{
  condition?: "incapacitated" | "unconscious" | "restrained";
  resistance?: readonly DamageType[] | "all";
  vulnerability?: readonly DamageType[] | "all";
  immunity?: readonly DamageType[] | "all";
  // Taken off all damage before Resistance.
  reduction?: number;
  regain?: "prevented";
  // Raises both the maximum and the current Hit Points while it lasts.
  hitPoints?: number;
  armorClass?: Readonly<{ bonus?: number; atLeast?: number }>;
  // Dice taken off the creature's own rolls.
  damageRolls?: Dice;
  savingThrows?: Dice;
}>;
export type Held<Facts> = Readonly<{ on: Id; by: Id; facts: Facts }>;
export type Self<Facts> = Held<Facts> &
  Readonly<{
    end: () => Procedure<void>;
    become: (rule: Rule<Facts>) => Procedure<void>;
  }>;
type Task<A> = Readonly<{
  run: () => Procedure<A>;
  name?: string;
  reaction?: string;
}>;
export type Due<A> = (() => Procedure<A>) | Task<A> | undefined;
type Answers<Facts> = {
  [Kind in Happened["kind"]]?: (
    self: Self<Facts>,
    happened: Extract<Happened, { kind: Kind }>,
    now: World,
  ) => Due<void>;
};

export type Rule<Facts = unknown> = Readonly<{
  label: string;
  concentration?: true;
  gives?: Gives | ((self: Held<Facts>) => Gives);
  // Asked after every change. True ends it at once.
  ends?: (
    self: Held<Facts>,
    now: World,
    happened: Happened | undefined,
  ) => boolean;
  reduces?: (self: Self<Facts>, incoming: Incoming, now: World) => Due<number>;
  instead?: (
    self: Self<Facts>,
    drop: Drop,
    now: World,
  ) => Due<number | undefined>;
  // Something happened to the creature that has this.
  after?: Answers<Facts>;
  // Something happened to anyone.
  watching?: Answers<Facts>;
  // What its own end brings about.
  over?: (self: Held<Facts>) => Due<void>;
}>;

type Until = Readonly<{ edge: "start" | "end"; turnOf: Id }>;
export type Effect = Held<unknown> &
  Readonly<{
    rule: Rule<never>;
    since: number;
    casting: number;
    until?: Until & Readonly<{ passes: number }>;
  }>;

// Names a task when the rule's own label would not do.
export const named = <A>(name: string, run: () => Procedure<A>): Task<A> => ({
  name,
  run,
});
// Core checks that the creature can react, asks, and spends the Reaction.
export const reaction = <A>(
  prompt: string,
  run: () => Procedure<A>,
): Task<A> => ({ reaction: prompt, run });

// ---- Operations ------------------------------------------------------------

class Change {
  readonly kind = "apply";
  readonly #change: (world: World) => readonly [World, unknown];
  constructor(change: (world: World) => readonly [World, unknown]) {
    this.#change = change;
  }
  static apply(change: Change, world: World) {
    return change.#change(world);
  }
}
type Operation =
  | Readonly<{ kind: "read"; query: (world: World) => unknown }>
  | Change
  | Readonly<{ kind: "ask"; prompt: string }>
  | Readonly<{ kind: "order"; prefix: string; names: readonly string[] }>;
export type Procedure<A> = Generator<Operation, A, unknown>;

export function* read<A>(query: (world: World) => A): Procedure<A> {
  return (yield { kind: "read", query }) as A;
}
function* apply<A>(
  change: (world: World) => readonly [World, A],
): Procedure<A> {
  return (yield new Change(change)) as A;
}
export function* ask<A>(
  prompt: string,
  accepts: (answer: unknown) => answer is A,
): Procedure<A> {
  const answer = yield { kind: "ask", prompt };
  if (!accepts(answer)) throw new Error(`Invalid fixture answer: ${prompt}`);
  return answer;
}
export const yesNo = (prompt: string) =>
  ask(prompt, (answer): answer is boolean => typeof answer === "boolean");
export const roll = (prompt: string, { count, sides }: Dice) =>
  ask(
    prompt,
    (answer): answer is number[] =>
      Array.isArray(answer) &&
      answer.length === count &&
      answer.every((die) => Number.isInteger(die) && die >= 1 && die <= sides),
  );
export const roundDown = (value: number) => Math.floor(value);
const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0);

export function run<A>(
  procedure: Procedure<A>,
  initial: World,
  answers: readonly unknown[],
  {
    observe,
    orders = [],
  }: Readonly<{
    observe?: (prompt: string, index: number, world: World) => void;
    // Orders supplied by the fixture instead of being asked, as names.
    orders?: readonly (readonly string[])[];
  }> = {},
) {
  let world = initial;
  let asked = 0;
  let supplied = 0;
  function answer(prompt: string) {
    observe?.(prompt, asked, world);
    if (asked >= answers.length) throw new Error(`Missing answer: ${prompt}`);
    return answers[asked++];
  }
  function answered(operation: Operation): unknown {
    switch (operation.kind) {
      case "read":
        return operation.query(world);
      case "ask":
        return answer(operation.prompt);
      case "apply": {
        const [next, value] = Change.apply(operation, world);
        world = next;
        return value;
      }
      case "order": {
        const { prefix, names } = operation;
        const order = orders[supplied];
        if (order) {
          supplied += 1;
          return order.map((name) => names.indexOf(name));
        }
        const options = names.map((name, i) => `${i}: ${name}`).join(", ");
        return answer(`${prefix} (${options})`);
      }
    }
  }
  let step = procedure.next();
  while (!step.done) step = procedure.next(answered(step.value));
  if (asked !== answers.length) throw new Error("Unused fixture answers");
  if (supplied !== orders.length) throw new Error("Unused fixture orders");
  return { world, result: step.value };
}

// ---- Queries ---------------------------------------------------------------

const has = (world: World, step: Step) => world.without !== step;
export const effectsOn = ({ effects }: World, id: Id) =>
  effects.filter(({ on }) => on === id);
// Facts were typed when the effect began. Its rule is the only reader.
const held = ({ on, by, facts }: Effect): Held<never> => ({
  on,
  by,
  facts: facts as never,
});
const gives = (effect: Effect): Gives => {
  const { gives: given = {} } = effect.rule;
  return typeof given === "function" ? given(held(effect)) : given;
};
const givenTo = (world: World, id: Id) => effectsOn(world, id).map(gives);

export const maximum = (world: World, id: Id) =>
  world.creatures[id].maxHp +
  (has(world, "raise the maximum while an effect lasts")
    ? sum(givenTo(world, id).map(({ hitPoints = 0 }) => hitPoints))
    : 0);
export function armorClass(world: World, id: Id) {
  const { ac } = world.creatures[id];
  if (!has(world, "compute Armor Class from what is in force")) return ac;
  const given = givenTo(world, id).flatMap(({ armorClass: given }) =>
    given ? [given] : [],
  );
  return Math.max(
    ac + sum(given.map(({ bonus = 0 }) => bonus)),
    ...given.map(({ atLeast = 0 }) => atLeast),
  );
}
export function isUnconscious(world: World, id: Id) {
  const { hp, dead } = world.creatures[id];
  return (
    !dead &&
    (hp === 0 ||
      givenTo(world, id).some(({ condition }) => condition === "unconscious"))
  );
}
// The dead count too: they lose Concentration and cannot act either.
export const isIncapacitated = (world: World, id: Id) =>
  !!world.creatures[id].dead ||
  isUnconscious(world, id) ||
  givenTo(world, id).some(({ condition }) => condition === "incapacitated");
export const canReact = (world: World, id: Id) =>
  !!world.creatures[id].reaction &&
  (!isIncapacitated(world, id) ||
    !has(world, "one test for taking a Reaction"));
export const isConcentrating = (world: World, id: Id) =>
  world.creatures[id].concentration !== undefined;

const change = (world: World, id: Id, fields: Partial<Creature>): World => ({
  ...world,
  creatures: {
    ...world.creatures,
    [id]: { ...world.creatures[id], ...fields },
  },
});

// ---- After every change ----------------------------------------------------

// What follows from a state without anyone deciding or doing anything.
function standing(world: World): World {
  let next = world;
  for (const [id, { concentration, prone }] of Object.entries(
    world.creatures,
  )) {
    if (
      isUnconscious(world, id) &&
      !prone &&
      has(world, "fall Prone with Unconscious before anyone responds")
    )
      next = change(next, id, { prone: true });
    if (concentration === undefined) continue;
    const lost =
      (isIncapacitated(world, id) &&
        has(world, "lose Concentration when Incapacitated")) ||
      !world.effects.some(({ casting }) => casting === concentration);
    if (lost) next = change(next, id, { concentration: undefined });
  }
  return next;
}
function isOver(effect: Effect, world: World, happened: readonly Happened[]) {
  const { rule, by, casting, until } = effect;
  if (until?.passes === 0) return true;
  if (
    rule.concentration &&
    world.creatures[by].concentration !== casting &&
    has(world, "end what Concentration held")
  )
    return true;
  if (!rule.ends || !has(world, "end at once what the change ends"))
    return false;
  const causes = happened.length > 0 ? happened : [undefined];
  return causes.some((cause) => rule.ends?.(held(effect), world, cause));
}
// Everything that is over goes together, then what depended on it. Each round
// asks every effect about the same world, so their order cannot matter.
const endWhatIsOver = (happened: readonly Happened[]) =>
  apply<readonly Effect[]>((world) => {
    const ended: Effect[] = [];
    let now = standing(world);
    for (;;) {
      const over = now.effects.filter((each) => isOver(each, now, happened));
      if (over.length === 0) return [now, ended];
      ended.push(...over);
      now = standing({
        ...now,
        effects: now.effects.filter((each) => !over.includes(each)),
      });
    }
  });

const asTask = <A>(due: Due<A>): Task<A> | undefined =>
  typeof due === "function" ? { run: due } : due;
function* perform<A>(holder: Id, task: Task<A>): Procedure<A | undefined> {
  if (task.reaction !== undefined) {
    if (!(yield* yesNo(task.reaction))) return undefined;
    yield* apply((world) => [
      change(world, holder, { reaction: false }),
      undefined,
    ]);
  }
  return yield* task.run();
}
type Item<A> = Readonly<{ name: string; run: () => Procedure<A | undefined> }>;
// Things that happen together. The person whose turn it is orders them.
export function* inOrder<A>(
  prefix: string,
  items: readonly Item<A>[],
  enough: (result: A | undefined) => boolean = () => false,
): Procedure<readonly A[]> {
  let order: readonly number[] = items.map((_, index) => index);
  const asks = yield* read((world) =>
    has(world, "ask the table for the order"),
  );
  if (items.length > 1 && asks) {
    const names = items.map(({ name }) => name);
    const answer = yield { kind: "order", prefix, names };
    if (
      !Array.isArray(answer) ||
      answer.toSorted((a, b) => a - b).join() !== order.join()
    )
      throw new Error(`Invalid order: ${prefix}`);
    order = answer as readonly number[];
  }
  const results: A[] = [];
  for (const index of order) {
    const result = yield* items[index].run();
    if (result !== undefined) results.push(result);
    if (enough(result)) break;
  }
  return results;
}

type Candidate<A> = Item<A> &
  Readonly<{ reaction: boolean; since: number; holder: Id; about: string }>;
// How the table sees the options. Nothing here says who is first.
function presented<A>(candidates: readonly Candidate<A>[]) {
  const key = ({ reaction, since, holder, about, name }: Candidate<A>) =>
    [Number(reaction), since, holder, about, name] as const;
  const compare = (a: Candidate<A>, b: Candidate<A>) => {
    const other = key(b);
    for (const [index, value] of key(a).entries()) {
      if (value === other[index]) continue;
      return value < other[index] ? -1 : 1;
    }
    throw new Error(`Two consequences the table cannot tell apart: ${a.name}`);
  };
  return candidates.toSorted(compare);
}
// A rule's answer now, and again when its turn comes. An answer whose rule is
// over, or that would no longer be given, is dropped.
function candidate<A>(
  world: World,
  effect: Effect,
  about: string,
  find: (rule: Rule<never>, self: Self<never>, now: World) => Due<A>,
): Candidate<A>[] {
  const look = (now: World) => {
    if (!now.effects.some(({ since }) => since === effect.since))
      return undefined;
    const task = asTask(find(effect.rule, selfOf(effect), now));
    return task?.reaction !== undefined && !canReact(now, effect.on)
      ? undefined
      : task;
  };
  const first = look(world);
  if (!first) return [];
  return [
    {
      name: first.name ?? effect.rule.label,
      reaction: first.reaction !== undefined,
      since: effect.since,
      holder: effect.on,
      about,
      *run() {
        const task = yield* read((now) =>
          has(now, "look again when its turn comes") ? look(now) : first,
        );
        return task && (yield* perform(effect.on, task));
      },
    },
  ];
}
const selfOf = (effect: Effect): Self<never> => ({
  ...held(effect),
  *end() {
    yield* apply((world) => [
      {
        ...world,
        effects: world.effects.map((each) =>
          each.since === effect.since
            ? { ...each, until: { edge: "end", turnOf: each.on, passes: 0 } }
            : each,
        ),
      },
      undefined,
    ]);
    yield* settle(effect.rule.label, []);
  },
  *become(rule) {
    yield* apply((world) => [
      {
        ...world,
        effects: world.effects.map((each) =>
          each.since === effect.since ? { ...each, rule } : each,
        ),
      },
      undefined,
    ]);
    yield* settle(rule.label, []);
  },
});

function answersTo(
  world: World,
  before: number,
  happened: Happened,
): Candidate<void>[] {
  const { kind, creature, label } = happened;
  const answers = world.effects
    .filter(({ since }) => since < before)
    .flatMap((effect) => {
      const from = (part: "after" | "watching") =>
        candidate(world, effect, label, (rule, self, now) =>
          // The key and the argument have the same kind.
          rule[part]?.[kind]?.(self, happened as never, now),
        );
      return [
        ...(effect.on === creature ? from("after") : []),
        ...from("watching"),
      ];
    });
  const general = (
    name: string,
    isDue: (now: World) => boolean,
    run: () => Procedure<void>,
  ): Candidate<void>[] =>
    isDue(world)
      ? [
          {
            name,
            reaction: false,
            since: 0,
            holder: creature,
            about: label,
            *run() {
              if (yield* read(isDue)) yield* run();
            },
          },
        ]
      : [];
  if (happened.kind === "damage")
    answers.push(
      ...general(
        "Concentration",
        (now) =>
          isConcentrating(now, creature) &&
          has(now, "ask for the Concentration save"),
        () => concentrationSave(happened),
      ),
    );
  if (happened.kind === "turnStart")
    answers.push(
      ...general(
        "Death Saving Throw",
        (now) => {
          const { hp, dead, stable } = now.creatures[creature];
          return hp === 0 && !dead && !stable;
        },
        () => deathSave(creature),
      ),
    );
  return answers;
}

// Every change to the world ends here.
function* settle(
  label: string,
  happened: readonly Happened[],
  own?: () => Procedure<void>,
): Procedure<void> {
  const before = yield* read(({ next }) => next);
  const ended = yield* endWhatIsOver(happened);
  for (const { rule, on, ...rest } of ended) {
    const { hitPoints = 0 } = gives({ rule, on, ...rest });
    if (hitPoints > 0)
      yield* loseHitPoints(on, hitPoints, `${rule.label} ends`);
  }
  const ownFirst = yield* read((world) =>
    has(world, "finish the damage's own consequence before anyone responds"),
  );
  if (own && ownFirst) yield* own();
  const endings = ended.map(
    ({ rule, on }): Happened => ({
      kind: "ended",
      label: `${on} ${rule.label} ends`,
      creature: on,
      rule,
    }),
  );
  const due = yield* read((world) => [
    ...ended.flatMap((effect): Candidate<void>[] => {
      const task = asTask(effect.rule.over?.(held(effect)));
      return task
        ? [
            {
              name: task.name ?? effect.rule.label,
              reaction: false,
              since: effect.since,
              holder: effect.on,
              about: "over",
              // Owed because it ended, so there is nothing to look at again.
              run: () => perform(effect.on, task),
            },
          ]
        : [];
    }),
    ...[...happened, ...endings].flatMap((each) =>
      answersTo(world, before, each),
    ),
  ]);
  const about = happened.some(({ kind }) => kind === "damage")
    ? "order damage responses"
    : "order";
  yield* inOrder(`${label}: ${about}`, presented(due));
  if (own && !ownFirst) yield* own();
}

// ---- Hit Points ------------------------------------------------------------

const total = (amounts: Amounts) => sum(Object.values(amounts));
const covers = (
  types: readonly DamageType[] | "all" | undefined,
  type: DamageType,
) => types === "all" || !!types?.includes(type);

// A43: one reduction is shared between types by largest remainder.
function shared(reduction: number, dealt: Amounts) {
  const all = total(dealt);
  const taken = Math.min(Math.max(0, reduction), all);
  const parts = Object.entries(dealt).map(([type, amount]) => {
    const exact = all === 0 ? 0 : (taken * amount) / all;
    return { type, amount, share: roundDown(exact), rest: exact % 1 };
  });
  let left = taken - sum(parts.map(({ share }) => share));
  for (const part of parts.toSorted(
    (a, b) => b.rest - a.rest || (a.type < b.type ? -1 : 1),
  )) {
    if (left === 0) break;
    part.share += 1;
    left -= 1;
  }
  return parts.map(({ type, amount, share }) => ({
    type: type as DamageType,
    amount: amount - share,
  }));
}
function* takenBy({ label, source, target, dealt }: Damage) {
  const incoming: Incoming = {
    label,
    creature: target,
    dealt,
    ...(source !== undefined && { source }),
  };
  const offers = yield* read((world) =>
    presented(
      effectsOn(world, target).flatMap((effect) =>
        candidate(world, effect, label, (rule, self, now) =>
          rule.reduces?.(self, incoming, now),
        ),
      ),
    ),
  );
  const reduced = sum(yield* inOrder(`${label}: order reductions`, offers));
  return yield* read((world): Amounts => {
    if (
      !has(world, "adjust damage for reductions, Resistance and Vulnerability")
    )
      return dealt;
    const given = givenTo(world, target);
    const standing = sum(given.map(({ reduction = 0 }) => reduction));
    return Object.fromEntries(
      shared(reduced + standing, dealt).map(({ type, amount }) => {
        const any = (kind: "immunity" | "resistance" | "vulnerability") =>
          given.some((each) => covers(each[kind], type));
        if (any("immunity")) return [type, 0];
        const resisted = any("resistance") ? roundDown(amount / 2) : amount;
        return [type, any("vulnerability") ? resisted * 2 : resisted];
      }),
    );
  });
}

type Blow = Readonly<{ damage: boolean; critical: boolean }>;
// What an amount does to a creature if nothing is done instead.
function blow(world: World, id: Id, amount: number, { damage }: Blow) {
  const { hp, tempHp = 0, dead } = world.creatures[id];
  const absorbed =
    damage && has(world, "absorb damage with Temporary Hit Points")
      ? Math.min(tempHp, amount)
      : 0;
  const rest = amount - absorbed;
  const most = maximum(world, id);
  const atZero = hp === 0 && !dead;
  return {
    tempHp: tempHp - absorbed,
    hp: Math.max(0, hp - rest),
    atZero,
    drops: hp > 0 && rest >= hp,
    killsOutright:
      damage && amount > 0 && (atZero ? amount : rest - hp) >= most,
  };
}
function failed(world: World, id: Id, count: number): World {
  const failures = Math.min(
    3,
    (world.creatures[id].deathFailures ?? 0) + count,
  );
  return change(world, id, {
    deathFailures: failures,
    ...(failures === 3 &&
      has(world, "die on the third failure") && { dead: true }),
  });
}
type Instead = (drop: Drop) => Due<number | undefined>;
function* replacement(drop: Drop, own: Instead | undefined) {
  if (!(yield* read((world) => has(world, "offer to replace the drop to 0"))))
    return undefined;
  // "When you would reduce" comes before "when you are reduced".
  const mercy = asTask(own?.(drop));
  const spared = mercy && (yield* mercy.run());
  if (spared !== undefined) return spared;
  const offers = yield* read((world) =>
    presented(
      effectsOn(world, drop.creature).flatMap((effect) =>
        candidate(world, effect, drop.label, (rule, self, now) =>
          rule.instead?.(self, drop, now),
        ),
      ),
    ),
  );
  const [left] = yield* inOrder(
    `${drop.label}: order replacements`,
    offers,
    (result) => result !== undefined,
  );
  return left;
}
function* lose(
  label: string,
  id: Id,
  amount: number,
  kind: Blow,
  own?: Instead,
): Procedure<number> {
  const planned = yield* read((world) => blow(world, id, amount, kind));
  const left = planned.drops
    ? yield* replacement(
        { label, creature: id, killsOutright: planned.killsOutright },
        own,
      )
    : undefined;
  return yield* apply((world) => {
    const creature = world.creatures[id];
    const { hp, tempHp, atZero, killsOutright } = blow(world, id, amount, kind);
    if (creature.dead) return [world, 0];
    if (left !== undefined) {
      if (!Number.isInteger(left) || left < 1 || left > maximum(world, id))
        throw new Error(`Not a Hit Point total: ${left}`);
      return [change(world, id, { hp: left, tempHp }), creature.hp - left];
    }
    const next = change(world, id, {
      hp,
      tempHp,
      ...(killsOutright && { dead: true }),
      ...(atZero && amount > 0 && { stable: false }),
    });
    const twice =
      kind.critical && has(world, "count a Critical Hit twice at 0");
    return [
      atZero && kind.damage && amount > 0 && !killsOutright
        ? failed(next, id, twice ? 2 : 1)
        : next,
      creature.hp - hp,
    ];
  });
}

export type Damage = Readonly<{
  label: string;
  source?: Id;
  target: Id;
  dealt: Amounts;
  critical?: boolean;
  // The one who deals it may do something other than reduce to 0.
  instead?: Instead;
  // What else the same event does, before anyone responds.
  then?: (dealt: Dealt) => Procedure<void>;
}>;
export function* damage(call: Damage): Procedure<Dealt> {
  const { label, source, target, critical = false, instead, then } = call;
  const alive = yield* read(({ creatures }) => !creatures[target].dead);
  const taken = alive ? yield* takenBy(call) : {};
  const amount = total(taken);
  const hpLost = yield* lose(
    label,
    target,
    amount,
    { damage: true, critical },
    instead,
  );
  const dealt: Dealt = {
    kind: "damage",
    label,
    creature: target,
    source,
    taken,
    amount,
    hpLost,
    critical,
  };
  yield* apply((world) => [
    { ...world, receipts: [...world.receipts, dealt] },
    undefined,
  ]);
  yield* settle(label, amount > 0 ? [dealt] : [], then && (() => then(dealt)));
  return dealt;
}
// Losing Hit Points without taking damage. A124.
export function* loseHitPoints(target: Id, amount: number, label: string) {
  yield* lose(label, target, amount, { damage: false, critical: false });
  yield* settle(label, []);
}

function* gain(target: Id, amount: number, label: string) {
  const gained = yield* apply((world) => {
    const { hp, dead } = world.creatures[target];
    const next = Math.min(maximum(world, target), hp + amount);
    if (dead || next <= hp) return [world, 0];
    return [
      change(world, target, {
        hp: next,
        ...(has(world, "clear death saves on regaining") && {
          deathFailures: 0,
          deathSuccesses: 0,
          stable: false,
        }),
      }),
      next - hp,
    ];
  });
  if (gained > 0)
    yield* settle(label, [
      { kind: "regained", label, creature: target, amount: gained },
    ]);
  return gained;
}
export function* regain(
  target: Id,
  amount: number,
  label: string,
): Procedure<number> {
  const prevented = yield* read(
    (world) =>
      has(world, "let a rule prevent regaining") &&
      givenTo(world, target).some(({ regain }) => regain === "prevented"),
  );
  return prevented ? 0 : yield* gain(target, amount, label);
}
export function* gainTemporaryHitPoints(id: Id, amount: number) {
  const { tempHp = 0 } = yield* read(({ creatures }) => creatures[id]);
  if (
    tempHp > 0 &&
    !(yield* yesNo(
      `${id} replace ${tempHp} Temporary Hit Points with ${amount}?`,
    ))
  )
    return;
  yield* apply((world) => [change(world, id, { tempHp: amount }), undefined]);
}

function* concentrationSave({ label, creature, amount }: Dealt) {
  const dc = Math.min(30, Math.max(10, roundDown(amount / 2)));
  if (!(yield* yesNo(`${label}: ${creature} Concentration DC ${dc} fails?`)))
    return;
  yield* apply((world) => [
    change(world, creature, { concentration: undefined }),
    undefined,
  ]);
  yield* settle(label, []);
}
export function* deathSave(id: Id): Procedure<void> {
  const label = `${id} Death Saving Throw`;
  const [die] = yield* roll(label, { count: 1, sides: 20 });
  if (die === 20) {
    yield* regain(id, 1, label);
    return;
  }
  if (die < 10) {
    yield* apply((world) => [failed(world, id, die === 1 ? 2 : 1), undefined]);
    yield* settle(label, [{ kind: "deathSaveFailed", label, creature: id }]);
    return;
  }
  yield* apply((world) => {
    const successes = (world.creatures[id].deathSuccesses ?? 0) + 1;
    return [
      change(
        world,
        id,
        successes === 3
          ? { stable: true, deathSuccesses: 0, deathFailures: 0 }
          : { deathSuccesses: successes },
      ),
      undefined,
    ];
  });
}

// ---- Everything else that changes the world --------------------------------

type Begin<Facts> = Readonly<{
  by: Id;
  on: Id | readonly Id[];
  until?: Until;
}> &
  (unknown extends Facts ? unknown : Readonly<{ facts: Facts }>);
export function* begin<Facts = unknown>(
  rule: Rule<Facts>,
  start: Begin<Facts>,
): Procedure<void> {
  const { by, on, until } = start;
  const targets = typeof on === "string" ? [on] : on;
  const facts = "facts" in start ? start.facts : undefined;
  yield* apply((world) => {
    const casting = world.next;
    const passes = until?.edge === "end" && world.active === until.turnOf;
    const begun = targets.map(
      (target, index): Effect => ({
        rule,
        on: target,
        by,
        facts,
        casting,
        since: casting + index,
        ...(until && { until: { ...until, passes: passes ? 2 : 1 } }),
      }),
    );
    const next = {
      ...world,
      next: casting + begun.length,
      effects: [...world.effects, ...begun],
    };
    return [
      rule.concentration ? change(next, by, { concentration: casting }) : next,
      undefined,
    ];
  });
  yield* settle(rule.label, []);
  for (const target of targets) {
    const { hitPoints = 0 } = gives({
      rule,
      on: target,
      by,
      facts,
      casting: 0,
      since: 0,
    });
    if (hitPoints > 0) yield* gain(target, hitPoints, rule.label);
  }
}
// The spell does what it does, and then others can see that it was cast.
export function* cast(
  by: Id,
  label: string,
  spell: () => Procedure<void>,
): Procedure<void> {
  yield* apply((world) => [change(world, by, { slot: false }), undefined]);
  yield* spell();
  yield* settle(label, [{ kind: "cast", label, creature: by }]);
}
export function* fallProne(id: Id): Procedure<void> {
  yield* apply((world) => [change(world, id, { prone: true }), undefined]);
  yield* settle(`${id} falls Prone`, []);
}
// All of them move at once.
export function* place(
  label: string,
  moves: readonly (readonly [Id, Place])[],
): Procedure<void> {
  const settles = yield* apply((world) => [
    moves.reduce((now, [id, at]) => change(now, id, { at }), world),
    has(world, "treat a move as a change that can end things"),
  ]);
  if (settles)
    yield* settle(
      label,
      moves.map(([creature]) => ({ kind: "moved", label, creature })),
    );
}
export const spend = (id: Id, what: "slot" | "reaction") =>
  apply((world) => [change(world, id, { [what]: false }), undefined]);
export const spendMovement = (id: Id, feet: number) =>
  apply((world) => [
    change(world, id, { spent: (world.creatures[id].spent ?? 0) + feet }),
    undefined,
  ]);

function* expire(id: Id, edge: Until["edge"], label: string) {
  yield* apply((world) => [
    {
      ...world,
      effects: world.effects.map((effect) => {
        const { until } = effect;
        return until?.edge === edge && until.turnOf === id
          ? { ...effect, until: { ...until, passes: until.passes - 1 } }
          : effect;
      }),
    },
    undefined,
  ]);
  yield* settle(label, []);
}
// As in the native Runtime, "until the start" is over before the turn's first
// effects and "until the end" after its last.
export function* startTurn(id: Id): Procedure<void> {
  const label = `${id} turn start`;
  yield* apply((world) => [
    { ...change(world, id, { reaction: true, spent: 0 }), active: id },
    undefined,
  ]);
  yield* expire(id, "start", label);
  yield* settle(label, [{ kind: "turnStart", label, creature: id }]);
}
export function* endTurn(id: Id): Procedure<void> {
  const label = `${id} turn end`;
  yield* settle(label, [{ kind: "turnEnd", label, creature: id }]);
  yield* expire(id, "end", label);
}

// ---- Rolls other rules can change ------------------------------------------

function* imposed(
  roller: Id,
  which: "damageRolls" | "savingThrows",
  prompt: (rule: string) => string,
) {
  const dice = yield* read((world) =>
    has(world, "subtract the dice other rules impose")
      ? effectsOn(world, roller)
          .toSorted((a, b) => a.since - b.since)
          .flatMap((effect) => {
            const die = gives(effect)[which];
            return die ? [{ die, label: effect.rule.label }] : [];
          })
      : [],
  );
  let subtracted = 0;
  for (const { die, label } of dice)
    subtracted += sum(yield* roll(prompt(label), die));
  return subtracted;
}
export function* rollDamage(
  roller: Id,
  label: string,
  prompt: string,
  dice: Dice,
): Procedure<number> {
  const rolled = sum(yield* roll(prompt, dice));
  const less = yield* imposed(
    roller,
    "damageRolls",
    (rule) => `${label}: ${rule} subtracts from the damage roll`,
  );
  return Math.max(0, rolled - less);
}
export function* saves(
  roller: Id,
  label: string,
  prompt: string,
  { bonus, dc }: Readonly<{ bonus: number; dc: number }>,
): Procedure<boolean> {
  const [die] = yield* roll(prompt, { count: 1, sides: 20 });
  const less = yield* imposed(
    roller,
    "savingThrows",
    (rule) => `${label}: ${rule} subtracts from the save`,
  );
  return die + bonus - less >= dc;
}
// For a Reaction inside another procedure, such as Shield during an attack.
export function* offerReaction(
  holder: Id,
  prompt: string,
  run: () => Procedure<void>,
): Procedure<void> {
  if (yield* read((world) => canReact(world, holder)))
    yield* perform(holder, reaction(prompt, run));
}
